import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AppHeader } from "@/app/_components/app-header";
import { type PaisOption } from "@/app/_components/create-titular-form";
import {
  type AnticipoRow,
  type ContratoParticipanteRow,
  type ContratoRow,
  type DerechoSubsidiarioRow,
  type EdicionRow,
  type EscalaRegaliaRow,
  type ObraRow,
  Subsistema1Workspace,
  type TitularRow,
} from "@/app/_components/subsistema1-workspace";
import { requireAuthenticatedProfile } from "@/utils/supabase/auth";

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
      .select(
        "id_obra, titulo, genero, idioma_original, sinopsis, fecha_registro",
      )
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

  const [
    titularesRes,
    anticiposRes,
    paisesRes,
    participantesRes,
    escalasRes,
    derechosSubsidiariosRes,
  ] = canManageSubsistema1
    ? await Promise.all([
        supabase
          .from("titulares_derechos")
          .select(
            "id_titular, id_pais_residencia, id_agente, nombre_completo, rol_principal, identificacion_fiscal, email, porcentaje_comision_agente, datos_bancarios",
          )
          .order("nombre_completo")
          .returns<TitularRow[]>(),
        supabase
          .from("anticipos_earnout")
          .select(
            "id_anticipo, id_contrato, id_titular, hito_pago, monto_pactado, saldo_pendiente_amortizar, estado",
          )
          .returns<AnticipoRow[]>(),
        supabase
          .from("paises_convenios_fiscales")
          .select(
            "id_pais, codigo_iso, nombre_pais, porcentaje_retencion_estandar",
          )
          .order("nombre_pais")
          .returns<PaisOption[]>(),
        supabase
          .from("contrato_participantes")
          .select(
            "id_participacion, id_contrato, id_titular, rol_en_obra, porcentaje_reparto",
          )
          .returns<ContratoParticipanteRow[]>(),
        supabase
          .from("escalas_regalias")
          .select(
            "id_escala, id_contrato, formato_aplicable, canal_venta, rango_ejemplares, porcentaje_regalia",
          )
          .returns<EscalaRegaliaRow[]>(),
        supabase
          .from("derechos_subsidiarios")
          .select(
            "id_sub_licencia, id_contrato, tipo_derecho, tercero_licenciatario, territorio, idioma_destino, ingreso_bruto, porcentaje_reparto_autor, fecha_cobro",
          )
          .order("fecha_cobro", { ascending: false })
          .returns<DerechoSubsidiarioRow[]>(),
      ])
    : [null, null, null, null, null, null];

  const obras = obrasRes.data ?? [];
  const ediciones = edicionesRes.data ?? [];
  const contratos = contratosRes.data ?? [];
  const titulares = titularesRes?.data ?? [];
  const anticipos = anticiposRes?.data ?? [];
  const paises = paisesRes?.data ?? [];
  const contratoParticipantes = participantesRes?.data ?? [];
  const escalasRegalias = escalasRes?.data ?? [];
  const derechosSubsidiarios = derechosSubsidiariosRes?.data ?? [];
  const agentes = titulares
    .filter((t) => t.rol_principal === "Agente")
    .map((t) => ({ id_titular: t.id_titular, nombre_completo: t.nombre_completo }));

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader
        areaLabel="Panel Operativo Editorial · Subsistema 1"
        nombreMostrar={profile.nombre_mostrar}
        email={user.email ?? ""}
        rol={profile.rol}
      />

      <main className="mx-auto w-full max-w-6xl space-y-8 px-6 py-8">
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

        <Subsistema1Workspace
          canManageSubsistema1={canManageSubsistema1}
          userRol={profile.rol}
          obras={obras}
          ediciones={ediciones}
          contratos={contratos}
          contratoParticipantes={contratoParticipantes}
          escalasRegalias={escalasRegalias}
          titulares={titulares}
          anticipos={anticipos}
          paises={paises}
          agentes={agentes}
          derechosSubsidiarios={derechosSubsidiarios}
          errors={{
            obras: obrasRes.error?.message ?? null,
            ediciones: edicionesRes.error?.message ?? null,
            contratos: contratosRes.error?.message ?? null,
            titulares: titularesRes?.error?.message ?? null,
            anticipos: anticiposRes?.error?.message ?? null,
            derechosSubsidiarios:
              derechosSubsidiariosRes?.error?.message ?? null,
          }}
        />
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