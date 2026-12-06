# Contributing to Antigravity Wrapped

Thank you for helping improve Antigravity Wrapped!

## Getting Started

```bash
pnpm install
pnpm build
pnpm test
```

## Guidelines for Storage Adapters

1. **Never commit real user data:** All test fixtures in `fixtures/` must be 100% synthetic.
2. **Verify schemas first:** Only extract fields observed in real fixtures; report unsupported binary or unknown schemas cleanly via `StoreInspection`.
3. **Preserve read-only safety:** Never modify, vacuum, lock, or migrate Antigravity files.
4. **Emit provenance:** Always attach `MetricProvenance` (`measured`, `derived`, `estimated`, or `unavailable`) and avoid fabricating zero values when fields are missing.
5. **Respect privacy:** Never store raw conversation text, API keys, or full home-directory paths in normalized reports.
