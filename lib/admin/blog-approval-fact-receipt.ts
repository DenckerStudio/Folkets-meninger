export function appendBlogApprovalFactReceipt(
  existing: Record<string, unknown>,
  blog: { postId: string; slug: string; factText: string | null },
): Record<string, unknown> {
  const base =
    existing && typeof existing === 'object' && !Array.isArray(existing)
      ? { ...existing }
      : {};
  const entriesRaw = base.blogApprovalEntries;
  const entries: Array<Record<string, unknown>> = Array.isArray(entriesRaw)
    ? entriesRaw.filter((row): row is Record<string, unknown> => Boolean(row && typeof row === 'object'))
    : [];
  const already = entries.some(
    (row) => typeof row.postId === 'string' && row.postId === blog.postId,
  );
  if (!already) {
    entries.push({
      postId: blog.postId,
      slug: blog.slug,
      ...(blog.factText ? { factText: blog.factText } : {}),
    });
  }
  return {
    ...base,
    schema: typeof base.schema === 'string' ? base.schema : 'fm-newsletter-fact-receipt-v1',
    blogApprovalEntries: entries,
  };
}