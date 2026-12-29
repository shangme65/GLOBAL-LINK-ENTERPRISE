// Decides what "Initialize Admin" does. The login details always come from the
// server settings and are never sent to the browser.
export type SetupAccount = { id: string; role: string; isInitialAdmin: boolean };

export type SetupDecision = "create" | "update" | "forbidden" | "email-taken";

export function decideSetup(input: {
  ownerExists: boolean;
  callerIsOwner: boolean;
  configuredAccount: SetupAccount | null;
}): SetupDecision {
  if (input.ownerExists && !input.callerIsOwner) return "forbidden";
  if (!input.configuredAccount) return "create";
  // Never promote a registered member: whoever signed up with this address
  // first would become the owner.
  return input.configuredAccount.role === "ADMIN" ? "update" : "email-taken";
}

export function getConfiguredOwner(env: Record<string, string | undefined>) {
  const email = env.ORIGIN_ADMIN_EMAIL?.trim();
  const password = env.ORIGIN_ADMIN_PASSWORD;
  if (!email || !password || password.length < 8) return null;
  return {
    email,
    password,
    name: env.ORIGIN_ADMIN_NAME?.trim() || "Super Admin",
  };
}
