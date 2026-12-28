import * as migration_20261018_104121_initial from './20261018_104121_initial';
import * as migration_20261018_130000_payload_391_users_auth from './20261018_130000_payload_391_users_auth';
import * as migration_20261020_120000_users_account_lock_columns from './20261020_120000_users_account_lock_columns';
import * as migration_20261020_150000_content_feedback_send_job from './20261020_150000_content_feedback_send_job';
import * as migration_20261027_120000_posts_expired_at from './20261027_120000_posts_expired_at';
import * as migration_20261215_040000_posts_argument_map from './20261215_040000_posts_argument_map';
import * as migration_20261221_150000_posts_review_fact_receipt from './20261221_150000_posts_review_fact_receipt';
import * as migration_20261228_120000_posts_review_interest from './20261228_120000_posts_review_interest';
import * as migration_20261228_130000_post_updates from './20261228_130000_post_updates';

export const migrations = [
  {
    up: migration_20261018_104121_initial.up,
    down: migration_20261018_104121_initial.down,
    name: '20261018_104121_initial',
  },
  {
    up: migration_20261018_130000_payload_391_users_auth.up,
    down: migration_20261018_130000_payload_391_users_auth.down,
    name: '20261018_130000_payload_391_users_auth',
  },
  {
    up: migration_20261020_120000_users_account_lock_columns.up,
    down: migration_20261020_120000_users_account_lock_columns.down,
    name: '20261020_120000_users_account_lock_columns',
  },
  {
    up: migration_20261020_150000_content_feedback_send_job.up,
    down: migration_20261020_150000_content_feedback_send_job.down,
    name: '20261020_150000_content_feedback_send_job',
  },
  {
    up: migration_20261027_120000_posts_expired_at.up,
    down: migration_20261027_120000_posts_expired_at.down,
    name: '20261027_120000_posts_expired_at',
  },
  {
    up: migration_20261215_040000_posts_argument_map.up,
    down: migration_20261215_040000_posts_argument_map.down,
    name: '20261215_040000_posts_argument_map',
  },
  {
    up: migration_20261221_150000_posts_review_fact_receipt.up,
    down: migration_20261221_150000_posts_review_fact_receipt.down,
    name: '20261221_150000_posts_review_fact_receipt',
  },
  {
    up: migration_20261228_120000_posts_review_interest.up,
    down: migration_20261228_120000_posts_review_interest.down,
    name: '20261228_120000_posts_review_interest',
  },
  {
    up: migration_20261228_130000_post_updates.up,
    down: migration_20261228_130000_post_updates.down,
    name: '20261228_130000_post_updates',
  },
];