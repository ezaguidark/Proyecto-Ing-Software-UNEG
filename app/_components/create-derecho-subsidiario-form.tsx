"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
  createDerechoSubsidiarioAction,
  type CreateDerechoSubsidiarioState,
} from "@/app/actions/derechos-subsidiarios"; // Ajusta la ruta si tu acción está en otro archivo

export interface ContratoVigenteOption {
  id_contrato: string;
  codigo_contrato: string;
  titulo_obra: string;
  estado: string;
}

interface CreateDerechoSubsidiarioFormProps {
  contratosVigentes: ContratoVigenteOption[];
}

const initialState: CreateDerechoSubsidiarioState = {
  status: "idle",
};

export function CreateDerechoSubsidiarioForm({
  contratosVigentes,
}: CreateDerechoSubsidiarioFormProps) {
  const [state, formAction, isPending] = useActionState(
    createDerechoSubsidiarioAction,
    initialState,
  );
  const formRef = useRef<HTMLFormElement>(null);

  const [tipoDerecho, setTipoDerecho] = useState<string>("Traducción");
  const [ingresoBruto, setIngresoBruto] = useState<string>("");
  const [porcentajeAutor, setPorcentajeAutor] = useState<string>("50");

  useEffect(() => {
    if (state.status === "success") {
      formRef.current?.reset();
      setTipoDerecho("Traducción");
      setIngresoBruto("");
      setPorcentajeAutor("50");
    }
  }, [state.status]);

  const cuotaCalculada =
    (Number(ingresoBruto || 0) * Number(porcentajeAutor || 0)) / 100;

  if (contratosVigentes.length === 0) {
    return (
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
        Necesitas al menos un contrato en estado Vigente o Por vencer para
        registrar derechos subsidiarios.
      </p>
    );
  }

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      {state.message && (
        <p
          className={`rounded-lg border px-3 py-2 text-xs ${
            state.status === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {state.message}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Contrato editorial vigente *
          </label>
          <select
            name="id_contrato"
            required
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          >
            <option value="">Selecciona un contrato...</option>
            {contratosVigentes.map((c) => (
              <option key={c.id_contrato} value={c.id_contrato}>
                {c.codigo_contrato} — {c.titulo_obra} ({c.estado})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Tipo de derecho *
          </label>
          <select
            name="tipo_derecho"
            value={tipoDerecho}
            onChange={(e) => setTipoDerecho(e.target.value)}
            required
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          >
            <option value="Traducción">Traducción</option>
            <option value="Audiovisual">Audiovisual</option>
            <option value="Club de lectores">Club de lectores</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Tercero licenciatario *
          </label>
          <input
            type="text"
            name="tercero_licenciatario"
            required
            maxLength={150}
            placeholder="Ej. Gallimard / Netflix Studios"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Territorio *
          </label>
          <input
            type="text"
            name="territorio"
            required
            maxLength={100}
            placeholder="Ej. Francia y Bélgica / Mundial"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Idioma destino{" "}
            {tipoDerecho === "Traducción" ? "*" : "(opcional)"}
          </label>
          <input
            type="text"
            name="idioma_destino"
            required={tipoDerecho === "Traducción"}
            maxLength={50}
            placeholder="Ej. Francés, Inglés..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Fecha de cobro *
          </label>
          <input
            type="date"
            name="fecha_cobro"
            required
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Ingreso bruto cobrado (USD) *
          </label>
          <input
            type="number"
            name="ingreso_bruto"
            step="0.01"
            min="0"
            required
            value={ingresoBruto}
            onChange={(e) => setIngresoBruto(e.target.value)}
            placeholder="0.00"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            % Reparto a titulares *
          </label>
          <input
            type="number"
            name="porcentaje_reparto_autor"
            step="0.01"
            min="0"
            max="100"
            required
            value={porcentajeAutor}
            onChange={(e) => setPorcentajeAutor(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="flex flex-col justify-center rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <span className="text-[11px] font-medium text-slate-500">
            Cuota bruta atribuible al contrato
          </span>
          <span className="font-mono text-sm font-semibold text-slate-900">
            ${Number.isFinite(cuotaCalculada) ? cuotaCalculada.toFixed(2) : "0.00"}
          </span>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
        >
          {isPending ? "Registrando..." : "Registrar derecho subsidiario"}
        </button>
      </div>
    </form>
  );
}