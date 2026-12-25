"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSubsistema1WriteAccess } from "@/utils/supabase/auth";

export interface ContratoFormState {
  error: string | null;
  success: string | null;
}

const FORMATOS_APLICABLES = [
  "Tapa dura",
  "Bolsillo",
  "Ebook",
  "Audiolibro",
  "Club de lectores",
] as const;

const CANALES_VENTA = [
  "Nacional",
  "Exportación",
  "Gran descuento",
  "Club de lectores",
] as const;

const ROLES_EN_OBRA = [
  "Autor principal",
  "Coautor",
  "Ilustrador",
] as const;

const HITOS_ANTICIPO = [
  "Firma",
  "Entrega manuscrito",
  "Publicación",
] as const;

const participanteSchema = z.object({
  id_titular: z.string().uuid("Selecciona un titular válido en cada fila."),
  rol_en_obra: z.enum(ROLES_EN_OBRA),
  porcentaje_reparto: z.coerce
    .number()
    .gt(0, "Cada participación debe ser mayor a 0%.")
    .max(100, "Cada participación debe ser menor o igual a 100%."),
});

const escalaSchema = z
  .object({
    formato_aplicable: z.enum(FORMATOS_APLICABLES),
    canal_venta: z.enum(CANALES_VENTA),
    desde: z.coerce
      .number()
      .int("El límite inferior del tramo debe ser un entero.")
      .min(1, "El tramo debe comenzar al menos en 1 ejemplar."),
    hasta: z
      .union([
        z.coerce
          .number()
          .int("El límite superior del tramo debe ser un entero.")
          .min(1),
        z.null(),
      ]),
    porcentaje_regalia: z.coerce
      .number()
      .min(0, "El porcentaje de regalía no puede ser negativo.")
      .max(100, "El porcentaje de regalía no puede superar el 100%."),
  })
  .superRefine((data, ctx) => {
    if (data.hasta !== null && data.hasta < data.desde) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["hasta"],
        message: `El límite superior (${data.hasta}) no puede ser menor que el inferior (${data.desde}).`,
      });
    }
  });

const anticipoSchema = z
  .object({
    id_titular: z.string().uuid("Selecciona un titular válido en el anticipo."),
    hito_pago: z.enum(HITOS_ANTICIPO),
    monto_pactado: z.coerce
      .number()
      .gt(0, "El monto pactado del anticipo debe ser mayor a $0.00."),
    monto_desembolsado: z.coerce
      .number()
      .min(0, "El monto desembolsado no puede ser negativo."),
    fecha_desembolso: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.monto_desembolsado > data.monto_pactado) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["monto_desembolsado"],
        message: "El monto desembolsado no puede superar al monto pactado.",
      });
    }
    if (data.monto_desembolsado > 0 && !data.fecha_desembolso) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["fecha_desembolso"],
        message:
          "Indica la fecha de desembolso cuando el monto desembolsado sea mayor a $0.00.",
      });
    }
  });

