import { signOutAction } from "@/app/actions/auth";
import type { RolUsuario } from "@/utils/supabase/auth";

interface AppHeaderProps {
  areaLabel: string;
  nombreMostrar: string;
  email: string;
  rol: RolUsuario | null;
}

const ROLE_STYLES: Record<RolUsuario, string> = {
  ADMIN_FINANCIERO: "bg-indigo-100 text-indigo-800 border-indigo-200",
  EDITOR: "bg-emerald-100 text-emerald-800 border-emerald-200",
  LOGISTICA: "bg-amber-100 text-amber-800 border-amber-200",
  TITULAR_DERECHOS: "bg-sky-100 text-sky-800 border-sky-200",
};

export function AppHeader({
  areaLabel,
  nombreMostrar,
  email,
  rol,
}: AppHeaderProps) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Sistema Editorial · Sprint 1
          </p>
          <h1 className="text-lg font-semibold text-slate-900">{areaLabel}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="text-right">
            <p className="text-sm font-medium text-slate-900">
              {nombreMostrar}
            </p>
            <p className="text-xs text-slate-500">{email}</p>
          </div>

          {rol ? (
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${ROLE_STYLES[rol]}`}
            >
              {rol}
            </span>
          ) : (
            <span className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
              SIN PERFIL
            </span>
          )}

          <form action={signOutAction}>
            <button
              type="submit"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 cursor-pointer"
            >
              Cerrar sesión
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
