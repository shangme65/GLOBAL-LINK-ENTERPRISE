import { z } from "zod";

const coreEnvironmentSchema = z.object({
  DATABASE_URL: z.string().url(),
  NEXTAUTH_URL: z.string().url(),
  NEXTAUTH_SECRET: z.string().min(32),
  NEXT_PUBLIC_APP_URL: z.string().url(),
});

const productionEnvironmentSchema = coreEnvironmentSchema.extend({
  CARRIER_WEBHOOK_SECRET: z.string().min(32),
  STRIPE_SECRET_KEY: z.string().startsWith("sk_"),
  STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_"),
  TWILIO_ACCOUNT_SID: z.string().startsWith("AC"),
  TWILIO_AUTH_TOKEN: z.string().min(20),
  TWILIO_FROM_NUMBER: z.string().min(5),
  VAPID_PUBLIC_KEY: z.string().min(20),
  VAPID_PRIVATE_KEY: z.string().min(20),
  VAPID_SUBJECT: z
    .string()
    .refine(
      (value) => value.startsWith("mailto:") || value.startsWith("https://"),
      "VAPID_SUBJECT must be a mailto URL or HTTPS URL"
    ),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string().min(20),
  EMAIL_USER: z.string().email(),
  EMAIL_PASSWORD: z.string().min(8),
  ORIGIN_ADMIN_EMAIL: z.string().email(),
  ORIGIN_ADMIN_PASSWORD: z.string().min(8),
});

export type EnvironmentStatus = {
  valid: boolean;
  missing: string[];
  invalid: string[];
};

function getStatus(
  result:
    | { success: true }
    | { success: false; error: z.ZodError }
): EnvironmentStatus {
  if (result.success) {
    return { valid: true, missing: [], invalid: [] };
  }

  const missing: string[] = [];
  const invalid: string[] = [];

  for (const issue of result.error.issues) {
    const key = issue.path[0]?.toString();
    if (!key) continue;

    if (issue.code === "invalid_type" && issue.received === "undefined") {
      missing.push(key);
    } else {
      invalid.push(key);
    }
  }

  return {
    valid: false,
    missing: [...new Set(missing)],
    invalid: [...new Set(invalid)],
  };
}

export function validateCoreEnvironment(
  env: Record<string, string | undefined>
) {
  return getStatus(coreEnvironmentSchema.safeParse(env));
}

export function validateProductionEnvironment(
  env: Record<string, string | undefined>
) {
  return getStatus(productionEnvironmentSchema.safeParse(env));
}

export function validateEnvironment(
  env: Record<string, string | undefined>,
  production: boolean
) {
  return production
    ? validateProductionEnvironment(env)
    : validateCoreEnvironment(env);
}
