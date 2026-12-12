import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppHeader } from "@/app/_components/app-header";
import { CreateObraForm } from "@/app/_components/create-obra-form";
import { CreateTitularForm, PaisOption } from "@/app/_components/create-titular-form";
import { CreateEdicionForm } from "@/app/_components/create-edicion-form";
import { requireAuthenticatedProfile } from "@/utils/supabase/auth";
import { connection } from "next/server";

interface ObraRow {
  id_obra: string;
  titulo: string;
  genero: string | null;
  idioma_original: string;
  fecha_registro: string;
}

interface EdicionRow {
  id_edicion: string;
  id_obra: string;
  isbn: string;
  formato: string;
  precio_venta_publico: number;
  stock_actual_almacen: number;
  estado_catalogo: string;
}

interface ContratoRow {
  id_contrato: string;
  id_obra: string;
  codigo_contrato: string;
  fecha_inicio_vigencia: string;
  fecha_caducidad: string;
  stock_minimo_contractual: number;
  porcentaje_reserva_devolucion: number;
  estado: string;
}

interface TitularRow {
  id_titular: string;
  nombre_completo: string;
  rol_principal: string;
  identificacion_fiscal: string;
  email: string;
}

interface AnticipoRow {
  id_anticipo: string;
  id_contrato: string;
  id_titular: string;
  hito_pago: string;
  monto_pactado: number;
  saldo_pendiente_amortizar: number;
  estado: string;
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(value);
}

