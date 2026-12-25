import { createHash, randomBytes } from "crypto";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

export function generateApiKey() {
  const raw = `gle_${randomBytes(24).toString("hex")}`;
  return {
    raw,
    prefix: raw.slice(0, 12),
    hash: createHash("sha256").update(raw).digest("hex"),
  };
}

export async function authenticateApiKey(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  const raw = authorization?.startsWith("Bearer ")
    ? authorization.slice(7)
    : null;

  if (!raw) return null;

  const keyHash = createHash("sha256").update(raw).digest("hex");
  const apiKey = await prisma.apiKey.findUnique({
    where: { keyHash },
    include: { user: true },
  });

  if (!apiKey || apiKey.revokedAt) return null;

  await prisma.apiKey.update({
    where: { id: apiKey.id },
    data: { lastUsedAt: new Date() },
  });

  return apiKey;
}
