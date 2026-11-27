ALTER TABLE public.farm_manager_reports
  ADD COLUMN IF NOT EXISTS period_days INTEGER,
  ADD COLUMN IF NOT EXISTS crates_produced NUMERIC(12, 2),
  ADD COLUMN IF NOT EXISTS total_sales NUMERIC(14, 2),
  ADD COLUMN IF NOT EXISTS total_expenses NUMERIC(14, 2),
  ADD COLUMN IF NOT EXISTS expected_profit NUMERIC(14, 2),
  ADD COLUMN IF NOT EXISTS observations TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS additional_notes TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS expense_breakdown JSONB,
  ADD COLUMN IF NOT EXISTS sales_breakdown JSONB,
  ADD COLUMN IF NOT EXISTS pdf_path TEXT,
  ADD COLUMN IF NOT EXISTS pdf_emailed_at TIMESTAMPTZ;

ALTER TABLE public.farm_manager_report_reminders
  ADD COLUMN IF NOT EXISTS prep_reminder_sent_at TIMESTAMPTZ;