const createContratoSchema = z
  .object({
    id_obra: z.string().uuid("Selecciona una obra válida del catálogo."),
    codigo_contrato: z
      .string()
      .trim()
      .min(3, "El código de contrato debe tener al menos 3 caracteres.")
      .max(50, "El código de contrato no puede exceder los 50 caracteres.")
      .transform((val) => val.toUpperCase()),
    fecha_firma: z.string().min(10, "Indica la fecha de firma."),
    fecha_inicio_vigencia: z
      .string()
      .min(10, "Indica la fecha de inicio de vigencia."),
    fecha_caducidad: z.string().min(10, "Indica la fecha de caducidad."),
    stock_minimo_contractual: z.coerce
      .number()
      .int("El stock mínimo debe ser un número entero.")
      .min(0, "El stock mínimo no puede ser negativo."),
    porcentaje_reserva_devolucion: z.coerce
      .number()
      .min(0, "La reserva de devolución no puede ser negativa.")
      .max(100, "La reserva de devolución no puede superar el 100%."),
    meses_retencion_reserva: z.coerce
      .number()
      .int("Los meses de retención deben ser un número entero.")
      .min(0, "Los meses de retención no pueden ser negativos."),
    url_pdf_contrato: z
      .string()
      .trim()
      .optional()
      .refine(
        (val) => {
          if (!val) return true;
          try {
            const parsed = new URL(val);
            return parsed.protocol === "https:" || parsed.protocol === "http:";
          } catch {
            return false;
          }
        },
        { message: "La URL del PDF debe comenzar por http:// o https://." },
      ),
    participantes: z
      .array(participanteSchema)
      .min(1, "Agrega al menos un participante al contrato."),
    escalas: z
      .array(escalaSchema)
      .min(1, "Agrega al menos una escala progresiva de regalías."),
    anticipos: z.array(anticipoSchema),
  })
  .superRefine((data, ctx) => {
    // 1. Validar fechas
    if (data.fecha_caducidad <= data.fecha_inicio_vigencia) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["fecha_caducidad"],
        message: "La fecha de caducidad debe ser posterior al inicio de vigencia.",
      });
    }

    // 2. Validar participantes únicos y suma exacta = 100.00% (en centésimas enteras)
    const vistos = new Set<string>();
    let sumaCentesimas = 0;

    for (const p of data.participantes) {
      if (vistos.has(p.id_titular)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["participantes"],
          message: "No puedes repetir el mismo titular en el reparto del contrato.",
        });
        break;
      }
      vistos.add(p.id_titular);
      sumaCentesimas += Math.round(p.porcentaje_reparto * 100);
    }

    if (sumaCentesimas !== 10000) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["participantes"],
        message: `El reparto porcentual entre participantes debe sumar exactamente 100.00% (actual: ${(sumaCentesimas / 100).toFixed(2)}%).`,
      });
    }

    // 3. Validar no solapamiento en escalas por (formato_aplicable, canal_venta)
    const grupos = new Map<string, Array<{ desde: number; hasta: number | null }>>();
    for (const e of data.escalas) {
      const clave = `${e.formato_aplicable}::${e.canal_venta}`;
      const lista = grupos.get(clave) ?? [];
      lista.push({ desde: e.desde, hasta: e.hasta });
      grupos.set(clave, lista);
    }

    for (const [clave, rangos] of grupos.entries()) {
      const ordenados = [...rangos].sort((a, b) => a.desde - b.desde);
      for (let i = 1; i < ordenados.length; i++) {
        const previo = ordenados[i - 1];
        const actual = ordenados[i];
        const previoHasta = previo.hasta ?? Number.POSITIVE_INFINITY;
        if (actual.desde <= previoHasta) {
          const [formato, canal] = clave.split("::");
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["escalas"],
            message: `Hay tramos solapados para "${formato}" en canal "${canal}". Ajusta los límites de ejemplares.`,
          });
          break;
        }
      }
    }

    // 4. Validar que cada anticipo pertenezca a un participante del contrato
    for (const a of data.anticipos) {
      if (!vistos.has(a.id_titular)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["anticipos"],
          message:
            "Cada hito de anticipo debe asignarse a un titular incluido en los participantes del contrato.",
        });
        break;
      }
    }
  });

function parseJsonArray(raw: string, label: string): {
  ok: true;
  value: unknown[];
} | {
  ok: false;
  error: string;
} {
  if (!raw.trim()) return { ok: true, value: [] };
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return { ok: false, error: `El formato de ${label} es inválido.` };
    }
    return { ok: true, value: parsed };
  } catch {
    return { ok: false, error: `No se pudo leer el listado de ${label}.` };
  }
}

function toPostgresInt4Range(desde: number, hasta: number | null): string {
  return hasta === null ? `[${desde},)` : `[${desde},${hasta + 1})`;
}

