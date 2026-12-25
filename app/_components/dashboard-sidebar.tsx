"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/app/actions/auth";
import type { RolUsuario } from "@/utils/supabase/auth";

interface DashboardSidebarProps {
  nombreMostrar: string;
  email: string;
  rol: RolUsuario;
}

const ROLE_STYLES: Record<RolUsuario, string> = {
  ADMIN_FINANCIERO: "bg-indigo-100 text-indigo-800 border-indigo-200",
  EDITOR: "bg-emerald-100 text-emerald-800 border-emerald-200",
  LOGISTICA: "bg-amber-100 text-amber-800 border-amber-200",
  TITULAR_DERECHOS: "bg-sky-100 text-sky-800 border-sky-200",
};

const NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "Resumen general",
    subtitle: "KPIs y acceso rápido",
    ready: true,
    exact: true,
  },
  {
    href: "/dashboard/contratos",
    label: "Contratos y Derechos",
    subtitle: "Subsistema 1",
    ready: true,
    exact: false,
  },
  {
    href: "/dashboard/consignacion",
    label: "Producción y Consignación",
    subtitle: "Subsistema 2",
    ready: false,
    exact: false,
  },
  {
    href: "/dashboard/liquidaciones",
    label: "Liquidaciones Semestrales",
    subtitle: "Subsistema 3",
    ready: false,
    exact: false,
  },
  {
    href: "/dashboard/alertas",
    label: "Vigencia y Alertas",
    subtitle: "Subsistema 4",
    ready: false,
    exact: false,
  },
] as const;

export function DashboardSidebar({
  nombreMostrar,
  email,
  rol,
}: DashboardSidebarProps) {
  const pathname = usePathname();

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-slate-200 bg-white md:min-h-screen md:w-72 md:border-b-0 md:border-r">
      <div className="border-b border-slate-200 px-5 py-5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Sistema Editorial · UNEG
        </p>
        <h1 className="mt-1 text-base font-bold text-slate-900">
          Panel Operativo
        </h1>
      </div>

      <nav className="flex-1 space-y-1 p-3" aria-label="Navegación principal">
        {NAV_ITEMS.map((item) => {
          const isActive = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`block rounded-xl px-3.5 py-2.5 transition ${
                isActive
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">{item.label}</span>
                {!item.ready && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      isActive
                        ? "bg-slate-700 text-slate-200"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    Pronto
                  </span>
                )}
              </div>
              <p
                className={`mt-0.5 text-[11px] ${
                  isActive ? "text-slate-300" : "text-slate-500"
                }`}
              >
                {item.subtitle}
              </p>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-4 space-y-3">
        <div className="space-y-1">
          <p className="truncate text-sm font-medium text-slate-900">
            {nombreMostrar}
          </p>
          <p className="truncate text-xs text-slate-500">{email}</p>
          <span
            className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${ROLE_STYLES[rol]}`}
          >
            {rol}
          </span>
        </div>

        <form action={signOutAction}>
          <button
            type="submit"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 cursor-pointer"
          >
            Cerrar sesión
          </button>
        </form>
      </div>
    </aside>
  );
}
