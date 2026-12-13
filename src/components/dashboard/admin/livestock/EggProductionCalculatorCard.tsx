import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertTriangle, CalendarDays, CheckCircle2 } from "lucide-react";

const PIECES_PER_CRATE = 30;

export interface EggProductionRow {
  date: string;
  crates?: number | null;
  pieces?: number | null;
  cracked_pieces?: number | null;
}

interface EggProductionCalculatorCardProps {
  rows: EggProductionRow[];
  title?: string;
  description?: string;
}

const getTodayStr = () => new Date().toISOString().split("T")[0];

export default function EggProductionCalculatorCard({
  rows,
  title = "Egg Production Calculator (30 pcs = 1 crate)",
  description = "Check total crates, loose pieces, and cracked eggs for the last X days or since a specific date.",
}: EggProductionCalculatorCardProps) {
  const [calcMode, setCalcMode] = useState<"last_days" | "since_date">("last_days");
  const [daysBackInput, setDaysBackInput] = useState("6");
  const [sinceDateInput, setSinceDateInput] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 5);
    return d.toISOString().split("T")[0];
  });

  const periodSummary = useMemo(() => {
    const todayStr = getTodayStr();
    let startStr = todayStr;
    let invalidRange = false;

    if (calcMode === "last_days") {
      const days = Math.max(1, parseInt(daysBackInput, 10) || 1);
      const start = new Date(`${todayStr}T00:00:00`);
      start.setDate(start.getDate() - (days - 1));
      startStr = start.toISOString().split("T")[0];
    } else {
      startStr = sinceDateInput || todayStr;
      if (startStr > todayStr) invalidRange = true;
    }

    const matchingRows = invalidRange
      ? []
      : rows.filter((r) => r.date >= startStr && r.date <= todayStr);

    const totalPieces = matchingRows.reduce(
      (sum, r) => sum + Number(r.crates || 0) * PIECES_PER_CRATE + Number(r.pieces || 0),
      0,
    );
    const totalCracked = matchingRows.reduce(
      (sum, r) => sum + Number(r.cracked_pieces || 0),
      0,
    );

    const normalizedCrates = Math.floor(totalPieces / PIECES_PER_CRATE);
    const remainingPieces = totalPieces % PIECES_PER_CRATE;

    const todayRows = rows.filter((r) => r.date === todayStr);
    const todayPieces = todayRows.reduce(
      (sum, r) => sum + Number(r.crates || 0) * PIECES_PER_CRATE + Number(r.pieces || 0),
      0,
    );
    const todayCracked = todayRows.reduce(
      (sum, r) => sum + Number(r.cracked_pieces || 0),
      0,
    );

    const totalDaysInRange = invalidRange
      ? 0
      : Math.max(
          1,
          Math.round(
            (Date.parse(`${todayStr}T00:00:00Z`) - Date.parse(`${startStr}T00:00:00Z`)) / 86_400_000,
          ) + 1,
        );
    const recordedDaysCount = new Set(matchingRows.map((r) => r.date)).size;

    return {
      todayStr,
      startStr,
      invalidRange,
      totalPieces,
      normalizedCrates,
      remainingPieces,
      totalCracked,
      goodEggs: Math.max(totalPieces - totalCracked, 0),
      recordedDaysCount,
      totalDaysInRange,
      hasTodayRecord: todayRows.length > 0,
      todayCrates: Math.floor(todayPieces / PIECES_PER_CRATE),
      todayLoosePieces: todayPieces % PIECES_PER_CRATE,
      todayCracked,
    };
  }, [rows, calcMode, daysBackInput, sinceDateInput]);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-primary" />
              {title}
            </CardTitle>
            <CardDescription className="text-xs">{description}</CardDescription>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={calcMode === "last_days" ? "default" : "outline"}
              className="h-8 text-xs"
              onClick={() => setCalcMode("last_days")}
            >
              Last X days
            </Button>
            <Button
              type="button"
              size="sm"
              variant={calcMode === "since_date" ? "default" : "outline"}
              className="h-8 text-xs"
              onClick={() => setCalcMode("since_date")}
            >
              Since date
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {calcMode === "last_days" ? (
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5 w-32">
              <Label htmlFor="egg-days-back" className="text-xs">Days back</Label>
              <Input
                id="egg-days-back"
                type="number"
                min={1}
                max={3650}
                value={daysBackInput}
                onChange={(e) => setDaysBackInput(e.target.value)}
                className="h-9"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[3, 6, 7, 14, 30].map((d) => (
                <Button
                  key={d}
                  type="button"
                  size="sm"
                  variant={daysBackInput === String(d) ? "secondary" : "outline"}
                  className="h-9 text-xs"
                  onClick={() => setDaysBackInput(String(d))}
                >
                  {d}d
                </Button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5 w-48">
              <Label htmlFor="egg-since-date" className="text-xs">Since date</Label>
              <Input
                id="egg-since-date"
                type="date"
                max={periodSummary.todayStr}
                value={sinceDateInput}
                onChange={(e) => setSinceDateInput(e.target.value)}
                className="h-9"
              />
            </div>
          </div>
        )}

        {periodSummary.invalidRange ? (
          <div className="p-3 rounded-lg border border-destructive/40 bg-destructive/5 text-xs text-destructive">
            Selected start date ({periodSummary.startStr}) is after today ({periodSummary.todayStr}). Pick today or an earlier date.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg border bg-muted/30">
                <p className="text-[11px] text-muted-foreground">Crates (30 pcs/crate)</p>
                <p className="text-xl font-bold">{periodSummary.normalizedCrates.toLocaleString()}</p>
                <p className="text-[11px] text-muted-foreground">+{periodSummary.remainingPieces} pcs</p>
              </div>
              <div className="p-3 rounded-lg border bg-muted/30">
                <p className="text-[11px] text-muted-foreground">Total Pieces</p>
                <p className="text-xl font-bold">{periodSummary.totalPieces.toLocaleString()}</p>
                <p className="text-[11px] text-muted-foreground">{periodSummary.goodEggs.toLocaleString()} good</p>
              </div>
              <div className="p-3 rounded-lg border bg-muted/30">
                <p className="text-[11px] text-muted-foreground">Cracked Eggs</p>
                <p className="text-xl font-bold text-amber-600 dark:text-amber-400">
                  {periodSummary.totalCracked.toLocaleString()}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {Math.floor(periodSummary.totalCracked / PIECES_PER_CRATE)}c + {periodSummary.totalCracked % PIECES_PER_CRATE}p
                </p>
              </div>
              <div className="p-3 rounded-lg border bg-muted/30">
                <p className="text-[11px] text-muted-foreground">Days Recorded</p>
                <p className="text-xl font-bold">
                  {periodSummary.recordedDaysCount} / {periodSummary.totalDaysInRange}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {periodSummary.startStr} → {periodSummary.todayStr}
                </p>
              </div>
            </div>

            {periodSummary.hasTodayRecord ? (
              <div className="p-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 flex items-start gap-2.5 text-xs">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                    Today ({periodSummary.todayStr}) has been recorded:
                  </span>{" "}
                  {periodSummary.todayCrates} crate(s), {periodSummary.todayLoosePieces} pc(s), and{" "}
                  {periodSummary.todayCracked} cracked egg(s) — already included in the totals above.
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 flex items-start gap-2.5 text-xs">
                <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-amber-800 dark:text-amber-300">
                    No egg production recorded for today ({periodSummary.todayStr}) yet.
                  </span>{" "}
                  The totals above reflect recorded entries from {periodSummary.startStr} up to today.
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
