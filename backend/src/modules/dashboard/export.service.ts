import ExcelJS from "exceljs";
import prisma from "@root/prisma.js";

// No GST is charged yet. Once it is, set the rate (e.g. 18); amounts paid are then treated as tax-inclusive.
const GST_RATE_PERCENT = 0;
const HOME_STATE = "Maharashtra"; // buyers here pay CGST + SGST, all others IGST

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const toIst = (d: Date) => new Date(d.getTime() + IST_OFFSET_MS);
const day = (d?: Date | null) => (d ? toIst(d).toISOString().slice(0, 10) : "");
const monthName = (d: Date) => MONTHS[toIst(d).getUTCMonth()];
const rupees = (paise: number) => paise / 100;
const fullName = (u: { firstName: string | null; lastName: string | null }) =>
  [u.firstName, u.lastName].filter(Boolean).join(" ");

export interface DateRange {
  gte: Date;
  lt: Date;
}

/** UTC range covering the Indian calendar days `from` to `to` (both "YYYY-MM-DD", inclusive). No dates means all time. */
export function istRange(from?: string, to?: string): DateRange {
  if (!from || !to) return { gte: new Date(0), lt: new Date("9999-01-01") };
  const start = (d: string) => Date.parse(`${d}T00:00:00Z`) - IST_OFFSET_MS;
  return { gte: new Date(start(from)), lt: new Date(start(to) + 24 * 60 * 60 * 1000) };
}

export interface Sale {
  orderNo: string;
  billingName: string;
  channel: string;
  orderDate: Date;
  paidDate: Date;
  method: string;
  product: string;
  totalPaise: number;
  discountPaise: number;
  status: "paid" | "refunded";
  state: string;
  city: string;
}

export function splitGst(totalPaise: number, state: string, rate = GST_RATE_PERCENT) {
  const total = rupees(totalPaise);
  const taxable = total / (1 + rate / 100);
  const tax = total - taxable;
  const intra = state.trim().toLowerCase() === HOME_STATE.toLowerCase();
  return { taxable, cgst: intra ? tax / 2 : 0, sgst: intra ? tax / 2 : 0, igst: intra ? 0 : tax };
}

const SALES_HEADERS = [
  "Name", "Billing Name", "Channel name", "Order Date", "Order Month", "Shipment Date", "Fulfillment Month",
  "Shipping Method", "Product Name", "Number", "Taxable Sales", "CGST", "SGST", "IGST", "Lineitem price", "Shipping",
  "Discount Amount", "Total", "Fulfillment Status", "Billing Province Name", "Billing City", "Tracking Status",
  "Financial Status", "Billing Zip",
];

function addSheet(wb: ExcelJS.Workbook, name: string, headers: string[], rows: unknown[][]) {
  const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = headers.map((header) => ({ header, width: Math.max(14, header.length + 2) }));
  ws.getRow(1).font = { bold: true };
  ws.addRows(rows);
  return ws;
}

// Courses have no shipping, so the columns kept from the sales-report layout for it stay empty or zero.
function salesRow(s: Sale) {
  const gst = splitGst(s.totalPaise, s.state);
  return [
    s.orderNo, s.billingName, s.channel, day(s.orderDate), monthName(s.orderDate), day(s.paidDate), monthName(s.paidDate),
    s.method, s.product, 1, gst.taxable, gst.cgst, gst.sgst, gst.igst, rupees(s.totalPaise + s.discountPaise), 0,
    rupees(s.discountPaise), rupees(s.totalPaise), "fulfilled", s.state, s.city, "", s.status, "",
  ];
}

export function buildGstWorkbook(sales: Sale[], returns: Sale[]) {
  const wb = new ExcelJS.Workbook();

  const byState = new Map<string, number[]>();
  for (const s of sales) {
    const gst = splitGst(s.totalPaise, s.state);
    const key = s.state.trim() || "Not provided";
    const row = byState.get(key) ?? [0, 0, 0, 0];
    [gst.taxable, gst.cgst, gst.sgst, gst.igst].forEach((v, i) => (row[i] += v));
    byState.set(key, row);
  }
  const stateRows = [...byState].sort(([a], [b]) => a.localeCompare(b));
  const grand = stateRows.reduce((sum, [, row]) => sum.map((v, i) => v + row[i]), [0, 0, 0, 0]);

  const summary = addSheet(
    wb,
    "GST Computation",
    ["Row Labels", "Sum of Taxable Sales", "Sum of CGST", "Sum of SGST", "Sum of IGST"],
    [...stateRows.map(([state, row]) => [state, ...row]), ["Grand Total", ...grand]],
  );
  summary.getRow(summary.rowCount).font = { bold: true };

  const salesSheet = addSheet(wb, "Sales Data", SALES_HEADERS, sales.map(salesRow));
  const returnSheet = addSheet(wb, "Sales Return", SALES_HEADERS, returns.map(salesRow));

  for (const [ws, columns] of [[summary, [2, 3, 4, 5]], [salesSheet, [11, 12, 13, 14]], [returnSheet, [11, 12, 13, 14]]] as const) {
    for (const column of columns) ws.getColumn(column).numFmt = "0.00";
  }
  return wb;
}

