import { NextResponse } from "next/server";
import { z } from "zod";
import { addressSchema, validateAddress } from "@/lib/shipments";
import { validateAddressLive } from "@/lib/address-validation";

export async function POST(request: Request) {
  try {
    const address = addressSchema.parse(await request.json());
    const result = process.env.ADDRESS_VALIDATION_API_BASE_URL?.trim()
      ? await validateAddressLive(address)
      : validateAddress(address); // Format checks only until a service is set

    return NextResponse.json({
      address,
      ...result,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid address", issues: error.issues, valid: false },
        { status: 400 }
      );
    }

    const message =
      error instanceof Error
        ? error.message
        : "Failed to validate address";
    return NextResponse.json(
      { error: message, valid: false },
      { status: 503 }
    );
  }
}
