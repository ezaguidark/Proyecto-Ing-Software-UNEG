"use client";

import { useActionState, useState } from "react";
import {
  createTitularAction,
  type TitularFormState,
  updateTitularAction,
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

export interface TitularEditable {
  id_titular: string;
  id_pais_residencia: number;
  id_agente: string | null;
  nombre_completo: string;
  rol_principal: string;
  identificacion_fiscal: string;
  email: string;
  porcentaje_comision_agente: number;
  datos_bancarios: Record<string, string> | null;
}

type ModalidadBancaria =
  | "NINGUNA"
  | "NACIONAL"
  | "SEPA_IBAN"
  | "USA_ACH"
  | "MEXICO_CLABE";

type CampoExtra = { clave: string; valor: string };

const INITIAL_STATE: TitularFormState = { error: null, success: null };

const MODALIDADES_VALIDAS: ModalidadBancaria[] = [
  "NACIONAL",
  "SEPA_IBAN",
  "USA_ACH",
  "MEXICO_CLABE",
];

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

function parseDatosBancariosIniciales(raw: Record<string, string> | null): {
  modalidad: ModalidadBancaria;
  banco: string;
  cuentaPrincipal: string;
  codigoSecundario: string;
  camposExtra: CampoExtra[];
} {
  if (!raw || typeof raw !== "object") {
    return {
      modalidad: "NINGUNA",
      banco: "",
      cuentaPrincipal: "",
      codigoSecundario: "",
      camposExtra: [],
    };
  }

  const modRaw = raw.modalidad_transferencia as ModalidadBancaria | undefined;
  const modalidad: ModalidadBancaria =
    modRaw && MODALIDADES_VALIDAS.includes(modRaw) ? modRaw : "NINGUNA";

  const banco = raw.banco ?? "";
  const cuentaPrincipal =
    raw.iban ?? raw.clabe ?? raw.numero_cuenta ?? "";
  const codigoSecundario = raw.swift_bic ?? raw.routing_aba ?? "";

  const reservedKeys = new Set([
    "modalidad_transferencia",
    "banco",
    "iban",
    "clabe",
    "numero_cuenta",
    "swift_bic",
    "routing_aba",
  ]);

  const camposExtra: CampoExtra[] = Object.entries(raw)
    .filter(([k, v]) => !reservedKeys.has(k) && typeof v === "string")
    .map(([clave, valor]) => ({ clave, valor }));

  return {
    modalidad,
    banco,
    cuentaPrincipal,
    codigoSecundario,
    camposExtra,
  };
}

export function CreateTitularForm({
  paises,
  agentes,
  initialData = null,
  onCancelEdit,
  onUpdated,
}: {
  paises: PaisOption[];
  agentes: AgenteOption[];
  initialData?: TitularEditable | null;
  onCancelEdit?: () => void;
  onUpdated?: (message: string) => void;
}) {
  const isEditing = Boolean(initialData);

  const paisInicial = paises[0];
  const bancariosIniciales = parseDatosBancariosIniciales(
    initialData?.datos_bancarios ?? null,
  );

  // Campos relacionales
  const [nombreCompleto, setNombreCompleto] = useState(
    initialData?.nombre_completo ?? "",
  );
  const [rolPrincipal, setRolPrincipal] = useState(
    initialData?.rol_principal ?? "Autor",
  );
  const [idPais, setIdPais] = useState(
    initialData?.id_pais_residencia?.toString() ??
      paisInicial?.id_pais?.toString() ??
      "",
  );
  const [tipoDocumento, setTipoDocumento] = useState(
    sugerirDocumentoPorPais(paisInicial?.codigo_iso),
  );
  const [numeroDocumento, setNumeroDocumento] = useState("");
  const [email, setEmail] = useState(initialData?.email ?? "");
  const [idAgente, setIdAgente] = useState(initialData?.id_agente ?? "");
  const [comisionAgente, setComisionAgente] = useState(
    initialData?.id_agente
      ? Number(initialData.porcentaje_comision_agente).toString()
      : "15",
  );

  // Constructor dinámico para datos_bancarios (JSONB)
  const [modalidad, setModalidad] = useState<ModalidadBancaria>(
    bancariosIniciales.modalidad,
  );
  const [banco, setBanco] = useState(bancariosIniciales.banco);
  const [cuentaPrincipal, setCuentaPrincipal] = useState(
    bancariosIniciales.cuentaPrincipal,
  );
  const [codigoSecundario, setCodigoSecundario] = useState(
    bancariosIniciales.codigoSecundario,
  );
  const [camposExtra, setCamposExtra] = useState<CampoExtra[]>(
    bancariosIniciales.camposExtra,
  );

  const [state, formAction, isPending] = useActionState(
    async (prevState: TitularFormState, formData: FormData) => {
      const action = isEditing ? updateTitularAction : createTitularAction;
      const result = await action(prevState, formData);
      if (result.success) {
        if (isEditing) {
          onUpdated?.(result.success);
        } else {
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
      }
      return result;
    },
    INITIAL_STATE,
  );

  const handlePaisChange = (nuevoIdPais: string) => {
    setIdPais(nuevoIdPais);
    if (isEditing) return;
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
  const agentesDisponibles = agentes.filter(
    (ag) => ag.id_titular !== initialData?.id_titular,
  );

  return (
    <form action={formAction} className="space-y-4">
      {initialData && (
        <input
          type="hidden"
          name="id_titular"
          value={initialData.id_titular}
        />
      )}

      <input
        type="hidden"
        name="datos_bancarios_json"
        value={jsonPreview ? JSON.stringify(jsonPreview) : "null"}
      />

      {isEditing && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <span>
            Editando titular{" "}
            <strong className="font-semibold">
              {initialData?.nombre_completo}
            </strong>{" "}
            — El rol principal y la identificación fiscal son inmutables.
          </span>
          {onCancelEdit && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="rounded border border-amber-300 bg-white px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-100 cursor-pointer"
            >
              Cancelar edición
            </button>
          )}
        </div>
      )}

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
            Rol principal {isEditing ? "(inmutable)" : "*"}
          </label>
          <select
            name="rol_principal"
            disabled={isEditing}
            value={rolPrincipal}
            onChange={(e) => setRolPrincipal(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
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

        {/* Selector compuesto en creación; texto bloqueado en edición */}
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Identificación fiscal {isEditing ? "(inmutable)" : "*"}
          </label>
          {isEditing ? (
            <input
              type="text"
              disabled
              value={initialData?.identificacion_fiscal ?? ""}
              className="w-full rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 font-mono text-sm text-slate-500 cursor-not-allowed"
            />
          ) : (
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
          )}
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
              {agentesDisponibles.map((ag) => (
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

      {state.success && !isEditing && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
          {state.success}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={isPending || paises.length === 0}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
        >
          {isPending
            ? "Guardando..."
            : isEditing
              ? "Guardar cambios"
              : "Registrar titular"}
        </button>

        {isEditing && onCancelEdit && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 cursor-pointer"
          >
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
