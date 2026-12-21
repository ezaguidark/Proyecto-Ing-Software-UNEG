"use client";

import { useActionState, useRef } from "react";
import {
  createObraAction,
  type ObraFormState,
  updateObraAction,
} from "@/app/actions/obras";
import {
  CATEGORIAS_OBRA,
  IDIOMAS_DISPONIBLES,
} from "@/domain/catalogos-editoriales";

export interface ObraEditable {
  id_obra: string;
  titulo: string;
  genero: string | null;
  idioma_original: string;
  sinopsis: string | null;
}

const INITIAL_STATE: ObraFormState = { error: null, success: null };

function resolveIdiomaValue(rawIdioma?: string): string {
  if (!rawIdioma) return "es";
  const byCode = IDIOMAS_DISPONIBLES.find((i) => i.codigo === rawIdioma);
  if (byCode) return byCode.codigo;

  const byLabel = IDIOMAS_DISPONIBLES.find(
    (i) => i.etiqueta.toLowerCase() === rawIdioma.trim().toLowerCase(),
  );
  return byLabel ? byLabel.codigo : rawIdioma;
}

export function CreateObraForm({
  initialData = null,
  onCancelEdit,
  onUpdated,
}: {
  initialData?: ObraEditable | null;
  onCancelEdit?: () => void;
  onUpdated?: (message: string) => void;
}) {
  const isEditing = Boolean(initialData);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, isPending] = useActionState(
    async (prevState: ObraFormState, formData: FormData) => {
      const action = isEditing ? updateObraAction : createObraAction;
      const result = await action(prevState, formData);
      if (result.success) {
        if (isEditing) {
          onUpdated?.(result.success);
        } else {
          formRef.current?.reset();
        }
      }
      return result;
    },
    INITIAL_STATE,
  );

  const generoActual = initialData?.genero ?? CATEGORIAS_OBRA[0];
  const generoPersonalizado =
    initialData?.genero &&
    !CATEGORIAS_OBRA.includes(
      initialData.genero as (typeof CATEGORIAS_OBRA)[number],
    )
      ? initialData.genero
      : null;

  const idiomaActual = resolveIdiomaValue(initialData?.idioma_original);
  const idiomaPersonalizado =
    idiomaActual && !IDIOMAS_DISPONIBLES.some((i) => i.codigo === idiomaActual)
      ? idiomaActual
      : null;

  return (
    <form ref={formRef} action={formAction} className="space-y-3">
      {initialData && (
        <input type="hidden" name="id_obra" value={initialData.id_obra} />
      )}

      {isEditing && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <span>
            Editando obra:{" "}
            <strong className="font-semibold">{initialData?.titulo}</strong>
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
            defaultValue={initialData?.titulo ?? ""}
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
            defaultValue={generoActual}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          >
            {generoPersonalizado && (
              <option value={generoPersonalizado}>{generoPersonalizado}</option>
            )}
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
            defaultValue={idiomaActual}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
          >
            {idiomaPersonalizado && (
              <option value={idiomaPersonalizado}>{idiomaPersonalizado}</option>
            )}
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
          defaultValue={initialData?.sinopsis ?? ""}
          placeholder="Breve descripción de la obra..."
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
        />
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
          disabled={isPending}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
        >
          {isPending
            ? "Guardando..."
            : isEditing
              ? "Guardar cambios"
              : "Registrar obra"}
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
