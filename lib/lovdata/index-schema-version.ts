/**
 * Bump when Lovdata paragraph parsing or Meilisearch document shape changes.
 * `syncLovdataArchives` rebuilds when this differs from stored `lovdata_index_state`.
 */
export const LOVDATA_INDEX_SCHEMA_VERSION = '2026-12-29-paragraph-display-v1';