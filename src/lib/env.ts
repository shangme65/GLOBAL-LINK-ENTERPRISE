import { z } from "zod";

const coreEnvironmentSchema = z.object({
  DATABASE_URL: z.string().url(),
  NEXTAUTH_URL: z.string().url(),
  NEXTAUTH_SECRET: z.string().min(32),
  NEXT_PUBLIC_APP_URL: z.string().url(),
});

const productionEnvironmentSchema = coreEnvironmentSchema.extend({
  CARRIER_WEBHOOK_SECRET: z.string().min(32),
  ADDRESS_VALIDATION_API_BASE_URL: z.string().url().optional(),
  ADDRESS_VALIDATION_API_TOKEN: z.string().min(8).optional(),
  CUSTOMS_TAX_API_BASE_URL: z.string().url(),
  CUSTOMS_TAX_API_TOKEN: z.string().min(8),
  SUPPORT_API_BASE_URL: z.string().url(),
  SUPPORT_API_TOKEN: z.string().min(8),
  ANALYTICS_API_BASE_URL: z.string().url(),
  ANALYTICS_API_TOKEN: z.string().min(8),
  CRON_SECRET: z.string().min(32),
  ALERT_WEBHOOK_URL: z.string().url().optional(),
  EASYSHIP_API_TOKEN: z.string().regex(/^(prod|sand)_/).optional(),
  NOWPAYMENTS_API_KEY: z.string().min(8),
  NOWPAYMENTS_IPN_SECRET: z.string().min(8),
  NOWPAYMENTS_SANDBOX: z.enum(["true", "false"]).optional(),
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
  RESEND_API_KEY: z.string().startsWith("re_"),
  RESEND_FROM_EMAIL: z.string().email(),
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
  // A blank line in an env file means the value is missing, not invalid.
  const provided = Object.fromEntries(
    Object.entries(env).filter(([, value]) => value?.trim())
  );
  return getStatus(productionEnvironmentSchema.safeParse(provided));
}

export function validateEnvironment(
  env: Record<string, string | undefined>,
  production: boolean
) {
  return production
    ? validateProductionEnvironment(env)
    : validateCoreEnvironment(env);
}
