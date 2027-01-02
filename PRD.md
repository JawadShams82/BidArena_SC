# BidArena_SC: Product Requirements

## 1. Problem

University sports organisers in Bangladesh need a fair, exciting way to split football and cricket players between teams. Running an auction by hand means tracking bids, budgets and squads while everyone is shouting numbers. BidArena_SC runs the auction live: managers bid from their own devices, the admin controls the pace, and everyone sees the same bid, timer and budgets.

## 2. Target users

| User | Needs |
|---|---|
| Organiser (the **admin**) | Set up an auction, control each player's sale, correct mistakes quickly |
| Student **team manager** | Bid in time, know what they can afford, see their squad |
| Student **spectator** | Follow the auction from a link, without an account |

## 3. Goals

- Run a complete auction for one sport from start to end without a spreadsheet.
- Show every accepted bid to every connected person within 1 second on a normal connection.
- Never sell a player above the team's allowed maximum, or to two teams.
- Be ready for about 10 people on **16 January 2027** at zero monthly cost.

## 4. Non-goals

- Real money, payments, betting or prizes.
- Public sign-up, or players having their own accounts.
- Football and cricket players in the same auction, or two auctions live at once.
- Bangla interface, statistics, report downloads, chat, notifications, native mobile apps.
- Automatic bidding or bidding above the next allowed amount.

## 5. Terms

| Term | Meaning |
|---|---|
| **Lot** | One offering of one player for bidding |
| **Increment** | The amount added to the current bid to get the next bid. It depends on the current bid (R12) |
| **Decision** | The state after bidding stops, when the admin chooses Sold or Unsold |
| **Points** | The virtual currency, shown as `pts` |

## 6. Requirements

R1-R16 come from the original brief. R17-R29 are rules agreed afterwards.

### Live Auction Room

**R1. Player identity.** Show the current player's photo, name and department, and their position and type (R29).
- All of them are visible without scrolling on a phone and a laptop.
- A player without a photo shows a placeholder with their initials.

**R2. Base price.** Show the current player's base price.
- The first bid on a lot equals the base price.

**R3. Current highest bid.** Show the highest bid and the team that made it.
- Before any bid, the screen says "No bids yet".
- If two managers send the same bid, only the first one processed is accepted; the other sees "Outbid" and the new amount.

**R4. Live bid updates.** Changes appear without refreshing.
- An accepted bid appears on all connected screens within 1 second on a normal connection.
- After a lost connection returns, the screen shows the correct state by itself.
- While disconnected, a visible message says so and the bid button is disabled.

**R5. Countdown timer.** Show the time left to bid.
- Screens agree to within 1 second, even if a device's own clock is wrong.
- The timer shows "Paused" while the auction is paused.

### Team Manager Panel

**R6. Buy players.** A manager bids for their own team; the team gets the player when the admin confirms Sold.
- One button shows the exact next bid, for example "Bid 1,600 pts".
- The button is disabled, with the reason shown, when the manager cannot bid.
- A team that already holds the highest bid cannot bid again until it is outbid.

**R7. Available budget.** Show the team's points left and its maximum allowed bid (R25).
- Budget falls when a player is marked Sold, not when a bid is placed.

**R8. Purchased players.** Show the team's bought players, each with the price paid, and the squad count.
- The list updates after Sold and after an undo.

**R9. Bid history.** Show the bids on the current player and the team's own earlier bids.
- Each entry shows team, amount and time, newest first. Own earlier bids also show the player.
- Undone bids do not appear.

### Admin Panel

**R10. Start, pause and resume.** The admin controls the auction.
- Start is refused, with a list of problems, unless the setup is valid (R23, R25).
- Pause stops bidding and freezes the timer. Resume continues with the same time left.
- `Assumption:` an End action is also needed, so that the next auction can start (R21). It is refused while a lot is open or awaiting a decision.

**R11. Player selection.** The admin chooses which player is offered next.
- The admin can search by name. Sold players cannot be selected.
- Only one lot can be open at a time.
- `Assumption:` an unsold player can be selected again later in the same auction.

