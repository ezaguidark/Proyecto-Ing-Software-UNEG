import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  getHomePathForRole,
  getOptionalAuthenticatedProfile,
} from "@/utils/supabase/auth";

async function HomeGate() {
  const session = await getOptionalAuthenticatedProfile();

  if (!session) {
    redirect("/login");
  }

  if (!session.profile || !session.profile.activo) {
    redirect("/portal");
  }

  return redirect(getHomePathForRole(session.profile.rol));
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center p-6 text-sm text-slate-500">
          Verificando sesión...
        </main>
      }
    >
      <HomeGate />
    </Suspense>
  );
}
