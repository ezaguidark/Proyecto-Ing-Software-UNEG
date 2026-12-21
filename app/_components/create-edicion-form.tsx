"use client";

import { useActionState, useRef, useState } from "react";
import {
  createEdicionAction,
  type EdicionFormState,
  updateEdicionAction,
} from "@/app/actions/ediciones";

export interface ObraOption {
  id_obra: string;
  titulo: string;
}

export interface EdicionEditable {
  id_edicion: string;
  id_obra: string;
  isbn: string;
  formato: string;
  precio_venta_publico: number;
  stock_actual_almacen: number;
  estado_catalogo: string;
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

export function CreateEdicionForm({
  obras,
  initialData = null,
  onCancelEdit,
  onUpdated,
}: {
  obras: ObraOption[];
  initialData?: EdicionEditable | null;
  onCancelEdit?: () => void;
  onUpdated?: (message: string) => void;
}) {
  const isEditing = Boolean(initialData);
  const [isbn, setIsbn] = useState(initialData?.isbn ?? "");
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, isPending] = useActionState(
    async (prevState: EdicionFormState, formData: FormData) => {
      const action = isEditing ? updateEdicionAction : createEdicionAction;
      const result = await action(prevState, formData);
      if (result.success) {
        if (isEditing) {
          onUpdated?.(result.success);
        } else {
          formRef.current?.reset();
          setIsbn("");
        }
      }
      return result;
    },
    INITIAL_STATE,
  );

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      {initialData && (
        <input
          type="hidden"
          name="id_edicion"
          value={initialData.id_edicion}
        />
      )}

      {isEditing && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <span>
            Editando edición{" "}
            <strong className="font-mono">{initialData?.isbn}</strong> — Obra,
            ISBN, formato y stock (controlado por movimientos) son inmutables.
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

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label
            htmlFor="id_obra"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Obra intelectual {isEditing ? "(inmutable)" : "*"}
          </label>
          <select
            id="id_obra"
            name="id_obra"
            required
            disabled={isEditing}
            defaultValue={initialData?.id_obra ?? obras[0]?.id_obra ?? ""}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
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
            Código ISBN {isEditing ? "(inmutable)" : "único (13 o 10) *"}
          </label>
          <div className="flex rounded-lg border border-slate-300 bg-white focus-within:border-slate-900">
            <input
              id="isbn"
              name="isbn"
              type="text"
              required
              disabled={isEditing}
              value={isbn}
              onChange={(e) => setIsbn(e.target.value)}
              placeholder="Ej. 978-980-1234-56-7"
              className="w-full rounded-lg px-3 py-2 font-mono text-sm text-slate-900 outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
            />
            {!isEditing && (
              <button
                type="button"
                onClick={() => setIsbn(generarIsbn13Valido())}
                title="Generar ISBN-13 válido de prueba"
                className="shrink-0 rounded-r-lg border-l border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 cursor-pointer"
              >
                Generar
              </button>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="formato"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Formato comercial {isEditing ? "(inmutable)" : "*"}
          </label>
          <select
            id="formato"
            name="formato"
            disabled={isEditing}
            defaultValue={initialData?.formato ?? "Tapa dura"}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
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
            defaultValue={
              initialData
                ? Number(initialData.precio_venta_publico).toString()
                : "24.99"
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="stock_actual_almacen"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            {isEditing
              ? "Stock en almacén (vía inventario)"
              : "Stock inicial en almacén *"}
          </label>
          <input
            id="stock_actual_almacen"
            name="stock_actual_almacen"
            type="number"
            min="0"
            required
            disabled={isEditing}
            defaultValue={
              initialData
                ? initialData.stock_actual_almacen.toString()
                : "500"
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-slate-900 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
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
            defaultValue={initialData?.estado_catalogo ?? "Activa"}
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

      {state.success && !isEditing && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
          {state.success}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {isEditing && onCancelEdit && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 cursor-pointer"
          >
            Cancelar
          </button>
        )}

        <button
          type="submit"
          disabled={isPending || (!isEditing && obras.length === 0)}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
        >
          {isPending
            ? "Guardando..."
            : isEditing
              ? "Guardar cambios"
              : "Registrar edición"}
        </button>
      </div>
    </form>
  );
}
