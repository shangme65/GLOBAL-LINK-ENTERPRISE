import { NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Public endpoint: responses must never reveal configuration or credentials.
const SETUP_FAILED = "Admin setup could not be completed. Check the server logs.";

function adminExists() {
  return prisma.user.findFirst({
    where: { role: "ADMIN" },
    select: { id: true },
  });
}

export async function GET() {
  try {
    return NextResponse.json({ initialized: Boolean(await adminExists()) });
  } catch (error) {
    console.error("Admin status check failed:", error);
    return NextResponse.json(
      { error: "Failed to check admin status" },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    if (await adminExists()) {
      return NextResponse.json(
        { error: "Admin is already initialized" },
        { status: 409 }
      );
    }

    const email = process.env.ORIGIN_ADMIN_EMAIL?.trim();
    const password = process.env.ORIGIN_ADMIN_PASSWORD;
    const name = process.env.ORIGIN_ADMIN_NAME || "Administrator";

    if (!email || !password || password.length < 8) {
      console.error(
        "Admin setup: ORIGIN_ADMIN_EMAIL and ORIGIN_ADMIN_PASSWORD (min 8 characters) must be set"
      );
      return NextResponse.json({ error: SETUP_FAILED }, { status: 500 });
    }

    // Never promote an existing account: whoever registered this address first
    // would become the owner.
    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existingUser) {
      console.error(
        "Admin setup: ORIGIN_ADMIN_EMAIL already belongs to a registered member"
      );
      return NextResponse.json({ error: SETUP_FAILED }, { status: 500 });
    }

    await prisma.user.create({
      data: {
        email,
        password: await hash(password, 12),
        name,
        role: "ADMIN",
        isInitialAdmin: true,
        isEmailVerified: true,
      },
    });

    return NextResponse.json({ initialized: true }, { status: 201 });
  } catch (error) {
    console.error("Admin setup failed:", error);
    return NextResponse.json({ error: SETUP_FAILED }, { status: 500 });
  }
}
