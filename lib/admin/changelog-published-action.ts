export type PublishedChangelogAction = 'edit' | 'unpublish';

export type ParsedPublishedChangelogAction =
  | { action: 'edit'; id: string; title: string; body: string }
  | { action: 'unpublish'; id: string }
  | { error: string };

export function parsePublishedChangelogAction(payload: Record<string, unknown>): ParsedPublishedChangelogAction {
  const action = payload.action;
  const id = typeof payload.id === 'string' ? payload.id.trim() : '';

  if (action === 'unpublish') {
    if (!id) {
      return { error: 'Mangler innlegg' };
    }
    return { action: 'unpublish', id };
  }

  if (action === 'edit') {
    if (!id) {
      return { error: 'Mangler innlegg' };
    }
    const title = typeof payload.title === 'string' ? payload.title : '';
    const body = typeof payload.body === 'string' ? payload.body : '';
    return { action: 'edit', id, title, body };
  }

  return { error: 'Ugyldig handling' };
}