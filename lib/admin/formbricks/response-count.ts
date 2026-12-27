import {
  formbricksManagementRequest,
  readListData,
  type FormbricksFetchFn,
} from '@/lib/admin/formbricks/management-http';
import { readResponseTotal } from '@/lib/admin/formbricks/response-meta';

const PAGE_SIZE = 250;
const MAX_PAGES = 40;

/** Teller svar via paginering når API ikke eksponerer total i meta. */
export async function countFormbricksManagementResponses(args: {
  surveyId: string;
  apiKey: string;
  appUrl: string;
  fetchImpl?: FormbricksFetchFn;
}): Promise<number | null> {
  let counted = 0;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const skip = page * PAGE_SIZE;
    const path = `/api/v1/management/responses?surveyId=${encodeURIComponent(args.surveyId)}&limit=${PAGE_SIZE}&skip=${skip}`;
    const result = await formbricksManagementRequest(path, {
      apiKey: args.apiKey,
      appUrl: args.appUrl,
      fetchImpl: args.fetchImpl,
    });
    if (!result.ok) return page === 0 ? null : counted;

    if (page === 0) {
      const metaTotal = readResponseTotal(result.data);
      if (metaTotal !== null) return metaTotal;
    }

    const batch = readListData(result.data);
    counted += batch.length;
    if (batch.length < PAGE_SIZE) return counted;
  }
  return counted;
}