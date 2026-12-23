"use client";

import { useActionState, useState } from "react";
import {
  type ContratoFormState,
  createContratoAction,
} from "@/app/actions/contratos";
import { type ObraOption } from "@/app/_components/create-edicion-form";

export interface ParticipanteTitularOption {
  id_titular: string;
  nombre_completo: string;
  rol_principal: string;
}

type ParticipanteDraft = {
  id_titular: string;
  rol_en_obra: "Autor principal" | "Coautor" | "Ilustrador";
  porcentaje_reparto: string;
};

type EscalaDraft = {
  formato_aplicable:
    | "Tapa dura"
    | "Bolsillo"
    | "Ebook"
    | "Audiolibro"
    | "Club de lectores";
  canal_venta:
    | "Nacional"
    | "Exportación"
    | "Gran descuento"
    | "Club de lectores";
  desde: string;
  hasta: string;
  sinLimite: boolean;
  porcentaje_regalia: string;
};

type AnticipoDraft = {
  id_titular: string;
  hito_pago: "Firma" | "Entrega manuscrito" | "Publicación";
  monto_pactado: string;
  monto_desembolsado: string;
  fecha_desembolso: string;
};

const INITIAL_STATE: ContratoFormState = { error: null, success: null };

function getDefaultDates() {
  const today = new Date();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const plus5 = new Date(today);
  plus5.setFullYear(today.getFullYear() + 5);
  return {
    hoy: iso(today),
    caducidad: iso(plus5),
  };
}

function generarCodigoContrato(): string {
  const year = new Date().getFullYear();
  const num = Math.floor(100 + Math.random() * 900);
  return `CTR-${year}-${num}`;
}

