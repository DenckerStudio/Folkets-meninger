import 'server-only';

import {
  collectAboutSuggestionCandidates,
  type AboutSuggestionCandidateInput,
} from '@/lib/blog/about-suggestions-assemble';
import {
  planAboutSuggestionWrites,
  visibleAboutSuggestions,
  type AboutSuggestionFeedback,
  type AboutSuggestionWritePlan,
  type AboutSuggestion,
} from '@/lib/blog/about-suggestions';
import { buildEditorialAboutSuggestions } from '@/lib/blog/about-suggestions-editorial.server';
import { loadAboutEditorialSignals } from '@/lib/blog/about-suggestions-editorial-context.server';

export async function prepareAboutSuggestionRefresh(args: {
  input: AboutSuggestionCandidateInput;
  existing: AboutSuggestionFeedback[];
  now: Date;
}): Promise<{ visible: AboutSuggestion[]; plan: AboutSuggestionWritePlan }> {
  const editorialSignals = await loadAboutEditorialSignals();
  const editorialLive = editorialSignals.hasLiveSignals
    ? await buildEditorialAboutSuggestions(editorialSignals, args.input.written)
    : [];

  if (editorialLive.length > 0) {
    const visible = visibleAboutSuggestions({
      live: editorialLive,
      written: args.input.written,
      feedback: args.existing,
      now: args.now,
      allowEvergreenFallback: false,
    });
    return {
      visible,
      plan: planAboutSuggestionWrites({
        existing: args.existing,
        proposed: editorialLive,
        now: args.now,
      }),
    };
  }

  const { live, proposed } = collectAboutSuggestionCandidates(args.input);
  const allowEvergreenFallback = !editorialSignals.hasLiveSignals;

  return {
    visible: visibleAboutSuggestions({
      live,
      written: args.input.written,
      feedback: args.existing,
      now: args.now,
      allowEvergreenFallback,
    }),
    plan: planAboutSuggestionWrites({
      existing: args.existing,
      proposed: allowEvergreenFallback ? proposed : live,
      now: args.now,
    }),
  };
}