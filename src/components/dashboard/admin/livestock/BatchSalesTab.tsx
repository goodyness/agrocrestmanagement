import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Download, Plus, Search, TrendingUp } from "lucide-react";
import PaginationControls from "@/components/PaginationControls";
import { usePagination } from "@/hooks/usePagination";
import { exportToCSV } from "@/lib/exportUtils";
import { getBatchDisplayName } from "@/lib/batchName";

interface Props { batch: any; onChange?: () => void }

type ProductOption = { value: string; label: string; units: string[]; name: string; isAnimal: boolean };

const GENERIC_OPTIONS: ProductOption[] = [
  { value: "live_animal", label: "Live Animal", units: ["animal", "kg"], name: "Live Animal", isAnimal: true },
  { value: "deceased_animal", label: "Deceased Animal", units: ["animal", "kg"], name: "Deceased Animal", isAnimal: true },
  { value: "manure", label: "Manure", units: ["bag"], name: "Manure", isAnimal: false },
  { value: "other", label: "Other", units: ["piece", "kg", "bag"], name: "Other product", isAnimal: false },
];

// Smart product/unit matrix per livestock category
const getProductOptions = (species?: string, speciesType?: string): ProductOption[] => {
  const s = (species || "").toLowerCase();
  const t = (speciesType || "").toLowerCase();

  if (s === "chicken" && t === "layer") {
    return [
      { value: "live_bird", label: "Live Bird", units: ["bird", "kg"], name: "Live Bird (Layer)", isAnimal: true },
      { value: "deceased_bird", label: "Deceased Bird", units: ["bird", "kg"], name: "Deceased Bird (Layer)", isAnimal: true },
      { value: "egg", label: "Eggs", units: ["crate"], name: "Eggs", isAnimal: false },
    ];
  }

  if (s === "chicken" && (t === "broiler" || t === "noiler")) {
    const label = t.charAt(0).toUpperCase() + t.slice(1);
    return [
      { value: "live_bird", label: "Live Bird", units: ["bird", "kg"], name: `Live Bird (${label})`, isAnimal: true },
      { value: "deceased_bird", label: "Deceased Bird", units: ["bird", "kg"], name: `Deceased Bird (${label})`, isAnimal: true },
      { value: "frozen_bird", label: "Frozen Bird", units: ["bird", "kg"], name: `Frozen Bird (${label})`, isAnimal: true },
    ];
  }

  if (s === "chicken") {
    return [
      { value: "live_bird", label: "Live Bird", units: ["bird", "kg"], name: "Live Bird", isAnimal: true },
      { value: "deceased_bird", label: "Deceased Bird", units: ["bird", "kg"], name: "Deceased Bird", isAnimal: true },
      { value: "frozen_bird", label: "Frozen Bird", units: ["bird", "kg"], name: "Frozen Bird", isAnimal: true },
      { value: "egg", label: "Eggs", units: ["crate"], name: "Eggs", isAnimal: false },
    ];
  }

  return GENERIC_OPTIONS;
};


