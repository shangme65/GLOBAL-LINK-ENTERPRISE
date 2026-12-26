import { NextResponse } from "next/server";
import { validateEnvironment } from "@/lib/env";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const noStoreHeaders = {
  "Cache-Control": "no-store, max-age=0",
};

export async function GET() {
  const environment = validateEnvironment(
    process.env,
    process.env.NODE_ENV === "production"
  );

  if (!environment.valid) {
    return NextResponse.json(
      {
        status: "degraded",
        environment,
        timestamp: new Date().toISOString(),
      },
      { status: 503, headers: noStoreHeaders }
    );
  }

  try {
    await prisma.$queryRaw`SELECT 1`;

    return NextResponse.json({
      status: "ready",
      database: "connected",
      timestamp: new Date().toISOString(),
    }, { headers: noStoreHeaders });
  } catch (error) {
    console.error("Health check database failure:", error);
    return NextResponse.json(
      {
        status: "degraded",
        database: "unavailable",
        timestamp: new Date().toISOString(),
      },
      { status: 503, headers: noStoreHeaders }
    );
  }
}
