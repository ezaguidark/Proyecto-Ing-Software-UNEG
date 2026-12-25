import { Suspense } from "react";
import { connection } from "next/server";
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

async function ContratosContent() {
  await connection();
  const { supabase, profile } = await requireAuthenticatedProfile();

  const canManageSubsistema1 =
    profile?.rol === "ADMIN_FINANCIERO" || profile?.rol === "EDITOR";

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
    .map((t) => ({
      id_titular: t.id_titular,
      nombre_completo: t.nombre_completo,
    }));

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Subsistema 1
        </p>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          Contratos y Derechos Editoriales
        </h2>
        <p className="text-sm text-slate-600">
          Obras, ediciones (ISBN), titulares de derechos, contratos, escalas
          progresivas, anticipos y derechos subsidiarios.
        </p>
      </header>

      <Subsistema1Workspace
        canManageSubsistema1={canManageSubsistema1}
        userRol={profile?.rol ?? "LOGISTICA"}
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
    </div>
  );
}

export default function ContratosPage() {
  return (
    <Suspense
      fallback={
        <p className="text-sm text-slate-500">
          Cargando Contratos y Derechos...
        </p>
      }
    >
      <ContratosContent />
    </Suspense>
  );
}
