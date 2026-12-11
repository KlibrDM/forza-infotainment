## Summary

<!-- What does this pull request do, and why? Link the issue it fixes, e.g. "Fixes #12". -->

## Implementation details

<!-- How it works: the main changes, design decisions, trade-offs, and anything reviewers should look at closely. -->

## How it was tested

<!-- Tick what you ran. Say why if something that applies was skipped, and report any failures. -->

- [ ] `python -m pytest -q` (Python changes)
- [ ] `npm run lint`, `npm test` and `npm run build` in `web/` (web changes)
- [ ] Ran the host app, `tools/simulate_forza.py` and `npm run dev`, and checked the screen in a browser at a landscape
      tablet size (e.g. 1366×800), in dark and light mode (UI changes)
- [ ] Tested with the game (say which platform: Steam, Microsoft Store / Game Pass or Xbox)

## Screenshots

<!-- For UI changes: before and after. Delete this section otherwise. -->

## Checklist

- [ ] Docs updated in this pull request: `README.md` for anything players notice, `docs/` for technical changes,
      `CONTRIBUTING.md` for dev setup or commands
- [ ] If a telemetry JSON field changed, `web/src/types/telemetry.ts` is updated too
- [ ] If a persisted store's shape changed, its `version` is bumped with a migration
- [ ] No personal data (names, emails, local paths) or build output (`web/dist`, `dist/`, `.venv/`) committed
- [ ] Assumptions about Forza Horizon 6 (menu names, packet layout) are marked as such in code and docs
