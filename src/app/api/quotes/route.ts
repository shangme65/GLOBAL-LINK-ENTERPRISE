import { NextResponse } from "next/server";
import { z } from "zod";
import { quoteSchema } from "@/lib/shipments";
import { getLiveQuote, getLiveCarrierServices } from "@/lib/live-quote";

export async function GET() {
  try {
    const services = await getLiveCarrierServices();
    return NextResponse.json({ services });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to discover carrier services",
      },
      { status: 503 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = quoteSchema.parse(await request.json());
    const quote = await getLiveQuote(body);
    return NextResponse.json({
      quote,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: "Invalid quote details",
          issues: error.issues,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to calculate live quote",
      },
      { status: 503 }
    );
  }
}
