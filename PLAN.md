# BidArena_SC: Plan

Each task becomes one GitHub issue, one branch and one PR under [GIT_RULES.md](GIT_RULES.md). Requirement IDs refer to [PRD.md](PRD.md).

## Schedule

| Target | Milestones |
|---|---|
| Done on 1 January 2027 | M1 |
| 4 January 2027 | M2 |
| 7 January 2027 | M3 |
| 11 January 2027 | M4 |
| 14 January 2027 | M5, including the rehearsal |
| **Saturday 16 January 2027** | Event |

The event moved from 1 January because 16 tasks were left. Tasks wait for the owner's review, so quick reviews matter most. If time runs short, stop and ask the owner what to postpone; every task below covers an agreed requirement. Do not skip tests for M3, `T19` or the rehearsal. Moving the event is safer than launching without them.

## Owner's setup

Only the project owner can do these.

| ID | Action | Needed before |
|---|---|---|
| H1 | Install GitHub CLI and log in with the owner's GitHub account | Repository setup |
| H2 | Create two free Supabase projects (staging, production) and turn off public sign-up in both | T03 |
| H3 | Create a Vercel account and connect the repository | T03 |
| H4 | Add the secrets listed in ARCHITECTURE.md section 7 directly in GitHub and Vercel, never in chat or a file | T03 |
| H5 | Create the first admin in the Supabase dashboard, following [FIRST_ADMIN.md](FIRST_ADMIN.md) | T21 |
| H6 | Collect player names, departments and photos, with permission | T21 |

## M1: Foundation

### T01. Project setup and CI
- **Requirements:** R16
- **Depends on:** none
- **Work:** Create the Next.js project, lint and Vitest setup, the PR template from GIT_RULES.md, `/api/health`, and `ci.yml`.
- **Done when:** `lint`, `test` and `build` run and pass on the PR, and the commands in CLAUDE.md for these work locally.

### T02. Database project and tests
- **Requirements:** R16, R27
- **Depends on:** T01
- **Work:** Add the local Supabase setup, first migration, seed file with invented data, and pgTAP to the `test` job.
- **Done when:** A clean database builds from migrations in CI, and a deliberately failing pgTAP test was shown to fail the job.

### T03. Deployment
- **Requirements:** R16, R28
- **Depends on:** T01, T02, H2, H3, H4
- **Work:** Add `deploy.yml`, PR previews and staging migrations.
- **Done when:** A PR has a working preview, a merge to `main` updates production, `/api/health` responds there, and both providers' free limits have been rechecked.

### T04. Design tokens and base components
- **Requirements:** R15, R26
- **Depends on:** T01
- **Work:** Add tokens, fonts, button, form field, card, status pill and dialog from DESIGN.md.
- **Done when:** Each component has all its states, works by keyboard, and uses tokens only.

### T05. Login and roles
- **Requirements:** R19
- **Depends on:** T02, T04
- **Work:** Add `profiles`, the login and logout screens, protected admin and manager pages, and written steps for creating the first admin.
- **Done when:** Tests show a manager cannot open admin pages or change their own role, and that there is no sign-up path.

## M2: Auction setup

### T06. Auction tables and access rules
- **Requirements:** R17, R20, R21, R22, R23, R25, R27
- **Depends on:** T05
- **Work:** Add the remaining tables, limits and access rules, and the photo bucket.
- **Done when:** pgTAP shows that each role can read and write only what ARCHITECTURE.md section 7 allows, and that a second active auction is rejected.

### T07. Auction settings and teams
- **Requirements:** R21, R22, R23, R25
- **Depends on:** T04, T06
- **Work:** Build the auction list, the settings form and team management.
- **Done when:** An admin can create an auction with its sport, budget, squad limits, lowest base price, increment and teams, and invalid values show clear errors.

### T08. Manager accounts
- **Requirements:** R17, R19
- **Depends on:** T07
- **Work:** Add the two admin routes, the account form, team assignment and password reset.
- **Done when:** A new manager can log in and is linked to one team, and tests show non-admins are refused by both routes.

### T09. Player management
- **Requirements:** R1, R2, R20, R27
- **Depends on:** T07
- **Work:** Add, edit and remove players, with photo upload and the permission reminder.
- **Done when:** A player with a photo appears in the list, wrong file types and files over 2 MB are refused, and offered players are protected as R20 states.

## M3: Auction rules

Every task here is database work and includes pgTAP tests for success and for each error it can return.

### T10. Auction lifecycle and state
- **Requirements:** R7, R10, R21, R23, R25
- **Depends on:** T06
- **Work:** Add start, pause, resume, end and `get_auction_state`, including budgets and maximum bids.
- **Done when:** Invalid setups cannot start, the budget example in ARCHITECTURE.md passes as a test, and pausing keeps the time left.

### T11. Player selection and bid control
- **Requirements:** R11, R12, R24
- **Depends on:** T10
- **Work:** Add `open_lot`, `set_increment` and `close_bidding`.
- **Done when:** A lot starts at 30 seconds, a second open lot and a sold player are refused, and an unsold player is accepted again.

