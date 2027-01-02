# BidArena_SC: Architecture

Requirement IDs refer to [PRD.md](PRD.md).

## 1. Tech stack

| Part | Choice | Reason for this project |
|---|---|---|
| App | Next.js (App Router), TypeScript | Screens and the few server routes live in one project |
| Styling | Tailwind CSS | DESIGN.md tokens become theme values |
| Database | Supabase Postgres | Row locks decide safely between simultaneous bids |
| Live updates | Supabase Realtime | No separate WebSocket server to host |
| Login and photos | Supabase Auth and Storage | Same free project, same access rules |
| Hosting | Vercel Hobby | Free, with a preview link per PR |
| Unit tests | Vitest, with Testing Library and happy-dom for components | Fast tests for display and timer logic |
| Database tests | pgTAP through the Supabase CLI | The auction rules live in the database |
| Browser tests | Playwright | Can run admin, manager and spectator together |

Use current stable versions at setup and commit the lockfile. The package manager is npm.

**Free-plan limits (R28).** Vercel Hobby is for non-commercial use. Supabase allows two free projects and pauses inactive ones, so open the production project the day before an event.

Limits rechecked on 31 December 2026, all far above what about 10 people need:

| Provider | Free limits that matter here |
|---|---|
| Vercel Hobby | 100 deployments a day, 1 million function calls and 100 GB of transfer a month |
| Supabase Free | 2 projects, paused after 1 week without activity; 500 MB database and 1 GB of files; 200 live connections and 2 million live messages a month |

## 2. System diagram

```mermaid
flowchart LR
  A[Admin browser] --> N[Next.js on Vercel]
  M[Manager browser] --> N
  S[Spectator browser] --> N
  A -->|rule functions| P[(Supabase Postgres)]
  M -->|place_bid| P
  S -->|read state| P
  P -->|auction changed| R[Supabase Realtime]
  R --> A
  R --> M
  R --> S
  N -->|account creation only| U[Supabase Auth]
  A -->|photo upload| F[Supabase Storage]
```

**Main decision:** every auction rule runs inside a Postgres function. The browser never calculates whether a bid is valid; it only displays the result. Each function locks the auction row first, so actions happen strictly one after another.

## 3. Folder structure

```text
src/
  proxy.ts                           renews logins on login, admin and team pages, and admin routes
  app/
    page.tsx                         current auction, or "No live auction"
    login/
    live/[auctionId]/                live room (R1-R5, R18)
    team/                            manager panel (R6-R9)
    admin/                           auction list
    admin/auctions/new/              create an auction
    admin/auctions/[id]/setup/       settings, teams, managers, players
    admin/auctions/[id]/control/     live control (R10-R14)
    api/                             routes listed in section 6
    design/                          every base component and auction screen state, for review; not on the live site
  components/ui/                     base components from DESIGN.md
  components/auction/                player card, timer, bid panel, team list
  lib/auction/                       state hook, clock, error messages
  lib/auth/                          role check for every protected page, login and logout
  lib/supabase/                      browser, server, public (visitor) and admin clients
supabase/
  migrations/
  tests/                             pgTAP
  seed.sql                           invented data only
e2e/                                 Playwright
.github/workflows/                   ci.yml, deploy.yml, staging.yml
```

## 4. Data model

```mermaid
erDiagram
  PROFILES ||--o{ TEAMS : manages
  AUCTIONS ||--o{ TEAMS : has
  AUCTIONS ||--o{ PLAYERS : has
  AUCTIONS ||--o{ LOTS : has
  PLAYERS ||--o{ LOTS : "offered in"
  LOTS ||--o{ BIDS : receives
  TEAMS ||--o{ BIDS : places
  AUCTIONS ||--o{ ACTIONS : records
```

| Table | Main columns | Rules |
|---|---|---|
| `profiles` | id (auth user), display_name, role (`admin`, `manager`) | Role is never editable by its owner |
| `auctions` | id, name, sport (`football`, `cricket`), status (`draft`, `live`, `paused`, `ended`), budget, min_squad, max_squad, min_base_price, increment, higher_from, higher_increments, version | At most one row is `live` or `paused` (R21) |
| `teams` | id, auction_id, name, manager_id | A manager has at most one team per auction |
| `players` | id, auction_id, name, department, photo_path, base_price, position, player_type | Position and type are optional; base_price >= the auction's min_base_price |
| `lots` | id, auction_id, player_id, status (`open`, `sold`, `unsold`, `cancelled`), ends_at, remaining_ms, current_bid_id | One `open` lot per auction; one `sold` lot per player |
| `bids` | id, lot_id, team_id, amount, created_at, voided_at | Rows are voided, never deleted |
| `actions` | id, auction_id, type, lot_id, bid_id, created_at, undone_at | Ordered log used by Undo |

All amounts are integers. Sport is stored once, on the auction. Purchases and remaining budget are calculated from `sold` lots, not stored, so an undo cannot leave them out of step.

## 5. Auction rules

### Lot states

