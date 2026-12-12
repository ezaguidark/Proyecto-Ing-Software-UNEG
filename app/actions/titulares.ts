"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuthenticatedProfile } from "@/utils/supabase/auth";

export type TitularFormState = {
  error: string | null;
  success: string | null;
};

const TIPOS_DOCUMENTO = [
  "V",
  "E",
  "J",
  "G",
  "NIF",
  "NIE",
  "CIF",
  "TIN",
  "SSN",
  "RFC",
  "NIT",
  "CUIT",
  "PASAPORTE",
] as const;

const PATRONES_DOCUMENTO: Record<(typeof TIPOS_DOCUMENTO)[number], { regex: RegExp; ejemplo: string }> = {
  V: { regex: /^\d{6,9}$/, ejemplo: "entre 6 y 9 dígitos (ej. 24963880)" },
  E: { regex: /^\d{6,9}$/, ejemplo: "entre 6 y 9 dígitos (ej. 84123456)" },
  J: { regex: /^\d{8,10}$/, ejemplo: "entre 8 y 10 dígitos (ej. 401234567)" },
  G: { regex: /^\d{8,10}$/, ejemplo: "entre 8 y 10 dígitos (ej. 200012345)" },
  NIF: { regex: /^[0-9]{8}[A-Z]$/, ejemplo: "8 dígitos y 1 letra (ej. 12345678Z)" },
  NIE: { regex: /^[XYZ][0-9]{7}[A-Z]$/, ejemplo: "X/Y/Z + 7 dígitos + letra (ej. X1234567L)" },
  CIF: { regex: /^[ABCDEFGHJKLMNPQRSUVW][0-9]{7}[0-9A-J]$/, ejemplo: "letra + 7 dígitos + control (ej. B12345678)" },
  TIN: { regex: /^\d{9}$/, ejemplo: "9 dígitos (ej. 123456789)" },
  SSN: { regex: /^\d{9}$/, ejemplo: "9 dígitos (ej. 123456789)" },
  RFC: { regex: /^[A-Z&Ñ]{3,4}\d{6}[A-Z0-9]{3}$/, ejemplo: "12 o 13 caracteres (ej. GODE561231GR8)" },
  NIT: { regex: /^\d{8,11}$/, ejemplo: "entre 8 y 11 dígitos (ej. 9001234567)" },
  CUIT: { regex: /^\d{11}$/, ejemplo: "11 dígitos (ej. 20123456789)" },
  PASAPORTE: { regex: /^[A-Z0-9]{5,15}$/, ejemplo: "5 a 15 caracteres alfanuméricos" },
};

const titularInputSchema = z
  .object({
    nombre_completo: z
      .string()
      .trim()
      .min(3, "El nombre debe tener al menos 3 caracteres."),
    rol_principal: z.enum([
      "Autor",
      "Coautor",
      "Ilustrador",
      "Traductor",
      "Agente",
    ]),
    id_pais_residencia: z.coerce
      .number()
      .int()
      .positive("Selecciona un país de residencia fiscal."),
    tipo_documento: z.enum(TIPOS_DOCUMENTO),
    numero_documento: z
      .string()
      .trim()
      .transform((val) => val.toUpperCase().replace(/[\s.-]/g, "")),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Ingresa un correo electrónico válido."),
    id_agente: z.string().uuid().nullable(),
    porcentaje_comision_agente: z.coerce
      .number()
      .min(0, "La comisión no puede ser negativa.")
      .max(50, "La comisión del agente no debe superar el 50%."),
    datos_bancarios: z.record(z.string(), z.string()).nullable(),
  })
  .superRefine((data, ctx) => {
    // 1. Validar formato del número de identificación según el tipo seleccionado
    const reglaDoc = PATRONES_DOCUMENTO[data.tipo_documento];
    if (!reglaDoc.regex.test(data.numero_documento)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["numero_documento"],
        message: `El documento ${data.tipo_documento} requiere ${reglaDoc.ejemplo}.`,
      });
    }

    // 2. Validar comisión si tiene agente asignado
    if (data.id_agente && data.porcentaje_comision_agente <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["porcentaje_comision_agente"],
        message: "Si asignas un agente literario, indica una comisión mayor a 0%.",
      });
    }

    // 3. Validar estructura de datos bancarios JSONB según modalidad
    const banco = data.datos_bancarios;
    if (banco) {
      if (banco.modalidad_transferencia === "NACIONAL" && banco.numero_cuenta) {
        const soloDigitos = banco.numero_cuenta.replace(/[\s-]/g, "");
        if (!/^\d{20}$/.test(soloDigitos)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["datos_bancarios"],
            message: "La cuenta bancaria nacional debe tener exactamente 20 dígitos.",
          });
        }
      }

      if (banco.modalidad_transferencia === "MEXICO_CLABE" && banco.clabe) {
        const soloDigitos = banco.clabe.replace(/\s/g, "");
        if (!/^\d{18}$/.test(soloDigitos)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["datos_bancarios"],
            message: "La CLABE interbancaria de México debe tener 18 dígitos.",
          });
        }
      }

      if (banco.modalidad_transferencia === "USA_ACH" && banco.routing_aba) {
        const soloDigitos = banco.routing_aba.replace(/\s/g, "");
        if (!/^\d{9}$/.test(soloDigitos)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["datos_bancarios"],
            message: "El Routing Number (ABA) de EE. UU. debe tener 9 dígitos.",
          });
        }
      }

      if (banco.modalidad_transferencia === "SEPA_IBAN" && banco.iban) {
        const ibanLimpio = banco.iban.toUpperCase().replace(/\s/g, "");
        if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(ibanLimpio)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["datos_bancarios"],
            message: "El código IBAN ingresado no tiene un formato internacional válido.",
          });
        }
      }
    }
  });

