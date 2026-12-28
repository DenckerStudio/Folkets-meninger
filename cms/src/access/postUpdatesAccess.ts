import type { Access } from 'payload';
import { editorsOnly, isEditor, roleOf } from '@/access/roles';

export const postUpdatesReadAccess: Access = ({ req }) => {
  const role = roleOf(req.user);
  if (role === 'admin' || role === 'redaktor') return true;
  if (role === 'reader') {
    return {
      and: [{ _status: { equals: 'published' } }, { visibility: { equals: 'visible' } }],
    };
  }
  return false;
};

export const postUpdatesWriteAccess: Access = ({ req }) => isEditor(req.user);

export const postUpdatesDeleteAccess: Access = editorsOnly;

export const postUpdatesVersionsReadAccess: Access = editorsOnly;