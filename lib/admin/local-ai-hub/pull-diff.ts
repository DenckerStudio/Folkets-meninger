export const LOCAL_AI_DIFF_MAX_PATCH_CHARS = 12_000;
export const LOCAL_AI_DIFF_MAX_FILES = 40;

export type LocalAiPullFileDiff = {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  patch: string | null;
  patchTruncated: boolean;
};

export function truncatePullPatch(
  patch: string | null | undefined,
  maxChars: number = LOCAL_AI_DIFF_MAX_PATCH_CHARS,
): { patch: string | null; patchTruncated: boolean } {
  if (!patch) return { patch: null, patchTruncated: false };
  if (patch.length <= maxChars) return { patch, patchTruncated: false };
  return {
    patch: `${patch.slice(0, maxChars)}\n\n… (avkortet, ${patch.length} tegn totalt)`,
    patchTruncated: true,
  };
}

export function mapGithubPullFiles(
  files: { filename: string; status: string; additions: number; deletions: number; patch?: string }[],
): LocalAiPullFileDiff[] {
  return files.slice(0, LOCAL_AI_DIFF_MAX_FILES).map((f) => {
    const { patch, patchTruncated } = truncatePullPatch(f.patch ?? null);
    return {
      filename: f.filename,
      status: f.status,
      additions: f.additions,
      deletions: f.deletions,
      patch,
      patchTruncated,
    };
  });
}