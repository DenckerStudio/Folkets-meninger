/** Same secret resolution as fm-cms `blogOpsAuth` — defaults to `REVALIDATE_SECRET`. */
export function blogOpsSigningSecret(): string | null {
  return (
    process.env.REVALIDATE_SECRET?.trim() ||
    process.env.BLOG_OPS_SIGNING_SECRET?.trim() ||
    null
  );
}