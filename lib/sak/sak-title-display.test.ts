import assert from 'node:assert/strict';
import {
  resolveSakTitleDisplay,
  resolveStortingetOfficialTitle,
} from '@/lib/sak/sak-title-display';

assert.deepEqual(
  resolveSakTitleDisplay({
    shortTitle: 'Kortere tittel på bokmål',
    officialTitle:
      'Representantforslag frå representantane Karianne O. Aas, Martin O. Melby og andre om noko anna (lang nynorsk tittel)',
  }),
  {
    heading: 'Kortere tittel på bokmål',
    officialTitle:
      'Representantforslag frå representantane Karianne O. Aas, Martin O. Melby og andre om noko anna (lang nynorsk tittel)',
  },
);

assert.deepEqual(
  resolveSakTitleDisplay({
    shortTitle: '  Same title  ',
    officialTitle: 'Same title',
  }),
  { heading: 'Same title', officialTitle: null },
);

assert.deepEqual(
  resolveSakTitleDisplay({
    shortTitle: null,
    officialTitle: 'Offisiell tittel',
  }),
  { heading: 'Offisiell tittel', officialTitle: null },
);

assert.deepEqual(
  resolveSakTitleDisplay({
    shortTitle: '',
    officialTitle: '',
  }),
  { heading: '', officialTitle: null },
);

assert.equal(
  resolveStortingetOfficialTitle({ tittel: ' Lang tittel ', sakTitle: 'Kort cache' }),
  'Lang tittel',
);
assert.equal(resolveStortingetOfficialTitle({ tittel: null, sakTitle: 'Fallback' }), 'Fallback');

console.log('lib/sak/sak-title-display.test.ts: ok');