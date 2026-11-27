import "server-only";
import { createHash } from "crypto";
import { PrismaClient } from "@prisma/client";
import { logger } from "./logger";
import { debugTiming } from "./debug-timing";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const debugQueryTiming =
  process.env.NODE_ENV === "development" && process.env.DEBUG_TIMING === "true";

const existingPrisma = globalForPrisma.prisma;
const prismaInitializationStartedAt = performance.now();

function createPrismaClient(): PrismaClient {
  if (debugQueryTiming) {
    const client = new PrismaClient({
      log: ["warn", "error", { emit: "event", level: "query" }],
    });
    client.$on("query", (event) => {
      const queryFingerprint = createHash("sha256")
        .update(event.query)
        .digest("hex")
        .slice(0, 12);
      logger.info(
        { timing: "prisma.query", durationMs: event.duration, queryFingerprint },
        "[DEBUG_TIMING]"
      );
    });
    return client;
  }

  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

export const prisma = existingPrisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

if (!existingPrisma) {
  debugTiming("prisma.client.initialize", performance.now() - prismaInitializationStartedAt);
}

export default prisma;
