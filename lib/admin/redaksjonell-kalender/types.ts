export const EDITORIAL_CALENDAR_CHANNELS = ['blogg', 'nyhetsbrev', 'some'] as const;

export type EditorialCalendarChannel = (typeof EDITORIAL_CALENDAR_CHANNELS)[number];

export const EDITORIAL_CALENDAR_STATUSES = ['utkast', 'planlagt', 'publisert'] as const;

export type EditorialCalendarStatus = (typeof EDITORIAL_CALENDAR_STATUSES)[number];

export type EditorialChannelLoadState = 'ok' | 'not_configured' | 'unavailable';

export type EditorialChannelMeta = {
  state: EditorialChannelLoadState;
  /** Kort brukertekst på bokmål når ikke ok */
  message?: string;
};

export type EditorialCalendarItem = {
  id: string;
  channel: EditorialCalendarChannel;
  status: EditorialCalendarStatus;
  title: string;
  /** ISO — kalenderdag og sortering */
  calendarAt: string;
  /** Åpne/gjennomgå (ekstern eller admin) */
  reviewHref: string;
  reviewHrefExternal: boolean;
  /** Kalender kan ikke endre planlagt tid (eksternt system). */
  rescheduleDisabled?: boolean;
  /** Lokalt utkast uten planlagt tid — vises i egen liste til admin setter dato. */
  schedulePending?: boolean;
  subtitle?: string | null;
};

export type EditorialCalendarApiResponse = {
  items: EditorialCalendarItem[];
  /** Lokale SoMe/nyhetsbrev uten scheduled_at */
  unscheduledItems: EditorialCalendarItem[];
  channels: Record<EditorialCalendarChannel, EditorialChannelMeta>;
  fetchedAt: string;
};

export type EditorialCalendarFilters = {
  channels: EditorialCalendarChannel[] | 'alle';
  statuses: EditorialCalendarStatus[] | 'alle';
  query: string;
};