```mermaid
stateDiagram-v2
  [*] --> Bidding: open_lot
  Bidding --> Bidding: place_bid
  Bidding --> Decision: time ends or close_bidding
  Decision --> Sold: mark_sold
  Decision --> Unsold: mark_unsold
  Sold --> Decision: undo
  Unsold --> Decision: undo
  Decision --> Bidding: undo bid or close
  Bidding --> [*]: undo open_lot
```

Bidding and Decision are both stored as `open`. The lot is in Decision when database time has reached `ends_at`, so no background timer job is needed.

### Timer (R5, R24)

- `ends_at` is set by the database: 30 seconds after `open_lot`. A bid with less than 15 seconds left sets it to 15 seconds from now.
- Pause stores the time left in `remaining_ms` and clears `ends_at`. Resume reverses this. A lot already in Decision keeps 0 ms.
- Each state response includes `server_now`. The browser uses it instead of its own date and time when drawing the countdown.

### Budget rule

```text
budget_left  = budget - sum of prices of players bought
still_needed = max(0, min_squad - players_owned - 1)
max_bid      = budget_left - still_needed x min_base_price
```

Example: budget 10,000, minimum squad 5, lowest base price 500. A team owns 2 players bought for 4,000. It has 6,000 left, still needs 2 more after this one, and so can bid up to 5,000.

This guarantees points for the lowest base price, not for more expensive players. The admin should offer enough low-priced players.

### Increment rule (R12)

`increment` is used from the lowest base price. `higher_from` and `higher_increments` are two lists of the same length: once the current bid reaches `higher_from[n]`, `higher_increments[n]` is used instead. Each level must start above the one before it, and the first above the lowest base price, so there are no gaps or overlaps.

The levels planned for 16 January, with a lowest base price of 20:

| Current bid | Increment | Stored in |
|---|---|---|
| 20-49 | 5 | `increment` |
| 50-149 | 10 | `higher_from` 50, `higher_increments` 10 |
| 150-349 | 30 | 150 and 30 |
| 350-499 | 50 | 350 and 50 |
| 500 or more | 100 | 500 and 100 |

The first bid is the player's base price. The next bid is always calculated from the current bid, so an undo needs nothing extra.

### Undo rules

Undo takes the newest `actions` row that is not yet undone and reverses it.

| Action | Result of undo |
|---|---|
| `open_lot` | Lot becomes `cancelled`; the player is available again |
| `bid` | Bid is voided, the previous valid bid becomes current, timer set to 15 seconds |
| `close_bidding` | Bidding reopens for 15 seconds |
| `mark_sold`, `mark_unsold` | Lot returns to Decision |

If the auction is paused, the 15 seconds are stored and start on Resume. Undo is unavailable in `draft` and `ended`.

`Assumption:` the Undo button sends the id of the action it names. If a new bid arrives first, or the button is pressed twice, the answer is `UNDO_CHANGED` and nothing is undone.

## 6. API design

### Database functions

| Function | Caller | Purpose |
|---|---|---|
| `get_auction_state(auction_id)` | Anyone | Full state for a non-draft auction: open lot, its bids and next bid, the last action for Undo, teams, budgets, max bids, squads, `server_now`. For a manager also their own team and its bids on earlier players. A draft gives `null` |
| `place_bid(lot_id, amount)` | Manager | Accepts only the exact next bid, so a stale screen cannot overbid |
| `start_auction`, `pause_auction`, `resume_auction`, `end_auction` | Admin | R10 |
| `open_lot(auction_id, player_id)` | Admin | R11 |
| `close_bidding(lot_id)` | Admin | R12 |
| `mark_sold(lot_id)`, `mark_unsold(lot_id)` | Admin | R13 |
| `undo_last_action(auction_id, action_id)` | Admin | R14; allowed while live or paused. Refused if `action_id` is no longer the last action |

The team in `place_bid` comes from the logged-in user, never from the request. Except for `undo_last_action`, lot actions and `place_bid` require status `live`.

Error codes: `FORBIDDEN`, `NOT_LIVE`, `BIDDING_CLOSED`, `OUTBID`, `ALREADY_HIGHEST`, `OVER_MAX_BID`, `SQUAD_FULL`, `LOT_ALREADY_OPEN`, `PLAYER_UNAVAILABLE`, `DECISION_NOT_READY`, `NO_BIDS`, `NOTHING_TO_UNDO`, `AUCTION_ALREADY_ACTIVE`, `SETUP_INVALID`, `ALREADY_STARTED`, `NOT_PAUSED`, `NOT_FOUND`, `ALREADY_DECIDED`, `UNDO_CHANGED`.

`SETUP_INVALID` lists every problem in the error's details, as JSON: `TOO_FEW_TEAMS`, `TEAMS_WITHOUT_MANAGER` (with the team names), `TOO_FEW_PLAYERS` and `BUDGET_TOO_LOW` (with the numbers `needed` and `found`).

`end_auction` works while live or paused, and answers `LOT_ALREADY_OPEN` while a lot is open or awaiting a decision.

Admin functions begin with `lock_auction_as_admin`, which checks the role and locks the auction row. The budget rule is written once, in `team_budgets`, and the next bid in `next_bid`. Screens show these values and never calculate them.

