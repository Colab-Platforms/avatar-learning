import { Request, Response } from "express";
import { sendResponse } from "@/utils/responseUtils.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { AdminDashboardService } from "./dashboard.service.js";
import { AdminExportService, istRange } from "./export.service.js";

const adminDashboardService = new AdminDashboardService();

export const adminGetOverview = async (_req: Request, res: Response): Promise<void> => {
  try {
    const overview = await adminDashboardService.getOverview();
    sendResponse(res, true, overview, "Dashboard overview fetched");
  } catch (err: any) {
    sendResponse(res, false, null, err.message, err.statusCode ?? STATUS_CODES.SERVER_ERROR);
  }
};

const exportService = new AdminExportService();

const sendXlsx = (res: Response, filename: string, buffer: ArrayBuffer): void => {
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.setHeader("Cache-Control", "no-store");
  res.send(Buffer.from(buffer));
};

const isDate = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toJSON()?.startsWith(v) === true;

// Both dates or neither (all time).
const exportHandler =
  (name: string, build: (from?: string, to?: string) => Promise<ArrayBuffer>) =>
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { from, to } = req.query;
      const allTime = from === undefined && to === undefined;
      if (!allTime && !(isDate(from) && isDate(to) && from <= to)) {
        sendResponse(res, false, null, "from and to must be YYYY-MM-DD dates, from not after to", STATUS_CODES.BAD_REQUEST);
        return;
      }
      const period = allTime ? "all-time" : `${from}_to_${to}`;
      const buffer = await build(from as string | undefined, to as string | undefined);
      sendXlsx(res, `${name}-${period}.xlsx`, buffer);
    } catch (err: any) {
      sendResponse(res, false, null, err.message, err.statusCode ?? STATUS_CODES.SERVER_ERROR);
    }
  };

export const adminExportData = exportHandler("dashboard-data", (from, to) => exportService.dashboardData(istRange(from, to)));
export const adminExportGstReport = exportHandler("gst-report", (from, to) => exportService.gstReport(istRange(from, to)));
