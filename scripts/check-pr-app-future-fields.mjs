#!/usr/bin/env node
/**
 * Myk CI-sjekk: parser PR-mal for Roadmap/Changelog og skriver ::warning:: uten å feile.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const title = process.env.PR_TITLE ?? '';
const body = process.env.PR_BODY ?? '';

const result = spawnSync('npx', ['tsx', 'scripts/check-pr-app-future-fields-runner.ts'], {
  cwd: root,
  env: { ...process.env, PR_TITLE: title, PR_BODY: body },
  encoding: 'utf8',
});

if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);

process.exit(0);