async function DashboardContent() {
  await connection();
  const { supabase, user, profile } = await requireAuthenticatedProfile();

  if (!profile || !profile.activo) {
    return (
      <div className="min-h-screen flex flex-col">
        <AppHeader
          areaLabel="Panel Operativo Editorial"
          nombreMostrar={user.email ?? "Usuario"}
          email={user.email ?? ""}
          rol={null}
        />
        <main className="mx-auto w-full max-w-3xl p-6">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
            <h2 className="font-semibold">Perfil no disponible o inactivo</h2>
            <p className="mt-1">
              Tu sesión está autenticada, pero no existe un perfil activo en{" "}
              <code className="font-mono">perfiles_usuario</code>.
            </p>
          </div>
        </main>
      </div>
    );
  }

  if (profile.rol === "TITULAR_DERECHOS") {
    redirect("/portal");
  }

  const canManageSubsistema1 =
    profile.rol === "ADMIN_FINANCIERO" || profile.rol === "EDITOR";

  const [obrasRes, edicionesRes, contratosRes] = await Promise.all([
    supabase
      .from("obras")
      .select("id_obra, titulo, genero, idioma_original, fecha_registro")
      .order("fecha_registro", { ascending: false })
      .returns<ObraRow[]>(),
    supabase
      .from("ediciones")
      .select(
        "id_edicion, id_obra, isbn, formato, precio_venta_publico, stock_actual_almacen, estado_catalogo",
      )
      .order("isbn")
      .returns<EdicionRow[]>(),
    supabase
      .from("contratos")
      .select(
        "id_contrato, id_obra, codigo_contrato, fecha_inicio_vigencia, fecha_caducidad, stock_minimo_contractual, porcentaje_reserva_devolucion, estado",
      )
      .order("fecha_inicio_vigencia", { ascending: false })
      .returns<ContratoRow[]>(),
  ]);

  const titularesRes = canManageSubsistema1
    ? await supabase
        .from("titulares_derechos")
        .select(
          "id_titular, nombre_completo, rol_principal, identificacion_fiscal, email",
        )
        .order("nombre_completo")
        .returns<TitularRow[]>()
    : null;

  const anticiposRes = canManageSubsistema1
    ? await supabase
        .from("anticipos_earnout")
        .select(
          "id_anticipo, id_contrato, id_titular, hito_pago, monto_pactado, saldo_pendiente_amortizar, estado",
        )
        .returns<AnticipoRow[]>()
    : null;

  const obras = obrasRes.data ?? [];
  const ediciones = edicionesRes.data ?? [];
  const contratos = contratosRes.data ?? [];
  const titulares = titularesRes?.data ?? [];
  const anticipos = anticiposRes?.data ?? [];

  const paisesRes = canManageSubsistema1  // Consulta de los paises, se hace la consulta aqui mismo
    ? await supabase
        .from("paises_convenios_fiscales")
        .select("id_pais, codigo_iso, nombre_pais, porcentaje_retencion_estandar")
        .order("nombre_pais")
        .returns<PaisOption[]>()
    : null;

  const paises = paisesRes?.data ?? [];
  const agentes = titulares.filter((t) => t.rol_principal === "Agente");

  const obraTituloById = new Map(obras.map((o) => [o.id_obra, o.titulo]));
  const titularNombreById = new Map(
    titulares.map((t) => [t.id_titular, t.nombre_completo]),
  );
  const contratoCodigoById = new Map(
    contratos.map((c) => [c.id_contrato, c.codigo_contrato]),
  );

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader
        areaLabel="Panel Operativo Editorial · Subsistema 1"
        nombreMostrar={profile.nombre_mostrar}
        email={user.email ?? ""}
        rol={profile.rol}
      />

      <main className="mx-auto w-full max-w-6xl space-y-8 px-6 py-8">
        {/* Resumen rápido */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">
              Obras en catálogo
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {obras.length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">
              Ediciones (ISBN)
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {ediciones.length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">
              Contratos editoriales
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {contratos.length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">
              Titulares de derechos
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {canManageSubsistema1 ? titulares.length : "Restringido (RLS)"}
            </p>
          </div>
        </section>

        {/* Alta rápida de obra (solo ADMIN_FINANCIERO / EDITOR) */}
        {canManageSubsistema1 ? (
          <div className="space-y-6">
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-slate-900">
                  1. Registrar nueva obra
                </h2>
                <p className="text-xs text-slate-500">
                  Crea la propiedad intelectual base antes de asociar formatos o contratos.
                </p>
              </div>
              <CreateObraForm />
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-slate-900">
                  2. Registrar edición comercial (ISBN)
                </h2>
                <p className="text-xs text-slate-500">
                  Asocia formatos físicos o digitales con precio de venta y stock inicial.
                </p>
              </div>
              <CreateEdicionForm obras={obras} />
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-slate-900">
                  3. Registrar titular de derechos o agente literario
                </h2>
                <p className="text-xs text-slate-500">
                  Configura autores, coautores, ilustradores o representantes con su país fiscal.
                </p>
              </div>
              <CreateTitularForm paises={paises} agentes={agentes} />
            </section>
          </div>
        ) : (
          <section className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            Has iniciado sesión con rol{" "}
            <span className="font-mono font-semibold">{profile.rol}</span>. Por
            seguridad (RLS), puedes consultar catálogo y contratos vigentes para
            operación logística, pero no tienes acceso a titulares, datos
            fiscales, anticipos ni edición de obras.
          </section>
        )}

        {/* Obras y Ediciones */}
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="mb-4 text-base font-semibold text-slate-900">
              Obras registradas
            </h2>
            {obrasRes.error ? (
              <p className="text-sm text-rose-600">{obrasRes.error.message}</p>
            ) : obras.length === 0 ? (
              <p className="text-sm text-slate-500">
                No hay obras registradas.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="pb-2 font-medium">Título</th>
                      <th className="pb-2 font-medium">Género</th>
                      <th className="pb-2 font-medium">Idioma</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {obras.map((obra) => (
                      <tr key={obra.id_obra}>
                        <td className="py-2.5 font-medium text-slate-900">
                          {obra.titulo}
                        </td>
                        <td className="py-2.5 text-slate-600">
                          {obra.genero ?? "—"}
                        </td>
                        <td className="py-2.5 text-slate-600">
                          {obra.idioma_original}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="mb-4 text-base font-semibold text-slate-900">
              Ediciones e ISBN
            </h2>
            {edicionesRes.error ? (
              <p className="text-sm text-rose-600">
                {edicionesRes.error.message}
              </p>
            ) : ediciones.length === 0 ? (
              <p className="text-sm text-slate-500">
                No hay ediciones registradas.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="pb-2 font-medium">ISBN / Obra</th>
                      <th className="pb-2 font-medium">Formato</th>
                      <th className="pb-2 font-medium">Stock</th>
                      <th className="pb-2 font-medium">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ediciones.map((ed) => (
                      <tr key={ed.id_edicion}>
                        <td className="py-2.5">
                          <p className="font-mono text-xs font-medium text-slate-900">
                            {ed.isbn}
                          </p>
                          <p className="text-xs text-slate-500">
                            {obraTituloById.get(ed.id_obra) ?? "Obra"}
                          </p>
                        </td>
                        <td className="py-2.5 text-slate-600">{ed.formato}</td>
                        <td className="py-2.5 font-mono text-slate-900">
                          {ed.stock_actual_almacen}
                        </td>
                        <td className="py-2.5">
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                            {ed.estado_catalogo}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* Contratos */}
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Contratos editoriales
          </h2>
          {contratosRes.error ? (
            <p className="text-sm text-rose-600">
              {contratosRes.error.message}
            </p>
          ) : contratos.length === 0 ? (
            <p className="text-sm text-slate-500">
              No hay contratos registrados.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="pb-2 font-medium">Código</th>
                    <th className="pb-2 font-medium">Obra</th>
                    <th className="pb-2 font-medium">Vigencia</th>
                    <th className="pb-2 font-medium">Stock mín.</th>
                    <th className="pb-2 font-medium">Reserva dev.</th>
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
                      <td className="py-2.5 font-mono text-slate-700">
                        {c.stock_minimo_contractual}
                      </td>
                      <td className="py-2.5 font-mono text-slate-700">
                        {c.porcentaje_reserva_devolucion}%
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

        {/* Titulares y Anticipos (solo ADMIN_FINANCIERO y EDITOR) */}
        {canManageSubsistema1 && (
          <section className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="mb-4 text-base font-semibold text-slate-900">
                Titulares de derechos
              </h2>
              {titularesRes?.error ? (
                <p className="text-sm text-rose-600">
                  {titularesRes.error.message}
                </p>
              ) : titulares.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No hay titulares registrados.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500">
                        <th className="pb-2 font-medium">Nombre</th>
                        <th className="pb-2 font-medium">Rol</th>
                        <th className="pb-2 font-medium">ID Fiscal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {titulares.map((t) => (
                        <tr key={t.id_titular}>
                          <td className="py-2.5">
                            <p className="font-medium text-slate-900">
                              {t.nombre_completo}
                            </p>
                            <p className="text-xs text-slate-500">{t.email}</p>
                          </td>
                          <td className="py-2.5 text-slate-600">
                            {t.rol_principal}
                          </td>
                          <td className="py-2.5 font-mono text-xs text-slate-700">
                            {t.identificacion_fiscal}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="mb-4 text-base font-semibold text-slate-900">
                Anticipos (Earn-Out)
              </h2>
              {anticiposRes?.error ? (
                <p className="text-sm text-rose-600">
                  {anticiposRes.error.message}
                </p>
              ) : anticipos.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No hay anticipos registrados.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500">
                        <th className="pb-2 font-medium">Contrato / Titular</th>
                        <th className="pb-2 font-medium">Hito</th>
                        <th className="pb-2 font-medium">Pendiente</th>
                        <th className="pb-2 font-medium">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {anticipos.map((a) => (
                        <tr key={a.id_anticipo}>
                          <td className="py-2.5">
                            <p className="font-mono text-xs font-medium text-slate-900">
                              {contratoCodigoById.get(a.id_contrato) ??
                                "Contrato"}
                            </p>
                            <p className="text-xs text-slate-500">
                              {titularNombreById.get(a.id_titular) ?? "Titular"}
                            </p>
                          </td>
                          <td className="py-2.5 text-slate-600">
                            {a.hito_pago}
                          </td>
                          <td className="py-2.5 font-mono text-slate-900">
                            {formatMoney(a.saldo_pendiente_amortizar)}
                          </td>
                          <td className="py-2.5">
                            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                              {a.estado}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center p-6 text-sm text-slate-500">
          Cargando panel operativo...
        </main>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
