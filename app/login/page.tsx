import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoginForm } from "@/app/_components/login-form";
import {
  getHomePathForRole,
  getOptionalAuthenticatedProfile,
} from "@/utils/supabase/auth";

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await getOptionalAuthenticatedProfile();

  if (session?.profile?.activo) {
    redirect(getHomePathForRole(session.profile.rol));
  }

  const params = await searchParams;
  const nextPath = typeof params.next === "string" ? params.next : "";

  return <LoginForm nextPath={nextPath} />;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Proyecto Ing. Software UNEG · Grupo 4
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Acceso al Sistema Editorial
          </h1>
          <p className="text-sm text-slate-600">
            Inicia sesión con tu cuenta de Supabase Auth para entrar al panel
            operativo o al portal de titulares.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="py-8 text-center text-sm text-slate-500">
              Cargando formulario...
            </div>
          }
        >
          <LoginContent searchParams={searchParams} />
        </Suspense>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 space-y-1">
          <p className="font-semibold text-slate-800">Rutas según rol (RBAC):</p>
          <p>
            • <span className="font-mono">/dashboard</span>: Personal interno (
            <span className="font-mono">ADMIN_FINANCIERO</span>,{" "}
            <span className="font-mono">EDITOR</span>,{" "}
            <span className="font-mono">LOGISTICA</span>)
          </p>
          <p>
            • <span className="font-mono">/portal</span>: Autores y agentes (
            <span className="font-mono">TITULAR_DERECHOS</span>)
          </p>
        </div>
      </div>
    </main>
  );
}
