import assert from 'node:assert/strict';
import {
  exportIdFromPublicationUrl,
  resolvePublicationExportId,
} from './stortinget-publication-url';

assert.equal(
  exportIdFromPublicationUrl(
    '//www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Representantforslag/2025-2026/dok8-202526-001s/',
  ),
  'dok8-202526-001s',
);

assert.equal(
  exportIdFromPublicationUrl('https://data.stortinget.no/eksport/publikasjon?publikasjonid=inns-202526-448s'),
  'inns-202526-448s',
);

assert.equal(
  exportIdFromPublicationUrl(
    '//www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Referater/Stortinget/2025-2026/refs-202526-09-30/referatsaker/',
  ),
  'refs-202526-09-30',
);

assert.equal(
  exportIdFromPublicationUrl(
    '//www.stortinget.no/no/Saker-og-publikasjoner/Vedtak/Beslutninger/Lovvedtak/2026-2027/vedtak-202627-006/',
  ),
  'vedtak-202627-006',
);

assert.equal(
  resolvePublicationExportId({
    eksportId: 'refh-202526-09-30',
    lenkeUrl:
      '//www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Referater/Stortinget/2025-2026/refs-202526-09-30/referatsaker/',
  }),
  'refs-202526-09-30',
);

assert.equal(
  resolvePublicationExportId({
    eksportId: 'inns-202627-079l',
    lenkeUrl:
      '//www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Innstillinger/Stortinget/2026-2027/inns-202627-079l/',
  }),
  'inns-202627-079l',
);

console.log('stortinget-publication-url.test.ts ok');
