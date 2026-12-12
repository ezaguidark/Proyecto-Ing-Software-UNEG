"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import { z } from "zod";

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

const titularSchema = z.object({
  nombre_completo: z.string().min(3, "El nombre debe tener al menos 3 caracteres."),
  rol_principal: z.enum(["Autor", "Coautor", "Ilustrador", "Traductor", "Agente"]),
  id_pais_residencia: z.coerce.number().int().positive("Selecciona un país de residencia fiscal."),
  identificacion_fiscal: z.string().min(4, "Ingresa una identificación fiscal válida."),
  email: z.string().email("Ingresa un correo electrónico válido."),
  id_agente: z.string().uuid().nullable(),
  porcentaje_comision_agente: z.coerce
    .number()
    .min(0, "La comisión no puede ser negativa.")
    .max(50, "La comisión del agente no debería superar el 50%."),
});

export function CreateTitularForm({
  paises,
  agentes,
}: {
  paises: PaisOption[];
  agentes: AgenteOption[];
}) {
  const router = useRouter();
  const [nombreCompleto, setNombreCompleto] = useState("");
  const [rolPrincipal, setRolPrincipal] = useState<string>("Autor");
  const [idPais, setIdPais] = useState<string>(paises[0]?.id_pais?.toString() ?? "");
  const [identificacionFiscal, setIdentificacionFiscal] = useState("");
  const [email, setEmail] = useState("");
  const [idAgente, setIdAgente] = useState<string>("");
  const [comisionAgente, setComisionAgente] = useState<string>("0");
  const [banco, setBanco] = useState("");
  const [cuentaBancaria, setCuentaBancaria] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!
  );

  const esAgente = rolPrincipal === "Agente";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const parsed = titularSchema.safeParse({
      nombre_completo: nombreCompleto.trim(),
      rol_principal: rolPrincipal,
      id_pais_residencia: idPais,
      identificacion_fiscal: identificacionFiscal.trim(),
      email: email.trim(),
      id_agente: !esAgente && idAgente ? idAgente : null,
      porcentaje_comision_agente: !esAgente && idAgente ? comisionAgente : 0,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Revisa los datos ingresados.");
      return;
    }

    setLoading(true);

    const datosBancarios =
      banco.trim() || cuentaBancaria.trim()
        ? { banco: banco.trim(), cuenta: cuentaBancaria.trim() }
        : null;

    const { error: insertError } = await supabase.from("titulares_derechos").insert({
      ...parsed.data,
      datos_bancarios: datosBancarios,
    });

    setLoading(false);

    if (insertError) {
      if (insertError.code === "23505") {
        setError("Ya existe un titular registrado con esa identificación fiscal o correo.");
      } else {
        setError(insertError.message);
      }
      return;
    }

    setNombreCompleto("");
    setIdentificacionFiscal("");
    setEmail("");
    setIdAgente("");
    setComisionAgente("0");
    setBanco("");
    setCuentaBancaria("");
    setSuccess("Titular de derechos registrado correctamente.");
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
            Nombre completo o razón social *
          </label>
          <input
            type="text"
            required
            value={nombreCompleto}
            onChange={(e) => setNombreCompleto(e.target.value)}
            placeholder="Ej. Elena Rostova"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Rol principal *
          </label>
          <select
            value={rolPrincipal}
            onChange={(e) => setRolPrincipal(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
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
            required
            value={idPais}
            onChange={(e) => setIdPais(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          >
            {paises.length === 0 ? (
              <option value="">Sin países cargados en catálogo</option>
            ) : (
              paises.map((p) => (
                <option key={p.id_pais} value={p.id_pais}>
                  {p.nombre_pais} ({p.codigo_iso} · Ret. {p.porcentaje_retencion_estandar}%)
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Identificación fiscal (RIF / NIF / TIN) *
          </label>
          <input
            type="text"
            required
            value={identificacionFiscal}
            onChange={(e) => setIdentificacionFiscal(e.target.value)}
            placeholder="Ej. V-24963880"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Correo electrónico *
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="autor@ejemplo.com"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        {!esAgente && (
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Agente literario (opcional)
            </label>
            <select
              value={idAgente}
              onChange={(e) => setIdAgente(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              <option value="">Sin agente (representación directa)</option>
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
              Comisión del agente (%)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="50"
              value={comisionAgente}
              onChange={(e) => setComisionAgente(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Banco receptor (opcional)
          </label>
          <input
            type="text"
            value={banco}
            onChange={(e) => setBanco(e.target.value)}
            placeholder="Ej. Banco Mercantil / Chase"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Nro. Cuenta / IBAN (opcional)
          </label>
          <input
            type="text"
            value={cuentaBancaria}
            onChange={(e) => setCuentaBancaria(e.target.value)}
            placeholder="Ej. ES91 2100 0418..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={loading || paises.length === 0}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
        >
          {loading ? "Guardando..." : "Registrar titular"}
        </button>
      </div>
    </form>
  );
}