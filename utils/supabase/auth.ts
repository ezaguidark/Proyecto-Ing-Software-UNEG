import { redirect } from "next/navigation";
import { createClient } from "./server";

export type RolUsuario =
  | "ADMIN_FINANCIERO"
  | "EDITOR"
  | "LOGISTICA"
  | "TITULAR_DERECHOS";

export interface PerfilUsuario {
  id_usuario: string;
  id_titular: string | null;
  nombre_mostrar: string;
  rol: RolUsuario;
  activo: boolean;
}

/** Returns the default route for each application role. */
export function getHomePathForRole(rol: RolUsuario): string {
  return rol === "TITULAR_DERECHOS" ? "/portal" : "/dashboard";
}

/**
 * Reads the current authenticated user and their RBAC profile without redirecting.
 * Returns null if there is no active authenticated user.
 */
export async function getOptionalAuthenticatedProfile() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("perfiles_usuario")
    .select("id_usuario, id_titular, nombre_mostrar, rol, activo")
    .eq("id_usuario", user.id)
    .maybeSingle<PerfilUsuario>();

  return {
    supabase,
    user,
    profile: profileError ? null : profile,
  };
}

/**
 * Requires an authenticated session, redirecting to /login otherwise.
 */
export async function requireAuthenticatedProfile() {
  const session = await getOptionalAuthenticatedProfile();
  if (!session) {
    redirect("/login");
  }
  return session;
}

/**
 * Verifies the user can write in Subsistema 1 (ADMIN_FINANCIERO or EDITOR).
 */
export async function requireSubsistema1WriteAccess() {
  const session = await requireAuthenticatedProfile();
  const { profile } = session;

  if (
    !profile ||
    !profile.activo ||
    (profile.rol !== "ADMIN_FINANCIERO" && profile.rol !== "EDITOR")
  ) {
    return { ok: false as const, session };
  }

  return { ok: true as const, session };
}
