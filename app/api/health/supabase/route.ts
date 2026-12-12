import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

/**
 * Health check endpoint to verify Supabase connectivity from the Next.js server.
 * GET /api/health/supabase
 */
export async function GET() {
  try {
    const supabase = await createClient();

    const { data: claimsData, error: authError } =
      await supabase.auth.getClaims();

    const { count, error: dbError } = await supabase
      .from("paises_convenios_fiscales")
      .select("id_pais", { count: "exact", head: true });

    const ok = !authError && !dbError;

    return NextResponse.json(
      {
        ok,
        auth: {
          ok: !authError,
          hasSession: Boolean(claimsData?.claims),
          error: authError?.message ?? null,
        },
        database: {
          ok: !dbError,
          table: "paises_convenios_fiscales",
          count: count ?? null,
          code: dbError?.code ?? null,
          error: dbError?.message ?? null,
        },
      },
      { status: ok ? 200 : 503 },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown connection error";
    return NextResponse.json(
      {
        ok: false,
        error: message,
      },
      { status: 500 },
    );
  }
}
