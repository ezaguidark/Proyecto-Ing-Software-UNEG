"use client";

import { useCallback, useRef, useState } from "react";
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

interface Subsistema1WorkspaceProps {
  canManageSubsistema1: boolean;
  userRol: string;
  obras: ObraRow[];
  ediciones: EdicionRow[];
  contratos: ContratoRow[];
  titulares: TitularRow[];
  anticipos: AnticipoRow[];
  paises: PaisOption[];
  agentes: AgenteOption[];
  errors: {
    obras: string | null;
    ediciones: string | null;
    contratos: string | null;
    titulares: string | null;
    anticipos: string | null;
  };
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(value);
}

export function Subsistema1Workspace({
  canManageSubsistema1,
  userRol,
  obras,
  ediciones,
  contratos,
  titulares,
  anticipos,
  paises,
  agentes,
  errors,
}: Subsistema1WorkspaceProps) {
  const [editingObra, setEditingObra] = useState<ObraRow | null>(null);
  const [editingEdicion, setEditingEdicion] = useState<EdicionRow | null>(null);
  const [editingTitular, setEditingTitular] = useState<TitularRow | null>(null);

  const [obraBanner, setObraBanner] = useState<string | null>(null);
  const [edicionBanner, setEdicionBanner] = useState<string | null>(null);
  const [titularBanner, setTitularBanner] = useState<string | null>(null);

  const obraSectionRef = useRef<HTMLElement>(null);
  const edicionSectionRef = useRef<HTMLElement>(null);
  const titularSectionRef = useRef<HTMLElement>(null);

  const obraTituloById = new Map(obras.map((o) => [o.id_obra, o.titulo]));
  const titularNombreById = new Map(
    titulares.map((t) => [t.id_titular, t.nombre_completo]),
  );
  const contratoCodigoById = new Map(
    contratos.map((c) => [c.id_contrato, c.codigo_contrato]),
  );

  const startEditObra = (obra: ObraRow) => {
    setObraBanner(null);
    setEditingObra(obra);
    obraSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  };

  const startEditEdicion = (edicion: EdicionRow) => {
    setEdicionBanner(null);
    setEditingEdicion(edicion);
    edicionSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  };

  const startEditTitular = (titular: TitularRow) => {
    setTitularBanner(null);
    setEditingTitular(titular);
    titularSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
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

  return (
    <>
      {canManageSubsistema1 ? (
        <div className="space-y-6">
          <section
            ref={obraSectionRef}
            className="rounded-xl border border-slate-200 bg-white p-6"
          >
            <div className="mb-4">
              <h2 className="text-base font-semibold text-slate-900">
                {editingObra
                  ? "1. Editar obra"
                  : "1. Registrar nueva obra"}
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

      {/* Obras y Ediciones */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Obras registradas
          </h2>
          {errors.obras ? (
            <p className="text-sm text-rose-600">{errors.obras}</p>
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
                    {canManageSubsistema1 && (
                      <th className="pb-2 text-right font-medium">Acción</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {obras.map((obra) => {
                    const isSelected = editingObra?.id_obra === obra.id_obra;
                    return (
                      <tr
                        key={obra.id_obra}
                        className={isSelected ? "bg-amber-50/70" : undefined}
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

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Ediciones e ISBN
          </h2>
          {errors.ediciones ? (
            <p className="text-sm text-rose-600">{errors.ediciones}</p>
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
                    <th className="pb-2 font-medium">Formato / PVP</th>
                    <th className="pb-2 font-medium">Stock</th>
                    <th className="pb-2 font-medium">Estado</th>
                    {canManageSubsistema1 && (
                      <th className="pb-2 text-right font-medium">Acción</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ediciones.map((ed) => {
                    const isSelected =
                      editingEdicion?.id_edicion === ed.id_edicion;
                    return (
                      <tr
                        key={ed.id_edicion}
                        className={isSelected ? "bg-amber-50/70" : undefined}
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

      {/* Contratos */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="mb-4 text-base font-semibold text-slate-900">
          Contratos editoriales
        </h2>
        {errors.contratos ? (
          <p className="text-sm text-rose-600">{errors.contratos}</p>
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
            {errors.titulares ? (
              <p className="text-sm text-rose-600">{errors.titulares}</p>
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
                      <th className="pb-2 text-right font-medium">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {titulares.map((t) => {
                      const isSelected =
                        editingTitular?.id_titular === t.id_titular;
                      return (
                        <tr
                          key={t.id_titular}
                          className={isSelected ? "bg-amber-50/70" : undefined}
                        >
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

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="mb-4 text-base font-semibold text-slate-900">
              Anticipos (Earn-Out)
            </h2>
            {errors.anticipos ? (
              <p className="text-sm text-rose-600">{errors.anticipos}</p>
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
    </>
  );
}
