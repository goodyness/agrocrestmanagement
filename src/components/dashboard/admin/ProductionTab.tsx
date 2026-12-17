import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format, isWithinInterval, startOfDay, endOfDay } from "date-fns";
import { useBranch } from "@/contexts/BranchContext";
import { BarChart3, Calendar as CalendarIcon, X, Egg, TrendingUp, Layers } from "lucide-react";
import PaginationControls from "@/components/PaginationControls";
import { usePagination } from "@/hooks/usePagination";
import { DateRange } from "react-day-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import AddProductionDialog from "@/components/dashboard/worker/AddProductionDialog";
import BulkProductionDialog from "@/components/dashboard/worker/BulkProductionDialog";

const ITEMS_PER_PAGE = 15;

const ProductionTab = () => {
  const navigate = useNavigate();
  const { currentBranchId } = useBranch();
  const [production, setProduction] = useState<any[]>([]);
  const [filteredProduction, setFilteredProduction] = useState<any[]>([]);
  const [totalStats, setTotalStats] = useState({ totalCrates: 0, totalPieces: 0 });
  const [date, setDate] = useState<DateRange | undefined>();
  const [eggTypeFilter, setEggTypeFilter] = useState<string>("all");

  useEffect(() => {
    fetchData();
  }, [currentBranchId]);

  const fetchData = async () => {
    let query = supabase
      .from("daily_production")
      .select("*, profiles(name)")
      .order("date", { ascending: false });

    if (currentBranchId) {
      query = query.eq("branch_id", currentBranchId);
    }

    const { data } = await query;

    if (data) {
      setProduction(data);
    }
  };

  useEffect(() => {
    let result = production;
    if (date?.from) {
      const fromD = startOfDay(date.from);
      const toD = date.to ? endOfDay(date.to) : endOfDay(date.from);

      result = production.filter((record) => {
        const recordDate = new Date(record.date);
        return isWithinInterval(recordDate, { start: fromD, end: toD });
      });
    }

    if (eggTypeFilter !== "all") {
      result = result.filter((record) => record.egg_type === eggTypeFilter);
    }

    setFilteredProduction(result);

    const totals = result.reduce(
      (acc, curr) => ({
        totalCrates: acc.totalCrates + curr.crates,
        totalPieces: acc.totalPieces + curr.pieces,
      }),
      { totalCrates: 0, totalPieces: 0 }
    );

    let finalCrates = totals.totalCrates;
    let finalPieces = totals.totalPieces;
    if (finalPieces >= 30) {
      finalCrates += Math.floor(finalPieces / 30);
      finalPieces = finalPieces % 30;
    }

    setTotalStats({ totalCrates: finalCrates, totalPieces: finalPieces });
  }, [production, date, eggTypeFilter]);

  const { currentPage, totalPages, paginatedRange, goToPage, getPageNumbers } = usePagination({
    totalItems: filteredProduction.length,
    itemsPerPage: ITEMS_PER_PAGE,
  });

  const paginatedProduction = filteredProduction.slice(paginatedRange.startIndex, paginatedRange.endIndex);
  const avgCrates =
    filteredProduction.length > 0 ? Math.round(totalStats.totalCrates / filteredProduction.length) : 0;

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-primary">Production</h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Daily egg collection tracking ({filteredProduction.length} records).
            </p>
          </div>
          <Button
            onClick={() => navigate("/analytics")}
            variant="outline"
            size="icon"
            className="sm:hidden h-9 w-9 rounded-full shrink-0"
            title="Analytics"
            aria-label="Analytics"
          >
            <BarChart3 className="h-4 w-4" />
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-2 [&>button]:w-full sm:[&>button]:w-auto">
          <AddProductionDialog onSuccess={fetchData} />
          <BulkProductionDialog onSuccess={fetchData} />
          <Button onClick={() => navigate("/analytics")} variant="outline" size="sm" className="hidden sm:inline-flex rounded-xl h-9 shrink-0">
            <BarChart3 className="h-4 w-4 mr-1.5" />
            Analytics
          </Button>
        </div>
      </div>

      {/* Modern Metric Boxes */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <div className="rounded-[22px] bg-muted/50 dark:bg-card border border-border p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Total Production</span>
            <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Egg className="w-4 h-4" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-bold tracking-tight">{totalStats.totalCrates} crates</p>
          <p className="text-[11px] text-muted-foreground">{totalStats.totalPieces} loose pieces</p>
        </div>

        <div className="rounded-[22px] bg-muted/50 dark:bg-card border border-border p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Average / Entry</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-bold tracking-tight">{avgCrates} crates</p>
          <p className="text-[11px] text-muted-foreground">Per recorded day</p>
        </div>

        <div className="col-span-2 lg:col-span-1 rounded-[22px] bg-muted/50 dark:bg-card border border-border p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Filtered Logs</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-bold tracking-tight">{filteredProduction.length}</p>
          <p className="text-[11px] text-muted-foreground">Daily collection entries</p>
        </div>
      </div>

      {/* Filters Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5">
          {[
            { id: "all", label: "All Eggs" },
            { id: "good", label: "Good" },
            { id: "cracked", label: "Cracked" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setEggTypeFilter(tab.id)}
              className={`h-9 px-3.5 rounded-full text-xs font-medium transition ${
                eggTypeFilter === tab.id
                  ? "bg-foreground text-background"
                  : "bg-muted text-foreground hover:bg-muted/80"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <Popover>
            <PopoverTrigger asChild>
              <Button
                id="date"
                variant="outline"
                className={cn(
                  "h-9 rounded-full text-xs justify-start text-left font-normal bg-muted/70 border-0",
                  !date && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-1.5 h-3.5 w-3.5" />
                {date?.from ? (
                  date.to ? (
                    <>
                      {format(date.from, "LLL dd")} - {format(date.to, "LLL dd, y")}
                    </>
                  ) : (
                    format(date.from, "LLL dd, y")
                  )
                ) : (
                  <span>Date range</span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <Calendar
                initialFocus
                mode="range"
                defaultMonth={date?.from}
                selected={date}
                onSelect={setDate}
                numberOfMonths={2}
              />
            </PopoverContent>
          </Popover>

          {date?.from && (
            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={() => setDate(undefined)} title="Clear date filter">
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Production History: Mobile Cards + Desktop Table */}
      <Card className="rounded-[22px] overflow-hidden">
        <CardHeader className="px-3.5 sm:px-6 pt-4 pb-3">
          <CardTitle className="text-base">Production History</CardTitle>
          <CardDescription className="text-xs">
            Showing {paginatedProduction.length} of {filteredProduction.length} records
          </CardDescription>
        </CardHeader>
        <CardContent className="px-3 sm:px-6 pb-4 space-y-3">
          {paginatedProduction.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">No production records yet</div>
          ) : (
            <>
              {/* Mobile Card List */}
              <div className="space-y-3 md:hidden">
                {paginatedProduction.map((record) => (
                  <div
                    key={record.id}
                    className="rounded-2xl bg-muted/40 border border-border/70 p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">
                          {record.crates} crates • {record.pieces} pieces
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {format(new Date(record.date), "MMM dd, yyyy")} • By {record.profiles?.name || "Unknown"}
                        </p>
                      </div>
                      {record.egg_type === "cracked" ? (
                        <Badge variant="destructive" className="text-[11px]">
                          cracked{record.crack_reason ? ` — ${record.crack_reason}` : ""}
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[11px] bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-0">
                          {record.egg_type}
                        </Badge>
                      )}
                    </div>
                    {record.comment && (
                      <p className="text-xs text-muted-foreground">{record.comment}</p>
                    )}
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Crates</TableHead>
                      <TableHead>Pieces</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Recorded By</TableHead>
                      <TableHead>Comment</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedProduction.map((record) => (
                      <TableRow key={record.id}>
                        <TableCell>{format(new Date(record.date), "MMM dd, yyyy")}</TableCell>
                        <TableCell className="font-medium">{record.crates}</TableCell>
                        <TableCell>{record.pieces}</TableCell>
                        <TableCell>
                          {record.egg_type === "cracked" ? (
                            <Badge variant="destructive" className="text-xs">
                              {record.egg_type}
                              {record.crack_reason ? ` — ${record.crack_reason}` : ""}
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-xs bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-0">
                              {record.egg_type}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>{record.profiles?.name || "Unknown"}</TableCell>
                        <TableCell className="max-w-xs truncate">{record.comment || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}

          <PaginationControls
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={goToPage}
            getPageNumbers={getPageNumbers}
          />
        </CardContent>
      </Card>
    </div>
  );
};

export default ProductionTab;
