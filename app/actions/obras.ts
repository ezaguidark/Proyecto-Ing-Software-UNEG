"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuthenticatedProfile } from "@/utils/supabase/auth";

export interface ObraFormState {
  error: string | null;
  success: string | null;
}

const createObraSchema = z.object({
  titulo: z.string().trim().min(2, "El título es obligatorio."),
  genero: z.string().trim().optional(),
  idioma_original: z
    .string()
    .trim()
    .min(2, "El idioma original es obligatorio."),
  sinopsis: z.string().trim().optional(),
});

export async function createObraAction(
  _prevState: ObraFormState,
  formData: FormData,
): Promise<ObraFormState> {
  const { supabase, profile } = await requireAuthenticatedProfile();

  if (
    !profile ||
    !profile.activo ||
    (profile.rol !== "ADMIN_FINANCIERO" && profile.rol !== "EDITOR")
  ) {
    return {
      error: "No tienes permisos para registrar obras (requiere ADMIN_FINANCIERO o EDITOR).",
      success: null,
    };
  }

  const parsed = createObraSchema.safeParse({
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

  const { error } = await supabase.from("obras").insert({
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

  return {
    error: null,
    success: `Obra "${parsed.data.titulo}" registrada correctamente.`,
  };
}
