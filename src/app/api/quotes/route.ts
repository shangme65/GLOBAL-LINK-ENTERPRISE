import { NextResponse } from "next/server";
import { z } from "zod";
import {
  calculateShippingQuote,
  quoteSchema,
} from "@/lib/shipments";

export async function POST(request: Request) {
  try {
    const body = quoteSchema.parse(await request.json());
    return NextResponse.json({
      quote: calculateShippingQuote(body),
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

    console.error("Failed to calculate quote:", error);
    return NextResponse.json(
      { error: "Failed to calculate quote" },
      { status: 500 }
    );
  }
}
