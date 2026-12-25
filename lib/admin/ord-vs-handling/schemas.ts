import { z } from 'zod';
import {
  ORD_VS_HANDLING_COUNTERPART_MODES,
  ORD_VS_HANDLING_SUBJECT_KINDS,
  ORD_VS_HANDLING_VOTE_POSITIONS,
} from '@/lib/admin/ord-vs-handling/types';

const httpUrl = z.string().url().max(2000);

export const ordVsHandlingDraftBodySchema = z.object({
  form: z.record(z.string(), z.unknown()),
});

export const ordVsHandlingDraftPatchSchema = z
  .object({
    form: z.record(z.string(), z.unknown()).optional(),
    working_title: z.string().max(200).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'Tom oppdatering' });

export const ordVsHandlingFormShapeSchema = z.object({
  workingTitle: z.string().max(200),
  subject: z.object({
    kind: z.enum(ORD_VS_HANDLING_SUBJECT_KINDS),
    actorName: z.string().max(300),
    partyCode: z.string().max(40).nullable().optional(),
    actorId: z.string().max(80).nullable().optional(),
  }),
  statement: z.object({
    date: z.string().max(20),
    summary: z.string().max(4000),
    primarySourceUrl: httpUrl,
  }),
  stortingetVote: z.object({
    issueId: z.string().max(40),
    date: z.string().max(20),
    position: z.enum(ORD_VS_HANDLING_VOTE_POSITIONS),
    primarySourceUrl: httpUrl,
    voteNote: z.string().max(2000).nullable().optional(),
  }),
  alternativeProposal: z.object({
    checked: z.boolean(),
    reference: z.string().max(2000).nullable(),
    rationale: z.string().max(2000).nullable(),
  }),
  counterpart: z.object({
    mode: z.enum(ORD_VS_HANDLING_COUNTERPART_MODES),
    oppositionView: z.string().max(4000).nullable(),
    governmentView: z.string().max(4000).nullable(),
    missingNote: z.string().max(2000).nullable(),
  }),
  articleMarkdown: z.string().max(12000).nullable().optional(),
});