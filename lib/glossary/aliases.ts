import {
  GLOSSARY_ALIASES_MAX_COUNT,
  GLOSSARY_ALIAS_MAX_LENGTH,
} from '@/lib/glossary/constants';

export function parseAliasesFromCommaSeparated(raw: string): string[] {
  if (!raw.trim()) return [];
  return raw.split(/[,;]+/);
}

export function normalizeGlossaryAliases(parts: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed || trimmed.length > GLOSSARY_ALIAS_MAX_LENGTH) continue;
    const key = trimmed.toLocaleLowerCase('nb');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
    if (out.length >= GLOSSARY_ALIASES_MAX_COUNT) break;
  }
  return out;
}

export function aliasesFromCommaSeparated(raw: string): string[] {
  return normalizeGlossaryAliases(parseAliasesFromCommaSeparated(raw));
}

export function formatAliasesForInput(aliases: string[]): string {
  return aliases.join(', ');
}