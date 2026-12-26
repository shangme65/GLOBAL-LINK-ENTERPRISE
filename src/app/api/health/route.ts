import { NextResponse } from "next/server";
import { validateEnvironment } from "@/lib/env";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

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
      },
      { status: 503 }
    );
  }

  try {
    await prisma.$queryRaw`SELECT 1`;

    return NextResponse.json({
      status: "ready",
      database: "connected",
    });
  } catch (error) {
    console.error("Health check database failure:", error);
    return NextResponse.json(
      {
        status: "degraded",
        database: "unavailable",
      },
      { status: 503 }
    );
  }
}
