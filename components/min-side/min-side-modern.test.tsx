import React from 'react';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import type { User } from '@supabase/supabase-js';
import { ProfileSectionNav } from './profile-section-nav';
import { MinSideOverviewPanel } from './min-side-overview-panel';
import { ProfileImpactPanel } from '@/components/profile/profile-impact-panel';
import { buildMinSideMainNavItems, minSideInnstillingerHref, minSideSectionHref } from '@/lib/min-side/sections';
import { getUserPointsProgress } from '@/lib/user-points-levels';
import type { UserProfileImpact } from '@/lib/profile/user-impact-model';

// Match the existing repo's Node + tsx classic JSX test setup.
(globalThis as typeof globalThis & { React: typeof React }).React = React;

const nav = renderToStaticMarkup(<ProfileSectionNav
  label="Min profil"
  activeId="mine-holdninger"
  items={[...buildMinSideMainNavItems(), { id: 'innstillinger', label: 'Innstillinger', href: minSideInnstillingerHref() }]}
/>);
assert.equal((nav.match(/<nav\b/g) ?? []).length, 1);
assert.doesNotMatch(nav, /role="tablist"|role="tab"|overflow-x-auto/);
assert.match(nav, /aria-current="page"[^>]*href="\/dashboard\/min-side\/mine-holdninger"|href="\/dashboard\/min-side\/mine-holdninger"[^>]*aria-current="page"/);
assert.match(nav, /href="\/dashboard\/min-side\/innstillinger"/);
assert.match(nav, /Innstillinger/);

const user: User = {
  id: 'synthetic-profile-test',
  aud: 'authenticated',
  app_metadata: {},
  user_metadata: { full_name: 'Testperson Nordmann', should_not_render: 'PRIVATE_TEST_MARKER' },
  email: 'private-user@example.invalid',
  created_at: '2026-01-01T00:00:00Z',
};
const impact: UserProfileImpact = {
  opinionatedIssueCount: 6,
  majorityAlignment: { alignedCount: 2, comparableCount: 3, percent: 67 },
  pollIssues: [{ issueId: '200123', title: 'En syntetisk sak' }],
};
const html = renderToStaticMarkup(<MinSideOverviewPanel
  user={user}
  impact={impact}
  points={40}
  pointsProgress={getUserPointsProgress(40)}
  badges={[{ id: 'informert_borger', earnedAt: '2026-01-01T00:00:00Z' }]}
  isStemmePlus={false}
/>);
assert.match(html, /Testperson Nordmann/);
assert.doesNotMatch(html, /private-user@example.invalid|PRIVATE_TEST_MARKER|synthetic-profile-test/);
assert.match(html, new RegExp(minSideSectionHref('personvern').replace('?','\\?')));
assert.match(html, /Profil og personvern/);
assert.match(html, /Min påvirkning/);
assert.match(html, /67 %/);
assert.match(html, /En syntetisk sak/);
assert.match(html, /Kunnskapsnivå/);
assert.match(html, /Se kunnskapsmerker/);
assert.doesNotMatch(html, /Admin-hub/);
assert.match(renderToStaticMarkup(<MinSideOverviewPanel user={user} impact={impact} points={40} pointsProgress={null} badges={[]} isStemmePlus={false} showAdminLink />), /Admin-hub/);

const failed = renderToStaticMarkup(<MinSideOverviewPanel user={user} impact={null} impactError points={null} pointsProgress={null} badges={null} isStemmePlus={false} />);
assert.match(failed, /Kunne ikke laste påvirkningsdata/);
assert.match(failed, /Kunnskapsnivået kunne ikke lastes/);
assert.match(failed, /Kunnskapsmerker kunne ikke lastes/);
assert.doesNotMatch(failed, /Saker du har ment noe om|Informert borger/);

const noOpinions = renderToStaticMarkup(<ProfileImpactPanel impact={{ opinionatedIssueCount: 0, majorityAlignment: { alignedCount: 0, comparableCount: 0, percent: null }, pollIssues: [] }} />);
assert.match(noOpinions, /Kom i gang/);
assert.match(noOpinions, /Utforsk saker/);
assert.doesNotMatch(noOpinions, /Dine saker med avstemning/);

const limited = renderToStaticMarkup(<ProfileImpactPanel impact={{ ...impact, majorityAlignment: { alignedCount: 0, comparableCount: 0, percent: null }, pollIssues: [] }} />);
assert.match(limited, /Ikke nok data/);
assert.doesNotMatch(limited, /Dine saker med avstemning|0 %/);

const privacy = readFileSync(join(process.cwd(), 'components/profile/profile-privacy.tsx'), 'utf8');
assert.match(privacy, /<PoliticalConsentSettings userId={userId}/);
assert.match(privacy, /<ProfilePublicSettings userId={userId}/);
assert.match(privacy, /<FormbricksConsentSettings/);
assert.match(privacy, /Be om innsyn eller kopi/);
assert.match(privacy, /kategori=personvern/);
assert.match(privacy, /href="#slett-konto"/);
const sectionPage = readFileSync(join(process.cwd(), 'components/min-side/min-side-section-pages.tsx'), 'utf8');
assert.match(sectionPage, /id="slett-konto"[\s\S]*<AccountDeletionSlot/);
console.log('min-side-modern.test.tsx: ok');
