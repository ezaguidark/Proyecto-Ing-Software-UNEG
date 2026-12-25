export function Subsistema4Workspace() {
  return (
    <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
        Subsistema 4 · En preparación
      </p>
      <h2 className="mt-2 text-xl font-bold text-slate-900">
        Vigencia Contractual y Alertas
      </h2>
      <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
        Aquí se monitoreará el vencimiento de contratos editoriales, el riesgo
        de agotamiento de stock (out-of-print) y las notificaciones
        automatizadas con n8n.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2 text-xs font-mono text-slate-500">
        <span className="rounded-full bg-slate-100 px-3 py-1">
          alertas_contractuales
        </span>
        <span className="rounded-full bg-slate-100 px-3 py-1">
          contratos (vigencia)
        </span>
        <span className="rounded-full bg-slate-100 px-3 py-1">
          integración n8n
        </span>
      </div>
    </section>
  );
}