const userSelect = { firstName: true, lastName: true, email: true, phoneNo: true, state: true, city: true } as const;

/** Paid course, D2H and webinar sales in the period, and the refunds recorded in it. */
async function loadSales(range: DateRange) {
  const inRange = (d: Date) => d >= range.gte && d < range.lt;

  const [orders, webinars] = await Promise.all([
    prisma.paymentOrder.findMany({
      where: {
        status: { in: ["PAID", "REFUNDED"] },
        amount: { gt: 0 },
        createdAt: { lt: range.lt },
      },
      include: {
        user: { select: userSelect },
        course: { select: { title: true } },
        direct2hireEnrollment: { select: { status: true, updatedAt: true, course: { select: { title: true } } } },
        transactions: { where: { status: { in: ["SUCCESS", "REFUNDED"] } }, orderBy: { createdAt: "asc" }, take: 1 },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.webinarRegistration.findMany({
      where: { status: "PAID", amount: { gt: 0 }, paidAt: range },
      include: { webinarSchedule: true },
      orderBy: { paidAt: "asc" },
    }),
  ]);

  const sales: Sale[] = [];
  const returns: Sale[] = [];

  for (const order of orders) {
    const tx = order.transactions[0];
    const paidDate = tx?.createdAt ?? order.updatedAt;
    const courseTitle = order.course?.title ?? order.direct2hireEnrollment?.course.title ?? "";
    const prefix = { COURSE: "", DIRECT2HIRE: "Direct2Hire: ", D2H_ASSESSMENT_COUNSELLING: "Assessment + Counselling: " }[order.productType];

    // A gateway refund marks the order; a manual Direct2Hire refund only marks the enrollment.
    const manualRefund = order.productType === "DIRECT2HIRE" && order.direct2hireEnrollment?.status === "REFUNDED";
    const refundDate =
      order.status === "REFUNDED" ? order.updatedAt : manualRefund ? order.direct2hireEnrollment!.updatedAt : null;

    const sale: Sale = {
      orderNo: order.gatewayOrderId,
      billingName: fullName(order.user) || order.user.email,
      channel: order.provider === "CASHFREE" ? "Cashfree" : "Razorpay",
      orderDate: order.createdAt,
      paidDate,
      method: tx?.paymentMethod ?? "",
      product: prefix + courseTitle,
      totalPaise: order.amount,
      discountPaise: order.discountAmount,
      status: refundDate ? "refunded" : "paid",
      state: order.user.state ?? "",
      city: order.user.city ?? "",
    };
    if (inRange(paidDate)) sales.push(sale);
    if (refundDate && inRange(refundDate)) returns.push(sale);
  }

  // Webinar registrations are not linked to user accounts, so there is no billing state.
  for (const w of webinars) {
    sales.push({
      orderNo: w.razorpayOrderId ?? w.id,
      billingName: w.name,
      channel: "Razorpay",
      orderDate: w.createdAt,
      paidDate: w.paidAt!,
      method: "",
      product: "Webinar",
      totalPaise: w.amount,
      discountPaise: 0,
      status: "paid",
      state: "",
      city: "",
    });
  }
  sales.sort((a, b) => a.paidDate.getTime() - b.paidDate.getTime());

  return { sales, returns };
}

export class AdminExportService {
  async gstReport(range: DateRange) {
    const { sales, returns } = await loadSales(range);
    return buildGstWorkbook(sales, returns).xlsx.writeBuffer();
  }

  /** Everything behind the dashboard, limited to records dated in the period. KYC and bank details are deliberately left out. */
  async dashboardData(range: DateRange) {
    const [courses, enrollments, d2h, payments, webinars, users, internships, partners, claims, contacts] =
      await Promise.all([
        prisma.courses.findMany({ include: { _count: { select: { enrollments: { where: { enrolledAt: range } } } } } }),
        prisma.courseUserMapper.findMany({
          where: { enrolledAt: range },
          include: { user: { select: userSelect }, course: { select: { title: true } } },
          orderBy: { enrolledAt: "desc" },
        }),
        prisma.direct2HireEnrollment.findMany({
          where: { createdAt: range },
          include: { user: { select: userSelect }, course: { select: { title: true } } },
          orderBy: { createdAt: "desc" },
        }),
        prisma.paymentOrder.findMany({
          where: { createdAt: range },
          include: { user: { select: userSelect }, course: { select: { title: true } }, coupon: { select: { code: true } } },
          orderBy: { createdAt: "desc" },
        }),
        prisma.webinarRegistration.findMany({ where: { createdAt: range }, orderBy: { createdAt: "desc" } }),
        prisma.user.findMany({
          where: { isDeleted: false, createdAt: range },
          select: { ...userSelect, isActive: true, createdAt: true },
          orderBy: { createdAt: "desc" },
        }),
        prisma.internshipApplication.findMany({
          where: { appliedAt: range },
          include: { user: { select: userSelect }, internship: { select: { title: true, company: true } } },
          orderBy: { appliedAt: "desc" },
        }),
        prisma.partner.findMany({
          where: { createdAt: range },
          select: {
            type: true, status: true, organizationName: true, contactPerson: true, email: true, phone: true,
            location: true, referralCode: true, walletBalance: true, createdAt: true,
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.partnerClaim.findMany({
          where: { requestedAt: range },
          include: { partner: { select: { email: true, contactPerson: true } } },
          orderBy: { requestedAt: "desc" },
        }),
        prisma.contact.findMany({ where: { createdAt: range }, orderBy: { createdAt: "desc" } }),
      ]);

    const wb = new ExcelJS.Workbook();
    const who = (u: (typeof users)[number] | (typeof enrollments)[number]["user"]) => [fullName(u), u.email, u.phoneNo ?? ""];
    const paid = payments.filter((p) => p.status === "PAID");
    const revenue = (type: string) => rupees(paid.filter((p) => p.productType === type).reduce((s, p) => s + p.amount, 0));

    addSheet(wb, "Summary", ["Metric", "Value"], [
      ["Exported on", day(new Date())],
      ["Course revenue (Rs)", revenue("COURSE")],
      ["Direct2Hire revenue (Rs)", revenue("DIRECT2HIRE")],
      ["Assessment + Counselling revenue (Rs)", revenue("D2H_ASSESSMENT_COUNSELLING")],
      ["Total users", users.length],
      ["Active users", users.filter((u) => u.isActive).length],
      ["Courses", courses.length],
      ["Course enrollments", enrollments.length],
      ["Direct2Hire paid enrollments", d2h.filter((e) => e.status === "PAID").length],
      ["Approved partners", partners.filter((p) => p.status === "APPROVED").length],
      ["Internship applications", internships.length],
      ["Unread contacts", contacts.filter((c) => !c.isRead).length],
    ]);
    addSheet(wb, "Courses", ["Course", "Level", "Published", "Price", "Enrollments"],
      courses.map((c) => [c.title, c.level, c.isPublished ? "Yes" : "No", c.price, c._count.enrollments]));
    addSheet(wb, "Course Enrollments", ["Name", "Email", "Phone", "Course", "Tier", "Enrolled On", "Progress %", "Completed On"],
      enrollments.map((e) => [...who(e.user), e.course.title, e.tier, day(e.enrolledAt), e.progress, day(e.completedAt)]));
    addSheet(wb, "Direct2Hire", ["Name", "Email", "Phone", "Course", "Status", "Created On", "Paid On"],
      d2h.map((e) => [...who(e.user), e.course.title, e.status, day(e.createdAt), day(e.paidAt)]));
    addSheet(wb, "Payments", ["Order ID", "Name", "Email", "Phone", "Product", "Course", "Amount (Rs)", "Discount (Rs)", "Coupon", "Status", "Provider", "Date"],
      payments.map((p) => [p.gatewayOrderId, ...who(p.user), p.productType, p.course?.title ?? "", rupees(p.amount),
        rupees(p.discountAmount), p.coupon?.code ?? "", p.status, p.provider, day(p.createdAt)]));
    addSheet(wb, "Webinar Registrations", ["Name", "Email", "Phone", "Amount (Rs)", "Status", "Registered On", "Paid On"],
      webinars.map((w) => [w.name, w.email, w.phoneNumber, rupees(w.amount), w.status, day(w.createdAt), day(w.paidAt)]));
    addSheet(wb, "Users", ["Name", "Email", "Phone", "State", "City", "Active", "Joined On"],
      users.map((u) => [...who(u), u.state ?? "", u.city ?? "", u.isActive ? "Yes" : "No", day(u.createdAt)]));
    addSheet(wb, "Internship Applications", ["Name", "Email", "Phone", "Internship", "Company", "Status", "Applied On"],
      internships.map((a) => [...who(a.user), a.internship.title, a.internship.company, a.status, day(a.appliedAt)]));
    addSheet(wb, "Partners", ["Type", "Status", "Organization", "Contact Person", "Email", "Phone", "Location", "Referral Code", "Wallet (Rs)", "Joined On"],
      partners.map((p) => [p.type, p.status, p.organizationName ?? "", p.contactPerson ?? "", p.email, p.phone, p.location ?? "",
        p.referralCode ?? "", p.walletBalance, day(p.createdAt)]));
    addSheet(wb, "Partner Claims", ["Contact Person", "Email", "Amount (Rs)", "Status", "Requested On", "Paid On"],
      claims.map((c) => [c.partner.contactPerson ?? "", c.partner.email, c.amount, c.status, day(c.requestedAt), day(c.paidAt)]));
    addSheet(wb, "Contacts", ["Name", "Email", "Subject", "Message", "Read", "Received On"],
      contacts.map((c) => [c.name, c.email, c.subject, c.message, c.isRead ? "Yes" : "No", day(c.createdAt)]));

    return wb.xlsx.writeBuffer();
  }
}
