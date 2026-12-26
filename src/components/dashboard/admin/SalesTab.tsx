import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format, isWithinInterval, startOfDay, endOfDay } from "date-fns";
import { useBranch } from "@/contexts/BranchContext";
import {
  BarChart3,
  CreditCard,
  Truck,
  Package,
  Eye,
  Calendar as CalendarIcon,
  X,
  Search,
  DollarSign,
  CheckCircle2,
  Clock,
  MessageCircle,
} from "lucide-react";
import { buildSaleReceiptWhatsAppText, buildWhatsAppUrl } from "@/lib/whatsappShare";
import UpdatePaymentDialog from "./dialogs/UpdatePaymentDialog";
import PendingPaymentsDialog from "./dialogs/PendingPaymentsDialog";
import PaginationControls from "@/components/PaginationControls";
import { usePagination } from "@/hooks/usePagination";
import { toast } from "sonner";
import { DateRange } from "react-day-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import AddSalesDialog from "@/components/dashboard/worker/AddSalesDialog";
import BulkSalesDialog from "@/components/dashboard/worker/BulkSalesDialog";

const ITEMS_PER_PAGE = 15;

const SalesTab = () => {
  const navigate = useNavigate();
  const { currentBranchId } = useBranch();
  const [sales, setSales] = useState<any[]>([]);
  const [totalSales, setTotalSales] = useState(0);
  const [totalPaid, setTotalPaid] = useState(0);
  const [totalPending, setTotalPending] = useState(0);
  const [preorderCount, setPreorderCount] = useState(0);
  const [selectedSale, setSelectedSale] = useState<any>(null);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [pendingDialogOpen, setPendingDialogOpen] = useState(false);
  const [deliveryFilter, setDeliveryFilter] = useState<"all" | "preorder" | "delivered">("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [date, setDate] = useState<DateRange | undefined>();
  const [selectedProduct, setSelectedProduct] = useState<string>("all");
  const [availableProducts, setAvailableProducts] = useState<string[]>([]);
  const [filteredSales, setFilteredSales] = useState<any[]>([]);
  const [productQuantityStats, setProductQuantityStats] = useState({ crates: 0, pieces: 0, show: false });

  useEffect(() => {
    fetchData();
  }, [currentBranchId]);

  const fetchData = async () => {
    let query = supabase
      .from("sales_records")
      .select("*, profiles(name), customers(name)")
      .order("date", { ascending: false });

    if (currentBranchId) {
      query = query.eq("branch_id", currentBranchId);
    }

    const { data } = await query;

    if (data) {
      setSales(data);
      const uniqueProducts = Array.from(new Set(data.map((s) => s.product_name || s.product_type))).filter(Boolean) as string[];
      setAvailableProducts(uniqueProducts);
    }
  };

  useEffect(() => {
    let result = sales;

    if (deliveryFilter !== "all") {
      result = result.filter((s) => s.delivery_status === deliveryFilter);
    }

    if (date?.from) {
      const fromD = startOfDay(date.from);
      const toD = date.to ? endOfDay(date.to) : endOfDay(date.from);

      result = result.filter((record) => {
        const recordDate = new Date(record.date);
        return isWithinInterval(recordDate, { start: fromD, end: toD });
      });
    }

    if (selectedProduct !== "all") {
      result = result.filter((s) => s.product_name === selectedProduct || s.product_type === selectedProduct);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter((s) =>
        [s.product_name, s.product_type, s.customers?.name, s.buyer_name, s.profiles?.name]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q)
      );
    }

    setFilteredSales(result);

    const total = result.reduce((acc, curr) => acc + Number(curr.total_amount || 0), 0);
    const paid = result.reduce((acc, curr) => acc + Number(curr.amount_paid || 0), 0);
    const preorders = result.filter((s) => s.delivery_status === "preorder").length;

    setTotalSales(total);
    setTotalPaid(paid);
    setTotalPending(total - paid);
    setPreorderCount(preorders);

    let totalPieces = 0;
    let totalCrates = 0;

    result.forEach((sale) => {
      const qty = Number(sale.quantity || 0);
      const unit = sale.unit?.toLowerCase() || "";

      if (unit.includes("piece")) {
        totalPieces += qty;
      } else if (unit.includes("crate")) {
        totalCrates += qty;
      } else {
        totalPieces += qty;
      }
    });

    if (totalPieces >= 30) {
      totalCrates += Math.floor(totalPieces / 30);
      totalPieces = totalPieces % 30;
    }

    setProductQuantityStats({
      crates: totalCrates,
      pieces: totalPieces,
      show: result.length > 0,
    });
  }, [sales, deliveryFilter, date, selectedProduct, searchQuery]);

  const { currentPage, totalPages, paginatedRange, goToPage, getPageNumbers } = usePagination({
    totalItems: filteredSales.length,
    itemsPerPage: ITEMS_PER_PAGE,
  });

  const paginatedSales = filteredSales.slice(paginatedRange.startIndex, paginatedRange.endIndex);

  const getPaymentBadge = (status: string, amountPaid: number, totalAmount: number) => {
    switch (status) {
      case "paid":
        return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20 border-0">Paid</Badge>;
      case "partial":
        return (
          <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 border-0">
            Partial (₦{Number(totalAmount - amountPaid).toLocaleString()} left)
          </Badge>
        );
      default:
        return <Badge variant="destructive">Pending</Badge>;
    }
  };

  const handleUpdatePayment = (sale: any) => {
    setSelectedSale(sale);
    setPaymentDialogOpen(true);
  };

  const handleMarkDelivered = async (saleId: string) => {
    const { error } = await supabase
      .from("sales_records")
      .update({ delivery_status: "delivered" })
      .eq("id", saleId);

    if (error) {
      toast.error("Failed to update delivery status");
    } else {
      toast.success("Marked as delivered");
      fetchData();
    }
  };

  const getDeliveryBadge = (status: string) => {
    if (status === "preorder") {
      return (
        <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 border-0">
          <Package className="h-3 w-3 mr-1" />
          Preorder
        </Badge>
      );
    }
    return (
      <Badge className="bg-primary/10 text-primary hover:bg-primary/20 border-0">
        <Truck className="h-3 w-3 mr-1" />
        Delivered
      </Badge>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-primary">Sales</h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Track produce sales, payments, and deliveries ({filteredSales.length} records).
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
          <AddSalesDialog onSuccess={fetchData} />
          <BulkSalesDialog onSuccess={fetchData} />
          <Button onClick={() => navigate("/analytics")} variant="outline" size="sm" className="hidden sm:inline-flex rounded-xl h-9 shrink-0">
            <BarChart3 className="h-4 w-4 mr-1.5" />
            Analytics
          </Button>
        </div>
      </div>

      {/* 2x2 / 4-Col Modern Metric Boxes */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-[22px] bg-muted/50 dark:bg-card border border-border p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Total Sales</span>
            <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-bold tracking-tight">₦{totalSales.toLocaleString()}</p>
          <p className="text-[11px] text-muted-foreground">{filteredSales.length} transactions</p>
        </div>

        <div className="rounded-[22px] bg-muted/50 dark:bg-card border border-border p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Total Paid</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
            ₦{totalPaid.toLocaleString()}
          </p>
          <p className="text-[11px] text-muted-foreground">Received payments</p>
        </div>

        <button
          type="button"
          onClick={() => setPendingDialogOpen(true)}
          className="text-left rounded-[22px] bg-muted/50 dark:bg-card border border-border hover:border-primary/50 p-4 space-y-2 transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Pending</span>
            <div className="w-8 h-8 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center">
              <Eye className="w-4 h-4" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-bold tracking-tight text-destructive">
            ₦{totalPending.toLocaleString()}
          </p>
          <p className="text-[11px] text-muted-foreground">Tap to view unpaid</p>
        </button>

        <div className="rounded-[22px] bg-muted/50 dark:bg-card border border-border p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Pending Pickup</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-bold tracking-tight">{preorderCount}</p>
          <p className="text-[11px] text-muted-foreground">Preorders awaiting delivery</p>
        </div>
      </div>

      {/* Dynamic Quantity Calculator Banner */}
      {productQuantityStats.show && (
        <div className="rounded-2xl bg-primary/5 border border-primary/20 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
              <Package className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Volume Sold {selectedProduct !== "all" ? `(${selectedProduct})` : "(Filtered)"}
              </p>
              <p className="text-sm sm:text-base font-bold text-foreground">
                {productQuantityStats.crates} Crates
                {productQuantityStats.pieces > 0 ? `, ${productQuantityStats.pieces} Pieces` : ""}
              </p>
            </div>
          </div>
          {date?.from && (
            <span className="text-xs text-muted-foreground">
              {format(date.from, "MMM dd")} – {date.to ? format(date.to, "MMM dd, yyyy") : format(date.from, "MMM dd, yyyy")}
            </span>
          )}
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="w-full lg:flex-1 flex items-center gap-2.5 h-11 rounded-[13px] bg-muted/70 px-3 border border-transparent focus-within:border-primary/40 transition">
          <Search className="w-4 h-4 text-muted-foreground shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by product, buyer or staff..."
            className="w-full bg-transparent text-xs font-medium text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {availableProducts.length > 0 && (
            <Select value={selectedProduct} onValueChange={setSelectedProduct}>
              <SelectTrigger className="w-[150px] h-9 rounded-full text-xs bg-muted/70 border-0">
                <SelectValue placeholder="All Products" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Products</SelectItem>
                {availableProducts.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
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

          <div className="flex items-center gap-1.5">
            {(
              [
                { id: "all", label: "All" },
                { id: "preorder", label: "Preorders" },
                { id: "delivered", label: "Delivered" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDeliveryFilter(tab.id)}
                className={`h-9 px-3.5 rounded-full text-xs font-medium transition ${
                  deliveryFilter === tab.id
                    ? "bg-foreground text-background"
                    : "bg-muted text-foreground hover:bg-muted/80"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Sales History: Mobile Cards + Desktop Table */}
      <Card className="rounded-[22px] overflow-hidden">
        <CardHeader className="px-3.5 sm:px-6 pt-4 pb-3">
          <CardTitle className="text-base">Sales History</CardTitle>
          <CardDescription className="text-xs">
            Showing {paginatedSales.length} of {filteredSales.length} records
          </CardDescription>
        </CardHeader>
        <CardContent className="px-3 sm:px-6 pb-4 space-y-3">
          {paginatedSales.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">No sales records found</div>
          ) : (
            <>
              {/* Mobile Card List */}
              <div className="space-y-3 md:hidden">
                {paginatedSales.map((record) => (
                  <div
                    key={record.id}
                    className="rounded-2xl bg-muted/40 border border-border/70 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{record.product_name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {format(new Date(record.date), "MMM dd, yyyy")} • {record.quantity} {record.unit}
                        </p>
                      </div>
                      <p className="text-sm font-bold text-foreground shrink-0">
                        ₦{Number(record.total_amount).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {getPaymentBadge(record.payment_status, record.amount_paid, record.total_amount)}
                        {getDeliveryBadge(record.delivery_status)}
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0 rounded-full text-emerald-600"
                          title="Send receipt on WhatsApp"
                          aria-label="Send receipt on WhatsApp"
                          onClick={() => {
                            const msg = buildSaleReceiptWhatsAppText({
                              date: format(new Date(record.date), "dd MMM yyyy"),
                              productName: record.product_name,
                              quantity: record.quantity,
                              unit: record.unit,
                              totalAmount: Number(record.total_amount),
                              amountPaid: Number(record.amount_paid || 0),
                              paymentStatus: record.payment_status,
                              buyerName: record.customers?.name || record.buyer_name,
                            });
                            window.open(buildWhatsAppUrl(msg), "_blank", "noopener,noreferrer");
                          }}
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="sm" variant="outline" className="h-7 px-2.5 text-[11px] rounded-full" onClick={() => handleUpdatePayment(record)}>
                          <CreditCard className="h-3 w-3 mr-1" />
                          Pay
                        </Button>
                        {record.delivery_status === "preorder" && (
                          <Button size="sm" variant="outline" className="h-7 px-2.5 text-[11px] rounded-full" onClick={() => handleMarkDelivered(record.id)}>
                            <Truck className="h-3 w-3 mr-1" />
                            Deliver
                          </Button>
                        )}
                      </div>
                    </div>

                    <p className="text-[11px] text-muted-foreground truncate">
                      Buyer: {record.customers?.name || record.buyer_name || "-"} • By: {record.profiles?.name || "Unknown"}
                    </p>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Quantity</TableHead>
                      <TableHead>Unit Price</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>Payment Status</TableHead>
                      <TableHead>Delivery Status</TableHead>
                      <TableHead>Buyer</TableHead>
                      <TableHead>Recorded By</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedSales.map((record) => (
                      <TableRow key={record.id}>
                        <TableCell>{format(new Date(record.date), "MMM dd, yyyy")}</TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">{record.product_name}</p>
                            <p className="text-xs text-muted-foreground">{record.product_type}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          {record.quantity} {record.unit}
                        </TableCell>
                        <TableCell>₦{Number(record.price_per_unit).toLocaleString()}</TableCell>
                        <TableCell className="font-medium">₦{Number(record.total_amount).toLocaleString()}</TableCell>
                        <TableCell>{getPaymentBadge(record.payment_status, record.amount_paid, record.total_amount)}</TableCell>
                        <TableCell>{getDeliveryBadge(record.delivery_status)}</TableCell>
                        <TableCell>{record.customers?.name || record.buyer_name || "-"}</TableCell>
                        <TableCell>{record.profiles?.name || "Unknown"}</TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-emerald-600"
                              title="Send receipt on WhatsApp"
                              onClick={() => {
                                const msg = buildSaleReceiptWhatsAppText({
                                  date: format(new Date(record.date), "dd MMM yyyy"),
                                  productName: record.product_name,
                                  quantity: record.quantity,
                                  unit: record.unit,
                                  totalAmount: Number(record.total_amount),
                                  amountPaid: Number(record.amount_paid || 0),
                                  paymentStatus: record.payment_status,
                                  buyerName: record.customers?.name || record.buyer_name,
                                });
                                window.open(buildWhatsAppUrl(msg), "_blank", "noopener,noreferrer");
                              }}
                            >
                              <MessageCircle className="h-4 w-4" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => handleUpdatePayment(record)} title="Update payment">
                              <CreditCard className="h-4 w-4" />
                            </Button>
                            {record.delivery_status === "preorder" && (
                              <Button size="sm" variant="ghost" onClick={() => handleMarkDelivered(record.id)} title="Mark as delivered">
                                <Truck className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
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

      <UpdatePaymentDialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen} sale={selectedSale} onSuccess={fetchData} />

      <PendingPaymentsDialog
        open={pendingDialogOpen}
        onOpenChange={setPendingDialogOpen}
        branchId={currentBranchId}
        onUpdate={fetchData}
      />
    </div>
  );
};

export default SalesTab;
