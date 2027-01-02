# BidArena_SC: Git Rules

These rules are mandatory for people and AI tools.

## The rules

1. **Always work from an issue.** Do not start work that has no issue.
2. **Always work on a separate branch** created from the latest `main`, one branch per issue.
3. **Commit regularly** in small, meaningful commits.
4. **Open a PR to `main` only when all the work for that issue is complete**, and link the issue in the PR.
5. **Wait for the owner** to review, approve and merge the PR. Whoever wrote the PR never approves or merges it, and Claude Code never approves or merges any PR.
6. **Never push anything directly to `main`.** The only exception is the first commit that creates the repo with these documentation files.

## Who does what

Two GitHub accounts are used: the owner's (`JawadShams82`) and the contributor's. The contributor is a friend of the owner who does the remaining work with their own Claude Code. Every PR comes from the contributor's account, because GitHub does not allow approving your own PR.

| Who | Does | Does not |
|---|---|---|
| **Contributor's Claude Code** | Creates branches, commits and PRs from the contributor's account, then stops | Approve or merge a PR, turn on auto-merge, or change repository settings |
| **Contributor** | Guides their Claude Code and tests its work | Approve or merge a PR, or use the owner's account or passwords |
| **Owner** | Reviews with [REVIEW.md](REVIEW.md), then approves and merges on the GitHub website | Merge without reviewing and approving |

GitHub lets anyone with write access merge a PR once it is approved. That only the owner merges is therefore a rule people and tools must follow.

The contributor works on branches in this repository, not in a fork, because the staging check does not run for forks.

## Branch names

`<type>/<issue-number>-<short-description>`, for example `feat/12-place-bid`.

## Commit messages

`<type>(<area>): <what changed> (#<issue>)`

- Types for branches and commits: `feat`, `fix`, `test`, `docs`, `refactor`, `ci`, `chore`.
- Areas: `auction`, `bidding`, `teams`, `players`, `admin`, `auth`, `ui`, `db`, `repo`.
- Use the present tense, and keep the first line within 72 characters.

```text
feat(bidding): refuse bids above the team maximum (#12)
test(auction): cover undo while paused (#14)
```

Commit with your own GitHub account's no-reply email address, because the repository is public.

## Working on an issue

1. Check that the issues it depends on are closed.
2. Update `main` and create the branch.
3. Commit in small steps and push the branch.
4. Before opening the PR, bring in the latest `main` and run all checks in CLAUDE.md.
5. Open the PR, then stop and wait for the owner's review.
6. Fix review comments with new commits on the same branch. Do not force-push after review has started.
7. After the owner merges, delete the branch and start the next issue from the updated `main`.

## `main` protection

- A PR with one approval is required. Only the owner changes this setting.
- `lint`, `test` and `build` must pass, once they have been added as required checks.
- Direct pushes, force-pushes and deletion are blocked, for the owner too.

## PR template

Saved as `.github/pull_request_template.md` in T01.

```markdown
## Issue
Closes #

## Requirements
<!-- PRD.md IDs, for example R6, R25 -->

## What changed

## How to test

## Screenshots
<!-- For interface changes: phone and desktop. Invented player data only. -->

## Checklist
- [ ] All work for the issue is complete
- [ ] Lint, tests and build pass locally
- [ ] Tests cover the new behaviour
- [ ] Documentation is updated where needed
- [ ] No secrets or real student data
- [ ] Any new assumption is listed above
```
