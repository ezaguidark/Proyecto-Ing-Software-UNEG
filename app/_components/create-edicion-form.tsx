"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import { z } from "zod";

export interface ObraOption {
  id_obra: string;
  titulo: string;
}

const edicionSchema = z.object({
  id_obra: z.string().uuid("Selecciona una obra del catálogo."),
  isbn: z.string().min(10, "El ISBN debe tener al menos 10 caracteres."),
  formato: z.enum(["Tapa dura", "Bolsillo", "Ebook", "Audiolibro", "Club de lectores"]),
  precio_venta_publico: z.coerce.number().positive("El PVP debe ser mayor a 0."),
  stock_actual_almacen: z.coerce
    .number()
    .int("El stock debe ser un número entero.")
    .min(0, "El stock no puede ser negativo."),
  estado_catalogo: z.enum(["Activa", "En riesgo", "Out-of-print"]),
});

export function CreateEdicionForm({ obras }: { obras: ObraOption[] }) {
  const router = useRouter();
  const [idObra, setIdObra] = useState<string>(obras[0]?.id_obra ?? "");
  const [isbn, setIsbn] = useState("");
  const [formato, setFormato] = useState<string>("Tapa dura");
  const [pvp, setPvp] = useState<string>("24.99");
  const [stock, setStock] = useState<string>("500");
  const [estadoCatalogo, setEstadoCatalogo] = useState<string>("Activa");

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const parsed = edicionSchema.safeParse({
      id_obra: idObra || obras[0]?.id_obra,
      isbn: isbn.trim(),
      formato,
      precio_venta_publico: pvp,
      stock_actual_almacen: stock,
      estado_catalogo: estadoCatalogo,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Revisa los datos de la edición.");
      return;
    }

    setLoading(true);

    const { error: insertError } = await supabase.from("ediciones").insert(parsed.data);

    setLoading(false);

    if (insertError) {
      if (insertError.code === "23505") {
        setError("Ese ISBN ya está asignado a otra edición en el catálogo.");
      } else {
        setError(insertError.message);
      }
      return;
    }

    setIsbn("");
    setSuccess("Edición registrada con éxito.");
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
          {success}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Obra intelectual *
          </label>
          <select
            required
            value={idObra || obras[0]?.id_obra || ""}
            onChange={(e) => setIdObra(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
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
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Código ISBN único *
          </label>
          <input
            type="text"
            required
            value={isbn}
            onChange={(e) => setIsbn(e.target.value)}
            placeholder="Ej. 978-980-12-3456-7"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Formato comercial *
          </label>
          <select
            value={formato}
            onChange={(e) => setFormato(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          >
            <option value="Tapa dura">Tapa dura</option>
            <option value="Bolsillo">Bolsillo</option>
            <option value="Ebook">Ebook</option>
            <option value="Audiolibro">Audiolibro</option>
            <option value="Club de lectores">Club de lectores</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Precio Venta Público (USD) *
          </label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            required
            value={pvp}
            onChange={(e) => setPvp(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Stock inicial en almacén *
          </label>
          <input
            type="number"
            min="0"
            required
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Estado en catálogo *
          </label>
          <select
            value={estadoCatalogo}
            onChange={(e) => setEstadoCatalogo(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          >
            <option value="Activa">Activa</option>
            <option value="En riesgo">En riesgo</option>
            <option value="Out-of-print">Out-of-print</option>
          </select>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={loading || obras.length === 0}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
        >
          {loading ? "Guardando..." : "Registrar edición"}
        </button>
      </div>
    </form>
  );
}