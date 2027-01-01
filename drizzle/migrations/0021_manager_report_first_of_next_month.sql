-- 0021_manager_report_first_of_next_month.sql
-- Shifts the mandatory manager monthly report restriction window so it only starts
-- on the 1st day of the next calendar month (00:00 UTC) instead of the last day
-- of the current month.

CREATE OR REPLACE FUNCTION public.manager_required_report_month(
  _onboarded_at timestamptz,
  _now timestamptz DEFAULT now()
)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_month_start_utc timestamp;
  v_window_start timestamptz;
BEGIN
  IF _onboarded_at IS NULL THEN
    RETURN NULL;
  END IF;

  -- First day of the current UTC calendar month at 00:00:00 UTC
  v_month_start_utc := date_trunc('month', _now AT TIME ZONE 'UTC');
  v_window_start := v_month_start_utc AT TIME ZONE 'UTC';

  -- Require the previous calendar month once the 1st of the next month has arrived
  IF _onboarded_at < v_window_start THEN
    RETURN to_char(v_month_start_utc - interval '1 month', 'YYYY-MM');
  END IF;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.manager_required_report_month(timestamptz, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.manager_required_report_month(timestamptz, timestamptz) TO authenticated, service_role;
