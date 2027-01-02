# One formal proposal paragraph at a time (editorial review)

The existing case-level candidate list estimates source relevance, not a civic
mandate. A single parliamentary case can contain several very different requests.
A yes/no question must not silently bundle them. This step provides an
admin-only, read-only view of explicitly stated Document 8 S requests, not an
automatic draft generator or publication gate.

The on-demand link is a normal navigation (no automatic framework prefetch).
The new page requires the existing administrator gate before loading anything.
The server checks a single recent pending cached case and exact zero linked
polls using metadata-only reads, independently verifies an official case
snapshot and one unambiguous explicitly referenced Document 8 S publication,
then rechecks eligibility after the official source retrieval. At most four
bounded official requests per navigation; no arbitrary URLs, inferred document
IDs, private voter information, AI requests, mutation or automated publication.
When the cache, exact official scope, document identity, case status, or format
cannot be verified, the view holds the item instead of generating content.

Extraction is deliberately narrow: one matching `Forslag` heading, recognized
intro, contiguous complete requests beginning with `Stortinget ber regjeringen`,
and a footer-shaped boundary. Unsupported continuations, ambiguous references,
duplicate requests, legislative amendment structure and unexpected source or
timestamps are not silently dropped. It retains the exact canonical paragraph,
SHA-256 and UTF-16 offsets. The document footer's date is not interpreted as
publication metadata. One paragraph can still contain multiple distinct
measures: atomicity and current legal status require editorial review.

Before proposing a poll or a knowledge test, verify current law, the people and
organizations affected, practical costs/benefits and uncertainties, and
independent sources for relevant arguments on both sides. The sponsor's text
alone does not supply opposing evidence and is not proof that the proposal
has been adopted. The view has no publish or draft action.

A bounded offline adapter and extractor smoke on three real, active cases
(2027-01-02): one Document 8 S contained eight verified paragraph slices,
another contained two; an explicitly referenced Document 8 L was held instead
of modeling a legislative text as an ordinary request. No production draft,
poll or source row was written. Unit fixtures and browser fixtures are synthetic;
the actual official texts are not committed.
