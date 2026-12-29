# Admin motion (21st.dev)

Adapted UI motion for fm-admin Research. Each module header cites the 21st.dev URL; full license texts live in [`licenses/`](licenses/) (copied from the vendor archive `21st-components.tar`).

| File | 21st component |
|------|----------------|
| `animated-group.tsx` | @ibelick/animated-group (MIT) |
| `in-view.tsx` | @ibelick/in-view (MIT) |
| `number-ticker.tsx` | @dillionverma/number-ticker (MIT) |
| `insight-stat-cards.tsx` | @arihantcodes_1f7b8c4d/insight-cards (Apache-2.0) |
| `magic-card.tsx` | @dillionverma/magic-card (MIT) |
| `stacked-empty-state.tsx` | @kokonutd/kokonut-stacked-empty-state (MIT) |
| `research-search-field.tsx` | @educalvolpz/animated-input (MIT) |
| `research-timeline.tsx` | @cubby-ui/timeline (MIT) |
| `accordion.tsx` | @ddoemonn/accordion (MIT) |
| `research-hub-nav.tsx` | @kuratlielia/tabs (pattern) |

Use `ResearchMotionConfig` (or layout shell) so `prefers-reduced-motion` is respected.

Semantic tokens in this app are full colors (`var(--brand)`, `var(--background)`), not HSL components — use `color-mix(in oklab, var(--token) N%, transparent)` for translucent UI (see `magic-card.tsx`).