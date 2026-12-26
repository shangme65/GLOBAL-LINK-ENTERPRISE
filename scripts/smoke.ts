const baseUrl = (
  process.env.SMOKE_BASE_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "http://localhost:3000"
).replace(/\/$/, "");

async function check(
  name: string,
  path: string,
  expectedStatus: number
) {
  const response = await fetch(`${baseUrl}${path}`);

  if (response.status !== expectedStatus) {
    throw new Error(
      `${name}: expected ${expectedStatus}, received ${response.status}`
    );
  }

  console.log(`PASS ${name} (${response.status})`);
  return response;
}

async function main() {
  const healthResponse = await check("health", "/api/health", 200);
  const health = await healthResponse.json();

  if (health.status !== "ready" || health.database !== "connected") {
    throw new Error(
      `health: expected ready database, received ${JSON.stringify(health)}`
    );
  }
  console.log("PASS health readiness");

  await check("homepage", "/", 200);
  await check("API docs", "/api-docs", 200);
  await check("unknown tracking", "/api/tracking/UNKNOWN-TRACKING", 404);
  await check("API key protection", "/api/v1/shipments", 401);
  console.log(`Smoke checks passed for ${baseUrl}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
