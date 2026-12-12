import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppHeader } from "@/app/_components/app-header";
import { requireAuthenticatedProfile } from "@/utils/supabase/auth";
import { connection } from "next/server";

interface TitularInfo {
  id_titular: string;
  nombre_completo: string;
  rol_principal: string;
  identificacion_fiscal: string;
  email: string;
}

interface ContratoPortalRow {
  id_contrato: string;
  id_obra: string;
  codigo_contrato: string;
  fecha_inicio_vigencia: string;
  fecha_caducidad: string;
  estado: string;
}

interface ObraPortalRow {
  id_obra: string;
  titulo: string;
  idioma_original: string;
}

interface AnticipoPortalRow {
  id_anticipo: string;
  id_contrato: string;
  hito_pago: string;
  monto_pactado: number;
  monto_desembolsado: number;
  saldo_pendiente_amortizar: number;
  estado: string;
}

interface LiquidacionPortalRow {
  id_liquidacion: string;
  id_contrato: string;
  regalias_netas_semestre: number;
  estado_cierre: string;
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(value);
}

async function PortalContent() {
  await connection();
  const { supabase, user, profile } = await requireAuthenticatedProfile();

  if (!profile || !profile.activo) {
    return (
      <div className="min-h-screen flex flex-col">
        <AppHeader
          areaLabel="Portal de Autores y Agentes"
          nombreMostrar={user.email ?? "Usuario"}
          email={user.email ?? ""}
          rol={null}
        />
        <main className="mx-auto w-full max-w-3xl p-6">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 space-y-2">
            <h2 className="font-semibold">
              {profile
                ? "Cuenta desactivada"
                : "Perfil pendiente de configuración"}
            </h2>
            <p>
              {profile
                ? "Tu usuario está marcado como inactivo en perfiles_usuario."
                : "Tu usuario existe en Supabase Auth, pero no tiene fila en perfiles_usuario."}
            </p>
            <p className="font-mono text-xs text-amber-800">
              UID: {user.id}
            </p>
          </div>
        </main>
      </div>
    );
  }

  if (profile.rol !== "TITULAR_DERECHOS") {
    redirect("/dashboard");
  }

  const [titularesRes, contratosRes, obrasRes, anticiposRes, liquidacionesRes] =
    await Promise.all([
      supabase
        .from("titulares_derechos")
        .select(
          "id_titular, nombre_completo, rol_principal, identificacion_fiscal, email",
        )
        .returns<TitularInfo[]>(),
      supabase
        .from("contratos")
        .select(
          "id_contrato, id_obra, codigo_contrato, fecha_inicio_vigencia, fecha_caducidad, estado",
        )
        .order("fecha_inicio_vigencia", { ascending: false })
        .returns<ContratoPortalRow[]>(),
      supabase
        .from("obras")
        .select("id_obra, titulo, idioma_original")
        .returns<ObraPortalRow[]>(),
      supabase
        .from("anticipos_earnout")
        .select(
          "id_anticipo, id_contrato, hito_pago, monto_pactado, monto_desembolsado, saldo_pendiente_amortizar, estado",
        )
        .returns<AnticipoPortalRow[]>(),
      supabase
        .from("liquidaciones_semestrales")
        .select("id_liquidacion, id_contrato, regalias_netas_semestre, estado_cierre")
        .returns<LiquidacionPortalRow[]>(),
    ]);

  const titulares = titularesRes.data ?? [];
  const contratos = contratosRes.data ?? [];
  const obras = obrasRes.data ?? [];
  const anticipos = anticiposRes.data ?? [];
  const liquidaciones = liquidacionesRes.data ?? [];

  const obraTituloById = new Map(obras.map((o) => [o.id_obra, o.titulo]));
  const contratoCodigoById = new Map(
    contratos.map((c) => [c.id_contrato, c.codigo_contrato]),
  );

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader
        areaLabel="Portal de Consulta · Autores y Agentes (Solo lectura)"
        nombreMostrar={profile.nombre_mostrar}
        email={user.email ?? ""}
        rol={profile.rol}
      />

      <main className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
        {!profile.id_titular && (
          <section className="rounded-xl border border-sky-200 bg-sky-50 p-5 text-sm text-sky-900 space-y-2">
            <h2 className="font-semibold">
              Sesión iniciada correctamente (sin titular vinculado)
            </h2>
            <p>
              Tu cuenta tiene rol{" "}
              <span className="font-mono font-semibold">TITULAR_DERECHOS</span>{" "}
              y <span className="font-mono">id_titular = NULL</span>. Por RLS,
              no verás contratos hasta que un administrador vincule tu perfil a
              un registro de <span className="font-mono">titulares_derechos</span>.
            </p>
            <p className="font-mono text-xs text-sky-800">
              UID: {user.id}
            </p>
          </section>
        )}

        {titulares.length > 0 && (
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="mb-3 text-base font-semibold text-slate-900">
              Titular vinculado / representado
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {titulares.map((t) => (
                <div
                  key={t.id_titular}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm"
                >
                  <p className="font-semibold text-slate-900">
                    {t.nombre_completo}
                  </p>
                  <p className="text-xs text-slate-600">
                    {t.rol_principal} · {t.email}
                  </p>
                  <p className="mt-1 font-mono text-xs text-slate-500">
                    ID Fiscal: {t.identificacion_fiscal}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Mis contratos editoriales
          </h2>
          {contratos.length === 0 ? (
            <p className="text-sm text-slate-500">
              No tienes contratos visibles en este momento.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="pb-2 font-medium">Contrato</th>
                    <th className="pb-2 font-medium">Obra</th>
                    <th className="pb-2 font-medium">Vigencia</th>
                    <th className="pb-2 font-medium">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {contratos.map((c) => (
                    <tr key={c.id_contrato}>
                      <td className="py-2.5 font-mono text-xs font-semibold text-slate-900">
                        {c.codigo_contrato}
                      </td>
                      <td className="py-2.5 text-slate-800">
                        {obraTituloById.get(c.id_obra) ?? "Obra"}
                      </td>
                      <td className="py-2.5 text-xs text-slate-600">
                        {c.fecha_inicio_vigencia} → {c.fecha_caducidad}
                      </td>
                      <td className="py-2.5">
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                          {c.estado}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="mb-4 text-base font-semibold text-slate-900">
              Estado de anticipos (Earn-Out)
            </h2>
            {anticipos.length === 0 ? (
              <p className="text-sm text-slate-500">
                Sin anticipos registrados.
              </p>
            ) : (
              <div className="space-y-3">
                {anticipos.map((a) => (
                  <div
                    key={a.id_anticipo}
                    className="rounded-lg border border-slate-200 p-4 text-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-slate-900">
                        {contratoCodigoById.get(a.id_contrato) ?? "Contrato"} ·{" "}
                        {a.hito_pago}
                      </span>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                        {a.estado}
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-600">
                      <p>
                        Pactado:{" "}
                        <span className="font-mono font-medium text-slate-900">
                          {formatMoney(a.monto_pactado)}
                        </span>
                      </p>
                      <p>
                        Por amortizar:{" "}
                        <span className="font-mono font-medium text-slate-900">
                          {formatMoney(a.saldo_pendiente_amortizar)}
                        </span>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="mb-4 text-base font-semibold text-slate-900">
              Liquidaciones semestrales
            </h2>
            {liquidaciones.length === 0 ? (
              <p className="text-sm text-slate-500">
                Aún no hay liquidaciones cerradas para tus contratos.
              </p>
            ) : (
              <div className="space-y-3">
                {liquidaciones.map((l) => (
                  <div
                    key={l.id_liquidacion}
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-4 text-sm"
                  >
                    <div>
                      <p className="font-mono text-xs font-semibold text-slate-900">
                        {contratoCodigoById.get(l.id_contrato) ?? "Contrato"}
                      </p>
                      <p className="text-xs text-slate-500">
                        {l.estado_cierre}
                      </p>
                    </div>
                    <p className="font-mono font-semibold text-slate-900">
                      {formatMoney(l.regalias_netas_semestre)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

export default function PortalPage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center p-6 text-sm text-slate-500">
          Cargando portal de titulares...
        </main>
      }
    >
      <PortalContent />
    </Suspense>
  );
}
