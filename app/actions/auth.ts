"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getHomePathForRole, type RolUsuario } from "@/utils/supabase/auth";
import { createClient } from "@/utils/supabase/server";

export interface AuthFormState {
  error: string | null;
}

const loginSchema = z.object({
  email: z.email("Ingresa un correo electrónico válido."),
  password: z
    .string()
    .min(6, "La contraseña debe tener al menos 6 caracteres."),
  next: z.string().optional(),
});

function sanitizeNextPath(nextPath: string | undefined): string | null {
  if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) {
    return null;
  }
  if (nextPath === "/login") {
    return null;
  }
  return nextPath;
}

export async function loginAction(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({
    email: String(formData.get("email") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
    next: String(formData.get("next") ?? ""),
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Credenciales con formato inválido.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return {
      error: "Correo o contraseña incorrectos, o usuario no confirmado.",
    };
  }

  const { data: profile } = await supabase
    .from("perfiles_usuario")
    .select("rol, activo")
    .eq("id_usuario", data.user.id)
    .maybeSingle<{ rol: RolUsuario; activo: boolean }>();

  if (!profile) {
    redirect("/portal");
  }

  if (!profile.activo) {
    await supabase.auth.signOut();
    return {
      error: "Tu cuenta está desactivada. Contacta al administrador.",
    };
  }

  const requestedNext = sanitizeNextPath(parsed.data.next);
  const roleHome = getHomePathForRole(profile.rol);

  // Only honor `next` if it stays within the role's allowed area.
  const target =
    requestedNext &&
    ((profile.rol === "TITULAR_DERECHOS" &&
      requestedNext.startsWith("/portal")) ||
      (profile.rol !== "TITULAR_DERECHOS" &&
        requestedNext.startsWith("/dashboard")))
      ? requestedNext
      : roleHome;

  redirect(target);
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
