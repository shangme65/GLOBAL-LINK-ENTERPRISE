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
}

async function main() {
  await check("health", "/api/health", 200);
  await check("unknown tracking", "/api/tracking/UNKNOWN-TRACKING", 404);
  await check("API key protection", "/api/v1/shipments", 401);
  console.log(`Smoke checks passed for ${baseUrl}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
