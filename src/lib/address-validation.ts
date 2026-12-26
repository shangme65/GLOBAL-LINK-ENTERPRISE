type AddressValidationAddress = {
  label: string;
  type: "sender" | "recipient";
  name: string;
  company?: string;
  phone?: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
};

export type AddressValidationResult = {
  valid: boolean;
  issues: string[];
  normalizedAddress?: AddressValidationAddress;
};

export async function validateAddressLive(
  address: AddressValidationAddress
): Promise<AddressValidationResult> {
  const baseUrl = process.env.ADDRESS_VALIDATION_API_BASE_URL?.trim();
  const token = process.env.ADDRESS_VALIDATION_API_TOKEN?.trim();

  if (!baseUrl || !token) {
    throw new Error(
      "Live address validation requires ADDRESS_VALIDATION_API_BASE_URL and ADDRESS_VALIDATION_API_TOKEN"
    );
  }

  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/validate`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(address),
  });
  const text = await response.text();

  if (!response.ok) {
    throw new Error(
      `Address validation API failed (${response.status})${text ? `: ${text.slice(0, 300)}` : ""}`
    );
  }

  const result = text ? JSON.parse(text) : {};
  if (typeof result.valid !== "boolean") {
    throw new Error("Address validation API response is missing valid");
  }

  return {
    valid: result.valid,
    issues: Array.isArray(result.issues)
      ? result.issues.map(String)
      : [],
    normalizedAddress: result.normalizedAddress,
  };
}
