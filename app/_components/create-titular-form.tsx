"use client";

import { useActionState, useEffect, useState } from "react";
import {
  createTitularAction,
  type TitularFormState,
} from "@/app/actions/titulares";

export interface PaisOption {
  id_pais: number;
  codigo_iso: string;
  nombre_pais: string;
  porcentaje_retencion_estandar: number;
}

export interface AgenteOption {
  id_titular: string;
  nombre_completo: string;
}

type ModalidadBancaria =
  | "NINGUNA"
  | "NACIONAL"
  | "SEPA_IBAN"
  | "USA_ACH"
  | "MEXICO_CLABE";

type CampoExtra = { clave: string; valor: string };

const INITIAL_STATE: TitularFormState = { error: null, success: null };

function sugerirDocumentoPorPais(codigoIso?: string): string {
  switch (codigoIso?.toUpperCase()) {
    case "VE":
      return "V";
    case "ES":
      return "NIF";
    case "US":
      return "TIN";
    case "MX":
      return "RFC";
    case "CO":
      return "NIT";
    case "AR":
      return "CUIT";
    default:
      return "PASAPORTE";
  }
}

export function CreateTitularForm({
  paises,
  agentes,
}: {
  paises: PaisOption[];
  agentes: AgenteOption[];
}) {
  const [state, formAction, isPending] = useActionState(
    createTitularAction,
    INITIAL_STATE,
  );

  const paisInicial = paises[0];

  // Campos relacionales
  const [nombreCompleto, setNombreCompleto] = useState("");
  const [rolPrincipal, setRolPrincipal] = useState("Autor");
  const [idPais, setIdPais] = useState(paisInicial?.id_pais?.toString() ?? "");
  const [tipoDocumento, setTipoDocumento] = useState(
    sugerirDocumentoPorPais(paisInicial?.codigo_iso),
  );
  const [numeroDocumento, setNumeroDocumento] = useState("");
  const [email, setEmail] = useState("");
  const [idAgente, setIdAgente] = useState("");
  const [comisionAgente, setComisionAgente] = useState("15");

  // Constructor dinámico para datos_bancarios (JSONB)
  const [modalidad, setModalidad] = useState<ModalidadBancaria>("NINGUNA");
  const [banco, setBanco] = useState("");
  const [cuentaPrincipal, setCuentaPrincipal] = useState("");
  const [codigoSecundario, setCodigoSecundario] = useState("");
  const [camposExtra, setCamposExtra] = useState<CampoExtra[]>([]);

  useEffect(() => {
    if (state.success) {
      setNombreCompleto("");
      setRolPrincipal("Autor");
      setNumeroDocumento("");
      setEmail("");
      setIdAgente("");
      setComisionAgente("15");
      setModalidad("NINGUNA");
      setBanco("");
      setCuentaPrincipal("");
      setCodigoSecundario("");
      setCamposExtra([]);
    }
  }, [state.success]);

  const handlePaisChange = (nuevoIdPais: string) => {
    setIdPais(nuevoIdPais);
    const paisEncontrado = paises.find(
      (p) => p.id_pais.toString() === nuevoIdPais,
    );
    if (paisEncontrado) {
      setTipoDocumento(sugerirDocumentoPorPais(paisEncontrado.codigo_iso));
    }
  };

  const agregarCampoExtra = () => {
    setCamposExtra((prev) => [...prev, { clave: "", valor: "" }]);
  };

  const actualizarCampoExtra = (
    index: number,
    campo: "clave" | "valor",
    nuevoValor: string,
  ) => {
    setCamposExtra((prev) =>
      prev.map((item, i) =>
        i === index ? { ...item, [campo]: nuevoValor } : item,
      ),
    );
  };

  const eliminarCampoExtra = (index: number) => {
    setCamposExtra((prev) => prev.filter((_, i) => i !== index));
  };

  const construirJsonBancario = (): Record<string, string> | null => {
    if (modalidad === "NINGUNA") return null;

    const json: Record<string, string> = {
      modalidad_transferencia: modalidad,
    };

    if (banco.trim()) json.banco = banco.trim();

    if (cuentaPrincipal.trim()) {
      const etiquetaCuenta =
        modalidad === "SEPA_IBAN"
          ? "iban"
          : modalidad === "MEXICO_CLABE"
            ? "clabe"
            : "numero_cuenta";
      json[etiquetaCuenta] = cuentaPrincipal.trim().replace(/\s+/g, "");
    }

    if (
      (modalidad === "SEPA_IBAN" || modalidad === "USA_ACH") &&
      codigoSecundario.trim()
    ) {
      const etiquetaCodigo =
        modalidad === "SEPA_IBAN" ? "swift_bic" : "routing_aba";
      json[etiquetaCodigo] = codigoSecundario.trim().toUpperCase();
    }

    for (const extra of camposExtra) {
      const keyLimpia = extra.clave
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "_")
        .replace(/[^a-z0-9_]/g, "");
      if (keyLimpia && extra.valor.trim()) {
        json[keyLimpia] = extra.valor.trim();
      }
    }

    return Object.keys(json).length > 1 ? json : null;
  };

  const jsonPreview = construirJsonBancario();
  const esAgente = rolPrincipal === "Agente";

  return (
    <form action={formAction} className="space-y-4">
      <input
        type="hidden"
        name="datos_bancarios_json"
        value={jsonPreview ? JSON.stringify(jsonPreview) : "null"}
      />

      {/* Datos principales y fiscales */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Nombre completo o razón social *
          </label>
          <input
            name="nombre_completo"
            type="text"
            required
            value={nombreCompleto}
            onChange={(e) => setNombreCompleto(e.target.value)}
            placeholder="Ej. Isabel Allende / Agencia Balcells"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Rol principal *
          </label>
          <select
            name="rol_principal"
            value={rolPrincipal}
            onChange={(e) => setRolPrincipal(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          >
            <option value="Autor">Autor</option>
            <option value="Coautor">Coautor</option>
            <option value="Ilustrador">Ilustrador</option>
            <option value="Traductor">Traductor</option>
            <option value="Agente">Agente Literario</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            País de residencia fiscal *
          </label>
          <select
            name="id_pais_residencia"
            required
            value={idPais || paises[0]?.id_pais?.toString() || ""}
            onChange={(e) => handlePaisChange(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          >
            {paises.length === 0 ? (
              <option value="">Carga países en SQL primero</option>
            ) : (
              paises.map((p) => (
                <option key={p.id_pais} value={p.id_pais}>
                  {p.nombre_pais} ({p.codigo_iso} · Ret.{" "}
                  {p.porcentaje_retencion_estandar}%)
                </option>
              ))
            )}
          </select>
        </div>

        {/* Selector compuesto: Tipo de documento + Número */}
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Identificación fiscal *
          </label>
          <div className="flex rounded-lg border border-slate-300 bg-white focus-within:border-slate-900">
            <select
              name="tipo_documento"
              value={tipoDocumento}
              onChange={(e) => setTipoDocumento(e.target.value)}
              aria-label="Tipo de documento"
              className="rounded-l-lg border-r border-slate-300 bg-slate-50 px-2.5 py-2 font-mono text-xs font-semibold text-slate-800 outline-none"
            >
              <optgroup label="Venezuela">
                <option value="V">V-</option>
                <option value="E">E-</option>
                <option value="J">J-</option>
                <option value="G">G-</option>
              </optgroup>
              <optgroup label="España / UE">
                <option value="NIF">NIF</option>
                <option value="NIE">NIE</option>
                <option value="CIF">CIF</option>
              </optgroup>
              <optgroup label="América">
                <option value="TIN">TIN</option>
                <option value="SSN">SSN</option>
                <option value="RFC">RFC</option>
                <option value="NIT">NIT</option>
                <option value="CUIT">CUIT</option>
              </optgroup>
              <optgroup label="Internacional">
                <option value="PASAPORTE">PAS</option>
              </optgroup>
            </select>
            <input
              name="numero_documento"
              type="text"
              required
              value={numeroDocumento}
              onChange={(e) => setNumeroDocumento(e.target.value)}
              placeholder="24963880"
              className="w-full rounded-r-lg px-3 py-2 font-mono text-sm text-slate-900 outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Correo electrónico *
          </label>
          <input
            name="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="titular@correo.com"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        {!esAgente && (
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Agente literario (opcional)
            </label>
            <select
              name="id_agente"
              value={idAgente}
              onChange={(e) => setIdAgente(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
            >
              <option value="">Sin agente (directo)</option>
              {agentes.map((ag) => (
                <option key={ag.id_titular} value={ag.id_titular}>
                  {ag.nombre_completo}
                </option>
              ))}
            </select>
          </div>
        )}

        {!esAgente && idAgente && (
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Comisión del agente (%) *
            </label>
            <input
              name="porcentaje_comision_agente"
              type="number"
              step="0.01"
              min="0.01"
              max="50"
              required
              value={comisionAgente}
              onChange={(e) => setComisionAgente(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-slate-900"
            />
          </div>
        )}
      </div>

      {/* Sección dinámica JSONB: Datos Bancarios */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-slate-800">
              Datos bancarios internacionales (Estructura flexible JSONB)
            </h3>
            <p className="text-[11px] text-slate-500">
              Selecciona la modalidad de transferencia según el país del titular
              y añade campos adicionales si se requieren.
            </p>
          </div>

          <select
            value={modalidad}
            onChange={(e) => setModalidad(e.target.value as ModalidadBancaria)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-slate-900"
          >
            <option value="NINGUNA">Sin datos bancarios por ahora</option>
            <option value="NACIONAL">Cuenta Nacional (20 dígitos)</option>
            <option value="SEPA_IBAN">Internacional SEPA (IBAN + SWIFT)</option>
            <option value="USA_ACH">EE. UU. ACH / Wire (ABA + Account)</option>
            <option value="MEXICO_CLABE">México SPEI (CLABE 18 dígitos)</option>
          </select>
        </div>

        {modalidad !== "NINGUNA" && (
          <div className="space-y-3 pt-1">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Entidad bancaria
                </label>
                <input
                  type="text"
                  value={banco}
                  onChange={(e) => setBanco(e.target.value)}
                  placeholder="Ej. Banco Mercantil / BBVA"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {modalidad === "SEPA_IBAN"
                    ? "Código IBAN"
                    : modalidad === "MEXICO_CLABE"
                      ? "CLABE Interbancaria (18 dígitos)"
                      : modalidad === "NACIONAL"
                        ? "Número de cuenta (20 dígitos)"
                        : "Número de cuenta"}
                </label>
                <input
                  type="text"
                  value={cuentaPrincipal}
                  onChange={(e) => setCuentaPrincipal(e.target.value)}
                  placeholder={
                    modalidad === "SEPA_IBAN"
                      ? "ES9121000418450200051332"
                      : "01050012345678901234"
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm text-slate-900 outline-none focus:border-slate-900"
                />
              </div>

              {(modalidad === "SEPA_IBAN" || modalidad === "USA_ACH") && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {modalidad === "SEPA_IBAN"
                      ? "Código SWIFT / BIC"
                      : "Routing Number (ABA 9 dígitos)"}
                  </label>
                  <input
                    type="text"
                    value={codigoSecundario}
                    onChange={(e) => setCodigoSecundario(e.target.value)}
                    placeholder={
                      modalidad === "SEPA_IBAN" ? "BBVAESMMXXX" : "021000021"
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm text-slate-900 outline-none focus:border-slate-900"
                  />
                </div>
              )}
            </div>

            {camposExtra.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  value={item.clave}
                  onChange={(e) =>
                    actualizarCampoExtra(idx, "clave", e.target.value)
                  }
                  placeholder="Atributo (ej. moneda_preferida)"
                  className="col-span-5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-slate-900"
                />
                <input
                  type="text"
                  value={item.valor}
                  onChange={(e) =>
                    actualizarCampoExtra(idx, "valor", e.target.value)
                  }
                  placeholder="Valor (ej. USD)"
                  className="col-span-6 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-slate-900"
                />
                <button
                  type="button"
                  onClick={() => eliminarCampoExtra(idx)}
                  className="col-span-1 rounded-lg border border-slate-300 bg-white py-1.5 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  title="Quitar campo"
                >
                  ×
                </button>
              </div>
            ))}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={agregarCampoExtra}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                + Agregar atributo adicional
              </button>

              {jsonPreview && (
                <code className="rounded bg-slate-200/70 px-2 py-1 font-mono text-[11px] text-slate-700">
                  JSONB: {JSON.stringify(jsonPreview)}
                </code>
              )}
            </div>
          </div>
        )}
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

      <button
        type="submit"
        disabled={isPending || paises.length === 0}
        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
      >
        {isPending ? "Guardando..." : "Registrar titular"}
      </button>
    </form>
  );
}