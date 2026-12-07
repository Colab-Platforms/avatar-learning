import type { PrismaClient } from "@prisma/client";
import type { RequestHandler } from "express";
import { sendResponse } from "@/utils/responseUtils.js";
import {
  formatPaginationResponse,
  getPaginationOptions,
} from "@/utils/paginationUtils.js";

const PAGE_SIZE = 15;

export function listBookedDemoLeads(
  db: Pick<PrismaClient, "adoptionDemoRequest">,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const requestedPage =
        typeof req.query.page === "string" ? req.query.page : undefined;
      const { page, pageSize } = getPaginationOptions(
        { page: requestedPage },
        PAGE_SIZE,
      );
      const total = await db.adoptionDemoRequest.count();
      const currentPage = Math.min(
        page,
        Math.max(1, Math.ceil(total / pageSize)),
      );
      const rows = await db.adoptionDemoRequest.findMany({
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (currentPage - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          name: true,
          email: true,
          company: true,
          phone: true,
          role: true,
          companySize: true,
          tools: true,
          customRequirement: true,
          message: true,
          status: true,
          scheduledAt: true,
          createdAt: true,
        },
      });
      sendResponse(
        res,
        true,
        formatPaginationResponse(rows, total, currentPage, pageSize),
        "OK",
      );
    } catch (error) {
      next(error);
    }
  };
}
