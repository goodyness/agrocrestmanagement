import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { CheckCircle2, AlertCircle, Plus, Trash2 } from 'lucide-react';

export interface ExpenseBreakdownDraft {
  feed: string;
  transportation: string;
  salary: string;
  labour: string;
  miscellaneous: string;
}

export interface EggSaleDraft {
  crates: string;
  price_per_crate: string;
}

export interface OtherSaleDraft {
  category: string;
  description: string;
  quantity: string;
  unit_price: string;
  amount: string;
}

const num = (v: string) => {
  const n = Number(String(v || '').trim());
  return Number.isFinite(n) ? n : 0;
};
const ngn = (n: number) => `₦${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const OTHER_PRESETS = ['Chicken', 'Spent Layers', 'Manure', 'Other'];

export function ExpenseBreakdownSection({
  enabled,
  onToggle,
  draft,
  onChange,
  totalExpenses,
}: {
  enabled: boolean;
  onToggle: (v: boolean) => void;
  draft: ExpenseBreakdownDraft;
  onChange: (next: ExpenseBreakdownDraft) => void;
  totalExpenses: number;
}) {
  const sum =
    num(draft.feed) +
    num(draft.transportation) +
    num(draft.salary) +
    num(draft.labour) +
    num(draft.miscellaneous);
  const diff = Math.round((totalExpenses - sum) * 100) / 100;
  const matched = Math.abs(diff) <= 0.01;

  const fields: Array<{ key: keyof ExpenseBreakdownDraft; label: string }> = [
    { key: 'feed', label: 'Feed (₦)' },
    { key: 'transportation', label: 'Transportation (₦)' },
    { key: 'salary', label: 'Salary (₦)' },
    { key: 'labour', label: 'Labour (₦)' },
    { key: 'miscellaneous', label: 'Other / Miscellaneous (₦)' },
  ];

  return (
    <div className="rounded-lg border p-3.5 space-y-3 bg-muted/15">
      <div className="flex items-center justify-between gap-3">
        <div>
          <Label htmlFor="toggle-expense-breakdown" className="text-sm font-medium">
            Expense breakdown (optional)
          </Label>
          <p className="text-xs text-muted-foreground">
            Break down feed, transport, salary, labour &amp; miscellaneous. Must match Total Expenses.
          </p>
        </div>
        <Switch id="toggle-expense-breakdown" checked={enabled} onCheckedChange={onToggle} />
      </div>

      {enabled && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {fields.map(f => (
              <div key={f.key} className="space-y-1">
                <Label htmlFor={`exp-${f.key}`} className="text-xs">{f.label}</Label>
                <Input
                  id={`exp-${f.key}`}
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0"
                  value={draft[f.key]}
                  onChange={e => onChange({ ...draft, [f.key]: e.target.value })}
                />
              </div>
            ))}
          </div>
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-md px-3 py-2 text-xs font-medium ${
              matched ? 'bg-primary/10 text-primary' : 'bg-destructive/10 text-destructive'
            }`}
          >
            <span className="flex items-center gap-1.5">
              {matched ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
              Breakdown sum: {ngn(sum)} / Total expenses: {ngn(totalExpenses)}
            </span>
            {!matched && (
              <span>{diff > 0 ? `Short by ${ngn(diff)}` : `Over by ${ngn(Math.abs(diff))}`}</span>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function SalesBreakdownSection({
  enabled,
  onToggle,
  eggSales,
  onChangeEggSales,
  otherSales,
  onChangeOtherSales,
  totalSales,
}: {
  enabled: boolean;
  onToggle: (v: boolean) => void;
  eggSales: EggSaleDraft[];
  onChangeEggSales: (next: EggSaleDraft[]) => void;
  otherSales: OtherSaleDraft[];
  onChangeOtherSales: (next: OtherSaleDraft[]) => void;
  totalSales: number;
}) {
  const eggCrates = eggSales.reduce((s, r) => s + num(r.crates), 0);
  const eggTotal = eggSales.reduce((s, r) => s + num(r.crates) * num(r.price_per_crate), 0);
  const otherTotal = otherSales.reduce((s, r) => s + num(r.amount), 0);
  const grandTotal = Math.round((eggTotal + otherTotal) * 100) / 100;
  const diff = Math.round((totalSales - grandTotal) * 100) / 100;
  const matched = Math.abs(diff) <= 0.01;

  const updateEgg = (idx: number, patch: Partial<EggSaleDraft>) => {
    onChangeEggSales(eggSales.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const updateOther = (idx: number, patch: Partial<OtherSaleDraft>) => {
    onChangeOtherSales(
      otherSales.map((r, i) => {
        if (i !== idx) return r;
        const next = { ...r, ...patch };
        if (('quantity' in patch || 'unit_price' in patch) && !('amount' in patch)) {
          const q = num(next.quantity);
          const u = num(next.unit_price);
          if (q > 0 && u > 0) next.amount = String(Math.round(q * u * 100) / 100);
        }
        return next;
      })
    );
  };

  return (
    <div className="rounded-lg border p-3.5 space-y-4 bg-muted/15">
      <div className="flex items-center justify-between gap-3">
        <div>
          <Label htmlFor="toggle-sales-breakdown" className="text-sm font-medium">
            Sales breakdown (optional)
          </Label>
          <p className="text-xs text-muted-foreground">
            Separate egg sales (by price per crate) and chicken/other market sales. Must match Total Sales.
          </p>
        </div>
        <Switch id="toggle-sales-breakdown" checked={enabled} onCheckedChange={onToggle} />
      </div>

      {enabled && (
        <>
          {/* Egg sales by price tier */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Egg Sales</p>
                <p className="text-xs text-muted-foreground">
                  Add a row per price tier (e.g. 100 crates @ ₦4,900 and 400 crates @ ₦5,000).
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onChangeEggSales([...eggSales, { crates: '', price_per_crate: '' }])}
              >
                <Plus className="h-3.5 w-3.5 mr-1" /> Add price tier
              </Button>
            </div>

            {eggSales.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">No egg sales added.</p>
            ) : (
              <div className="space-y-2">
                {eggSales.map((row, idx) => {
                  const lineAmt = Math.round(num(row.crates) * num(row.price_per_crate) * 100) / 100;
                  return (
                    <div key={idx} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto_auto] gap-2 items-end rounded-md border bg-background p-2.5">
                      <div className="space-y-1">
                        <Label className="text-xs">Crates sold</Label>
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          placeholder="e.g. 100"
                          value={row.crates}
                          onChange={e => updateEgg(idx, { crates: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Price / crate (₦)</Label>
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          placeholder="e.g. 4900"
                          value={row.price_per_crate}
                          onChange={e => updateEgg(idx, { price_per_crate: e.target.value })}
                        />
                      </div>
                      <div className="text-xs font-medium text-right sm:pb-2.5 whitespace-nowrap">
                        = {ngn(lineAmt)}
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label="Remove egg tier"
                        className="text-destructive h-8 w-8 justify-self-end"
                        onClick={() => onChangeEggSales(eggSales.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Egg sales subtotal: <span className="font-semibold text-foreground">{eggCrates.toLocaleString()} crates · {ngn(eggTotal)}</span>
            </p>
          </div>

          {/* Chicken & other market sales */}
          <div className="space-y-2.5 border-t pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Chicken &amp; Other Market Sales
                </p>
                <p className="text-xs text-muted-foreground">
                  Record chicken, spent layers, manure, or other non-egg sales separately.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  onChangeOtherSales([
                    ...otherSales,
                    { category: 'Chicken', description: '', quantity: '', unit_price: '', amount: '' },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5 mr-1" /> Add chicken / other sale
              </Button>
            </div>

            {otherSales.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">No chicken or other sales added.</p>
            ) : (
              <div className="space-y-2">
                {otherSales.map((row, idx) => (
                  <div key={idx} className="space-y-2 rounded-md border bg-background p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1">
                        {OTHER_PRESETS.map(p => (
                          <Button
                            key={p}
                            type="button"
                            size="sm"
                            variant={row.category === p ? 'secondary' : 'ghost'}
                            className="h-6 px-2 text-xs"
                            onClick={() => updateOther(idx, { category: p })}
                          >
                            {p}
                          </Button>
                        ))}
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label="Remove other sale"
                        className="text-destructive h-7 w-7"
                        onClick={() => onChangeOtherSales(otherSales.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Item / Market *</Label>
                        <Input
                          placeholder="e.g. Chicken, Broilers"
                          maxLength={80}
                          value={row.category}
                          onChange={e => updateOther(idx, { category: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Note (optional)</Label>
                        <Input
                          placeholder="e.g. Live broilers"
                          maxLength={120}
                          value={row.description}
                          onChange={e => updateOther(idx, { description: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Qty (optional)</Label>
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          placeholder="e.g. 25"
                          value={row.quantity}
                          onChange={e => updateOther(idx, { quantity: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Unit price (optional)</Label>
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          placeholder="e.g. 10000"
                          value={row.unit_price}
                          onChange={e => updateOther(idx, { unit_price: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Amount (₦) *</Label>
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          placeholder="e.g. 250000"
                          value={row.amount}
                          onChange={e => updateOther(idx, { amount: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Chicken &amp; other sales subtotal: <span className="font-semibold text-foreground">{ngn(otherTotal)}</span>
            </p>
          </div>

          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-md px-3 py-2 text-xs font-medium ${
              matched ? 'bg-primary/10 text-primary' : 'bg-destructive/10 text-destructive'
            }`}
          >
            <span className="flex items-center gap-1.5">
              {matched ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
              Combined sales breakdown: {ngn(grandTotal)} / Total sales: {ngn(totalSales)}
            </span>
            {!matched && (
              <span>{diff > 0 ? `Short by ${ngn(diff)}` : `Over by ${ngn(Math.abs(diff))}`}</span>
            )}
          </div>
        </>
      )}
    </div>
  );
}