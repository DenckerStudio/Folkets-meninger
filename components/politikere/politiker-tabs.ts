import type { LucideIcon } from 'lucide-react';
import { FileStack, LayoutGrid, MessageSquareQuote, Radio, Scale } from 'lucide-react';

export type PolitikerTabId = 'oversikt' | 'stemmer' | 'sporsmal' | 'saker' | 'media';

export type PolitikerTabDefinition = {
  id: PolitikerTabId;
  label: string;
  icon: LucideIcon;
  description: string;
  /** Fase 4: «I media» — defineres her, vises ikke i UI før den er implementert. */
  userVisible?: boolean;
};

export const POLITIKER_TABS_ALL: PolitikerTabDefinition[] = [
  {
    id: 'oversikt',
    label: 'Oversikt',
    icon: LayoutGrid,
    description: 'Nøkkeltall, rolle og snarveier',
    userVisible: true,
  },
  {
    id: 'stemmer',
    label: 'Stemmer',
    icon: Scale,
    description: 'Stemmegivning og folkemening',
    userVisible: true,
  },
  {
    id: 'sporsmal',
    label: 'Spørsmål & svar',
    icon: MessageSquareQuote,
    description: 'Spørsmål og svar fra Stortinget',
    userVisible: true,
  },
  {
    id: 'saker',
    label: 'Saker & forslag',
    icon: FileStack,
    description: 'Forslag, saksordførerroller og temaer',
    userVisible: true,
  },
  {
    id: 'media',
    label: 'I media',
    icon: Radio,
    description: 'Omtale og medier (kommer)',
    userVisible: false,
  },
];

/** Tabs shown in politician profile navigation. */
export const POLITIKER_TABS = POLITIKER_TABS_ALL.filter((tab) => tab.userVisible !== false);

export const POLITIKER_TAB_IDS = POLITIKER_TABS.map((tab) => tab.id);

/** Full set including future tabs — for guards and extensibility tests. */
export const POLITIKER_TAB_IDS_ALL = POLITIKER_TABS_ALL.map((tab) => tab.id);

export const FUTURE_POLITIKER_TAB_MEDIA: PolitikerTabDefinition = POLITIKER_TABS_ALL.find(
  (tab) => tab.id === 'media',
)!;

export function isPolitikerTabId(value: string | null): value is PolitikerTabId {
  return value !== null && POLITIKER_TAB_IDS.includes(value as PolitikerTabId);
}