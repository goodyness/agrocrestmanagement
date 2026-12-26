import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { format, isWithinInterval, startOfDay, endOfDay } from "date-fns";
import AddExpenseDialog from "./dialogs/AddExpenseDialog";
import { useBranch } from "@/contexts/BranchContext";
import PaginationControls from "@/components/PaginationControls";
import { usePagination } from "@/hooks/usePagination";
import { DateRange } from "react-day-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Calendar as CalendarIcon, X, Search, DollarSign, TrendingUp, Tag } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS_PER_PAGE = 15;

const ExpensesTab = () => {
  const { currentBranchId } = useBranch();
  const [expenses, setExpenses] = useState<any[]>([]);
  const [filteredExpenses, setFilteredExpenses] = useState<any[]>([]);
  const [totalExpenses, setTotalExpenses] = useState(0);
  const [categoryBreakdown, setCategoryBreakdown] = useState<Record<string, number>>({});
  const [searchQuery, setSearchQuery] = useState("");

  const [date, setDate] = useState<DateRange | undefined>();
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [availableCategories, setAvailableCategories] = useState<string[]>([]);

  useEffect(() => {
    fetchData();
  }, [currentBranchId]);

  const fetchData = async () => {
    let query = supabase
      .from("miscellaneous_expenses")
      .select("*, profiles(name), livestock_batches:batch_id(species, species_type)")
      .order("date", { ascending: false });

    if (currentBranchId) {
      query = query.eq("branch_id", currentBranchId);
    }

    const { data } = await query;

    if (data) {
      setExpenses(data);
      const uniqueCategories = Array.from(new Set(data.map((e) => e.expense_type))).filter(Boolean) as string[];
      setAvailableCategories(uniqueCategories);
    }
  };

  useEffect(() => {
    let result = expenses;

    if (date?.from) {
      const fromD = startOfDay(date.from);
      const toD = date.to ? endOfDay(date.to) : endOfDay(date.from);
      result = result.filter((record) => {
        const recordDate = new Date(record.date);
        return isWithinInterval(recordDate, { start: fromD, end: toD });
      });
    }

    if (selectedCategory !== "all") {
      result = result.filter((e) => e.expense_type === selectedCategory);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter((e) =>
        [e.expense_type, e.description, e.profiles?.name, e.livestock_batches?.species, e.livestock_batches?.species_type]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q)
      );
    }

    setFilteredExpenses(result);

    const total = result.reduce((acc, curr) => acc + Number(curr.amount || 0), 0);
    setTotalExpenses(total);

    const breakdown = result.reduce((acc, curr) => {
      acc[curr.expense_type] = (acc[curr.expense_type] || 0) + Number(curr.amount || 0);
      return acc;
    }, {} as Record<string, number>);
    setCategoryBreakdown(breakdown);
  }, [expenses, date, selectedCategory, searchQuery]);

  const { currentPage, totalPages, paginatedRange, goToPage, getPageNumbers } = usePagination({
    totalItems: filteredExpenses.length,
    itemsPerPage: ITEMS_PER_PAGE,
  });

  const paginatedExpenses = filteredExpenses.slice(paginatedRange.startIndex, paginatedRange.endIndex);
  const topCategory =
    Object.keys(categoryBreakdown).length > 0
      ? Object.entries(categoryBreakdown).sort((a, b) => b[1] - a[1])[0]
      : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-primary">Expenses</h2>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Track farm and batch expenses ({filteredExpenses.length} records).
          </p>
        </div>
        <AddExpenseDialog onSuccess={fetchData} branchId={currentBranchId} />
      </div>

      {/* Metric Boxes */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <div className="rounded-[22px] bg-muted/50 dark:bg-card border border-border p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Total Expenses</span>
            <div className="w-8 h-8 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-bold tracking-tight">₦{totalExpenses.toLocaleString()}</p>
          <p className="text-[11px] text-muted-foreground">{filteredExpenses.length} entries</p>
        </div>

        <div className="rounded-[22px] bg-muted/50 dark:bg-card border border-border p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Average Expense</span>
            <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-bold tracking-tight">
            ₦{filteredExpenses.length > 0 ? Math.round(totalExpenses / filteredExpenses.length).toLocaleString() : 0}
          </p>
          <p className="text-[11px] text-muted-foreground">Per recorded expense</p>
        </div>

        <div className="col-span-2 lg:col-span-1 rounded-[22px] bg-muted/50 dark:bg-card border border-border p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Top Category</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Tag className="w-4 h-4" />
            </div>
          </div>
          <p className="text-lg sm:text-xl font-bold tracking-tight truncate">
            {topCategory ? topCategory[0] : "—"}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {topCategory ? `₦${topCategory[1].toLocaleString()}` : "No expenses yet"}
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="w-full lg:flex-1 flex items-center gap-2.5 h-11 rounded-[13px] bg-muted/70 px-3 border border-transparent focus-within:border-primary/40 transition">
          <Search className="w-4 h-4 text-muted-foreground shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by type, description or staff..."
            className="w-full bg-transparent text-xs font-medium text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {availableCategories.length > 0 && (
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="w-[155px] h-9 rounded-full text-xs bg-muted/70 border-0">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {availableCategories.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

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
      </div>

      {/* History */}
      <Card className="rounded-[22px] overflow-hidden">
        <CardHeader className="px-3.5 sm:px-6 pt-4 pb-3">
          <CardTitle className="text-base">Expenses History</CardTitle>
          <CardDescription className="text-xs">
            Showing {paginatedExpenses.length} of {filteredExpenses.length} records
          </CardDescription>
        </CardHeader>
        <CardContent className="px-3 sm:px-6 pb-4 space-y-3">
          {paginatedExpenses.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">No expense records yet</div>
          ) : (
            <>
              <div className="space-y-2.5 md:hidden">
                {paginatedExpenses.map((record: any) => (
                  <div key={record.id} className="rounded-2xl bg-muted/40 border border-border/70 p-3 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{record.expense_type}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {format(new Date(record.date), "MMM dd, yyyy")} • {record.profiles?.name || "Unknown"}
                        </p>
                      </div>
                      <span className="text-sm font-bold shrink-0">₦{Number(record.amount).toLocaleString()}</span>
                    </div>
                    {record.description && (
                      <p className="text-xs text-muted-foreground whitespace-pre-wrap break-words rounded-xl bg-background/60 border border-border/50 px-2.5 py-1.5">
                        {record.description}
                      </p>
                    )}
                    {record.batch_id ? (
                      <Badge variant="outline" className="text-[10px] rounded-full bg-primary/5 border-primary/20 text-primary">
                        🐄 {record.livestock_batches?.species_type || record.livestock_batches?.species || "Batch"} Intake
                      </Badge>
                    ) : (
                      <span className="text-[10px] text-muted-foreground">General</span>
                    )}
                  </div>
                ))}
              </div>

              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Source</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Created By</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedExpenses.map((record: any) => (
                      <TableRow key={record.id}>
                        <TableCell>{format(new Date(record.date), "MMM dd, yyyy")}</TableCell>
                        <TableCell className="font-medium">{record.expense_type}</TableCell>
                        <TableCell className="max-w-sm whitespace-pre-wrap break-words text-xs text-muted-foreground">{record.description || "—"}</TableCell>
                        <TableCell>
                          {record.batch_id ? (
                            <Badge variant="outline" className="text-xs bg-primary/5 border-primary/20 text-primary">
                              🐄 {record.livestock_batches?.species_type || record.livestock_batches?.species || "Batch"} Intake
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">General</span>
                          )}
                        </TableCell>
                        <TableCell className="font-medium">₦{Number(record.amount).toLocaleString()}</TableCell>
                        <TableCell>{record.profiles?.name || "Unknown"}</TableCell>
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

export default ExpensesTab;
