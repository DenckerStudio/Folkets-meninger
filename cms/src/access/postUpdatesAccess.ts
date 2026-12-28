import type { Access, FieldAccess, Where } from 'payload';
import { editorsOnly, isEditor, roleOf, type UserLike } from '@/access/roles';

/** Reader API-Key: kun publiserte og synlige oppdateringer (samme regel som fm-web-lesing). */
const readerVisiblePublishedPostUpdates: Where = {
  and: [
    { _status: { equals: 'published' } },
    { visibility: { equals: 'visible' } },
  ],
};

export const postUpdatesReadAccess: Access = ({ req }) => {
  const role = roleOf(req.user as UserLike);
  if (role === 'admin' || role === 'redaktor') return true;
  if (role === 'reader') return readerVisiblePublishedPostUpdates;
  return false;
};

export const postUpdatesWriteAccess: Access = ({ req }) => isEditor(req.user as UserLike);

export const postUpdatesEditorFieldAccess: FieldAccess = ({ req }) =>
  isEditor(req.user as UserLike);

export const postUpdatesDeleteAccess: Access = editorsOnly;

export const postUpdatesVersionsReadAccess: Access = editorsOnly;