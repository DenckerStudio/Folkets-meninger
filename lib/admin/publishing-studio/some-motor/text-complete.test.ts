import assert from 'node:assert/strict';
import {
  composeSomePostText,
  effectiveSomeTextLength,
  SOME_CHANNEL_CHAR_LIMITS,
} from '@/lib/admin/publishing-studio/channels';
import {
  firstCompleteSentencesUpTo,
  isPublishingReadySomeBody,
  splitSentences,
  truncatePostBodyToLimit,
} from '@/lib/admin/publishing-studio/some-motor/text-complete';

assert.deepEqual(splitSentences('Første setning. Andre setning!'), [
  'Første setning.',
  'Andre setning!',
]);

const squirrelAi =
  'Stortingsrepresentantene Frøya Skjold Sjursæther, Une Bastholm, Ingrid Liland og Lars Lønberg Henriksen foreslår å forby jakt på ekorn. Saken behandles i Energi- og miljøkomiteen. Det er planlagt votering 7. januar 2027 og 8. januar 2027.';
assert.equal(splitSentences(squirrelAi).length, 3, 'ordinal dates must not split sentences');
assert.equal(
  splitSentences(squirrelAi)[2],
  'Det er planlagt votering 7. januar 2027 og 8. januar 2027.',
);

const relativesAi =
  'Stortingsrepresentantene Kjersti Toppe og Geir Pollestad har fremmet et representantforslag om styrket vern og tydeligere ansvar for pårørende. Forslaget, som behandles i Helse- og omsorgskomiteen, har høringsfrist 7. januar 2027.';
assert.equal(splitSentences(relativesAi).length, 2);
assert.match(splitSentences(relativesAi)[1] ?? '', /7\. januar 2027\./);

assert.equal(isPublishingReadySomeBody('Planlagt votering 7.'), false);
assert.equal(isPublishingReadySomeBody('høringsfrist 7.'), false);
assert.equal(isPublishingReadySomeBody('Votering 7. januar 2027.'), true);
assert.equal(
  isPublishingReadySomeBody('Fristen for å sende inn skriftlige innspill til høringen er 12. januar 2027 kl. 23.59.'),
  true,
);
assert.deepEqual(
  splitSentences('Fristen er 12. januar 2027 kl. 23.59.'),
  ['Fristen er 12. januar 2027 kl. 23.59.'],
);

const linkUrl = 'https://www.folkets-meninger.no/sak/103102';
const composedLengthX = (body: string) =>
  effectiveSomeTextLength(
    'x',
    composeSomePostText({ body, linkUrl, hashtags: ['#FolketsMeninger'] }),
  );

const trimmedSquirrel = truncatePostBodyToLimit(
  squirrelAi,
  SOME_CHANNEL_CHAR_LIMITS.x,
  composedLengthX,
);
assert.ok(trimmedSquirrel.length > 0);
assert.ok(isPublishingReadySomeBody(trimmedSquirrel));
assert.doesNotMatch(trimmedSquirrel, /votering 7\.\s*$/);
assert.doesNotMatch(trimmedSquirrel, /\bog 8\.\s*$/);

const trimmedRelatives = truncatePostBodyToLimit(
  relativesAi,
  SOME_CHANNEL_CHAR_LIMITS.bluesky,
  (body) =>
    effectiveSomeTextLength(
      'bluesky',
      composeSomePostText({ body, linkUrl, hashtags: ['#FolketsMeninger'] }),
    ),
);
assert.ok(isPublishingReadySomeBody(trimmedRelatives));
assert.match(trimmedRelatives, /7\. januar 2027\./);
assert.doesNotMatch(trimmedRelatives, /høringsfrist 7\.\s*$/);

const long =
  'Dette er en full setning som beskriver saken. Den andre setningen har mer detaljer om votering. En tredje setning som vi ikke trenger.';
const trimmed = firstCompleteSentencesUpTo(long, 80);
assert.ok(trimmed.length <= 80);
assert.ok(!trimmed.includes('…'));
assert.ok(isPublishingReadySomeBody(trimmed));

const limitBody = truncatePostBodyToLimit(
  'Kort sats. En annen sats som er lang nok til å telle.',
  40,
  (s) => s.length,
);
assert.ok(limitBody.length <= 40);
assert.ok(!limitBody.includes('…'));
assert.ok(isPublishingReadySomeBody(limitBody));

console.log('lib/admin/publishing-studio/some-motor/text-complete.test.ts: ok');