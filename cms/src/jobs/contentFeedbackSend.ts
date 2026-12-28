import { JobCancelledError, type TaskConfig } from 'payload';
import {
  ContentFeedbackWebhookError,
  sendContentFeedbackWebhook,
  type ContentFeedbackWebhookEvent,
} from '@/lib/contentFeedbackWebhook';

export type ContentFeedbackSendInput = {
  postId: string;
  event: ContentFeedbackWebhookEvent;
  eventId: string;
  occurredAt: string;
  snapshot: {
    slug: string;
    title: string;
    excerpt: string;
    categories: string[];
    origin: string;
  };
};

export const contentFeedbackSendTask: TaskConfig = {
  slug: 'contentFeedbackSend',
  label: 'Send content-feedback webhook',
  retries: {
    attempts: 5,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
  },
  inputSchema: [
    { name: 'postId', type: 'text', required: true },
    {
      name: 'event',
      type: 'select',
      required: true,
      options: ['published', 'archived', 'deleted'],
    },
    { name: 'eventId', type: 'text', required: true },
    { name: 'occurredAt', type: 'text', required: true },
    { name: 'snapshot', type: 'json', required: true },
  ],
  handler: async ({ input, req, job }) => {
    if (!input || typeof input !== 'object') {
      throw new Error('contentFeedbackSend: missing job input');
    }
    const jobInput = input as ContentFeedbackSendInput;
    const snapshot = jobInput.snapshot;

    try {
      await sendContentFeedbackWebhook(
        {
          event: jobInput.event as ContentFeedbackWebhookEvent,
          event_id: jobInput.eventId,
          post_id: jobInput.postId,
          slug: snapshot.slug ?? '',
          title: snapshot.title ?? '',
          excerpt: snapshot.excerpt ?? '',
          categories: Array.isArray(snapshot.categories) ? snapshot.categories : [],
          origin: snapshot.origin ?? 'n8n',
          occurred_at: jobInput.occurredAt,
        },
        req.payload.logger,
      );
    } catch (error) {
      if (error instanceof ContentFeedbackWebhookError && error.kind !== 'retryable') {
        await req.payload.update({
          collection: 'payload-jobs',
          id: job.id,
          data: {
            hasError: true,
            processing: false,
            waitUntil: null,
            error: {
              cancelled: true,
              message: error.message,
            },
          },
          overrideAccess: true,
          disableTransaction: true,
        });
        throw new JobCancelledError(error.message);
      }
      throw error;
    }

    return { output: { ok: true } };
  },
};
