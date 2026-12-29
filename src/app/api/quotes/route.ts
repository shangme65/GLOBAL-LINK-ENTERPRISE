import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { QuoteError } from "@/lib/easyship";
import { getQuotes } from "@/lib/quotes";
import { checkRateLimit } from "@/lib/rate-limit";
import { quoteSchema } from "@/lib/shipments";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = quoteSchema.parse(await request.json());

    // Each live lookup can cost money.
    const limit = checkRateLimit(`quote:${session.user.id}`, 20, 10 * 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many quotes. Please wait a few minutes and try again." },
        { status: 429 }
      );
    }

    return NextResponse.json({ quotes: await getQuotes(body, session.user.id) });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      return NextResponse.json(
        {
          error: `Check the shipment details: ${issue.path.join(" ")} - ${issue.message}`,
          issues: error.issues,
        },
        { status: 400 }
      );
    }
    if (error instanceof QuoteError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }

    console.error("Failed to calculate quote:", error);
    return NextResponse.json(
      { error: "Failed to calculate quote" },
      { status: 500 }
    );
  }
}