export async function createContratoAction(
  _prevState: ContratoFormState,
  formData: FormData,
): Promise<ContratoFormState> {
  const access = await requireSubsistema1WriteAccess();
  if (!access.ok) {
    return {
      error:
        "No tienes permisos para registrar contratos (requiere ADMIN_FINANCIERO o EDITOR).",
      success: null,
    };
  }

  const participantesJson = parseJsonArray(
    String(formData.get("participantes_json") ?? "[]"),
    "participantes",
  );
  if (!participantesJson.ok) {
    return { error: participantesJson.error, success: null };
  }

  const escalasJson = parseJsonArray(
    String(formData.get("escalas_json") ?? "[]"),
    "escalas de regalías",
  );
  if (!escalasJson.ok) {
    return { error: escalasJson.error, success: null };
  }

  const anticiposJson = parseJsonArray(
    String(formData.get("anticipos_json") ?? "[]"),
    "anticipos",
  );
  if (!anticiposJson.ok) {
    return { error: anticiposJson.error, success: null };
  }

  const parsed = createContratoSchema.safeParse({
    id_obra: formData.get("id_obra"),
    codigo_contrato: formData.get("codigo_contrato"),
    fecha_firma: formData.get("fecha_firma"),
    fecha_inicio_vigencia: formData.get("fecha_inicio_vigencia"),
    fecha_caducidad: formData.get("fecha_caducidad"),
    stock_minimo_contractual: formData.get("stock_minimo_contractual"),
    porcentaje_reserva_devolucion: formData.get("porcentaje_reserva_devolucion"),
    meses_retencion_reserva: formData.get("meses_retencion_reserva"),
    url_pdf_contrato: String(formData.get("url_pdf_contrato") ?? ""),
    participantes: participantesJson.value,
    escalas: escalasJson.value,
    anticipos: anticiposJson.value,
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Revisa los datos del contrato.",
      success: null,
    };
  }

  const payloadContrato = {
    id_obra: parsed.data.id_obra,
    codigo_contrato: parsed.data.codigo_contrato,
    fecha_firma: parsed.data.fecha_firma,
    fecha_inicio_vigencia: parsed.data.fecha_inicio_vigencia,
    fecha_caducidad: parsed.data.fecha_caducidad,
    stock_minimo_contractual: parsed.data.stock_minimo_contractual,
    porcentaje_reserva_devolucion: parsed.data.porcentaje_reserva_devolucion,
    meses_retencion_reserva: parsed.data.meses_retencion_reserva,
    url_pdf_contrato: parsed.data.url_pdf_contrato || null,
    estado: "Vigente",
  };

  const payloadParticipantes = parsed.data.participantes.map((p) => ({
    id_titular: p.id_titular,
    rol_en_obra: p.rol_en_obra,
    porcentaje_reparto: Number(p.porcentaje_reparto.toFixed(2)),
  }));

  const payloadEscalas = parsed.data.escalas.map((e) => ({
    formato_aplicable: e.formato_aplicable,
    canal_venta: e.canal_venta,
    rango_ejemplares: toPostgresInt4Range(e.desde, e.hasta),
    porcentaje_regalia: Number(e.porcentaje_regalia.toFixed(2)),
  }));

  const payloadAnticipos = parsed.data.anticipos.map((a) => {
    const yaDesembolsado = a.monto_desembolsado > 0;
    return {
      id_titular: a.id_titular,
      hito_pago: a.hito_pago,
      monto_pactado: Number(a.monto_pactado.toFixed(4)),
      monto_desembolsado: Number(a.monto_desembolsado.toFixed(4)),
      saldo_pendiente_amortizar: yaDesembolsado
        ? Number(a.monto_desembolsado.toFixed(4))
        : 0,
      fecha_desembolso: yaDesembolsado ? a.fecha_desembolso || null : null,
      estado: yaDesembolsado ? "Amortizando" : "Pendiente",
    };
  });

  const { error: rpcError } = await access.session.supabase.rpc(
    "registrar_contrato_completo",
    {
      p_contrato: payloadContrato,
      p_participantes: payloadParticipantes,
      p_escalas: payloadEscalas,
      p_anticipos: payloadAnticipos,
    },
  );

  if (rpcError) {
    if (rpcError.code === "PGRST202") {
      return {
        error:
          "Falta crear la función RPC registrar_contrato_completo en Supabase. Ejecuta docs/database/rpc_registrar_contrato.sql en el SQL Editor.",
        success: null,
      };
    }
    if (rpcError.code === "23505") {
      return {
        error: `El código de contrato ${parsed.data.codigo_contrato} ya existe.`,
        success: null,
      };
    }
    if (rpcError.code === "23P01") {
      return {
        error:
          "Los tramos de regalías se solapan para el mismo formato y canal de venta.",
        success: null,
      };
    }
    return {
      error: `Error al registrar el contrato: ${rpcError.message}`,
      success: null,
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/contratos");
  revalidatePath("/portal");

  return {
    error: null,
    success: `Contrato ${parsed.data.codigo_contrato} registrado correctamente con ${payloadParticipantes.length} participante(s), ${payloadEscalas.length} escala(s) y ${payloadAnticipos.length} hito(s) de anticipo.`,
  };
}
