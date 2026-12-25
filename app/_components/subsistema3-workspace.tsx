export function Subsistema3Workspace() {
  return (
    <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
        Subsistema 3 · En preparación
      </p>
      <h2 className="mt-2 text-xl font-bold text-slate-900">
        Liquidaciones Semestrales y Anticipos
      </h2>
      <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
        Aquí se ejecutará el motor semestral de liquidación de regalías,
        constitución y liberación de reservas rodantes, amortización de
        anticipos (earn-out) y cálculo de retenciones fiscales internacionales.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2 text-xs font-mono text-slate-500">
        <span className="rounded-full bg-slate-100 px-3 py-1">
          periodos_liquidacion
        </span>
        <span className="rounded-full bg-slate-100 px-3 py-1">
          reservas_devolucion
        </span>
        <span className="rounded-full bg-slate-100 px-3 py-1">
          liquidaciones_semestrales
        </span>
        <span className="rounded-full bg-slate-100 px-3 py-1">
          detalle_calculo_tramos
        </span>
        <span className="rounded-full bg-slate-100 px-3 py-1">
          detalle_liquidacion_participantes
        </span>
      </div>
    </section>
  );
}
