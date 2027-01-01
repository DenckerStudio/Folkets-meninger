import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QuietDisclosure } from './quiet-disclosure';

const markup = renderToStaticMarkup(<QuietDisclosure title="Saksdetaljer"><p>Offisiell dokumentreferanse</p></QuietDisclosure>);
assert.match(markup, /<details[^>]*>/);
assert.doesNotMatch(markup, /<details[^>]*\sopen(?:=|\s|>)/);
assert.match(markup, /<summary[^>]*>Saksdetaljer/);
assert.match(markup, /Offisiell dokumentreferanse/);
assert.match(markup, /motion-safe:transition-transform/);
assert.doesNotMatch(markup, /role="button"|aria-expanded/);
console.log('quiet-disclosure.test.tsx: ok');