`place_bid` locks the manager's team row and then the auction row, and reads the time only after that. Of two bids sent together, the second is checked against the first one's result.

Setup screens can also receive `SETUP_LOCKED`, `BASE_PRICE_TOO_LOW`, `INCREMENT_INVALID`, `PLAYER_ALREADY_OFFERED` and `NOT_A_MANAGER` when a direct edit is refused. The code is the error's message.

### Server routes

| Route | Purpose |
|---|---|
| `POST /api/admin/managers` | Create a manager account (R19) |
| `POST /api/admin/managers/[id]/password` | Reset a manager's password (R19) |
| `GET /api/health` | Deployment check |

The two admin routes verify the caller's admin role before using the secret key. They answer `{ errors }` with a code for each field, or under `form`. Only these routes use the secret key, and a reset works only on manager accounts. Setup screens read and write auctions, teams and players directly through Supabase under the access rules below.

### Live update flow (R4)

1. Every successful change increases `auctions.version` in the same transaction. A trigger does this for every update of an auction, team or player, so functions that change only lots, bids or actions must also update the auction row.
2. Browsers subscribe to that auction row.
3. On a change, reconnect or tab focus, the browser calls `get_auction_state` and replaces its state.
4. If Realtime is disconnected, it polls every 5 seconds until it returns.

`auctions` is the only table Realtime announces. Every auction screen uses `useAuctionState` in `src/lib/auction/`, which follows these steps and reports whether the screen is connected. A lost connection is noticed within about 10 seconds, or at once if the device itself goes offline.

## 7. Security

- Row Level Security is on for every table.
- Anonymous visitors and managers can read non-draft rows of `auctions` only; all other auction data comes through `get_auction_state`. Users can read their own profile, and admins can read every profile.
- Admins can edit setup tables. Nobody can write `lots`, `bids` or `actions`, or change an auction's status, except through the functions.
- After Start, the database rejects changes to sport, budget, squad sizes, lowest base price and increments.
- `Assumption:` teams can be added or removed only before Start, because Start checks the setup against the number of teams. Renaming a team or changing its manager stays possible.
- `Assumption:` only a draft auction can be deleted. An account that manages a team cannot be deleted.
- Public sign-up is disabled in Supabase. The first admin is created by hand in the Supabase dashboard, following [FIRST_ADMIN.md](FIRST_ADMIN.md).
- A login without a `profiles` row has no role and can open nothing.
- `Assumption:` passwords set by the admin have 8 to 72 characters. A manager account works in every auction, and is linked to a team in each one.
- Every admin and manager page and action first calls `requireRole` in `src/lib/auth/profile.ts`, which reads the role from the database. Hiding a link is never the protection.
- Player photos: publicly readable bucket, admin-only upload, JPEG/PNG/WebP, 2 MB maximum. The admin's browser first redraws each photo as a JPEG of at most 1000 px, which also removes hidden details such as where it was taken. Replacing or removing a photo deletes the old file.

| Variable | Where |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser and server |
| `SUPABASE_SECRET_KEY` | Vercel server only |
| `SUPABASE_ACCESS_TOKEN`, `STAGING_PROJECT_REF`, `STAGING_DB_PASSWORD`, `PROD_PROJECT_REF`, `PROD_DB_PASSWORD` | GitHub Actions secrets |
| `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | GitHub Actions secrets |

## 8. CI/CD pipeline (R16)

```mermaid
flowchart LR
  PR[Pull request] --> L[lint]
  PR --> T[test]
  PR --> B[build]
  PR --> V[Vercel preview]
  L --> G{All pass and owner approved?}
  T --> G
  B --> G
  G -->|owner merges| M[main]
  M --> D[Migrate production database]
  D --> X[Deploy to Vercel production]
  X --> H[Check /api/health]
```

- `ci.yml` runs on every PR with three jobs named exactly `lint`, `test` and `build`. These names become the required checks, so do not rename them.
- `lint` covers ESLint and TypeScript. `test` covers Vitest, then pgTAP and Playwright against a temporary local Supabase. The Playwright test reads that database's address from the Supabase CLI and refuses any other.
- `deploy.yml` runs on every push to `main`, one run at a time. If the migration fails, the app is not deployed.
- `staging.yml` runs on PRs that change `supabase/migrations/`. It tests the migrations on an empty database, then applies them and the sample data to staging.
- Vercel's Git integration creates previews only. Its automatic deployment of `main` is turned off in `vercel.json`, so `deploy.yml` is the only path to production.

## 9. Deployment

| Environment | App | Database |
|---|---|---|
| Local | `npm run dev` | Local Supabase (needs Docker) |
| Preview | Vercel preview per PR | Staging project, invented data |
| Production | Vercel production | Production project |

- A PR that changes the database also applies its migrations to staging. Staging is shared, so only one such PR should be open at a time. Once a migration has reached staging, change it with a new migration, because an edited file is not applied again.
- Migrations are never edited after merging. A fix is a new migration.
- To roll back the app, promote the previous Vercel deployment. Keep migrations compatible with the previous app version so this stays safe.
- `Assumption:` use the Mumbai region for Supabase and Vercel functions, as it is close to Bangladesh.
