"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSubsistema1WriteAccess } from "@/utils/supabase/auth";

export interface ObraFormState {
  error: string | null;
  success: string | null;
}

const obraFieldsSchema = z.object({
  titulo: z.string().trim().min(2, "El título es obligatorio."),
  genero: z.string().trim().optional(),
  idioma_original: z
    .string()
    .trim()
    .min(2, "El idioma original es obligatorio."),
  sinopsis: z.string().trim().optional(),
});

const updateObraSchema = obraFieldsSchema.extend({
  id_obra: z.string().uuid("Identificador de obra inválido."),
});

export async function createObraAction(
  _prevState: ObraFormState,
  formData: FormData,
): Promise<ObraFormState> {
  const access = await requireSubsistema1WriteAccess();
  if (!access.ok) {
    return {
      error:
        "No tienes permisos para registrar obras (requiere ADMIN_FINANCIERO o EDITOR).",
      success: null,
    };
  }

  const parsed = obraFieldsSchema.safeParse({
    titulo: String(formData.get("titulo") ?? ""),
    genero: String(formData.get("genero") ?? ""),
    idioma_original: String(formData.get("idioma_original") ?? ""),
    sinopsis: String(formData.get("sinopsis") ?? ""),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Datos inválidos.",
      success: null,
    };
  }

  const { error } = await access.session.supabase.from("obras").insert({
    titulo: parsed.data.titulo,
    genero: parsed.data.genero || null,
    idioma_original: parsed.data.idioma_original,
    sinopsis: parsed.data.sinopsis || null,
  });

  if (error) {
    return {
      error: `Error al registrar la obra: ${error.message}`,
      success: null,
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/contratos");

  return {
    error: null,
    success: `Obra "${parsed.data.titulo}" registrada correctamente.`,
  };
}

export async function updateObraAction(
  _prevState: ObraFormState,
  formData: FormData,
): Promise<ObraFormState> {
  const access = await requireSubsistema1WriteAccess();
  if (!access.ok) {
    return {
      error:
        "No tienes permisos para editar obras (requiere ADMIN_FINANCIERO o EDITOR).",
      success: null,
    };
  }

  const parsed = updateObraSchema.safeParse({
    id_obra: String(formData.get("id_obra") ?? ""),
    titulo: String(formData.get("titulo") ?? ""),
    genero: String(formData.get("genero") ?? ""),
    idioma_original: String(formData.get("idioma_original") ?? ""),
    sinopsis: String(formData.get("sinopsis") ?? ""),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Datos inválidos.",
      success: null,
    };
  }

  const { error } = await access.session.supabase
    .from("obras")
    .update({
      titulo: parsed.data.titulo,
      genero: parsed.data.genero || null,
      idioma_original: parsed.data.idioma_original,
      sinopsis: parsed.data.sinopsis || null,
    })
    .eq("id_obra", parsed.data.id_obra);

  if (error) {
    return {
      error: `Error al actualizar la obra: ${error.message}`,
      success: null,
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/contratos");

  return {
    error: null,
    success: `Obra "${parsed.data.titulo}" actualizada correctamente.`,
  };
}
