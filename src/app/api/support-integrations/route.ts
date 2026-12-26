import { NextResponse } from "next/server";
import { z } from "zod";
import {
  convertCurrency,
  getCustomsTaxAssessment,
} from "@/lib/support-integrations";

const assessmentSchema = z.object({
  origin: z.string().trim().min(1),
  destination: z.string().trim().min(1),
  declaredValue: z.number().nonnegative(),
  currency: z.string().trim().min(1).default("USD"),
  description: z.string().trim().max(1000).optional(),
});

const conversionSchema = z.object({
  amount: z.number().nonnegative(),
  fromCurrency: z.string().trim().min(1),
  toCurrency: z.string().trim().min(1),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();

    if (body.operation === "assessment") {
      return NextResponse.json({
        assessment: await getCustomsTaxAssessment(
          assessmentSchema.parse(body)
        ),
      });
    }

    if (body.operation === "convert") {
      return NextResponse.json({
        conversion: await convertCurrency(
          conversionSchema.parse(body)
        ),
      });
    }

    return NextResponse.json(
      { error: "Unsupported operation" },
      { status: 400 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid supporting integration request", issues: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Supporting integration failed",
      },
      { status: 503 }
    );
  }
}
