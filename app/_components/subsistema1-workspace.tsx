"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { CreateContratoForm } from "@/app/_components/create-contrato-form";
import {
  CreateEdicionForm,
  type EdicionEditable,
} from "@/app/_components/create-edicion-form";
import {
  CreateObraForm,
  type ObraEditable,
} from "@/app/_components/create-obra-form";
import {
  type AgenteOption,
  CreateTitularForm,
  type PaisOption,
  type TitularEditable,
} from "@/app/_components/create-titular-form";
import { CreateDerechoSubsidiarioForm } from "@/app/_components/create-derecho-subsidiario-form";

export interface ObraRow extends ObraEditable {
  fecha_registro: string;
}

export type EdicionRow = EdicionEditable;

export interface ContratoRow {
  id_contrato: string;
  id_obra: string;
  codigo_contrato: string;
  fecha_inicio_vigencia: string;
  fecha_caducidad: string;
  stock_minimo_contractual: number;
  porcentaje_reserva_devolucion: number;
  estado: string;
}

export type TitularRow = TitularEditable;

export interface AnticipoRow {
  id_anticipo: string;
  id_contrato: string;
  id_titular: string;
  hito_pago: string;
  monto_pactado: number;
  saldo_pendiente_amortizar: number;
  estado: string;
}

export interface ContratoParticipanteRow {
  id_participacion: string;
  id_contrato: string;
  id_titular: string;
  rol_en_obra: string;
  porcentaje_reparto: number;
}

export interface EscalaRegaliaRow {
  id_escala: string;
  id_contrato: string;
  formato_aplicable: string;
  canal_venta: string;
  rango_ejemplares: string;
  porcentaje_regalia: number;
}

export interface DerechoSubsidiarioRow {
  id_sub_licencia: string;
  id_contrato: string;
  tipo_derecho: string;
  tercero_licenciatario: string;
  territorio: string;
  idioma_destino: string | null;
  ingreso_bruto: number;
  porcentaje_reparto_autor: number;
  fecha_cobro: string;
}

interface Subsistema1WorkspaceProps {
  canManageSubsistema1: boolean;
  userRol: string;
  obras: ObraRow[];
  ediciones: EdicionRow[];
  contratos: ContratoRow[];
  contratoParticipantes: ContratoParticipanteRow[];
  escalasRegalias: EscalaRegaliaRow[];
  titulares: TitularRow[];
  anticipos: AnticipoRow[];
  paises: PaisOption[];
  agentes: AgenteOption[];
  derechosSubsidiarios: DerechoSubsidiarioRow[];
  errors: {
    obras: string | null;
    ediciones: string | null;
    contratos: string | null;
    titulares: string | null;
    anticipos: string | null;
    derechosSubsidiarios: string | null;
  };
}

type WorkspaceTab = "consultar" | "gestion";

function formatMoney(value: number) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(value);
}