export default function BatchSalesTab({ batch, onChange }: Props) {
  const batchId = batch?.id;
  const [rows, setRows] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [costs, setCosts] = useState({ expenses: 0, purchase: 0 });
  const [isAdmin, setIsAdmin] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("all");

  const productOptions = getProductOptions(batch?.species, batch?.species_type);
  const firstOption = productOptions[0];

  const defaultForm = {
    sale_date: new Date().toISOString().slice(0, 10),
    product_type: firstOption.value,
    quantity: "",
    unit: firstOption.units[0],
    unit_price: "",
    customer_id: "",
    buyer: "",
    payment_status: "paid",
    amount_paid: "",
    notes: "",
    deduct: true,
    animals_sold: "",
  };
  const [f, setF] = useState<any>(defaultForm);

  const selected = productOptions.find((p) => p.value === f.product_type) || firstOption;
  const productName = selected.name;

  const changeProduct = (v: string) => {
    const opt = productOptions.find((p) => p.value === v) || firstOption;
    setF((prev: any) => ({ ...prev, product_type: v, unit: opt.units[0], animals_sold: "" }));
  };

  const load = async () => {
    const { data } = await supabase
      .from("batch_sales")
      .select("*, profiles:recorded_by(name), customers:customer_id(name)")
      .eq("batch_id", batchId)
      .order("sale_date", { ascending: false });
    setRows(data || []);

    const { data: exp } = await supabase.from("miscellaneous_expenses").select("amount").eq("batch_id", batchId);
    setCosts({
      expenses: (exp || []).reduce((s: number, e: any) => s + Number(e.amount || 0), 0),
      purchase: Number(batch?.total_cost || 0),
    });
  };

  const loadCustomers = async () => {
    let q = supabase.from("customers").select("id, name").eq("is_active", true).order("name");
    if (batch?.branch_id) q = q.eq("branch_id", batch.branch_id);
    const { data } = await q;
    setCustomers(data || []);
  };

  useEffect(() => { if (batchId) { load(); loadCustomers(); } }, [batchId]);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .maybeSingle();
      setIsAdmin(Boolean(data));
    })();
  }, []);

  const totalSales = rows.reduce((s, r) => s + Number(r.total_amount || 0), 0);
  const totalCost = costs.expenses + costs.purchase;
  const netProfit = totalSales - totalCost;
  const recovery = totalCost > 0 ? Math.min(100, (totalSales / totalCost) * 100) : 0;

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (paymentFilter !== "all" && (r.payment_status || "paid") !== paymentFilter) return false;
      if (!q) return true;
      return [r.product_name, r.notes, r.customers?.name, r.buyer, r.profiles?.name, r.sale_date]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [rows, searchQuery, paymentFilter]);

  const { currentPage, totalPages, paginatedRange, goToPage, getPageNumbers } = usePagination({
    totalItems: filteredRows.length,
    itemsPerPage: 10,
  });
  const pagedRows = filteredRows.slice(paginatedRange.startIndex, paginatedRange.endIndex);

  const handleExportCsv = () => {
    if (!filteredRows.length) { toast.info("No sales to export"); return; }
    exportToCSV(
      filteredRows.map((r) => ({
        Date: r.sale_date,
        Product: r.product_name || "",
        Description: r.notes || "",
        Quantity: r.quantity,
        Unit: r.unit || "",
        "Unit Price (NGN)": Number(r.unit_price || 0),
        "Total Amount (NGN)": Number(r.total_amount || 0),
        "Amount Paid (NGN)": Number(r.amount_paid || 0),
        "Payment Status": r.payment_status || "paid",
        Customer: r.customers?.name || r.buyer || "Walk-in",
        "Recorded By": r.profiles?.name || "",
      })),
      `batch_sales_${getBatchDisplayName(batch).replace(/\s+/g, "_")}`
    );
    toast.success("Batch sales exported to CSV");
  };

  const qty = parseFloat(f.quantity) || 0;
  const price = parseFloat(f.unit_price) || 0;
  const lineTotal = qty * price;
  const animalsToDeduct = selected.isAnimal
    ? (f.unit === "bird" || f.unit === "animal" ? Math.round(qty) : Math.round(parseFloat(f.animals_sold) || 0))
    : 0;

  const submit = async () => {
    if (!isAdmin) return toast.error("Only farm administrators can record batch sales");
    if (qty <= 0 || price <= 0) return toast.error("Enter quantity and unit price");
    const paid = f.payment_status === "paid" ? lineTotal : parseFloat(f.amount_paid) || 0;
    if (paid > lineTotal) return toast.error("Amount paid cannot exceed total");
    const deductCount = selected.isAnimal && f.deduct ? animalsToDeduct : 0;
    if (deductCount > Number(batch.current_quantity || 0)) {
      return toast.error(`Only ${batch.current_quantity} animals left in this batch`);
    }

    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    const buyerName = f.customer_id ? customers.find((c) => c.id === f.customer_id)?.name : f.buyer.slice(0, 200);

    const { data: sale, error: saleErr } = await supabase
      .from("sales_records")
      .insert({
        product_name: productName,
        product_type: f.product_type,
        quantity: qty,
        unit: f.unit,
        price_per_unit: price,
        total_amount: lineTotal,
        buyer_name: buyerName || null,
        customer_id: f.customer_id || null,
        date: f.sale_date,
        recorded_by: user?.id || null,
        branch_id: batch.branch_id || null,
        payment_status: f.payment_status,
        amount_paid: paid,
        delivery_status: "delivered",
        batch_id: batchId,
      } as any)
      .select()
      .single();

    if (saleErr) { setSaving(false); return toast.error(saleErr.message); }

    const { error } = await supabase.from("batch_sales").insert([{
      batch_id: batchId,
      sales_record_id: sale?.id || null,
      customer_id: f.customer_id || null,
      product_name: productName,
      unit: f.unit,
      sale_date: f.sale_date,
      quantity: qty,
      unit_price: price,
      total_amount: lineTotal,
      payment_status: f.payment_status,
      amount_paid: paid,
      buyer: buyerName || null,
      notes: f.notes.slice(0, 500) || null,
      recorded_by: user?.id || null,
    }] as any);

    if (error) { setSaving(false); return toast.error(error.message); }

    if (deductCount > 0) {
      await supabase
        .from("livestock_batches")
        .update({ current_quantity: Math.max(0, Number(batch.current_quantity || 0) - deductCount) })
        .eq("id", batchId);
    }

    setSaving(false);
    toast.success("Sale recorded and added to farm sales records");
    setF(defaultForm);
    setOpen(false);
    load();
    onChange?.();
  };

  return (
    <div className="space-y-3">
      <Card className="rounded-[22px] border-primary/20">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold flex items-center gap-2"><TrendingUp className="h-4 w-4 text-primary" /> Sales vs Cost Recovery</p>
            <Badge variant={netProfit > 0 ? "default" : "secondary"} className="rounded-full">
              {netProfit > 0 ? "In Profit" : "Recovering costs"}
            </Badge>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 text-center">
            <Box label="Total Sales" value={totalSales} />
            <Box label="Purchase Cost" value={costs.purchase} />
            <Box label="Expenses" value={costs.expenses} />
            <Box label={netProfit >= 0 ? "Net Profit" : "Still to recover"} value={Math.abs(netProfit)} tone={netProfit >= 0 ? "ok" : "warn"} />
          </div>
          <p className="text-[11px] text-muted-foreground">
            {recovery.toFixed(0)}% of total spend recovered. Profit only starts counting after ₦{totalCost.toLocaleString()} is covered.
          </p>
        </CardContent>
      </Card>

      <Card className="rounded-[22px] overflow-hidden">
        <CardHeader className="px-3.5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3">
          <CardTitle className="text-sm">Sales — Total ₦{totalSales.toLocaleString()}</CardTitle>
          <div className="flex items-center gap-2 flex-wrap">
            {rows.length > 0 && (
              <Button size="sm" variant="outline" className="rounded-xl h-8 text-xs" onClick={handleExportCsv}>
                <Download className="h-3.5 w-3.5 mr-1" /> CSV
              </Button>
            )}
            {isAdmin ? (
              <Button size="sm" className="rounded-xl h-8" onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" /> Record Sale</Button>
            ) : (
              <span className="text-xs text-muted-foreground">Recorded by farm admin</span>
            )}
          </div>
        </CardHeader>
        <CardContent className="px-3 sm:px-6 pb-4 space-y-3">
          {rows.length > 0 && (
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search product, description, buyer..."
                  className="h-9 pl-8 rounded-xl text-xs"
                />
              </div>
              <Select value={paymentFilter} onValueChange={setPaymentFilter}>
                <SelectTrigger className="h-9 w-full sm:w-36 rounded-xl text-xs">
                  <SelectValue placeholder="Payment" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All payments</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="partial">Partial</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          {filteredRows.length === 0 ? (
            <p className="text-xs text-muted-foreground py-6 text-center">
              {rows.length === 0 ? "No sales recorded yet" : "No sales match your filter"}
            </p>
          ) : (
            <>
              <div className="space-y-2.5 md:hidden">
                {pagedRows.map((r) => (
                  <div key={r.id} className="rounded-2xl bg-muted/40 border border-border/70 p-3 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">{r.product_name || "—"}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {r.sale_date} • {r.quantity} {r.unit || ""} × ₦{Number(r.unit_price).toLocaleString()}
                        </p>
                      </div>
                      <span className="text-sm font-bold">₦{Number(r.total_amount).toLocaleString()}</span>
                    </div>
                    {r.notes && (
                      <p className="text-xs text-muted-foreground whitespace-pre-wrap break-words rounded-xl bg-background/60 border border-border/50 px-2.5 py-1.5">
                        {r.notes}
                      </p>
                    )}
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>{r.customers?.name || r.buyer || "Walk-in"} • {r.profiles?.name || "—"}</span>
                      <Badge variant={r.payment_status === "paid" ? "default" : "secondary"} className="text-[10px] rounded-full capitalize">
                        {(r.payment_status || "paid").replace(/_/g, " ")}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Qty</TableHead>
                      <TableHead>Unit ₦</TableHead>
                      <TableHead>Total ₦</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Payment</TableHead>
                      <TableHead>By</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pagedRows.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="text-xs whitespace-nowrap">{r.sale_date}</TableCell>
                        <TableCell className="text-xs font-medium">{r.product_name || "—"}</TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-[240px] whitespace-pre-wrap break-words">
                          {r.notes || "—"}
                        </TableCell>
                        <TableCell>{r.quantity} {r.unit || ""}</TableCell>
                        <TableCell>{Number(r.unit_price).toLocaleString()}</TableCell>
                        <TableCell className="font-medium">{Number(r.total_amount).toLocaleString()}</TableCell>
                        <TableCell className="text-xs">{r.customers?.name || r.buyer || "—"}</TableCell>
                        <TableCell className="text-xs capitalize">
                          <Badge variant={r.payment_status === "paid" ? "default" : "secondary"} className="text-[10px]">
                            {(r.payment_status || "paid").replace(/_/g, " ")}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{r.profiles?.name || "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <PaginationControls
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={goToPage}
                getPageNumbers={getPageNumbers}
              />
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Record Batch Sale</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Date</Label><Input type="date" value={f.sale_date} onChange={(e) => setF({ ...f, sale_date: e.target.value })} /></div>
              <div className="space-y-1">
                <Label>Product type</Label>
                <Select value={f.product_type} onValueChange={changeProduct}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{productOptions.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>

            <div className="rounded-md border bg-muted/40 p-2 text-xs">
              Selling: <b>{productName}</b>
              {selected.units.length === 1 && <> — priced per <b>{selected.units[0]}</b></>}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1"><Label>Quantity</Label><Input type="number" min={0} value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} /></div>
              <div className="space-y-1">
                <Label>Unit</Label>
                <Select value={f.unit} onValueChange={(v) => setF({ ...f, unit: v })} disabled={selected.units.length === 1}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{selected.units.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1"><Label>Price / unit (₦)</Label><Input type="number" min={0} value={f.unit_price} onChange={(e) => setF({ ...f, unit_price: e.target.value })} /></div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Customer</Label>
                <Select value={f.customer_id || "none"} onValueChange={(v) => setF({ ...f, customer_id: v === "none" ? "" : v })}>
                  <SelectTrigger><SelectValue placeholder="Select customer" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Walk-in / not listed</SelectItem>
                    {customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Buyer name</Label>
                <Input value={f.buyer} onChange={(e) => setF({ ...f, buyer: e.target.value })} maxLength={200} disabled={!!f.customer_id} placeholder={f.customer_id ? "Using selected customer" : "Buyer name"} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Payment status</Label>
                <Select value={f.payment_status} onValueChange={(v) => setF({ ...f, payment_status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="paid">Paid</SelectItem>
                    <SelectItem value="partial">Partial</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {f.payment_status === "partial" && (
                <div className="space-y-1"><Label>Amount paid (₦)</Label><Input type="number" min={0} value={f.amount_paid} onChange={(e) => setF({ ...f, amount_paid: e.target.value })} /></div>
              )}
            </div>

            <div className="space-y-1">
              <Label>Description / Notes</Label>
              <Textarea
                rows={2}
                value={f.notes}
                onChange={(e) => setF({ ...f, notes: e.target.value })}
                maxLength={500}
                placeholder="Optional sale description or notes..."
              />
            </div>

            {selected.isAnimal && (
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Checkbox checked={f.deduct} onCheckedChange={(v) => setF({ ...f, deduct: !!v })} />
                  Deduct sold animals from batch count ({batch?.current_quantity} left)
                </label>
                {f.deduct && f.unit === "kg" && (
                  <div className="space-y-1">
                    <Label className="text-xs">Number of animals sold (for deduction)</Label>
                    <Input type="number" min={0} value={f.animals_sold} onChange={(e) => setF({ ...f, animals_sold: e.target.value })} placeholder="e.g. 10" />
                  </div>
                )}
              </div>
            )}

            <div className="text-sm text-muted-foreground">Total: <b>₦{lineTotal.toLocaleString()}</b></div>
            <Button className="w-full" onClick={submit} disabled={saving}>{saving ? "Saving..." : "Save Sale"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Box({ label, value, tone }: { label: string; value: number; tone?: "ok" | "warn" }) {
  return (
    <div className="rounded-2xl bg-muted/50 border border-border p-3">
      <p className={`text-sm font-bold ${tone === "ok" ? "text-primary" : tone === "warn" ? "text-destructive" : ""}`}>₦{value.toLocaleString()}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}
