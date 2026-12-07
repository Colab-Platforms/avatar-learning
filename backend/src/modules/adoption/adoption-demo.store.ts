import type { AdoptionProduct, Prisma } from "@prisma/client";
import prisma from "@root/prisma.js";
import { queueDemoConfirmation } from "@/modules/email-automation/email.emit.js";

const DUPLICATE_WINDOW_MS = 10 * 60_000;

type DemoRequestInput = Omit<Prisma.AdoptionDemoRequestUncheckedCreateInput, "tools"> & { tools: AdoptionProduct[] };

export async function saveDemoRequest(data: DemoRequestInput) {
  const tools = [...data.tools].sort().join("|");
  const lockKey = JSON.stringify(["adoption-demo", data.email, data.phone, tools]);

  return prisma.$transaction(async (tx) => {
    // Serialize retries across server instances until the first request commits.
    await tx.$queryRaw`SELECT true FROM pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
    const recent = await tx.adoptionDemoRequest.findMany({
      where: {
        email: data.email,
        phone: data.phone ?? null,
        createdAt: { gte: new Date(Date.now() - DUPLICATE_WINDOW_MS) },
      },
      orderBy: { createdAt: "desc" },
    });
    const duplicate = recent.find((request) => [...request.tools].sort().join("|") === tools);
    if (duplicate) return { request: duplicate, created: false };
    const request = await tx.adoptionDemoRequest.create({ data });
    await queueDemoConfirmation(request, tx);
    return { request, created: true };
  });
}