export function CreateContratoForm({
  obras,
  titularesParticipables,
}: {
  obras: ObraOption[];
  titularesParticipables: ParticipanteTitularOption[];
}) {
  const defaults = getDefaultDates();
  const firstTitularId = titularesParticipables[0]?.id_titular ?? "";

  const [idObra, setIdObra] = useState(obras[0]?.id_obra ?? "");
  const [codigoContrato, setCodigoContrato] = useState("");
  const [fechaFirma, setFechaFirma] = useState(defaults.hoy);
  const [fechaInicio, setFechaInicio] = useState(defaults.hoy);
  const [fechaCaducidad, setFechaCaducidad] = useState(defaults.caducidad);
  const [stockMinimo, setStockMinimo] = useState("200");
  const [porcentajeReserva, setPorcentajeReserva] = useState("15");
  const [mesesRetencion, setMesesRetencion] = useState("6");
  const [urlPdf, setUrlPdf] = useState("");

  const [participantes, setParticipantes] = useState<ParticipanteDraft[]>([
    {
      id_titular: firstTitularId,
      rol_en_obra: "Autor principal",
      porcentaje_reparto: "100",
    },
  ]);

  const [escalas, setEscalas] = useState<EscalaDraft[]>([
    {
      formato_aplicable: "Tapa dura",
      canal_venta: "Nacional",
      desde: "1",
      hasta: "5000",
      sinLimite: false,
      porcentaje_regalia: "8",
    },
    {
      formato_aplicable: "Tapa dura",
      canal_venta: "Nacional",
      desde: "5001",
      hasta: "",
      sinLimite: true,
      porcentaje_regalia: "10",
    },
  ]);

  const [anticipos, setAnticipos] = useState<AnticipoDraft[]>([]);

  const [state, formAction, isPending] = useActionState(
    async (prevState: ContratoFormState, formData: FormData) => {
      const result = await createContratoAction(prevState, formData);
      if (result.success) {
        const nextDates = getDefaultDates();
        setCodigoContrato("");
        setFechaFirma(nextDates.hoy);
        setFechaInicio(nextDates.hoy);
        setFechaCaducidad(nextDates.caducidad);
        setStockMinimo("200");
        setPorcentajeReserva("15");
        setMesesRetencion("6");
        setUrlPdf("");
        setParticipantes([
          {
            id_titular: titularesParticipables[0]?.id_titular ?? "",
            rol_en_obra: "Autor principal",
            porcentaje_reparto: "100",
          },
        ]);
        setEscalas([
          {
            formato_aplicable: "Tapa dura",
            canal_venta: "Nacional",
            desde: "1",
            hasta: "5000",
            sinLimite: false,
            porcentaje_regalia: "8",
          },
          {
            formato_aplicable: "Tapa dura",
            canal_venta: "Nacional",
            desde: "5001",
            hasta: "",
            sinLimite: true,
            porcentaje_regalia: "10",
          },
        ]);
        setAnticipos([]);
      }
      return result;
    },
    INITIAL_STATE,
  );

  // Cálculo exacto en centésimas para evitar errores de punto flotante
  const sumaCentesimas = participantes.reduce((acc, p) => {
    const val = Number(p.porcentaje_reparto);
    return Number.isFinite(val) ? acc + Math.round(val * 100) : acc;
  }, 0);
  const repartoValido = sumaCentesimas === 10000;

  const titularNombreById = new Map(
    titularesParticipables.map((t) => [t.id_titular, t.nombre_completo]),
  );

  const participantesSeleccionados = participantes
    .map((p) => p.id_titular)
    .filter(Boolean)
    .filter((id, index, arr) => arr.indexOf(id) === index);

  const participantesPayload = participantes.map((p) => ({
    id_titular: p.id_titular,
    rol_en_obra: p.rol_en_obra,
    porcentaje_reparto: Number(p.porcentaje_reparto || 0),
  }));

  const escalasPayload = escalas.map((e) => ({
    formato_aplicable: e.formato_aplicable,
    canal_venta: e.canal_venta,
    desde: Number(e.desde || 0),
    hasta: e.sinLimite || !e.hasta.trim() ? null : Number(e.hasta),
    porcentaje_regalia: Number(e.porcentaje_regalia || 0),
  }));

  const anticiposPayload = anticipos.map((a) => ({
    id_titular: a.id_titular,
    hito_pago: a.hito_pago,
    monto_pactado: Number(a.monto_pactado || 0),
    monto_desembolsado: Number(a.monto_desembolsado || 0),
    fecha_desembolso: a.fecha_desembolso,
  }));

  const sinCatalogoBase =
    obras.length === 0 || titularesParticipables.length === 0;

  return (
    <form action={formAction} className="space-y-5">
      <input
        type="hidden"
        name="participantes_json"
        value={JSON.stringify(participantesPayload)}
      />
      <input
        type="hidden"
        name="escalas_json"
        value={JSON.stringify(escalasPayload)}
      />
      <input
        type="hidden"
        name="anticipos_json"
        value={JSON.stringify(anticiposPayload)}
      />

      {sinCatalogoBase && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Para registrar un contrato necesitas al menos una{" "}
          <strong>obra</strong> y un <strong>titular de derechos</strong> (que
          no sea Agente).
        </p>
      )}

      {/* Bloque 1: Datos del contrato y vigencia */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label
            htmlFor="contrato_id_obra"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Obra intelectual *
          </label>
          <select
            id="contrato_id_obra"
            name="id_obra"
            required
            value={idObra || obras[0]?.id_obra || ""}
            onChange={(e) => setIdObra(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          >
            {obras.length === 0 ? (
              <option value="">Registra primero una obra</option>
            ) : (
              obras.map((o) => (
                <option key={o.id_obra} value={o.id_obra}>
                  {o.titulo}
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label
            htmlFor="codigo_contrato"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Código único del contrato *
          </label>
          <div className="flex rounded-lg border border-slate-300 bg-white focus-within:border-slate-900">
            <input
              id="codigo_contrato"
              name="codigo_contrato"
              type="text"
              required
              value={codigoContrato}
              onChange={(e) => setCodigoContrato(e.target.value)}
              placeholder="Ej. CTR-2026-002"
              className="w-full rounded-l-lg px-3 py-2 font-mono text-sm text-slate-900 outline-none"
            />
            <button
              type="button"
              onClick={() => setCodigoContrato(generarCodigoContrato())}
              className="shrink-0 rounded-r-lg border-l border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Generar
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="url_pdf_contrato"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            URL PDF firmado (opcional)
          </label>
          <input
            id="url_pdf_contrato"
            name="url_pdf_contrato"
            type="url"
            value={urlPdf}
            onChange={(e) => setUrlPdf(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="fecha_firma"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Fecha de firma *
          </label>
          <input
            id="fecha_firma"
            name="fecha_firma"
            type="date"
            required
            value={fechaFirma}
            onChange={(e) => setFechaFirma(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="fecha_inicio_vigencia"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Inicio de vigencia *
          </label>
          <input
            id="fecha_inicio_vigencia"
            name="fecha_inicio_vigencia"
            type="date"
            required
            value={fechaInicio}
            onChange={(e) => setFechaInicio(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="fecha_caducidad"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Fecha de caducidad *
          </label>
          <input
            id="fecha_caducidad"
            name="fecha_caducidad"
            type="date"
            required
            value={fechaCaducidad}
            onChange={(e) => setFechaCaducidad(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="stock_minimo_contractual"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Stock mínimo contractual (uds.) *
          </label>
          <input
            id="stock_minimo_contractual"
            name="stock_minimo_contractual"
            type="number"
            min="0"
            required
            value={stockMinimo}
            onChange={(e) => setStockMinimo(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="porcentaje_reserva_devolucion"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Reserva por devoluciones (%) *
          </label>
          <input
            id="porcentaje_reserva_devolucion"
            name="porcentaje_reserva_devolucion"
            type="number"
            step="0.01"
            min="0"
            max="100"
            required
            value={porcentajeReserva}
            onChange={(e) => setPorcentajeReserva(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="meses_retencion_reserva"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Meses de retención reserva *
          </label>
          <input
            id="meses_retencion_reserva"
            name="meses_retencion_reserva"
            type="number"
            min="0"
            required
            value={mesesRetencion}
            onChange={(e) => setMesesRetencion(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-slate-900"
          />
        </div>
      </div>

      {/* Bloque 2: Participantes y reparto porcentual (debe sumar 100%) */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-slate-800">
              Participantes y reparto porcentual (debe sumar 100.00%)
            </h3>
            <p className="text-[11px] text-slate-500">
              Asigna autores principales, coautores o ilustradores (los agentes
              literarios cobran comisión sobre su titular).
            </p>
          </div>

          <span
            className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold ${
              repartoValido
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            Total: {(sumaCentesimas / 100).toFixed(2)}%
          </span>
        </div>

        <div className="space-y-2">
          {participantes.map((p, idx) => (
            <div
              key={idx}
              className="grid gap-2 sm:grid-cols-12 items-center"
            >
              <select
                value={p.id_titular}
                onChange={(e) =>
                  setParticipantes((prev) =>
                    prev.map((item, i) =>
                      i === idx ? { ...item, id_titular: e.target.value } : item,
                    ),
                  )
                }
                aria-label="Titular participante"
                className="sm:col-span-5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
              >
                <option value="">Selecciona un titular</option>
                {titularesParticipables.map((t) => (
                  <option key={t.id_titular} value={t.id_titular}>
                    {t.nombre_completo} ({t.rol_principal})
                  </option>
                ))}
              </select>

              <select
                value={p.rol_en_obra}
                onChange={(e) =>
                  setParticipantes((prev) =>
                    prev.map((item, i) =>
                      i === idx
                        ? {
                            ...item,
                            rol_en_obra: e.target
                              .value as ParticipanteDraft["rol_en_obra"],
                          }
                        : item,
                    ),
                  )
                }
                aria-label="Rol en la obra"
                className="sm:col-span-4 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
              >
                <option value="Autor principal">Autor principal</option>
                <option value="Coautor">Coautor</option>
                <option value="Ilustrador">Ilustrador</option>
              </select>

              <div className="sm:col-span-2 flex items-center rounded-lg border border-slate-300 bg-white">
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max="100"
                  required
                  value={p.porcentaje_reparto}
                  onChange={(e) =>
                    setParticipantes((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? { ...item, porcentaje_reparto: e.target.value }
                          : item,
                      ),
                    )
                  }
                  aria-label="Porcentaje de reparto"
                  className="w-full rounded-l-lg px-2.5 py-2 font-mono text-sm text-slate-900 outline-none"
                />
                <span className="pr-2.5 text-xs text-slate-500">%</span>
              </div>

              <button
                type="button"
                disabled={participantes.length === 1}
                onClick={() =>
                  setParticipantes((prev) => prev.filter((_, i) => i !== idx))
                }
                className="sm:col-span-1 rounded-lg border border-slate-300 bg-white py-2 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 cursor-pointer"
                title="Quitar participante"
              >
                ×
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() =>
            setParticipantes((prev) => [
              ...prev,
              {
                id_titular: "",
                rol_en_obra: "Coautor",
                porcentaje_reparto: "0",
              },
            ])
          }
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          + Agregar participante
        </button>
      </div>

      {/* Bloque 3: Escalas progresivas de regalías (INT4RANGE) */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
        <div>
          <h3 className="text-xs font-semibold text-slate-800">
            Escalas progresivas de regalías (INT4RANGE sin solapamiento)
          </h3>
          <p className="text-[11px] text-slate-500">
            Define los tramos de ejemplares vendidos por formato y canal (ej. 1
            a 5000 al 8%, 5001 en adelante al 10%).
          </p>
        </div>

        <div className="space-y-2">
          {escalas.map((e, idx) => {
            const rangePreview =
              e.sinLimite || !e.hasta.trim()
                ? `[${e.desde || 1},)`
                : `[${e.desde || 1},${Number(e.hasta) + 1})`;
            return (
              <div
                key={idx}
                className="grid gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-12 items-end"
              >
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Formato
                  </label>
                  <select
                    value={e.formato_aplicable}
                    onChange={(ev) =>
                      setEscalas((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                formato_aplicable: ev.target
                                  .value as EscalaDraft["formato_aplicable"],
                              }
                            : item,
                        ),
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-slate-900"
                  >
                    <option value="Tapa dura">Tapa dura</option>
                    <option value="Bolsillo">Bolsillo</option>
                    <option value="Ebook">Ebook</option>
                    <option value="Audiolibro">Audiolibro</option>
                    <option value="Club de lectores">Club de lectores</option>
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Canal de venta
                  </label>
                  <select
                    value={e.canal_venta}
                    onChange={(ev) =>
                      setEscalas((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                canal_venta: ev.target
                                  .value as EscalaDraft["canal_venta"],
                              }
                            : item,
                        ),
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-slate-900"
                  >
                    <option value="Nacional">Nacional</option>
                    <option value="Exportación">Exportación</option>
                    <option value="Gran descuento">Gran descuento</option>
                    <option value="Club de lectores">Club de lectores</option>
                  </select>
                </div>

                <div className="sm:col-span-1">
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Desde
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={e.desde}
                    onChange={(ev) =>
                      setEscalas((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, desde: ev.target.value } : item,
                        ),
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="mb-1 flex items-center justify-between gap-1">
                    <label className="text-[11px] font-medium text-slate-600">
                      Hasta
                    </label>
                    <label className="flex items-center gap-1 text-[10px] text-slate-500">
                      <input
                        type="checkbox"
                        checked={e.sinLimite}
                        onChange={(ev) =>
                          setEscalas((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    sinLimite: ev.target.checked,
                                    hasta: ev.target.checked ? "" : item.hasta,
                                  }
                                : item,
                            ),
                          )
                        }
                      />
                      Sin límite
                    </label>
                  </div>
                  <input
                    type="number"
                    min="1"
                    disabled={e.sinLimite}
                    required={!e.sinLimite}
                    value={e.hasta}
                    onChange={(ev) =>
                      setEscalas((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, hasta: ev.target.value } : item,
                        ),
                      )
                    }
                    placeholder={e.sinLimite ? "∞" : "5000"}
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-slate-900 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Regalía (%) ·{" "}
                    <span className="font-mono text-[10px] text-slate-400">
                      {rangePreview}
                    </span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    required
                    value={e.porcentaje_regalia}
                    onChange={(ev) =>
                      setEscalas((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, porcentaje_regalia: ev.target.value }
                            : item,
                        ),
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>

                <div className="sm:col-span-1">
                  <button
                    type="button"
                    disabled={escalas.length === 1}
                    onClick={() =>
                      setEscalas((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white py-1.5 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 cursor-pointer"
                    title="Quitar tramo"
                  >
                    ×
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() =>
            setEscalas((prev) => [
              ...prev,
              {
                formato_aplicable: "Tapa dura",
                canal_venta: "Nacional",
                desde: "",
                hasta: "",
                sinLimite: false,
                porcentaje_regalia: "12",
              },
            ])
          }
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          + Agregar tramo
        </button>
      </div>

      {/* Bloque 4: Hitos de anticipo (Earn-Out) opcionales */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
        <div>
          <h3 className="text-xs font-semibold text-slate-800">
            Hitos de anticipo / Earn-Out (opcional)
          </h3>
          <p className="text-[11px] text-slate-500">
            Si el monto desembolsado es mayor a 0, el hito se registra como{" "}
            <span className="font-mono">Amortizando</span> y requiere fecha de
            desembolso.
          </p>
        </div>

        {anticipos.length > 0 && (
          <div className="space-y-2">
            {anticipos.map((a, idx) => (
              <div
                key={idx}
                className="grid gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-12 items-end"
              >
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Titular participante
                  </label>
                  <select
                    value={a.id_titular}
                    onChange={(ev) =>
                      setAnticipos((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, id_titular: ev.target.value }
                            : item,
                        ),
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-slate-900"
                  >
                    <option value="">Selecciona participante</option>
                    {participantesSeleccionados.map((id) => (
                      <option key={id} value={id}>
                        {titularNombreById.get(id) ?? "Titular"}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Hito
                  </label>
                  <select
                    value={a.hito_pago}
                    onChange={(ev) =>
                      setAnticipos((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                hito_pago: ev.target
                                  .value as AnticipoDraft["hito_pago"],
                              }
                            : item,
                        ),
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-slate-900"
                  >
                    <option value="Firma">Firma</option>
                    <option value="Entrega manuscrito">
                      Entrega manuscrito
                    </option>
                    <option value="Publicación">Publicación</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Pactado (USD)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={a.monto_pactado}
                    onChange={(ev) =>
                      setAnticipos((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, monto_pactado: ev.target.value }
                            : item,
                        ),
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Desembolsado
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={a.monto_desembolsado}
                    onChange={(ev) =>
                      setAnticipos((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, monto_desembolsado: ev.target.value }
                            : item,
                        ),
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Fecha desembolso
                  </label>
                  <input
                    type="date"
                    value={a.fecha_desembolso}
                    onChange={(ev) =>
                      setAnticipos((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, fecha_desembolso: ev.target.value }
                            : item,
                        ),
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>

                <div className="sm:col-span-1">
                  <button
                    type="button"
                    onClick={() =>
                      setAnticipos((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white py-1.5 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    title="Quitar hito"
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          disabled={participantesSeleccionados.length === 0}
          onClick={() =>
            setAnticipos((prev) => [
              ...prev,
              {
                id_titular: participantesSeleccionados[0] ?? "",
                hito_pago: "Firma",
                monto_pactado: "5000",
                monto_desembolsado: "0",
                fecha_desembolso: "",
              },
            ])
          }
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
        >
          + Agregar hito de anticipo
        </button>
      </div>

      {state.error && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {state.error}
        </p>
      )}

      {state.success && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
          {state.success}
        </p>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isPending || sinCatalogoBase}
          className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
        >
          {isPending ? "Registrando contrato..." : "Registrar contrato"}
        </button>
      </div>
    </form>
  );
}