**R12. Bid control.** The admin controls how bidding runs.
- `Assumption:` "bid control" means setting the increments before the auction and closing bidding early. A wrong bid is removed with Undo (R14).
- The admin sets one increment, and can add higher levels that each start at a chosen bid. The current bid decides which increment is used, for example 5 below 50 and 10 from 50.
- Increments cannot change after the auction starts.

**R13. Sold or unsold.** The admin records the result of each lot.
- Both actions are available only in the Decision state. Sold needs at least one bid.
- Marking a player Unsold when a bid exists asks for confirmation.
- Sold adds the player to the highest bidder and reduces that team's budget by exactly that bid.

**R14. Undo last action.** The admin can reverse the latest action.
- Undo covers: player selected, bid, bidding closed early, Sold, Unsold.
- The button names what it will undo, for example "Undo: Sold to Team A".
- Budgets, squads and the current bid return to their earlier values on every screen.
- `Assumption:` pressing Undo again steps back one more action. Start, Pause, Resume and End are not undone; they have their own controls.
- Timer behaviour after an undo is defined in [ARCHITECTURE.md](ARCHITECTURE.md#undo-rules).

### Design and delivery

**R15. Frontend design.** The interface is premium, competitive, modern and easy to navigate, following [DESIGN.md](DESIGN.md).
- No branding, text or assets are copied from a reference.
- A manager can place a bid with one tap from the main screen.

**R16. CI/CD.** Every PR must pass linting, tests and a build before merging. Merging to `main` triggers deployment.
- A PR with a failing check cannot be merged.
- A merge to `main` updates the live site without manual steps.

### Agreed rules

**R17. Bidding from own device.** Each team manager bids from their own phone or laptop.
- A manager can bid only for their own team; this is enforced on the server.

**R18. Spectators.** Anyone with the link can watch without logging in.
- Spectators see the live room and all teams' squads and budgets, but no controls.

**R19. Accounts.** The admin creates manager accounts. There is no public sign-up.
- The admin sets an email and temporary password, can reset the password, and can assign the manager to a team.

**R20. Player management.** The admin adds, edits and removes players: name, photo, department, sport, base price, position and type.
- The admin can paste many players from a spreadsheet. They are shown for checking first, then all of them are added, or none if any row has a problem.
- The player's sport is the sport of the auction they are added to (R21).
- A player who has already been offered cannot be removed, and their base price cannot change.

**R21. One sport per auction, one auction at a time.** Each auction is either football or cricket.
- Starting a second auction is refused while another is live or paused.

**R22. Virtual points.** All prices and budgets are whole-number points.
- The interface shows `pts`, never a currency symbol.

**R23. Equal budgets.** The admin sets one starting budget that applies to every team.
- It cannot change after the auction starts.
- `Assumption:` an auction needs at least two teams, each with a manager, before it can start.

**R24. Timer rules.** Each lot starts at 30 seconds.
- A bid accepted with less than 15 seconds left sets the timer back to 15 seconds.
- At zero, no bid is accepted and the lot waits for the admin's decision.

**R25. Squad limits.** The admin sets a minimum and maximum squad size.
- A team with a full squad cannot bid.
- The maximum bid keeps back enough points to fill the minimum squad at the auction's lowest allowed base price. The formula is in [ARCHITECTURE.md](ARCHITECTURE.md#budget-rule).
- Start is refused if there are fewer players than teams x minimum squad, or if the budget cannot cover a minimum squad.

**R26. Language.** The interface is in English only.

**R27. Privacy.** The repository is public, so it contains no passwords, keys or real student data.
- Tests and sample data use invented people.
- The app stores no student ID, phone number or date of birth for players.
- The setup screen reminds the admin to get each player's permission, because names, departments, photos, positions and types are visible to anyone with the link.

**R28. Zero cost.** Everything runs on free plans.

**R29. Position and type.** A player can have a position, such as CM, and a type, which is the organiser's own group, such as Gold.
- Both are optional free text. They are information only and do not change any auction rule.
- The admin can search for the next player by name, position or type.

## 7. Success check

The rehearsal in PLAN.md task T21 passes with two teams, one admin and one spectator on separate devices.
