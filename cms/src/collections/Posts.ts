import type { CollectionConfig } from 'payload';
import { lexicalEditor } from '@payloadcms/richtext-lexical';
import { postPublishHooks } from '@/hooks/postPublish';
import {
  contentFeedbackAfterChange,
  contentFeedbackAfterDelete,
  contentFeedbackBeforeOperation,
  contentFeedbackCaptureMainStatusBeforeChange,
} from '@/hooks/contentFeedbackWebhook';
import { preservePostOrigin } from '@/hooks/preservePostOrigin';
import { validatePostText } from '@/hooks/validatePostText';
import {
  canPublishField,
  editorsOnly,
  isEditor,
  postsCreateAccess,
  postsDeleteAccess,
  postsReadAccess,
  readPostInternals,
  postsUpdateAccess,
  publishStatusFieldAccess,
} from '@/access/roles';
import { agentDraftGuard } from '@/hooks/agentDraftGuard';
import {
  enforceDraftDataBeforeChange,
  enforceDraftDataBeforeValidate,
  enforceDraftQueryForNonEditors,
} from '@/hooks/nonEditorDraftEnforcement';
import { blockRedaksjonsmerknadPublish } from '@/hooks/blockRedaksjonsmerknadPublish';
import { setPublishedAtOnPublish } from '@/hooks/setPublishedAtOnPublish';

