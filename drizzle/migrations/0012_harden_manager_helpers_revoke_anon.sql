REVOKE EXECUTE ON FUNCTION
  public.manager_is_active(),
  public.manager_required_report_month(timestamptz, timestamptz),
  public.manager_has_pending_report(uuid),
  public.manager_can_read(timestamptz),
  public.manager_can_read_record(timestamptz, uuid),
  public.manager_can_read_sale(timestamptz, uuid, uuid)
FROM anon;

CREATE INDEX IF NOT EXISTS idx_manager_hidden_batches_batch
  ON public.farm_manager_hidden_batches(batch_id);