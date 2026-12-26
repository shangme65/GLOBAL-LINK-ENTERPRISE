import { validateProductionEnvironment } from "../src/lib/env";

const result = validateProductionEnvironment(process.env);

if (!result.valid) {
  console.error("Production environment validation failed.");

  if (result.missing.length > 0) {
    console.error(`Missing: ${result.missing.join(", ")}`);
  }

  if (result.invalid.length > 0) {
    console.error(`Invalid: ${result.invalid.join(", ")}`);
  }

  process.exit(1);
}

console.log("Production environment validation passed.");
