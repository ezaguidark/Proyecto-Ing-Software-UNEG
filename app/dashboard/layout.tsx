import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AppHeader } from "@/app/_components/app-header";
import { DashboardSidebar } from "@/app/_components/dashboard-sidebar";
import { requireAuthenticatedProfile } from "@/utils/supabase/auth";

async function DashboardShell({ children }: { children: React.ReactNode }) {
  await connection();
  const { user, profile } = await requireAuthenticatedProfile();

  if (!profile || !profile.activo) {
    return (
      <div className="min-h-screen flex flex-col">
        <AppHeader
          areaLabel="Panel Operativo Editorial"
          nombreMostrar={user.email ?? "Usuario"}
          email={user.email ?? ""}
          rol={null}
        />
        <main className="mx-auto w-full max-w-3xl p-6">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
            <h2 className="font-semibold">Perfil no disponible o inactivo</h2>
            <p className="mt-1">
              Tu sesión está autenticada, pero no existe un perfil activo en{" "}
              <code className="font-mono">perfiles_usuario</code>.
            </p>
          </div>
        </main>
      </div>
    );
  }

  if (profile.rol === "TITULAR_DERECHOS") {
    redirect("/portal");
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      <DashboardSidebar
        nombreMostrar={profile.nombre_mostrar}
        email={user.email ?? ""}
        rol={profile.rol}
      />
      <div className="flex-1 min-w-0">
        <main className="mx-auto w-full max-w-6xl px-6 py-8">{children}</main>
      </div>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center p-6 text-sm text-slate-500">
          Cargando panel operativo...
        </div>
      }
    >
      <DashboardShell>{children}</DashboardShell>
    </Suspense>
  );
}
