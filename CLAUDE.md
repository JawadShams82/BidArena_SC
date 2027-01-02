# BidArena_SC

A live sports auction for Bangladeshi universities. Student team managers bid virtual points on football or cricket players, an admin controls the auction, and spectators watch by link. Target date: 16 January 2027.

Stack: Next.js, TypeScript, Tailwind CSS, Supabase, Vercel.

## Mandatory

**Read and follow `GIT_RULES.md` before any Git or GitHub action. It is mandatory and has no exceptions beyond those written in it.** Never merge or approve a PR, and never push to `main`.

## When to read each file

| File | Read it |
|---|---|
| `GIT_RULES.md` | At the start of every session |
| `PLAN.md` | Before choosing or starting a task |
| `PRD.md` | Before building or changing any behaviour |
| `ARCHITECTURE.md` | Before touching the database, API, live updates, CI or deployment |
| `DESIGN.md` | Before creating or changing any screen |
| `REVIEW.md` | Before opening a PR, to check your own work |

If files disagree, or a requirement is unclear, stop and ask. Do not invent requirements.

## Planned commands

Created in T01 unless marked. Correct this list if a command changes.

| Command | Purpose |
|---|---|
| `npm ci` | Install dependencies |
| `npm run dev` | Start the app; login needs `.env.local`, described in `.env.example` (T05) |
| `npm run lint` | ESLint and TypeScript checks |
| `npm test` | Unit tests |
| `npm run build` | Production build |
| `npx supabase start` | Start the local database; needs Docker (T02) |
| `npx supabase db reset` | Rebuild the local database from migrations and sample data (T02) |
| `npm run test:db` | Database tests; the local database must be running (T02) |
| `npm run db:types` | Regenerate the database types after a migration; the local database must be running (T05) |
| `npm run test:e2e` | A full auction in four browsers, and accessibility checks of every screen; the local database must be running, with no live auction; uses the installed Chrome (T19, T20) |

## Conventions

- Put auction rules in database functions. The browser displays state and sends requests only.
- Use strict TypeScript. Avoid `any`, and generate database types instead of writing them by hand.
- Use server components by default, and client components only where interaction or live data needs them.
- Name components in `PascalCase`, other TypeScript files in `kebab-case`, and database items in `snake_case`.
- Store points as integers and times as UTC.
- Turn error codes into user messages in one place: `src/lib/auction/`.
- Use design tokens, never raw colour values in components.
- Write tests in the same PR as the behaviour.
- Never commit secrets or real student data. Ask the owner to enter secrets directly in GitHub or Vercel.

## Working with people

The contributor does the remaining work with their own Claude Code and GitHub account. The owner (`JawadShams82`) reviews, approves and merges. Before the first commit, check with `gh auth status` and `git config user.email` that the contributor's account is used.

Both build with AI help. Explain decisions and manual steps in simple words, one step at a time. After opening a PR, say in it what the owner should test, then stop and wait.
