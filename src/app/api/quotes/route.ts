import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getAvailableServices,
  getQuote,
  PricingUnavailableError,
} from "@/lib/quotes";
import { quoteSchema } from "@/lib/shipments";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ services: await getAvailableServices() });
  } catch (error) {
    console.error("Failed to load services:", error);
    return NextResponse.json(
      { error: "Failed to load services" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = quoteSchema.parse(await request.json());
    return NextResponse.json({ quote: await getQuote(body) });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid quote details", issues: error.issues },
        { status: 400 }
      );
    }
    if (error instanceof PricingUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }

    console.error("Failed to calculate quote:", error);
    return NextResponse.json(
      { error: "Failed to calculate quote" },
      { status: 500 }
    );
  }
}