export const Posts: CollectionConfig = {
  slug: 'posts',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', '_status', 'publishedAt', 'updatedAt'],
  },
  versions: {
    drafts: {
      autosave: true,
      schedulePublish: true,
    },
    maxPerDoc: 50,
  },
  access: {
    read: postsReadAccess,
    create: postsCreateAccess,
    update: postsUpdateAccess,
    delete: postsDeleteAccess,
    readVersions: editorsOnly,
    unlock: editorsOnly,
  },
  hooks: {
    beforeOperation: [enforceDraftQueryForNonEditors, contentFeedbackBeforeOperation],
    beforeValidate: [enforceDraftDataBeforeValidate, validatePostText],
    beforeChange: [
      contentFeedbackCaptureMainStatusBeforeChange,
      preservePostOrigin,
      agentDraftGuard,
      enforceDraftDataBeforeChange,
      blockRedaksjonsmerknadPublish,
      setPublishedAtOnPublish,
    ],
    afterChange: [postPublishHooks, contentFeedbackAfterChange],
    afterDelete: [contentFeedbackAfterDelete],
  },
  fields: [
    {
      name: '_status',
      type: 'select',
      access: {
        create: publishStatusFieldAccess,
        update: publishStatusFieldAccess,
      },
      options: [],
    },
    { name: 'title', type: 'text', required: true, maxLength: 110 },
    { name: 'slug', type: 'text', required: true, unique: true, index: true },
    {
      name: 'excerpt',
      type: 'textarea',
      required: true,
      maxLength: 300,
    },
    {
      name: 'bodyMarkdown',
      type: 'textarea',
      required: true,
      admin: {
        description: 'Markdown brukes på nettstedet og fra n8n-utkast.',
      },
    },
    {
      name: 'content',
      type: 'richText',
      editor: lexicalEditor(),
    },
    {
      name: 'heroImage',
      type: 'upload',
      relationTo: 'media',
    },
    {
      name: 'featured',
      type: 'checkbox',
      defaultValue: false,
      access: { create: canPublishField, update: canPublishField },
    },
    {
      name: 'category',
      type: 'relationship',
      relationTo: 'categories',
      required: true,
    },
    {
      name: 'tags',
      type: 'relationship',
      relationTo: 'tags',
      hasMany: true,
      maxRows: 8,
    },
    {
      name: 'suggestedTags',
      access: { read: readPostInternals },
      type: 'array',
      admin: { description: 'Forslag fra n8n – godkjennes i redaksjon.' },
      fields: [{ name: 'value', type: 'text', required: true }],
    },
    {
      name: 'authors',
      type: 'relationship',
      relationTo: 'authors',
      hasMany: true,
      maxRows: 3,
    },
    {
      name: 'relatedSakIds',
      type: 'array',
      fields: [{ name: 'id', type: 'text', required: true }],
      maxRows: 8,
    },
    {
      name: 'relatedHoringIds',
      type: 'array',
      fields: [{ name: 'id', type: 'text', required: true }],
      maxRows: 8,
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
      name: 'argumentMap',
      type: 'json',
      admin: {
        readOnly: true,
        description: 'Argumentkart fra n8n (for/mot og hyppighet). Settes via fm-web ops-API.',
      },
    },
    {
      name: 'publishedAt',
      type: 'date',
      admin: { date: { pickerAppearance: 'dayAndTime' } },
      access: { create: canPublishField, update: canPublishField },
    },
    {
      name: 'expiredAt',
      access: { read: readPostInternals },
      type: 'date',
      admin: {
        description:
          'Satt automatisk når et utkast utløper uten vurdering. Nullstilles ved gjenoppretting.',
        date: { pickerAppearance: 'dayAndTime' },
        readOnly: true,
      },
    },
    {
      name: 'restoredAt',
      access: { read: readPostInternals },
      type: 'date',
      admin: {
        description:
          'Sist gjenopprettet fra utløpt. Utløpsklokke = coalesce(restoredAt, createdAt).',
        date: { pickerAppearance: 'dayAndTime' },
        readOnly: true,
      },
    },
    {
      name: 'updatedAtDisplay',
      type: 'date',
      admin: {
        description: 'Vises som «Oppdatert» og brukes i dateModified.',
        date: { pickerAppearance: 'dayAndTime' },
      },
    },
    {
      name: 'readingTimeMinutes',
      type: 'number',
      admin: { readOnly: true },
    },
    {
      name: 'origin',
      type: 'select',
      defaultValue: 'manual',
      access: {
        read: readPostInternals,
        update: () => false,
      },
      options: [
        { label: 'Manuell', value: 'manual' },
        { label: 'n8n', value: 'n8n' },
      ],
    },
    {
      name: 'sourceEvent',
      access: { read: readPostInternals },
      type: 'text',
      unique: true,
      index: true,
      admin: { description: 'Idempotensnøkkel fra n8n (unik når satt).' },
    },
    {
      name: 'ai',
      type: 'group',
      fields: [
        { name: 'assisted', type: 'checkbox', defaultValue: false },
        { name: 'modelFamily', access: { read: readPostInternals }, type: 'text' },
        { name: 'generatedAt', access: { read: readPostInternals }, type: 'date' },
        { name: 'promptVersion', access: { read: readPostInternals }, type: 'text' },
      ],
    },
    {
      name: 'review',
      access: { read: readPostInternals },
      type: 'group',
      fields: [
        {
          name: 'state',
          type: 'select',
          defaultValue: 'ny',
          options: [
            { label: 'Ny', value: 'ny' },
            { label: 'Til vurdering', value: 'til_vurdering' },
            { label: 'Godkjent', value: 'godkjent' },
            { label: 'Avvist', value: 'avvist' },
          ],
        },
        { name: 'note', type: 'textarea' },
        {
          name: 'factReceipt',
          type: 'textarea',
          maxLength: 8000,
          admin: {
            description:
              'Internt faktakvitteringsnotat fra n8n (primærkilder, sjekkede tall). Vises ikke på folkets-meninger.no.',
          },
        },
        {
          name: 'interestScore',
          type: 'number',
          min: 0,
          max: 100,
          admin: {
            description: 'Interessscore fra redaksjonell innsikt (kun admin, ikke offentlig).',
          },
        },
        {
          name: 'interestRationale',
          type: 'textarea',
          maxLength: 4000,
          admin: { description: 'Kort begrunnelse for interessscore (kun admin).' },
        },
        {
          name: 'interestScoredAt',
          type: 'date',
          admin: { description: 'Sist interessscore ble beregnet/lagret.' },
        },
        {
          name: 'interestAiUsed',
          type: 'checkbox',
          defaultValue: false,
          admin: { description: 'Om siste interessscore brukte lokal LLM.' },
        },
      ],
    },
    {
      name: 'seo',
      type: 'group',
      fields: [
        { name: 'metaTitle', type: 'text' },
        { name: 'metaDescription', type: 'textarea' },
        { name: 'ogImage', type: 'upload', relationTo: 'media' },
        { name: 'canonicalOverride', type: 'text' },
        { name: 'noindex', type: 'checkbox', defaultValue: false },
      ],
    },
    {
      name: 'social',
      access: { read: readPostInternals },
      type: 'group',
      fields: [
        { name: 'blueskyText', type: 'textarea', maxLength: 300 },
        {
          name: 'socialPostedAt',
          type: 'date',
          access: { update: ({ req }) => isEditor(req.user as { role?: string }) },
        },
        {
          name: 'blueskyUri',
          type: 'text',
          access: { update: ({ req }) => isEditor(req.user as { role?: string }) },
        },
      ],
    },
  ],
};
