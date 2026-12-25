export function Subsistema2Workspace() {
  return (
    <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
        Subsistema 2 · En preparación
      </p>
      <h2 className="mt-2 text-xl font-bold text-slate-900">
        Producción, Inventario y Consignación
      </h2>
      <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
        Aquí se gestionarán las órdenes de producción gráfica, librerías y
        cadenas, movimientos de inventario (envíos en consignación, ventas en
        caja y devoluciones) y saldos en depósito.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2 text-xs font-mono text-slate-500">
        <span className="rounded-full bg-slate-100 px-3 py-1">
          ordenes_produccion
        </span>
        <span className="rounded-full bg-slate-100 px-3 py-1">
          librerias_cadenas
        </span>
        <span className="rounded-full bg-slate-100 px-3 py-1">
          movimientos_inventario
        </span>
        <span className="rounded-full bg-slate-100 px-3 py-1">
          saldos_consignacion
        </span>
      </div>
    </section>
  );
}
