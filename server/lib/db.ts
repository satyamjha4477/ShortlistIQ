import "dotenv/config";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../../prisma/generated/client";

const raw = process.env.DATABASE_URL ?? "";
const trimmed = raw.trim();
const connectionString = trimmed
  .replace(/^psql\s+/i, "")
  .replace(/^["']+|["']+$/g, "")
  .trim();

if (!connectionString) {
  throw new Error("DATABASE_URL is not set");
}

let parsed: URL | null = null;
try {
  parsed = new URL(connectionString);
} catch {
  parsed = null;
}

console.log("[ShortlistIQ DB Init]", {
  rawLen: raw.length,
  cleanLen: connectionString.length,
  hadQuotes: /^["']|["']$/.test(trimmed),
  hasWhitespace: /\s/.test(connectionString),
  parsedOk: Boolean(parsed),
  protocol: parsed?.protocol ?? null,
  hasHost: Boolean(parsed?.hostname),
  hasPooler: Boolean(parsed?.hostname?.includes("-pooler")),
});

if (!parsed || !/^postgres(ql)?:$/i.test(parsed.protocol) || !parsed.hostname) {
  throw new Error(
    `Invalid DATABASE_URL format (rawLen=${raw.length}, cleanLen=${connectionString.length}, hadQuotes=${/^["']|["']$/.test(trimmed)}, hasWhitespace=${/\s/.test(connectionString)}, protocol=${parsed?.protocol ?? "none"}, hasHost=${Boolean(parsed?.hostname)})`,
  );
}

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

const adapter = new PrismaNeon({ connectionString: parsed.toString() });

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}