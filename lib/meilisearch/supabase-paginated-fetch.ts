export const MEILI_SUPABASE_PAGE_SIZE = 1000;
export const MEILI_SUPABASE_MAX_ROWS = 20_000;

type PageError = { message?: string; code?: string } | null;

type PageResult<T> = {
  data: T[] | null;
  error: PageError;
};

export type FetchSupabasePageById<T> = (
  offset: number,
  pageSize: number,
) => Promise<PageResult<T>>;

export async function fetchAllSupabaseRowsById<T>(
  fetchPage: FetchSupabasePageById<T>,
): Promise<{ rows: T[]; error: PageError }> {
  const rows: T[] = [];
  let offset = 0;

  while (offset < MEILI_SUPABASE_MAX_ROWS) {
    const { data, error } = await fetchPage(offset, MEILI_SUPABASE_PAGE_SIZE);
    if (error) {
      return { rows, error };
    }

    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < MEILI_SUPABASE_PAGE_SIZE) {
      return { rows, error: null };
    }

    offset += MEILI_SUPABASE_PAGE_SIZE;
  }

  return { rows, error: null };
}