function normalizeText(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function Subsistema1Workspace({
  canManageSubsistema1,
  userRol,
  obras,
  ediciones,
  contratos,
  contratoParticipantes,
  escalasRegalias,
  titulares,
  anticipos,
  paises,
  agentes,
  derechosSubsidiarios,
  errors,
}: Subsistema1WorkspaceProps) {
  // Pestaña activa
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("consultar");

  // Estados de edición
  const [editingObra, setEditingObra] = useState<ObraRow | null>(null);
  const [editingEdicion, setEditingEdicion] = useState<EdicionRow | null>(null);
  const [editingTitular, setEditingTitular] = useState<TitularRow | null>(null);

  const [obraBanner, setObraBanner] = useState<string | null>(null);
  const [edicionBanner, setEdicionBanner] = useState<string | null>(null);
  const [titularBanner, setTitularBanner] = useState<string | null>(null);

  // Refs para desplazamiento suave en pestaña de gestión
  const obraSectionRef = useRef<HTMLElement>(null);
  const edicionSectionRef = useRef<HTMLElement>(null);
  const titularSectionRef = useRef<HTMLElement>(null);
  const contratoSectionRef = useRef<HTMLElement>(null);
  const derechoSectionRef = useRef<HTMLElement>(null);

  // Estados de filtros rápidos por tabla
  const [obraSearch, setObraSearch] = useState("");
  const [obraIdiomaFilter, setObraIdiomaFilter] = useState("ALL");

  const [edicionSearch, setEdicionSearch] = useState("");
  const [edicionFormatoFilter, setEdicionFormatoFilter] = useState("ALL");
  const [edicionEstadoFilter, setEdicionEstadoFilter] = useState("ALL");

  const [contratoSearch, setContratoSearch] = useState("");
  const [contratoEstadoFilter, setContratoEstadoFilter] = useState("ALL");

  const [titularSearch, setTitularSearch] = useState("");
  const [titularRolFilter, setTitularRolFilter] = useState("ALL");

  const [anticipoSearch, setAnticipoSearch] = useState("");
  const [anticipoEstadoFilter, setAnticipoEstadoFilter] = useState("ALL");
  const [anticipoSoloPendiente, setAnticipoSoloPendiente] = useState(false);

  const [derechoSearch, setDerechoSearch] = useState("");
  const [derechoTipoFilter, setDerechoTipoFilter] = useState("ALL");

  // Mapas auxiliares de búsqueda O(1)
  const obraTituloById = useMemo(
    () => new Map(obras.map((o) => [o.id_obra, o.titulo])),
    [obras],
  );
  const titularNombreById = useMemo(
    () => new Map(titulares.map((t) => [t.id_titular, t.nombre_completo])),
    [titulares],
  );
  const contratoCodigoById = useMemo(
    () => new Map(contratos.map((c) => [c.id_contrato, c.codigo_contrato])),
    [contratos],
  );

  const titularesParticipables = useMemo(
    () =>
      titulares
        .filter((t) => t.rol_principal !== "Agente")
        .map((t) => ({
          id_titular: t.id_titular,
          nombre_completo: t.nombre_completo,
          rol_principal: t.rol_principal,
        })),
    [titulares],
  );

  const participantesPorContrato = useMemo(() => {
    const map = new Map<string, ContratoParticipanteRow[]>();
    for (const cp of contratoParticipantes) {
      const list = map.get(cp.id_contrato) ?? [];
      list.push(cp);
      map.set(cp.id_contrato, list);
    }
    return map;
  }, [contratoParticipantes]);

  const escalasPorContrato = useMemo(() => {
    const map = new Map<string, EscalaRegaliaRow[]>();
    for (const esc of escalasRegalias) {
      const list = map.get(esc.id_contrato) ?? [];
      list.push(esc);
      map.set(esc.id_contrato, list);
    }
    return map;
  }, [escalasRegalias]);

  // Opciones dinámicas para selectores de filtro
  const idiomasDisponibles = useMemo(
    () => Array.from(new Set(obras.map((o) => o.idioma_original))).sort(),
    [obras],
  );
  const formatosDisponibles = useMemo(
    () => Array.from(new Set(ediciones.map((e) => e.formato))).sort(),
    [ediciones],
  );
  const estadosCatalogoDisponibles = useMemo(
    () => Array.from(new Set(ediciones.map((e) => e.estado_catalogo))).sort(),
    [ediciones],
  );
  const estadosContratoDisponibles = useMemo(
    () => Array.from(new Set(contratos.map((c) => c.estado))),
    [contratos],
  );
  const rolesTitularDisponibles = useMemo(
    () => Array.from(new Set(titulares.map((t) => t.rol_principal))).sort(),
    [titulares],
  );
  const estadosAnticipoDisponibles = useMemo(
    () => Array.from(new Set(anticipos.map((a) => a.estado))).sort(),
    [anticipos],
  );
  const tiposDerechoDisponibles = useMemo(
    () =>
      Array.from(new Set(derechosSubsidiarios.map((d) => d.tipo_derecho))).sort(),
    [derechosSubsidiarios],
  );

  // Listas filtradas
  const filteredObras = useMemo(() => {
    const q = normalizeText(obraSearch);
    return obras.filter((obra) => {
      if (obraIdiomaFilter !== "ALL" && obra.idioma_original !== obraIdiomaFilter) {
        return false;
      }
      if (!q) return true;
      return (
        normalizeText(obra.titulo).includes(q) ||
        normalizeText(obra.genero).includes(q) ||
        normalizeText(obra.idioma_original).includes(q)
      );
    });
  }, [obras, obraSearch, obraIdiomaFilter]);

  const filteredEdiciones = useMemo(() => {
    const q = normalizeText(edicionSearch);
    return ediciones.filter((ed) => {
      if (edicionFormatoFilter !== "ALL" && ed.formato !== edicionFormatoFilter) {
        return false;
      }
      if (
        edicionEstadoFilter !== "ALL" &&
        ed.estado_catalogo !== edicionEstadoFilter
      ) {
        return false;
      }
      if (!q) return true;
      const tituloObra = obraTituloById.get(ed.id_obra) ?? "";
      return (
        normalizeText(ed.isbn).includes(q) ||
        normalizeText(tituloObra).includes(q)
      );
    });
  }, [
    ediciones,
    edicionSearch,
    edicionFormatoFilter,
    edicionEstadoFilter,
    obraTituloById,
  ]);

  const filteredContratos = useMemo(() => {
    const q = normalizeText(contratoSearch);
    return contratos.filter((c) => {
      if (contratoEstadoFilter !== "ALL" && c.estado !== contratoEstadoFilter) {
        return false;
      }
      if (!q) return true;
      const tituloObra = obraTituloById.get(c.id_obra) ?? "";
      const cps = participantesPorContrato.get(c.id_contrato) ?? [];
      const nombresTitulares = cps
        .map((cp) => titularNombreById.get(cp.id_titular) ?? "")
        .join(" ");
      return (
        normalizeText(c.codigo_contrato).includes(q) ||
        normalizeText(tituloObra).includes(q) ||
        normalizeText(nombresTitulares).includes(q)
      );
    });
  }, [
    contratos,
    contratoSearch,
    contratoEstadoFilter,
    obraTituloById,
    participantesPorContrato,
    titularNombreById,
  ]);

  const filteredTitulares = useMemo(() => {
    const q = normalizeText(titularSearch);
    return titulares.filter((t) => {
      if (titularRolFilter !== "ALL" && t.rol_principal !== titularRolFilter) {
        return false;
      }
      if (!q) return true;
      return (
        normalizeText(t.nombre_completo).includes(q) ||
        normalizeText(t.email).includes(q) ||
        normalizeText(t.identificacion_fiscal).includes(q)
      );
    });
  }, [titulares, titularSearch, titularRolFilter]);

  const filteredAnticipos = useMemo(() => {
    const q = normalizeText(anticipoSearch);
    return anticipos.filter((a) => {
      if (anticipoEstadoFilter !== "ALL" && a.estado !== anticipoEstadoFilter) {
        return false;
      }
      if (anticipoSoloPendiente && a.saldo_pendiente_amortizar <= 0) {
        return false;
      }
      if (!q) return true;
      const codigo = contratoCodigoById.get(a.id_contrato) ?? "";
      const titular = titularNombreById.get(a.id_titular) ?? "";
      return (
        normalizeText(codigo).includes(q) ||
        normalizeText(titular).includes(q) ||
        normalizeText(a.hito_pago).includes(q)
      );
    });
  }, [
    anticipos,
    anticipoSearch,
    anticipoEstadoFilter,
    anticipoSoloPendiente,
    contratoCodigoById,
    titularNombreById,
  ]);

  const filteredDerechos = useMemo(() => {
    const q = normalizeText(derechoSearch);
    return derechosSubsidiarios.filter((ds) => {
      if (derechoTipoFilter !== "ALL" && ds.tipo_derecho !== derechoTipoFilter) {
        return false;
      }
      if (!q) return true;
      const codigo = contratoCodigoById.get(ds.id_contrato) ?? "";
      return (
        normalizeText(codigo).includes(q) ||
        normalizeText(ds.tercero_licenciatario).includes(q) ||
        normalizeText(ds.territorio).includes(q) ||
        normalizeText(ds.idioma_destino).includes(q)
      );
    });
  }, [
    derechosSubsidiarios,
    derechoSearch,
    derechoTipoFilter,
    contratoCodigoById,
  ]);

  // Navegación hacia formularios de edición
  const scrollToRef = (ref: React.RefObject<HTMLElement | null>) => {
    requestAnimationFrame(() => {
      setTimeout(() => {
        ref.current?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }, 40);
    });
  };

  const startEditObra = (obra: ObraRow) => {
    setObraBanner(null);
    setEditingObra(obra);
    setActiveTab("gestion");
    scrollToRef(obraSectionRef);
  };

  const startEditEdicion = (edicion: EdicionRow) => {
    setEdicionBanner(null);
    setEditingEdicion(edicion);
    setActiveTab("gestion");
    scrollToRef(edicionSectionRef);
  };

  const startEditTitular = (titular: TitularRow) => {
    setTitularBanner(null);
    setEditingTitular(titular);
    setActiveTab("gestion");
    scrollToRef(titularSectionRef);
  };

  const handleObraUpdated = useCallback((message: string) => {
    setEditingObra(null);
    setObraBanner(message);
  }, []);

  const handleEdicionUpdated = useCallback((message: string) => {
    setEditingEdicion(null);
    setEdicionBanner(message);
  }, []);

  const handleTitularUpdated = useCallback((message: string) => {
    setEditingTitular(null);
    setTitularBanner(message);
  }, []);

  const contratosVigentes = useMemo(
    () =>
      contratos
        .filter((c) => c.estado === "Vigente" || c.estado === "Por vencer")
        .map((c) => ({
          id_contrato: c.id_contrato,
          codigo_contrato: c.codigo_contrato,
          titulo_obra: obraTituloById.get(c.id_obra) ?? "Obra",
          estado: c.estado,
        })),
    [contratos, obraTituloById],
  );

  const hasActiveEdits = Boolean(editingObra || editingEdicion || editingTitular);

  return (
    <div className="space-y-6">
      {/* Barra superior de pestañas o aviso RLS */}
      {canManageSubsistema1 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-2">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "consultar"}
              onClick={() => setActiveTab("consultar")}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                activeTab === "consultar"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <span>Consultar registros</span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${
                  activeTab === "consultar"
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {obras.length + ediciones.length + contratos.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "gestion"}
              onClick={() => setActiveTab("gestion")}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                activeTab === "gestion"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <span>Registrar y Editar</span>
              {hasActiveEdits && (
                <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                  Editando
                </span>
              )}
            </button>
          </div>

          <p className="px-2 text-xs text-slate-500">
            {activeTab === "consultar"
              ? "Filtra y audita el catálogo, contratos activos y sub-licencias."
              : "Alta de propiedades intelectuales, ediciones, titulares y cláusulas."}
          </p>
        </div>
      ) : (
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Has iniciado sesión con rol{" "}
          <span className="font-mono font-semibold">{userRol}</span>. Por
          seguridad (RLS), puedes consultar catálogo y contratos vigentes para
          operación logística, pero no tienes acceso a titulares, datos
          fiscales, anticipos ni edición de obras.
        </section>
      )}

      {/* =====================================================================
          PESTAÑA 1: CONSULTAR REGISTROS (TABLAS CON FILTROS RÁPIDOS)
      ====================================================================== */}
      {(!canManageSubsistema1 || activeTab === "consultar") && (
        <div className="space-y-6">
          {/* Fila 1: Obras y Ediciones */}
          <section className="grid gap-6 lg:grid-cols-2">
            {/* Tabla Obras */}
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  Obras registradas
                </h2>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs text-slate-600">
                  {filteredObras.length} de {obras.length}
                </span>
              </div>

              {/* Filtros rápidos Obras */}
              {obras.length > 0 && (
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <input
                    type="search"
                    value={obraSearch}
                    onChange={(e) => setObraSearch(e.target.value)}
                    placeholder="Buscar título o género..."
                    className="min-w-[180px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                  />
                  <select
                    value={obraIdiomaFilter}
                    onChange={(e) => setObraIdiomaFilter(e.target.value)}
                    aria-label="Filtrar obras por idioma"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
                  >
                    <option value="ALL">Todos los idiomas</option>
                    {idiomasDisponibles.map((idioma) => (
                      <option key={idioma} value={idioma}>
                        {idioma}
                      </option>
                    ))}
                  </select>
                  {(obraSearch || obraIdiomaFilter !== "ALL") && (
                    <button
                      type="button"
                      onClick={() => {
                        setObraSearch("");
                        setObraIdiomaFilter("ALL");
                      }}
                      className="rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                    >
                      Limpiar
                    </button>
                  )}
                </div>
              )}

              {errors.obras ? (
                <p className="text-sm text-rose-600">{errors.obras}</p>
              ) : obras.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No hay obras registradas.
                </p>
              ) : filteredObras.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
                  Ninguna obra coincide con los filtros aplicados.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500">
                        <th className="pb-2 font-medium">Título</th>
                        <th className="pb-2 font-medium">Género</th>
                        <th className="pb-2 font-medium">Idioma</th>
                        {canManageSubsistema1 && (
                          <th className="pb-2 text-right font-medium">
                            Acción
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredObras.map((obra) => {
                        const isSelected =
                          editingObra?.id_obra === obra.id_obra;
                        return (
                          <tr
                            key={obra.id_obra}
                            className={
                              isSelected ? "bg-amber-50/70" : undefined
                            }
                          >
                            <td className="py-2.5 font-medium text-slate-900">
                              {obra.titulo}
                            </td>
                            <td className="py-2.5 text-slate-600">
                              {obra.genero ?? "—"}
                            </td>
                            <td className="py-2.5 text-slate-600">
                              {obra.idioma_original}
                            </td>
                            {canManageSubsistema1 && (
                              <td className="py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => startEditObra(obra)}
                                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                                >
                                  {isSelected ? "Editando" : "Editar"}
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Tabla Ediciones */}
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  Ediciones e ISBN
                </h2>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs text-slate-600">
                  {filteredEdiciones.length} de {ediciones.length}
                </span>
              </div>

              {/* Filtros rápidos Ediciones */}
              {ediciones.length > 0 && (
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <input
                    type="search"
                    value={edicionSearch}
                    onChange={(e) => setEdicionSearch(e.target.value)}
                    placeholder="Buscar ISBN u obra..."
                    className="min-w-[160px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                  />
                  <select
                    value={edicionFormatoFilter}
                    onChange={(e) => setEdicionFormatoFilter(e.target.value)}
                    aria-label="Filtrar ediciones por formato"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
                  >
                    <option value="ALL">Todos los formatos</option>
                    {formatosDisponibles.map((fmt) => (
                      <option key={fmt} value={fmt}>
                        {fmt}
                      </option>
                    ))}
                  </select>
                  <select
                    value={edicionEstadoFilter}
                    onChange={(e) => setEdicionEstadoFilter(e.target.value)}
                    aria-label="Filtrar ediciones por estado"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
                  >
                    <option value="ALL">Todos los estados</option>
                    {estadosCatalogoDisponibles.map((est) => (
                      <option key={est} value={est}>
                        {est}
                      </option>
                    ))}
                  </select>
                  {(edicionSearch ||
                    edicionFormatoFilter !== "ALL" ||
                    edicionEstadoFilter !== "ALL") && (
                    <button
                      type="button"
                      onClick={() => {
                        setEdicionSearch("");
                        setEdicionFormatoFilter("ALL");
                        setEdicionEstadoFilter("ALL");
                      }}
                      className="rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                    >
                      Limpiar
                    </button>
                  )}
                </div>
              )}

              {errors.ediciones ? (
                <p className="text-sm text-rose-600">{errors.ediciones}</p>
              ) : ediciones.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No hay ediciones registradas.
                </p>
              ) : filteredEdiciones.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
                  Ninguna edición coincide con los filtros aplicados.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500">
                        <th className="pb-2 font-medium">ISBN / Obra</th>
                        <th className="pb-2 font-medium">Formato / PVP</th>
                        <th className="pb-2 font-medium">Stock</th>
                        <th className="pb-2 font-medium">Estado</th>
                        {canManageSubsistema1 && (
                          <th className="pb-2 text-right font-medium">
                            Acción
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredEdiciones.map((ed) => {
                        const isSelected =
                          editingEdicion?.id_edicion === ed.id_edicion;
                        return (
                          <tr
                            key={ed.id_edicion}
                            className={
                              isSelected ? "bg-amber-50/70" : undefined
                            }
                          >
                            <td className="py-2.5">
                              <p className="font-mono text-xs font-medium text-slate-900">
                                {ed.isbn}
                              </p>
                              <p className="text-xs text-slate-500">
                                {obraTituloById.get(ed.id_obra) ?? "Obra"}
                              </p>
                            </td>
                            <td className="py-2.5">
                              <p className="text-slate-700">{ed.formato}</p>
                              <p className="font-mono text-xs text-slate-500">
                                {formatMoney(ed.precio_venta_publico)}
                              </p>
                            </td>
                            <td className="py-2.5 font-mono text-slate-900">
                              {ed.stock_actual_almacen}
                            </td>
                            <td className="py-2.5">
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                                {ed.estado_catalogo}
                              </span>
                            </td>
                            {canManageSubsistema1 && (
                              <td className="py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => startEditEdicion(ed)}
                                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                                >
                                  {isSelected ? "Editando" : "Editar"}
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          {/* Fila 2: Contratos editoriales */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Contratos editoriales
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs text-slate-600">
                {filteredContratos.length} de {contratos.length}
              </span>
            </div>

            {/* Filtros rápidos Contratos */}
            {contratos.length > 0 && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <input
                  type="search"
                  value={contratoSearch}
                  onChange={(e) => setContratoSearch(e.target.value)}
                  placeholder={
                    canManageSubsistema1
                      ? "Buscar código, obra o titular..."
                      : "Buscar código u obra..."
                  }
                  className="w-full max-w-xs rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setContratoEstadoFilter("ALL")}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${
                      contratoEstadoFilter === "ALL"
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    Todos
                  </button>
                  {estadosContratoDisponibles.map((estado) => (
                    <button
                      key={estado}
                      type="button"
                      onClick={() => setContratoEstadoFilter(estado)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${
                        contratoEstadoFilter === estado
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {estado}
                    </button>
                  ))}
                  {contratoSearch && (
                    <button
                      type="button"
                      onClick={() => setContratoSearch("")}
                      className="ml-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                    >
                      Limpiar texto
                    </button>
                  )}
                </div>
              </div>
            )}

            {errors.contratos ? (
              <p className="text-sm text-rose-600">{errors.contratos}</p>
            ) : contratos.length === 0 ? (
              <p className="text-sm text-slate-500">
                No hay contratos registrados.
              </p>
            ) : filteredContratos.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
                Ningún contrato coincide con los filtros aplicados.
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
                      {canManageSubsistema1 && (
                        <>
                          <th className="pb-2 font-medium">Participantes</th>
                          <th className="pb-2 font-medium">Escalas</th>
                        </>
                      )}
                      <th className="pb-2 font-medium">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredContratos.map((c) => {
                      const cps =
                        participantesPorContrato.get(c.id_contrato) ?? [];
                      const escs = escalasPorContrato.get(c.id_contrato) ?? [];
                      return (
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
                          {canManageSubsistema1 && (
                            <>
                              <td className="py-2.5 text-xs text-slate-600">
                                {cps.length === 0 ? (
                                  "—"
                                ) : (
                                  <div className="space-y-0.5">
                                    {cps.map((cp) => (
                                      <p key={cp.id_participacion}>
                                        {titularNombreById.get(cp.id_titular) ??
                                          "Titular"}{" "}
                                        <span className="font-mono text-slate-500">
                                          ({cp.porcentaje_reparto}%)
                                        </span>
                                      </p>
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 text-xs text-slate-600">
                                {escs.length === 0 ? (
                                  "—"
                                ) : (
                                  <div className="space-y-0.5">
                                    {escs.map((esc) => (
                                      <p
                                        key={esc.id_escala}
                                        className="font-mono"
                                      >
                                        {esc.formato_aplicable} ·{" "}
                                        {esc.rango_ejemplares} →{" "}
                                        {esc.porcentaje_regalia}%
                                      </p>
                                    ))}
                                  </div>
                                )}
                              </td>
                            </>
                          )}
                          <td className="py-2.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                c.estado === "Vigente"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : c.estado === "Por vencer"
                                    ? "bg-amber-50 text-amber-700"
                                    : "bg-rose-50 text-rose-700"
                              }`}
                            >
                              {c.estado}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Filas 3 y 4: Titulares, Anticipos y Derechos Subsidiarios */}
          {canManageSubsistema1 && (
            <>
              <section className="grid gap-6 lg:grid-cols-2">
                {/* Tabla Titulares */}
                <div className="rounded-xl border border-slate-200 bg-white p-6">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-slate-900">
                      Titulares de derechos
                    </h2>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs text-slate-600">
                      {filteredTitulares.length} de {titulares.length}
                    </span>
                  </div>

                  {/* Filtros rápidos Titulares */}
                  {titulares.length > 0 && (
                    <div className="mb-4 flex flex-wrap items-center gap-2">
                      <input
                        type="search"
                        value={titularSearch}
                        onChange={(e) => setTitularSearch(e.target.value)}
                        placeholder="Buscar nombre, correo o ID fiscal..."
                        className="min-w-[180px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                      />
                      <select
                        value={titularRolFilter}
                        onChange={(e) => setTitularRolFilter(e.target.value)}
                        aria-label="Filtrar titulares por rol"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
                      >
                        <option value="ALL">Todos los roles</option>
                        {rolesTitularDisponibles.map((rol) => (
                          <option key={rol} value={rol}>
                            {rol}
                          </option>
                        ))}
                      </select>
                      {(titularSearch || titularRolFilter !== "ALL") && (
                        <button
                          type="button"
                          onClick={() => {
                            setTitularSearch("");
                            setTitularRolFilter("ALL");
                          }}
                          className="rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                        >
                          Limpiar
                        </button>
                      )}
                    </div>
                  )}

                  {errors.titulares ? (
                    <p className="text-sm text-rose-600">{errors.titulares}</p>
                  ) : titulares.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No hay titulares registrados.
                    </p>
                  ) : filteredTitulares.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
                      Ningún titular coincide con los filtros aplicados.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs text-slate-500">
                            <th className="pb-2 font-medium">Nombre</th>
                            <th className="pb-2 font-medium">Rol</th>
                            <th className="pb-2 font-medium">ID Fiscal</th>
                            <th className="pb-2 text-right font-medium">
                              Acción
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredTitulares.map((t) => {
                            const isSelected =
                              editingTitular?.id_titular === t.id_titular;
                            return (
                              <tr
                                key={t.id_titular}
                                className={
                                  isSelected ? "bg-amber-50/70" : undefined
                                }
                              >
                                <td className="py-2.5">
                                  <p className="font-medium text-slate-900">
                                    {t.nombre_completo}
                                  </p>
                                  <p className="text-xs text-slate-500">
                                    {t.email}
                                  </p>
                                </td>
                                <td className="py-2.5 text-slate-600">
                                  {t.rol_principal}
                                </td>
                                <td className="py-2.5 font-mono text-xs text-slate-700">
                                  {t.identificacion_fiscal}
                                </td>
                                <td className="py-2.5 text-right">
                                  <button
                                    type="button"
                                    onClick={() => startEditTitular(t)}
                                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                                  >
                                    {isSelected ? "Editando" : "Editar"}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Tabla Anticipos */}
                <div className="rounded-xl border border-slate-200 bg-white p-6">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-slate-900">
                      Anticipos (Earn-Out)
                    </h2>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs text-slate-600">
                      {filteredAnticipos.length} de {anticipos.length}
                    </span>
                  </div>

                  {/* Filtros rápidos Anticipos */}
                  {anticipos.length > 0 && (
                    <div className="mb-4 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="search"
                          value={anticipoSearch}
                          onChange={(e) => setAnticipoSearch(e.target.value)}
                          placeholder="Buscar contrato, titular o hito..."
                          className="min-w-[170px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                        />
                        <select
                          value={anticipoEstadoFilter}
                          onChange={(e) =>
                            setAnticipoEstadoFilter(e.target.value)
                          }
                          aria-label="Filtrar anticipos por estado"
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
                        >
                          <option value="ALL">Todos los estados</option>
                          {estadosAnticipoDisponibles.map((est) => (
                            <option key={est} value={est}>
                              {est}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center justify-between">
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={anticipoSoloPendiente}
                            onChange={(e) =>
                              setAnticipoSoloPendiente(e.target.checked)
                            }
                            className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                          />
                          Solo con saldo pendiente por amortizar
                        </label>
                        {(anticipoSearch ||
                          anticipoEstadoFilter !== "ALL" ||
                          anticipoSoloPendiente) && (
                          <button
                            type="button"
                            onClick={() => {
                              setAnticipoSearch("");
                              setAnticipoEstadoFilter("ALL");
                              setAnticipoSoloPendiente(false);
                            }}
                            className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                          >
                            Limpiar
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {errors.anticipos ? (
                    <p className="text-sm text-rose-600">{errors.anticipos}</p>
                  ) : anticipos.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No hay anticipos registrados.
                    </p>
                  ) : filteredAnticipos.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
                      Ningún anticipo coincide con los filtros aplicados.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs text-slate-500">
                            <th className="pb-2 font-medium">
                              Contrato / Titular
                            </th>
                            <th className="pb-2 font-medium">Hito</th>
                            <th className="pb-2 font-medium">Pendiente</th>
                            <th className="pb-2 font-medium">Estado</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredAnticipos.map((a) => (
                            <tr key={a.id_anticipo}>
                              <td className="py-2.5">
                                <p className="font-mono text-xs font-medium text-slate-900">
                                  {contratoCodigoById.get(a.id_contrato) ??
                                    "Contrato"}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {titularNombreById.get(a.id_titular) ??
                                    "Titular"}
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

              {/* Tabla Derechos Subsidiarios (RF-03) */}
              <section className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-slate-900">
                    Derechos subsidiarios y sub-licencias (RF-03)
                  </h2>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs text-slate-600">
                    {filteredDerechos.length} de {derechosSubsidiarios.length}
                  </span>
                </div>

                {/* Filtros rápidos Derechos Subsidiarios */}
                {derechosSubsidiarios.length > 0 && (
                  <div className="mb-4 flex flex-wrap items-center gap-2">
                    <input
                      type="search"
                      value={derechoSearch}
                      onChange={(e) => setDerechoSearch(e.target.value)}
                      placeholder="Buscar contrato, licenciatario, territorio o idioma..."
                      className="min-w-[220px] max-w-md flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                    />
                    <select
                      value={derechoTipoFilter}
                      onChange={(e) => setDerechoTipoFilter(e.target.value)}
                      aria-label="Filtrar derechos subsidiarios por tipo"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
                    >
                      <option value="ALL">Todos los tipos</option>
                      {tiposDerechoDisponibles.map((tipo) => (
                        <option key={tipo} value={tipo}>
                          {tipo}
                        </option>
                      ))}
                    </select>
                    {(derechoSearch || derechoTipoFilter !== "ALL") && (
                      <button
                        type="button"
                        onClick={() => {
                          setDerechoSearch("");
                          setDerechoTipoFilter("ALL");
                        }}
                        className="rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>
                )}

                {errors.derechosSubsidiarios ? (
                  <p className="text-sm text-rose-600">
                    {errors.derechosSubsidiarios}
                  </p>
                ) : derechosSubsidiarios.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No hay derechos subsidiarios registrados.
                  </p>
                ) : filteredDerechos.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
                    Ningún derecho subsidiario coincide con los filtros
                    aplicados.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs text-slate-500">
                          <th className="pb-2 font-medium">Contrato</th>
                          <th className="pb-2 font-medium">Tipo de derecho</th>
                          <th className="pb-2 font-medium">Licenciatario</th>
                          <th className="pb-2 font-medium">
                            Territorio / Idioma
                          </th>
                          <th className="pb-2 font-medium">Ingreso bruto</th>
                          <th className="pb-2 font-medium">% Autor</th>
                          <th className="pb-2 font-medium">Fecha cobro</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredDerechos.map((ds) => (
                          <tr key={ds.id_sub_licencia}>
                            <td className="py-2.5 font-mono text-xs font-semibold text-slate-900">
                              {contratoCodigoById.get(ds.id_contrato) ??
                                "Contrato"}
                            </td>
                            <td className="py-2.5 text-slate-800">
                              {ds.tipo_derecho}
                            </td>
                            <td className="py-2.5 text-slate-600">
                              {ds.tercero_licenciatario}
                            </td>
                            <td className="py-2.5 text-xs text-slate-600">
                              {ds.territorio}
                              {ds.idioma_destino
                                ? ` · ${ds.idioma_destino}`
                                : ""}
                            </td>
                            <td className="py-2.5 font-mono text-slate-900">
                              {formatMoney(ds.ingreso_bruto)}
                            </td>
                            <td className="py-2.5 font-mono text-slate-700">
                              {ds.porcentaje_reparto_autor}%
                            </td>
                            <td className="py-2.5 text-xs text-slate-600">
                              {ds.fecha_cobro}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}

      {/* =====================================================================
          PESTAÑA 2: REGISTRAR Y EDITAR (FORMULARIOS DE ALTA / EDICIÓN)
      ====================================================================== */}
      {canManageSubsistema1 && activeTab === "gestion" && (
        <div className="space-y-6">
          {/* Acceso rápido a cada sección del formulario */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
            <span className="font-medium text-slate-500">Ir a:</span>
            <button
              type="button"
              onClick={() => scrollToRef(obraSectionRef)}
              className="rounded-md bg-white px-2.5 py-1 font-medium text-slate-700 shadow-2xs ring-1 ring-slate-200 hover:bg-slate-100 cursor-pointer"
            >
              1. Obras
            </button>
            <button
              type="button"
              onClick={() => scrollToRef(edicionSectionRef)}
              className="rounded-md bg-white px-2.5 py-1 font-medium text-slate-700 shadow-2xs ring-1 ring-slate-200 hover:bg-slate-100 cursor-pointer"
            >
              2. Ediciones (ISBN)
            </button>
            <button
              type="button"
              onClick={() => scrollToRef(titularSectionRef)}
              className="rounded-md bg-white px-2.5 py-1 font-medium text-slate-700 shadow-2xs ring-1 ring-slate-200 hover:bg-slate-100 cursor-pointer"
            >
              3. Titulares
            </button>
            <button
              type="button"
              onClick={() => scrollToRef(contratoSectionRef)}
              className="rounded-md bg-white px-2.5 py-1 font-medium text-slate-700 shadow-2xs ring-1 ring-slate-200 hover:bg-slate-100 cursor-pointer"
            >
              4. Contratos (RF-02)
            </button>
            <button
              type="button"
              onClick={() => scrollToRef(derechoSectionRef)}
              className="rounded-md bg-white px-2.5 py-1 font-medium text-slate-700 shadow-2xs ring-1 ring-slate-200 hover:bg-slate-100 cursor-pointer"
            >
              5. Derechos Subsidiarios (RF-03)
            </button>
          </div>

          <section
            ref={obraSectionRef}
            className="rounded-xl border border-slate-200 bg-white p-6"
          >
            <div className="mb-4">
              <h2 className="text-base font-semibold text-slate-900">
                {editingObra ? "1. Editar obra" : "1. Registrar nueva obra"}
              </h2>
              <p className="text-xs text-slate-500">
                {editingObra
                  ? "Actualiza título, género, idioma original o sinopsis."
                  : "Crea la propiedad intelectual base antes de asociar formatos o contratos."}
              </p>
            </div>
            {obraBanner && (
              <p className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                {obraBanner}
              </p>
            )}
            <CreateObraForm
              key={editingObra ? `obra-${editingObra.id_obra}` : "obra-create"}
              initialData={editingObra}
              onCancelEdit={() => setEditingObra(null)}
              onUpdated={handleObraUpdated}
            />
          </section>

          <section
            ref={edicionSectionRef}
            className="rounded-xl border border-slate-200 bg-white p-6"
          >
            <div className="mb-4">
              <h2 className="text-base font-semibold text-slate-900">
                {editingEdicion
                  ? "2. Editar edición comercial"
                  : "2. Registrar edición comercial (ISBN)"}
              </h2>
              <p className="text-xs text-slate-500">
                {editingEdicion
                  ? "Solo se permite modificar el Precio de Venta Público (PVP) y el estado en catálogo."
                  : "Asocia formatos físicos o digitales con precio de venta y stock inicial."}
              </p>
            </div>
            {edicionBanner && (
              <p className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                {edicionBanner}
              </p>
            )}
            <CreateEdicionForm
              key={
                editingEdicion
                  ? `edicion-${editingEdicion.id_edicion}`
                  : "edicion-create"
              }
              obras={obras}
              initialData={editingEdicion}
              onCancelEdit={() => setEditingEdicion(null)}
              onUpdated={handleEdicionUpdated}
            />
          </section>

          <section
            ref={titularSectionRef}
            className="rounded-xl border border-slate-200 bg-white p-6"
          >
            <div className="mb-4">
              <h2 className="text-base font-semibold text-slate-900">
                {editingTitular
                  ? "3. Editar titular de derechos"
                  : "3. Registrar titular de derechos o agente literario"}
              </h2>
              <p className="text-xs text-slate-500">
                {editingTitular
                  ? "Actualiza nombre, residencia fiscal, correo, representante o datos bancarios."
                  : "Configura autores, coautores, ilustradores o representantes con su país fiscal."}
              </p>
            </div>
            {titularBanner && (
              <p className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                {titularBanner}
              </p>
            )}
            <CreateTitularForm
              key={
                editingTitular
                  ? `titular-${editingTitular.id_titular}`
                  : "titular-create"
              }
              paises={paises}
              agentes={agentes}
              initialData={editingTitular}
              onCancelEdit={() => setEditingTitular(null)}
              onUpdated={handleTitularUpdated}
            />
          </section>

          <section
            ref={contratoSectionRef}
            className="rounded-xl border border-slate-200 bg-white p-6"
          >
            <div className="mb-4">
              <h2 className="text-base font-semibold text-slate-900">
                4. Registrar contrato editorial, anticipos y escalas (RF-02)
              </h2>
              <p className="text-xs text-slate-500">
                Define vigencia, reparto porcentual (100% exacto), escalas
                progresivas sin solapamiento e hitos de anticipo (earn-out) en
                una sola transacción.
              </p>
            </div>
            <CreateContratoForm
              obras={obras}
              titularesParticipables={titularesParticipables}
            />
          </section>

          <section
            ref={derechoSectionRef}
            className="rounded-xl border border-slate-200 bg-white p-6"
          >
            <div className="mb-4">
              <h2 className="text-base font-semibold text-slate-900">
                5. Registrar derecho subsidiario (RF-03)
              </h2>
              <p className="text-xs text-slate-500">
                Registra ingresos cobrados por sub-licencias de traducción,
                adaptaciones audiovisuales o clubes de lectores sobre contratos
                vigentes.
              </p>
            </div>
            <CreateDerechoSubsidiarioForm
              contratosVigentes={contratosVigentes}
            />
          </section>
        </div>
      )}
    </div>
  );
}