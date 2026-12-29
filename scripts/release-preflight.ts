import { prisma } from "../src/lib/prisma";
import { validateProductionEnvironment } from "../src/lib/env";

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

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
