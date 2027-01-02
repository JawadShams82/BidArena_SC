# BidArena_SC: PR Review Checklist

For the reviewer. Skip a line only if the PR does not touch that area. Reviewing with AI help is fine, but the owner makes the final decision, approves and merges.

## Quick check for every PR

- [ ] The PR links one issue and does only that issue's work.
- [ ] Every part of the task's "Done when" in PLAN.md is met. Try it on the preview link, not just by reading (previews exist from T03).
- [ ] `lint`, `test` and `build` are green, and no test was removed or skipped to get there.
- [ ] No password, key, `.env` file or real student detail appears in the files, screenshots or PR text.

## Correctness

- [ ] Behaviour matches the PRD.md acceptance criteria for the linked requirement IDs.
- [ ] Auction rules are in database functions, not repeated in the browser.
- [ ] Functions lock the auction row before checking anything, and increase `version` after a change.
- [ ] Time comes from the database, not the user's device.
- [ ] Pause, reconnect and undo still work with the new behaviour.

## Tests

- [ ] Each new rule has a success test and a refusal test.
- [ ] Bidding changes are tested with two managers acting at the same moment.
- [ ] Budget changes test the exact limit and one point above it.
- [ ] A bug fix includes a test that failed before the fix.

## Security

- [ ] New tables have Row Level Security, with tests for visitor, manager and admin.
- [ ] Each database function checks the caller's role itself; hiding a button is not enough.
- [ ] A manager cannot act for another team by changing a request.
- [ ] `SUPABASE_SECRET_KEY` is used only in server code.
- [ ] `get_auction_state` exposes no emails or draft data.

## Performance

- [ ] A bid still reaches other screens within 1 second.
- [ ] One change causes one state refresh per screen, not several.
- [ ] Subscriptions and timers stop when the screen closes.
- [ ] Player photos are resized for display.

## Design consistency

- [ ] Colours, type and spacing use DESIGN.md tokens.
- [ ] Gold is used only for value, and the gradient only for the one main action.
- [ ] Nothing looks or reads like gambling: no coins, cash or casino words.
- [ ] Loading, empty, error, disabled and disconnected states are present.
- [ ] The screen works at 360 px, at 1920 px and by keyboard.

## Documentation

- [ ] Changes to scope, architecture, design or commands are made in the matching document in the same PR.
- [ ] New environment variables are in `.env.example`, without values, and in ARCHITECTURE.md.
- [ ] New assumptions are marked `Assumption:`.

## Result

- **Approve, then merge** on the GitHub website when every relevant line passes: **Files changed**, **Review changes**, **Approve**, **Submit review**, then merge.
- **Do not approve or merge; choose Request changes and say what is wrong** after any failure in the quick check, Correctness or Security.
- The contributor's Claude Code fixes it with new commits on the same PR. Review those, then approve.
- Small improvements outside the issue become new issues.
