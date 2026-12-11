ALTER TABLE public.livestock_batches
ADD COLUMN batch_name text;

UPDATE public.livestock_batches
SET batch_name = initcap(replace(COALESCE(NULLIF(species_type, ''), species, 'Livestock'), '_', ' '))
  || ' Batch • '
  || to_char(date_acquired, 'YYYY-MM-DD')
WHERE batch_name IS NULL OR btrim(batch_name) = '';

COMMENT ON COLUMN public.livestock_batches.batch_name IS 'Human-readable batch title; existing rows backfilled from animal type and acquisition date.';