export async function createTitularAction(
  _prevState: TitularFormState,
  formData: FormData,
): Promise<TitularFormState> {
  const { supabase, profile } = await requireAuthenticatedProfile();

  if (
    !profile ||
    !profile.activo ||
    (profile.rol !== "ADMIN_FINANCIERO" && profile.rol !== "EDITOR")
  ) {
    return {
      error: "No tienes permisos para registrar titulares de derechos.",
      success: null,
    };
  }

  const rolPrincipal = String(formData.get("rol_principal") ?? "Autor");
  const rawAgente = String(formData.get("id_agente") ?? "").trim();
  const tieneAgente = rolPrincipal !== "Agente" && rawAgente.length > 0;

  let datosBancariosParsed: Record<string, string> | null = null;
  const rawJson = String(formData.get("datos_bancarios_json") ?? "").trim();

  if (rawJson && rawJson !== "null") {
    try {
      const obj = JSON.parse(rawJson);
      if (obj && typeof obj === "object" && Object.keys(obj).length > 0) {
        datosBancariosParsed = obj;
      }
    } catch {
      return {
        error: "El formato de los datos bancarios (JSON) no es válido.",
        success: null,
      };
    }
  }

  const parsed = titularInputSchema.safeParse({
    nombre_completo: formData.get("nombre_completo"),
    rol_principal: rolPrincipal,
    id_pais_residencia: formData.get("id_pais_residencia"),
    tipo_documento: formData.get("tipo_documento"),
    numero_documento: formData.get("numero_documento"),
    email: formData.get("email"),
    id_agente: tieneAgente ? rawAgente : null,
    porcentaje_comision_agente: tieneAgente
      ? formData.get("porcentaje_comision_agente")
      : 0,
    datos_bancarios: datosBancariosParsed,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Revisa los datos ingresados.",
      success: null,
    };
  }

  const identificacionNormalizada = `${parsed.data.tipo_documento}-${parsed.data.numero_documento}`;

  const { error: insertError } = await supabase
    .from("titulares_derechos")
    .insert({
      nombre_completo: parsed.data.nombre_completo,
      rol_principal: parsed.data.rol_principal,
      id_pais_residencia: parsed.data.id_pais_residencia,
      identificacion_fiscal: identificacionNormalizada,
      email: parsed.data.email,
      id_agente: parsed.data.id_agente,
      porcentaje_comision_agente: parsed.data.porcentaje_comision_agente,
      datos_bancarios: parsed.data.datos_bancarios,
    });

  if (insertError) {
    if (insertError.code === "23505") {
      return {
        error: `Ya existe un titular registrado con la identificación ${identificacionNormalizada} o ese correo.`,
        success: null,
      };
    }
    return { error: insertError.message, success: null };
  }

  revalidatePath("/dashboard");
  return {
    error: null,
    success: `Titular registrado correctamente (${identificacionNormalizada}).`,
  };
}