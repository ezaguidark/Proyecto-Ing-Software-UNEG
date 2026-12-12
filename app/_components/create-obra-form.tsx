"use client";

import { useActionState, useEffect, useRef } from "react";
import { createObraAction, type ObraFormState } from "@/app/actions/obras";
import {
  CATEGORIAS_OBRA,
  IDIOMAS_DISPONIBLES,
} from "@/domain/catalogos-editoriales";

const INITIAL_STATE: ObraFormState = { error: null, success: null };

export function CreateObraForm() {
  const [state, formAction, isPending] = useActionState(
    createObraAction,
    INITIAL_STATE,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
    }
  }, [state.success]);

  return (
    <form ref={formRef} action={formAction} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-1">
          <label
            htmlFor="titulo"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Título *
          </label>
          <input
            id="titulo"
            name="titulo"
            type="text"
            required
            placeholder="Ej. Memorias de Guayana"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="genero"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Género
          </label>
          <select
            id="genero"
            name="genero"
            defaultValue={CATEGORIAS_OBRA[0]}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          >
            {CATEGORIAS_OBRA.map((categoria) => (
              <option key={categoria} value={categoria}>
                {categoria}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="idioma_original"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Idioma original *
          </label>
          <select
            id="idioma_original"
            name="idioma_original"
            required
            defaultValue="Español"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          >
            {IDIOMAS_DISPONIBLES.map((idioma) => (
              <option key={idioma.codigo} value={idioma.codigo}>
                {idioma.etiqueta}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label
          htmlFor="sinopsis"
          className="mb-1 block text-xs font-medium text-slate-700"
        >
          Sinopsis
        </label>
        <textarea
          id="sinopsis"
          name="sinopsis"
          rows={2}
          placeholder="Breve descripción de la obra..."
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
        />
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
        disabled={isPending}
        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
      >
        {isPending ? "Guardando..." : "Registrar obra"}
      </button>
    </form>
  );
}