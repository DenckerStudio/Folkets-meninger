import type { CollectionConfig } from 'payload';
import {
  postUpdatesDeleteAccess,
  postUpdatesEditorFieldAccess,
  postUpdatesReadAccess,
  postUpdatesVersionsReadAccess,
  postUpdatesWriteAccess,
} from '@/access/postUpdatesAccess';
import { postUpdateAfterChange, postUpdateAfterDelete } from '@/hooks/postUpdateAfterChange';

export const PostUpdates: CollectionConfig = {
  slug: 'post-updates',
  labels: {
    singular: 'Innleggsoppdatering',
    plural: 'Innleggsoppdateringer',
  },
  admin: {
    useAsTitle: 'eventId',
    defaultColumns: ['eventId', 'post', 'updateDate', '_status', 'visibility', 'updatedAt'],
    description:
      'Korte etterpubliseringsavsnitt på publiserte blogginnlegg. Skjulte og utkast vises ikke på nettstedet.',
  },
  versions: {
    drafts: true,
    maxPerDoc: 50,
  },
  access: {
    read: postUpdatesReadAccess,
    create: postUpdatesWriteAccess,
    update: postUpdatesWriteAccess,
    delete: postUpdatesDeleteAccess,
    readVersions: postUpdatesVersionsReadAccess,
  },
  hooks: {
    afterChange: [postUpdateAfterChange],
    afterDelete: [postUpdateAfterDelete],
  },
  fields: [
    {
      name: 'post',
      type: 'relationship',
      relationTo: 'posts',
      required: true,
      index: true,
    },
    {
      name: 'eventKey',
      access: { read: postUpdatesEditorFieldAccess },
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: { readOnly: true, description: 'Idempotensnøkkel (post + hendelse).' },
    },
    {
      name: 'eventId',
      access: { read: postUpdatesEditorFieldAccess },
      type: 'text',
      required: true,
      admin: { description: 'Hendelses-ID fra n8n (lesbar).' },
    },
    {
      name: 'updateDate',
      type: 'date',
      required: true,
      admin: {
        date: { pickerAppearance: 'dayOnly' },
        description: 'Dato som vises i «Dette har skjedd siden sist».',
      },
    },
    {
      name: 'bodyMarkdown',
      type: 'textarea',
      required: true,
      admin: { description: 'Avsnittstekst uten overskrift (nettstedet legger til overskriften).' },
    },
    {
      name: 'sources',
      type: 'array',
      fields: [
        { name: 'label', type: 'text', required: true },
        { name: 'url', type: 'text', required: true },
      ],
    },
    {
      name: 'sourceCorpus',
      type: 'textarea',
      access: { read: postUpdatesEditorFieldAccess, update: postUpdatesEditorFieldAccess },
      admin: {
        description: 'Intern kildetekst brukt i fakta­sjekk — publiseres aldri.',
      },
    },
    {
      name: 'matchEvidence',
      type: 'json',
      access: { read: postUpdatesEditorFieldAccess, update: postUpdatesEditorFieldAccess },
      admin: { readOnly: true, description: 'Intern koblingsbevis mellom hendelse og innlegg.' },
    },
    {
      name: 'factReceipt',
      type: 'textarea',
      maxLength: 8000,
      access: { read: postUpdatesEditorFieldAccess, update: postUpdatesEditorFieldAccess },
      admin: {
        description: 'Intern faktakvittering — vises aldri på folkets-meninger.no.',
      },
    },
    {
      name: 'visibility',
      type: 'select',
      defaultValue: 'visible',
      options: [
        { label: 'Synlig', value: 'visible' },
        { label: 'Skjult', value: 'hidden' },
      ],
      admin: {
        description: 'Skjulte oppdateringer vises ikke på nettet og gjenopprettes ikke av n8n.',
      },
    },
    {
      name: 'publishedAt',
      type: 'date',
      admin: {
        description: 'Tidspunkt da oppdateringen ble publisert (auto eller redaksjon).',
        date: { pickerAppearance: 'dayAndTime' },
      },
    },
  ],
};