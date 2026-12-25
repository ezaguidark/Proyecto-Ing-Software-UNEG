import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireAuthenticatedProfile } from "@/utils/supabase/auth";

const SUBSYSTEM_CARDS = [
  {
    href: "/dashboard/contratos",
    code: "Subsistema 1",
    title: "Contratos y Derechos Editoriales",
    description:
      "Gestión de obras, ediciones (ISBN), titulares, contratos, escalas progresivas, anticipos y derechos subsidiarios.",
    active: true,
  },
  {
    href: "/dashboard/consignacion",
    code: "Subsistema 2",
    title: "Producción y Consignación",
    description:
      "Órdenes de tirada, librerías, envíos en consignación, reportes de venta en caja y devoluciones físicas.",
    active: false,
  },
  {
    href: "/dashboard/liquidaciones",
    code: "Subsistema 3",
    title: "Liquidaciones Semestrales",
    description:
      "Motor de cálculo semestral, reservas rodantes por devoluciones, earn-out y retenciones fiscales.",
    active: false,
  },
  {
    href: "/dashboard/alertas",
    code: "Subsistema 4",
    title: "Vigencia y Alertas",
    description:
      "Control de caducidad de contratos, riesgo out-of-print y alertas automáticas con n8n.",
    active: false,
  },
] as const;

async function DashboardOverview() {
  await connection();
  const { supabase, profile } = await requireAuthenticatedProfile();

  const canManageSubsistema1 =
    profile?.rol === "ADMIN_FINANCIERO" || profile?.rol === "EDITOR";

  const [obrasRes, edicionesRes, contratosRes, titularesRes] =
    await Promise.all([
      supabase.from("obras").select("id_obra", { count: "exact", head: true }),
      supabase
        .from("ediciones")
        .select("id_edicion", { count: "exact", head: true }),
      supabase
        .from("contratos")
        .select("id_contrato", { count: "exact", head: true }),
      canManageSubsistema1
        ? supabase
            .from("titulares_derechos")
            .select("id_titular", { count: "exact", head: true })
        : Promise.resolve({ count: null }),
    ]);

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Resumen general
        </p>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          Hola, {profile?.nombre_mostrar ?? "equipo editorial"}
        </h2>
        <p className="text-sm text-slate-600">
          Selecciona un subsistema desde la barra lateral o accede directamente
          desde las tarjetas inferiores.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Obras en catálogo
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {obrasRes.count ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Ediciones (ISBN)</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {edicionesRes.count ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Contratos editoriales
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {contratosRes.count ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Titulares de derechos
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {canManageSubsistema1
              ? (titularesRes.count ?? 0)
              : "Restringido (RLS)"}
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-800">
          Subsistemas del proyecto
        </h3>
        <div className="grid gap-4 md:grid-cols-2">
          {SUBSYSTEM_CARDS.map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className="group rounded-xl border border-slate-200 bg-white p-5 transition hover:border-slate-400 hover:shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {card.code}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    card.active
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {card.active ? "Disponible" : "Próximamente"}
                </span>
              </div>
              <h4 className="mt-2 text-base font-semibold text-slate-900 group-hover:text-slate-700">
                {card.title}
              </h4>
              <p className="mt-1 text-sm text-slate-600">{card.description}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <p className="text-sm text-slate-500">Cargando resumen general...</p>
      }
    >
      <DashboardOverview />
    </Suspense>
  );
}
