import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Activity, Egg, Receipt, ShoppingBasket } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip } from 'recharts';
import { format } from 'date-fns';
import {
  managerMetrics,
  type ManagerExpense,
  type ManagerMortality,
  type ManagerProduction,
  type ManagerSale,
} from '@/lib/managerMetrics';
import { money } from '@/lib/market';

const fmtDate = (d: string) => format(new Date(`${d}T12:00:00`), 'dd MMM yyyy');

function Pager({ count, page, change }: { count: number; page: number; change: (page: number) => void }) {
  if (count <= 15) return null;
  return (
    <div className="flex items-center justify-end gap-3 pt-4">
      <Button size="sm" variant="outline" disabled={!page} onClick={() => change(page - 1)}>Previous</Button>
      <span className="text-xs">{page + 1} / {Math.ceil(count / 15)}</span>
      <Button size="sm" variant="outline" disabled={(page + 1) * 15 >= count} onClick={() => change(page + 1)}>Next</Button>
    </div>
  );
}

export function ManagerOverviewPage({
  production,
  sales,
  expenses,
  mortality,
}: {
  production: ManagerProduction[];
  sales: ManagerSale[];
  expenses: ManagerExpense[];
  mortality: ManagerMortality[];
}) {
  const totals = managerMetrics(production, sales, expenses, mortality);
  const metrics = [
    { label: 'Total eggs laid', value: totals.eggs.toLocaleString(), sub: `${totals.good.toLocaleString()} good · ${totals.cracked.toLocaleString()} cracked`, icon: Egg },
    { label: 'Total sales', value: money(totals.sales), sub: `${sales.length} records`, icon: ShoppingBasket },
    { label: 'Total expenses', value: money(totals.expenses), sub: `${expenses.length} records`, icon: Receipt },
    { label: 'Total mortality', value: totals.deaths.toLocaleString(), sub: `${mortality.length} records`, icon: Activity },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {metrics.map(m => (
          <Card key={m.label} className="rounded-[22px]">
            <CardContent className="p-4">
              <div className="flex justify-between items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">{m.label}</span>
                <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <m.icon className="h-4 w-4" />
                </div>
              </div>
              <p className="text-lg sm:text-2xl font-bold mt-2.5 break-words">{m.value}</p>
              <p className="text-[11px] text-muted-foreground mt-1">{m.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <section className="border-y py-5">
        <h3 className="font-semibold mb-4">Monthly egg production</h3>
        {!totals.months.length ? (
          <p className="text-sm text-muted-foreground py-8 text-center">No records since onboarding</p>
        ) : (
          <>
            <div className="h-56 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={totals.months}>
                  <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis width={45} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="eggs" name="Eggs laid" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {totals.months.map(m => (
                <div key={m.month} className="border-b pb-3 text-sm">
                  <p className="font-medium">{format(new Date(`${m.month}-01T12:00:00`), 'MMMM yyyy')}</p>
                  <p className="mt-1">{m.eggs.toLocaleString()} eggs · {m.deaths.toLocaleString()} dead</p>
                  <p className="text-xs text-muted-foreground mt-1">Sales {money(m.sales)} · Expenses {money(m.expenses)}</p>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export function ManagerProductionPage({ rows }: { rows: ManagerProduction[] }) {
  const [page, setPage] = useState(0);
  return (
    <section>
      <h2 className="text-xl font-semibold pb-3">Production records</h2>
      {!rows.length ? (
        <p className="text-muted-foreground py-12 text-center">No production records yet</p>
      ) : (
        <div className="divide-y">
          {rows.slice(page * 15, page * 15 + 15).map(r => (
            <div key={r.id} className="py-4 flex gap-3 justify-between">
              <div className="min-w-0">
                <p className="font-medium text-sm">{fmtDate(r.date)}</p>
                <p className="text-xs text-muted-foreground mt-1 break-words">{r.comment || r.notes || 'No note'}</p>
              </div>
              <div className="text-right shrink-0 text-sm">
                <p>{r.crates} crates · {r.pieces} pieces</p>
                <p className="text-xs text-muted-foreground">{r.egg_type === 'cracked' ? 'Cracked eggs' : `${r.cracked_pieces || 0} cracked pieces`}</p>
              </div>
            </div>
          ))}
        </div>
      )}
      <Pager count={rows.length} page={page} change={setPage} />
    </section>
  );
}

export function ManagerExpensesPage({ rows }: { rows: ManagerExpense[] }) {
  const [page, setPage] = useState(0);
  return (
    <section>
      <h2 className="text-xl font-semibold pb-3">Expense records</h2>
      {!rows.length ? (
        <p className="text-muted-foreground py-12 text-center">No expense records yet</p>
      ) : (
        <div className="divide-y">
          {rows.slice(page * 15, page * 15 + 15).map(r => (
            <div key={r.id} className="py-4 flex gap-3 justify-between">
              <div className="min-w-0">
                <p className="font-medium text-sm break-words">{r.expense_type}</p>
                <p className="text-xs text-muted-foreground mt-1">{fmtDate(r.date)}</p>
                <p className="text-sm mt-2 break-words">{r.description || 'No note'}</p>
              </div>
              <p className="font-semibold text-sm text-right shrink-0">{money(r.amount)}</p>
            </div>
          ))}
        </div>
      )}
      <Pager count={rows.length} page={page} change={setPage} />
    </section>
  );
}

export function ManagerSalesPage({ rows }: { rows: ManagerSale[] }) {
  const [page, setPage] = useState(0);
  return (
    <section>
      <h2 className="text-xl font-semibold pb-3">Sales records</h2>
      {!rows.length ? (
        <p className="text-muted-foreground py-12 text-center">No sales records yet</p>
      ) : (
        <div className="divide-y">
          {rows.slice(page * 15, page * 15 + 15).map(r => (
            <div key={r.id} className="py-4 flex gap-3 justify-between">
              <div className="min-w-0">
                <p className="font-medium text-sm break-words">{r.product_name}</p>
                <p className="text-xs text-muted-foreground mt-1">{fmtDate(r.date)} · {r.quantity} {r.unit}</p>
                <p className="text-sm mt-2 break-words">{r.buyer_name || 'Walk-in buyer'}</p>
              </div>
              <div className="text-right text-sm shrink-0">
                <p className="font-semibold">{money(r.total_amount)}</p>
                <p className="text-xs text-muted-foreground mt-1 capitalize">{r.payment_status}</p>
              </div>
            </div>
          ))}
        </div>
      )}
      <Pager count={rows.length} page={page} change={setPage} />
    </section>
  );
}

export function ManagerMortalityPage({ rows }: { rows: ManagerMortality[] }) {
  const [page, setPage] = useState(0);
  return (
    <section>
      <h2 className="text-xl font-semibold pb-3">Mortality records</h2>
      {!rows.length ? (
        <p className="text-muted-foreground py-12 text-center">No mortality records yet</p>
      ) : (
        <div className="divide-y">
          {rows.slice(page * 15, page * 15 + 15).map(r => (
            <div key={r.id} className="py-4 flex gap-3 justify-between">
              <div className="min-w-0">
                <p className="font-medium text-sm">{fmtDate(r.date)}</p>
                <p className="text-xs text-muted-foreground mt-1 break-words">{r.reason || 'No cause stated'}</p>
                {r.observation_notes && <p className="text-sm mt-2 break-words">{r.observation_notes}</p>}
              </div>
              <p className="font-semibold text-sm text-destructive text-right shrink-0">
                {r.quantity_dead} {r.quantity_dead === 1 ? 'animal' : 'animals'}
              </p>
            </div>
          ))}
        </div>
      )}
      <Pager count={rows.length} page={page} change={setPage} />
    </section>
  );
}