### T12. Bidding
- **Requirements:** R2, R3, R6, R17, R24, R25
- **Depends on:** T11
- **Work:** Add `place_bid`.
- **Done when:** Two simultaneous equal bids give exactly one winner, a late bid resets the timer to 15 seconds, and no bid is accepted after zero.

### T13. Sold and unsold
- **Requirements:** R7, R8, R13
- **Depends on:** T12
- **Work:** Add `mark_sold` and `mark_unsold`.
- **Done when:** Squad and budget change by exactly the winning bid, and both actions are refused before the Decision state.

### T14. Undo
- **Requirements:** R14
- **Depends on:** T13
- **Work:** Add `undo_last_action`.
- **Done when:** Every row of the undo table in ARCHITECTURE.md is tested, including while paused and several undos in a row.

## M4: Live screens

### T15. Live state in the browser
- **Requirements:** R4, R5
- **Depends on:** T10
- **Work:** Add the shared state hook, corrected clock, reconnect and polling.
- **Done when:** Tests show a wrong device clock still gives the right countdown, and state recovers after a disconnect.

### T16. Live auction room
- **Requirements:** R1, R2, R3, R4, R5, R15, R18, R22
- **Depends on:** T04, T12, T15
- **Work:** Build the player card, bid display, timer, history and team list for spectators.
- **Done when:** A logged-out visitor can follow a lot live without any controls, and all states in DESIGN.md section 6 display correctly.

### T17. Team manager panel
- **Requirements:** R6, R7, R8, R9, R15, R17, R25
- **Depends on:** T08, T13, T16
- **Work:** Add the bid button, budget, maximum bid, squad and bid history.
- **Done when:** A manager can win a player from a 360 px wide phone, and each reason for not bidding shows its own message.

### T18. Admin control panel
- **Requirements:** R10, R11, R12, R13, R14, R15
- **Depends on:** T09, T14, T16
- **Work:** Build the player picker, lifecycle controls, bid controls, Sold/Unsold and Undo.
- **Done when:** An admin can run a full auction without leaving this screen, and actions that are not currently allowed are disabled.

## M5: Launch

### T19. Full auction browser test
- **Requirements:** R3, R4, R6, R8, R10, R13, R14, R17, R18
- **Depends on:** T17, T18
- **Work:** Add a Playwright test with an admin, two managers and a spectator to the `test` job.
- **Done when:** The test starts an auction, bids, sells, undoes, resells and ends, checking all four screens after each step.

### T20. Responsive, accessibility and language check
- **Requirements:** R15, R26
- **Depends on:** T17, T18
- **Work:** Check every screen against DESIGN.md sections 7 and 8, and fix problems.
- **Done when:** Automated accessibility checks report no serious problems, and the listed screen sizes and keyboard use have been checked by hand.

### T22. Bulk add, position and player type
- **Requirements:** R1, R20, R29
- **Depends on:** T09, T18, T20
- **Work:** Let the admin paste many players from a spreadsheet and check them before adding. Store and show each player's position and type.
- **Done when:** An admin can add more than 200 invented players in one step, a wrong row is explained and nothing is added, and everyone sees the position and type of the player on offer.

### T23. Automatic bid increments by price
- **Requirements:** R12
- **Depends on:** T07, T12, T18, T22
- **Work:** Let the admin set increments for different price levels before Start, and use them for every next bid. Remove the increment control from the live screen.
- **Done when:** pgTAP proves the next bid around every level boundary and after an undo across one, invalid levels are refused with a clear message, and nobody can change increments after Start.

### T21. Rehearsal and launch
- **Requirements:** R4, R5, R27, R28
- **Depends on:** T03, T19, T20, T22, T23, H5, H6
- **Work:** Write a one-page event-day guide, then rehearse on production with separate devices, including one connection loss and one undo.
- **Done when:** The owner confirms the rehearsal passed, rehearsal data is removed, no paid plan is active, and the repository contains no secrets or real student data.

## Requirement coverage

| Requirement | Tasks | Requirement | Tasks |
|---|---|---|---|
| R1 | T09, T16, T22 | R15 | T04, T16, T17, T18, T20 |
| R2 | T09, T12, T16 | R16 | T01, T02, T03 |
| R3 | T12, T16, T19 | R17 | T06, T08, T12, T17, T19 |
| R4 | T15, T16, T19, T21 | R18 | T16, T19 |
| R5 | T15, T16, T21 | R19 | T05, T08 |
| R6 | T12, T17, T19 | R20 | T06, T09, T22 |
| R7 | T10, T13, T17 | R21 | T06, T07, T10 |
| R8 | T13, T17, T19 | R22 | T06, T07, T16 |
| R9 | T17 | R23 | T06, T07, T10 |
| R10 | T10, T18, T19 | R24 | T11, T12 |
| R11 | T11, T18 | R25 | T06, T07, T10, T12, T17 |
| R12 | T11, T18, T23 | R26 | T04, T20 |
| R13 | T13, T18, T19 | R27 | T02, T06, T09, T21 |
| R14 | T14, T18, T19 | R28 | T03, T21 |
| R29 | T22 | | |
