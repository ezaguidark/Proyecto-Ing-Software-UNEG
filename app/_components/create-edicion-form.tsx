"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
  createEdicionAction,
  type EdicionFormState,
} from "@/app/actions/ediciones";

export interface ObraOption {
  id_obra: string;
  titulo: string;
}

const INITIAL_STATE: EdicionFormState = { error: null, success: null };

function generarIsbn13Valido(): string {
  const prefijo = "978";
  const grupo = "980";
  const editorial = Math.floor(1000 + Math.random() * 9000).toString();
  const titulo = Math.floor(10 + Math.random() * 90).toString();
  const base12 = `${prefijo}${grupo}${editorial}${titulo}`;

  let suma = 0;
  for (let i = 0; i < 12; i++) {
    const digito = Number(base12[i]);
    suma += i % 2 === 0 ? digito : digito * 3;
  }

  const digitoControl = (10 - (suma % 10)) % 10;
  return `${prefijo}-${grupo}-${editorial}-${titulo}-${digitoControl}`;
}

export function CreateEdicionForm({ obras }: { obras: ObraOption[] }) {
  const [state, formAction, isPending] = useActionState(
    createEdicionAction,
    INITIAL_STATE,
  );
  const [isbn, setIsbn] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
      setIsbn("");
    }
  }, [state.success]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label
            htmlFor="id_obra"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Obra intelectual *
          </label>
          <select
            id="id_obra"
            name="id_obra"
            required
            defaultValue={obras[0]?.id_obra ?? ""}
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
            htmlFor="isbn"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Código ISBN único (13 o 10) *
          </label>
          <div className="flex rounded-lg border border-slate-300 bg-white focus-within:border-slate-900">
            <input
              id="isbn"
              name="isbn"
              type="text"
              required
              value={isbn}
              onChange={(e) => setIsbn(e.target.value)}
              placeholder="Ej. 978-980-1234-56-7"
              className="w-full rounded-l-lg px-3 py-2 font-mono text-sm text-slate-900 outline-none"
            />
            <button
              type="button"
              onClick={() => setIsbn(generarIsbn13Valido())}
              title="Generar ISBN-13 válido de prueba"
              className="shrink-0 rounded-r-lg border-l border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 cursor-pointer"
            >
              Generar
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="formato"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Formato comercial *
          </label>
          <select
            id="formato"
            name="formato"
            defaultValue="Tapa dura"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          >
            <option value="Tapa dura">Tapa dura</option>
            <option value="Bolsillo">Bolsillo</option>
            <option value="Ebook">Ebook</option>
            <option value="Audiolibro">Audiolibro</option>
            <option value="Club de lectores">Club de lectores</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="precio_venta_publico"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Precio Venta Público (USD) *
          </label>
          <input
            id="precio_venta_publico"
            name="precio_venta_publico"
            type="number"
            step="0.01"
            min="0.01"
            required
            defaultValue="24.99"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="stock_actual_almacen"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Stock inicial en almacén *
          </label>
          <input
            id="stock_actual_almacen"
            name="stock_actual_almacen"
            type="number"
            min="0"
            required
            defaultValue="500"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="estado_catalogo"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Estado en catálogo *
          </label>
          <select
            id="estado_catalogo"
            name="estado_catalogo"
            defaultValue="Activa"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          >
            <option value="Activa">Activa</option>
            <option value="En riesgo">En riesgo</option>
            <option value="Out-of-print">Out-of-print</option>
          </select>
        </div>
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
          disabled={isPending || obras.length === 0}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
        >
          {isPending ? "Guardando..." : "Registrar edición"}
        </button>
      </div>
    </form>
  );
}