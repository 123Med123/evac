# Machine audit

Install `@playwright/test` and `axe-core` as dev dependencies. From `Round11` on Node 22 or later, run:

```sh
npx playwright install chromium
EVAC_AUDIT_SAMPLE=1 node --experimental-strip-types a11y/axe-run.ts
```

The sample covers 9 signed-out states at 390, 768 and 1280 px. Omit `EVAC_AUDIT_SAMPLE` to use all 24 combinations of theme, text size, high contrast and calm at 1280 px for these same states. The script sets visual DOM tokens for these profiles. It does not test settings persistence or state-specific component behaviour. An actual release test must additionally open every missing screen, including navigation through all guide steps, the drive, results, and views gated by accounts or saved scores.

The checked-in `CONTRAST.csv` lists axe's captured failing pairs. It does not assert WCAG conformance. `TARGETS.csv` uses the 44 px requirement in the brief. A target below this threshold is a size finding, separate from the WCAG 2.2 AA target-size rule and its exceptions.
