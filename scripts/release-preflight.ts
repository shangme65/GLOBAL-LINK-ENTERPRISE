import { prisma } from "../src/lib/prisma";
import { validateProductionEnvironment } from "../src/lib/env";
import Stripe from "stripe";

async function main() {
  const environment = validateProductionEnvironment(process.env);

  if (!environment.valid) {
    console.error("FAIL production environment");
    if (environment.missing.length) {
      console.error(`Missing: ${environment.missing.join(", ")}`);
    }
    if (environment.invalid.length) {
      console.error(`Invalid: ${environment.invalid.join(", ")}`);
    }
    process.exitCode = 1;
  } else {
    console.log("PASS production environment");
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    console.log("PASS database connectivity");
  } catch (error) {
    console.error(
      `FAIL database connectivity: ${
        error instanceof Error ? error.message : "unknown error"
      }`
    );
    process.exitCode = 1;
  }

  if (process.env.PREFLIGHT_STRIPE_CHECK === "true") {
    if (!process.env.STRIPE_SECRET_KEY) {
      console.error("FAIL Stripe read check: STRIPE_SECRET_KEY is missing");
      process.exitCode = 1;
    } else {
      try {
        const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
        await stripe.balance.retrieve();
        console.log("PASS Stripe API connectivity");
      } catch (error) {
        console.error(
          `FAIL Stripe API connectivity: ${
            error instanceof Error ? error.message : "unknown error"
          }`
        );
        process.exitCode = 1;
      }
    }
  } else {
    console.log(
      "SKIP Stripe API connectivity (set PREFLIGHT_STRIPE_CHECK=true to enable)"
    );
  }

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
