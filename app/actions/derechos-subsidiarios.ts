"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuthenticatedProfile } from "@/utils/supabase/auth";

export interface CreateDerechoSubsidiarioState {
  status: "idle" | "success" | "error";
  message?: string;
}

const createDerechoSubsidiarioSchema = z
  .object({
    id_contrato: z.string().uuid("Selecciona un contrato válido."),
    tipo_derecho: z.enum(["Traducción", "Audiovisual", "Club de lectores"], {
      error: "Selecciona un tipo de derecho válido.",
    }),
    tercero_licenciatario: z
      .string()
      .trim()
      .min(2, "Indica el tercero licenciatario.")
      .max(150, "Máximo 150 caracteres."),
    territorio: z
      .string()
      .trim()
      .min(2, "Indica el territorio de explotación.")
      .max(100, "Máximo 100 caracteres."),
    idioma_destino: z
      .string()
      .trim()
      .max(50, "Máximo 50 caracteres.")
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    ingreso_bruto: z.coerce
      .number()
      .min(0, "El ingreso bruto no puede ser negativo."),
    porcentaje_reparto_autor: z.coerce
      .number()
      .min(0, "El porcentaje mínimo es 0%.")
      .max(100, "El porcentaje máximo es 100%."),
    fecha_cobro: z
      .string()
      .min(1, "La fecha de cobro es obligatoria."),
  })
  .superRefine((data, ctx) => {
    if (data.tipo_derecho === "Traducción" && !data.idioma_destino) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["idioma_destino"],
        message: "Para derechos de traducción debes indicar el idioma destino.",
      });
    }
  });

export async function createDerechoSubsidiarioAction(
  _prevState: CreateDerechoSubsidiarioState,
  formData: FormData,
): Promise<CreateDerechoSubsidiarioState> {
  const { supabase, profile } = await requireAuthenticatedProfile();

  if (
    !profile ||
    !profile.activo ||
    (profile.rol !== "ADMIN_FINANCIERO" && profile.rol !== "EDITOR")
  ) {
    return {
      status: "error",
      message: "No tienes permisos para registrar derechos subsidiarios.",
    };
  }

  const parsed = createDerechoSubsidiarioSchema.safeParse({
    id_contrato: formData.get("id_contrato"),
    tipo_derecho: formData.get("tipo_derecho"),
    tercero_licenciatario: formData.get("tercero_licenciatario"),
    territorio: formData.get("territorio"),
    idioma_destino: formData.get("idioma_destino"),
    ingreso_bruto: formData.get("ingreso_bruto"),
    porcentaje_reparto_autor: formData.get("porcentaje_reparto_autor"),
    fecha_cobro: formData.get("fecha_cobro"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Datos inválidos.",
    };
  }

  // Validar criterio de aceptación RF-03: el contrato debe estar vigente
  const { data: contrato, error: contratoError } = await supabase
    .from("contratos")
    .select("id_contrato, codigo_contrato, estado, fecha_caducidad")
    .eq("id_contrato", parsed.data.id_contrato)
    .single();

  if (contratoError || !contrato) {
    return {
      status: "error",
      message: "No se encontró el contrato seleccionado.",
    };
  }

  if (contrato.estado === "Revertido") {
    return {
      status: "error",
      message: `El contrato ${contrato.codigo_contrato} está revertido y no admite sub-licencias.`,
    };
  }

  const { error: insertError } = await supabase
    .from("derechos_subsidiarios")
    .insert({
      id_contrato: parsed.data.id_contrato,
      tipo_derecho: parsed.data.tipo_derecho,
      tercero_licenciatario: parsed.data.tercero_licenciatario,
      territorio: parsed.data.territorio,
      idioma_destino: parsed.data.idioma_destino,
      ingreso_bruto: parsed.data.ingreso_bruto,
      porcentaje_reparto_autor: parsed.data.porcentaje_reparto_autor,
      fecha_cobro: parsed.data.fecha_cobro,
      liquidado: false,
    });

  if (insertError) {
    return {
      status: "error",
      message: `Error al registrar el derecho subsidiario: ${insertError.message}`,
    };
  }

  const montoAtribuible =
    (parsed.data.ingreso_bruto * parsed.data.porcentaje_reparto_autor) / 100;

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/contratos");

  return {
    status: "success",
    message: `Sub-licencia registrada en ${contrato.codigo_contrato}. Cuota bruta atribuible a titulares para el cierre semestral: $${montoAtribuible.toFixed(2)}.`,
  };
}