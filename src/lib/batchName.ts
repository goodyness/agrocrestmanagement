type BatchNameFields = {
  batch_name?: string | null;
  species?: string | null;
  species_type?: string | null;
  date_acquired?: string | null;
};

const titleCase = (value: string) =>
  value.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export const normalizeBatchName = (value: string) => value.trim();

export const isValidBatchName = (value: string) => {
  const length = normalizeBatchName(value).length;
  return length > 0 && length <= 120;
};

export const fallbackBatchName = (batch: BatchNameFields) => {
  const animal = titleCase(batch.species_type || batch.species || "Livestock");
  const date = batch.date_acquired ? ` • ${batch.date_acquired}` : "";
  return `${animal} Batch${date}`;
};

export const getBatchDisplayName = (batch: BatchNameFields) =>
  normalizeBatchName(batch.batch_name || "") || fallbackBatchName(batch);
