import type { PrismaClient } from "@prisma/client";
import type { RequestHandler } from "express";
import { sendResponse } from "@/utils/responseUtils.js";

const PAGE_SIZE = 50;

export function listBookedDemoLeads(db: Pick<PrismaClient, "adoptionDemoRequest">): RequestHandler {
  return async (req, res, next) => {
    try {
      const cursor = typeof req.query.cursor === "string" ? req.query.cursor : undefined;
      const rows = await db.adoptionDemoRequest.findMany({
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...(cursor && { cursor: { id: cursor }, skip: 1 }),
        take: PAGE_SIZE + 1,
        select: {
          id: true, name: true, email: true, company: true, phone: true,
          role: true, companySize: true, tools: true, customRequirement: true, message: true,
          status: true, scheduledAt: true, createdAt: true,
        },
      });
      const items = rows.slice(0, PAGE_SIZE);
      sendResponse(res, true, { items, nextCursor: rows.length > PAGE_SIZE ? items[PAGE_SIZE - 1].id : null }, "OK");
    } catch (error) {
      next(error);
    }
  };
}
