import { validatePrAppFutureFields } from '@/lib/app-future/pr-fields';

const issues = validatePrAppFutureFields(process.env.PR_TITLE, process.env.PR_BODY);

for (const issue of issues) {
  console.log(`::warning title=PR ${issue.field}::${issue.message}`);
}