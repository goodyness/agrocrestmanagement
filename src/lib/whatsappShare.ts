export function normalizeWhatsAppPhone(phone?: string | null): string {
  if (!phone) return "";
  const digits = phone.replace(/[^\d+]/g, "");
  if (!digits) return "";
  if (digits.startsWith("+")) return digits.slice(1);
  if (digits.startsWith("0") && digits.length === 11) return `234${digits.slice(1)}`;
  return digits;
}

export function buildWhatsAppUrl(message: string, phone?: string | null): string {
  const cleaned = normalizeWhatsAppPhone(phone);
  const encoded = encodeURIComponent(message);
  return cleaned ? `https://wa.me/${cleaned}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function buildBatchSummaryWhatsAppText(params: {
  batchName: string;
  speciesLabel: string;
  currentQuantity: number;
  initialQuantity: number;
  ageWeeks: number;
  totalMortality: number;
  totalInvestment: number;
  stage?: string | null;
}): string {
  const lines = [
    `*Agrocrest Farm — Batch Snapshot*`,
    `Batch: ${params.batchName} (${params.speciesLabel})`,
    `Alive: ${params.currentQuantity.toLocaleString()} / ${params.initialQuantity.toLocaleString()} | Age: ${params.ageWeeks} wks${params.stage ? ` (${params.stage.replace(/_/g, " ")})` : ""}`,
    `Total Mortality: ${params.totalMortality.toLocaleString()}`,
    `Total Invested: ₦${Math.round(params.totalInvestment).toLocaleString()}`,
    `Date: ${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}`,
  ];
  return lines.join("\n");
}

export function buildCustomerBalanceWhatsAppText(params: {
  customerName: string;
  balance: number;
  totalPurchases: number;
  totalPaid: number;
}): string {
  return [
    `Hello ${params.customerName},`,
    `This is a friendly reminder from *Agrocrest Farm* regarding your current account balance.`,
    ``,
    `Total Purchases: ₦${Math.round(params.totalPurchases).toLocaleString()}`,
    `Total Paid: ₦${Math.round(params.totalPaid).toLocaleString()}`,
    `*Outstanding Balance: ₦${Math.round(params.balance).toLocaleString()}*`,
    ``,
    `Thank you for your continued patronage!`,
  ].join("\n");
}

export function buildDailyFarmPulseWhatsAppText(params: {
  scopeLabel: string;
  totalLivestock: number;
  todayProduction: number;
  todayMortality: number;
  todaySales: number;
  todayExpenses: number;
  weekProfit: number;
}): string {
  const todayNet = params.todaySales - params.todayExpenses;
  return [
    `*Agrocrest Farm — Daily Pulse (${params.scopeLabel})*`,
    `Date: ${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}`,
    ``,
    `Livestock Census: ${params.totalLivestock.toLocaleString()}`,
    `Eggs Today: ${params.todayProduction.toLocaleString()} crates`,
    `Mortality Today: ${params.todayMortality.toLocaleString()}`,
    `Sales Today: ₦${Math.round(params.todaySales).toLocaleString()}`,
    `Expenses Today: ₦${Math.round(params.todayExpenses).toLocaleString()}`,
    `Today Net: ${todayNet >= 0 ? "+" : "-"}₦${Math.round(Math.abs(todayNet)).toLocaleString()}`,
    `7-Day Net: ${params.weekProfit >= 0 ? "+" : "-"}₦${Math.round(Math.abs(params.weekProfit)).toLocaleString()}`,
  ].join("\n");
}

export function buildSaleReceiptWhatsAppText(params: {
  date: string;
  productName: string;
  quantity: number;
  unit: string;
  totalAmount: number;
  amountPaid: number;
  paymentStatus: string;
  buyerName?: string | null;
}): string {
  const balance = Math.max(0, Number(params.totalAmount || 0) - Number(params.amountPaid || 0));
  return [
    `*Agrocrest Farm — Sales Receipt*`,
    `Date: ${params.date}`,
    params.buyerName ? `Buyer: ${params.buyerName}` : "",
    `Item: ${params.productName} (${params.quantity} ${params.unit})`,
    `Total: ₦${Math.round(params.totalAmount).toLocaleString()}`,
    `Paid: ₦${Math.round(params.amountPaid).toLocaleString()} (${params.paymentStatus})`,
    balance > 0 ? `*Balance Due: ₦${Math.round(balance).toLocaleString()}*` : `Status: Paid in full`,
    ``,
    `Thank you for buying from Agrocrest Farm!`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildShopOrderSupportWhatsAppText(params: {
  orderNumber: string;
  customerName: string;
  totalFormatted: string;
  status: string;
  paymentStatus: string;
}): string {
  return [
    `Hello Agrocrest Farm,`,
    `I'm checking on my shop order *${params.orderNumber}* (${params.customerName}).`,
    `Total: ${params.totalFormatted} · Payment: ${params.paymentStatus} · Status: ${params.status}`,
  ].join("\n");
}

export function buildWorkerShiftWhatsAppText(params: {
  workerName: string;
  todayCrates: number;
  todayPieces: number;
  todayMortality: number;
  todaySales: number;
  weekCrates: number;
}): string {
  return [
    `*Agrocrest Farm — Shift Report*`,
    `Staff: ${params.workerName}`,
    `Date: ${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}`,
    ``,
    `Eggs Today: ${params.todayCrates} crates, ${params.todayPieces} pcs`,
    `Mortality Today: ${params.todayMortality}`,
    `Sales Today: ₦${Math.round(params.todaySales).toLocaleString()}`,
    `7-Day Eggs: ${params.weekCrates} crates`,
  ].join("\n");
}
