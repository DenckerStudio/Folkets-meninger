import assert from 'node:assert/strict';

function withEnv(
  patch: Record<string, string | undefined>,
  fn: () => void,
): void {
  const prev: Record<string, string | undefined> = {};
  for (const key of Object.keys(patch)) {
    prev[key] = process.env[key];
    const value = patch[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    fn();
  } finally {
    for (const key of Object.keys(patch)) {
      if (prev[key] === undefined) delete process.env[key];
      else process.env[key] = prev[key];
    }
  }
}

const {
  isStemmePlusProductPaused,
  isUserByokEnabled,
  isPublicDonationsEnabled,
  isAiChatEnabled,
} = await import('./flags.ts');

withEnv(
  {
    FM_STEMME_PLUS_PAUSED: undefined,
    NEXT_PUBLIC_FM_STEMME_PLUS_PAUSED: undefined,
  },
  () => {
    assert.equal(isStemmePlusProductPaused(), true);
  },
);

withEnv({ FM_STEMME_PLUS_PAUSED: 'false' }, () => {
  assert.equal(isStemmePlusProductPaused(), false);
});

withEnv({ FM_STEMME_PLUS_PAUSED: 'true', FM_USER_BYOK_ENABLED: 'true' }, () => {
  assert.equal(isUserByokEnabled(), false);
});

withEnv({ FM_STEMME_PLUS_PAUSED: 'false', FM_USER_BYOK_ENABLED: 'true' }, () => {
  assert.equal(isUserByokEnabled(), true);
});

withEnv({ FM_PUBLIC_DONATIONS_ENABLED: undefined }, () => {
  assert.equal(isPublicDonationsEnabled(), false);
});

withEnv({ FM_PUBLIC_DONATIONS_ENABLED: 'true' }, () => {
  assert.equal(isPublicDonationsEnabled(), true);
});

withEnv({ FM_AI_CHAT_ENABLED: undefined }, () => {
  assert.equal(isAiChatEnabled(), false);
});

withEnv({ FM_AI_CHAT_ENABLED: 'true' }, () => {
  assert.equal(isAiChatEnabled(), true);
});

console.log('lib/product/flags.test.ts ok');