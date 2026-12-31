"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { downloadDashboardData, downloadGstReport, type ExportPeriod } from "@/lib/adminApi";

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

const BUTTON =
    "inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-white/10 text-sm font-semibold text-white/80 hover:border-white/25 disabled:opacity-50 transition-colors";
const FIELD = "px-3 py-2 rounded-xl bg-ink-800 border border-white/10 text-sm text-white/80 scheme-dark";

type Mode = "month" | "range" | "all";

export default function DashboardExport() {
    const [mode, setMode] = useState<Mode>("month");
    const [month, setMonth] = useState(() => today().slice(0, 7));
    const [from, setFrom] = useState(() => `${today().slice(0, 7)}-01`);
    const [to, setTo] = useState(today);
    const [busy, setBusy] = useState<"data" | "gst" | null>(null);

    /** null while the chosen period is incomplete or backwards. */
    const period = (): ExportPeriod | null => {
        if (mode === "all") return {};
        if (mode === "range") return from && to && from <= to ? { from, to } : null;
        if (!month) return null;
        const [y, m] = month.split("-").map(Number);
        const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
        return { from: `${month}-01`, to: `${month}-${lastDay}` };
    };
    const selected = period();

    const run = async (kind: "data" | "gst") => {
        if (!selected) return;
        setBusy(kind);
        try {
            const download = kind === "data" ? downloadDashboardData : downloadGstReport;
            const url = URL.createObjectURL(await download(selected));
            const link = document.createElement("a");
            link.href = url;
            const name = kind === "data" ? "dashboard-data" : "gst-report";
            link.download = `${name}-${selected.from ? `${selected.from}_to_${selected.to}` : "all-time"}.xlsx`;
            link.click();
            URL.revokeObjectURL(url);
        } catch {
            toast.error("Export failed. Please try again.");
        } finally {
            setBusy(null);
        }
    };

    return (
        <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Export period" value={mode} onChange={(e) => setMode(e.target.value as Mode)} className={FIELD}>
                <option value="month">Month</option>
                <option value="range">Date range</option>
                <option value="all">All time</option>
            </select>
            {mode === "month" && (
                <input type="month" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)} className={FIELD} />
            )}
            {mode === "range" && (
                <>
                    <input type="date" aria-label="From date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className={FIELD} />
                    <span className="text-sm text-white/40">to</span>
                    <input type="date" aria-label="To date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className={FIELD} />
                </>
            )}
            <button type="button" className={BUTTON} disabled={busy !== null || !selected} onClick={() => run("data")}>
                <Download size={15} />
                {busy === "data" ? "Exporting…" : "Export Data"}
            </button>
            <button type="button" className={BUTTON} disabled={busy !== null || !selected} onClick={() => run("gst")}>
                <Download size={15} />
                {busy === "gst" ? "Exporting…" : "GST Report"}
            </button>
        </div>
    );
}
