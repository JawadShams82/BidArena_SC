# BidArena_SC: Design

## 1. References

**Main reference:** [Casino Leaderboard on Dribbble](https://dribbble.com/shots/27833910-Casino-Leaderboard), reviewed from a still image supplied by the project owner. It sets the overall look. The image shows no movement, so the motion rules in section 5 are our own.

| Seen in the reference | How BidArena_SC uses it |
|---|---|
| Near-black violet background with a soft purple glow | Page colours, and one glow behind the current player |
| Large, heavy, slanted headline as the focus | Current bid, timer and player name |
| Top three raised on a lit stage with gold, silver and bronze | The current player gets the lit stage; gold marks the leading team |
| One bright gradient button among quiet dark buttons | The gradient is reserved for the main action |
| Separate rounded rows with avatar, name and aligned numbers | Team, squad and bid history rows |
| Three areas: menu, main stage, side panel | Desktop layout in section 7 |

**Left out:** the ViceBet name and logo, avatars, flying coins and banknotes, cryptocurrency icons, chat, prizes, and all casino wording. BidArena_SC uses virtual points (R22) and must not look like a gambling site. The podium ranking is also left out, because a team leaderboard is not a requirement.

**Supporting references:** four auction screenshots, used for layout only.

| Screenshot | Taken as inspiration |
|---|---|
| Green and gold cricket dashboard | Player cards with clear figures |
| Navy live auction | Large player photo, prominent bid, team list at the side, Sold/Unsold bar |
| Light football auction | Dominant timer, simple squad and max-bid figures |
| Teal auction dashboard | Bid history strip, separated admin controls |

Do not reuse any logo, name, text, photo or icon from these references.

## 2. Principles

1. **The bid is the hero.** Player, current bid and timer are always the three strongest things on screen.
2. **Gold means value.** Use gold only for prices, bids and the leading team.
3. **One main action per moment.** Only that button gets the gradient: Bid for managers, Sold for the admin during a decision.
4. **Never leave a user guessing.** A disabled control says why.
5. **Excitement comes from the auction.** Motion reacts to real events; nothing moves for decoration.

## 3. Colour tokens

Dark theme only.

| Token | Value | Use |
|---|---|---|
| `bg` | `#0E0B1A` | Page |
| `surface` | `#171328` | Cards, rows |
| `surface-raised` | `#221C3A` | Inputs, selected rows, dialogs, quiet buttons |
| `border` | `#352D55` | Decorative dividers only |
| `border-control` | `#8076A8` | Input and button outlines |
| `text` | `#F6F4FC` | Main text |
| `text-muted` | `#B0A8C9` | Labels |
| `violet` | `#B79BFF` | Links, selected navigation, timer progress |
| `gold` | `#F5B83D` | Principle 2 |
| `green` | `#3DD598` | Live, Sold result, success |
| `danger` | `#FF7070` | Last 5 seconds, errors, End |
| `accent-gradient` | `#FF7DBB` to `#FF9F5A`, left to right | Principle 3 |
| `stage-glow` | `#7C3AED` at 25% opacity, fading to clear | Behind the current player only |
| `on-accent` | `#0E0B1A` | Text on the gradient, gold, green, danger or violet |

Measured contrast: every text colour, including violet, gold, green and danger, is at least 6.0:1 on all three backgrounds. `border-control` is at least 3.9:1. `on-accent` is at least 7.2:1 on each accent and on both ends of the gradient.

## 4. Typography

`Assumption:` Exo 2 for numbers and headings, Figtree for everything else. They are free fonts chosen to give a similar sporty feel; they are not the fonts in the reference. The build hosts them itself. Bid, budget and timer digits must keep a fixed width so they do not jump. T04 measured this: both fonts support fixed-width digits, so every type style turns them on.

| Token | Mobile / desktop | Font and weight | Use |
|---|---|---|---|
| `display` | 48 / 80 px | Exo 2, 800 italic | Current bid, timer |
| `h1` | 32 / 44 px | Exo 2, 800 italic | Player name |
| `h2` | 22 / 26 px | Exo 2, 700 | Panel titles |
| `body` | 16 px | Figtree 400 | Text, table rows |
| `label` | 14 px | Figtree 500 | Labels; the smallest size allowed |

`Assumption:` desktop text sizes and card padding start at 768 px.

Amounts use separators and the unit: `1,600 pts`.

## 5. Spacing, shape and motion

- **Spacing:** 4, 8, 12, 16, 24, 32, 48 px. Card padding is 16 on mobile, 24 on desktop.
- **Radius:** 12 px for controls and rows, 16 px for cards, full for status pills.
- **Depth:** borders and surface colours, not shadows, plus the single stage glow. One soft gold outline marks the leading team.

| Event | Motion |
|---|---|
| New bid | Amount moves up and brightens, 200 ms |
| Last 5 seconds | Timer turns `danger` and pulses once per second |
| Sold | Green "Sold" banner with team and price, 400 ms entry |
| Undo | New state appears at once, with a short message |

With reduced motion enabled, all of these become instant changes.

## 6. Components

| Component | Content and states |
|---|---|
| Player card | Photo (4:5), name, department, position and type, base price; no-photo placeholder |
| Bid display | Amount and leading team; "No bids yet" |
| Timer | Seconds and progress bar; running, last 5 seconds, paused, "Bidding closed" |
| Bid button | Gradient; full label with amount; ready, sending, leading ("You're the highest bidder"), disabled with reason |
| Team row | Name, budget left, max bid, squad count; leading, full squad |
| Bid history | Team, amount, time; newest first |
| Squad list | Player and price; empty message |
| Status pill | Draft, Live, Paused, Ended, Reconnecting; always with text |
| Admin action bar | Unsold, Sold; Close bidding shown apart; Undo naming its target |
| Confirm dialog | Used for End, and for Unsold when a bid exists |
| Form field | Label, input or list of choices, help text, error |

## 7. Screen layouts and responsive rules

| Width | Live room | Manager panel | Admin control |
|---|---|---|---|
| Under 768 px | One column: bid and timer, player, teams | Same, with Bid fixed at the bottom and tabs for Squad, Teams, History | One column with the action bar fixed at the bottom |
| 768-1199 px | Player beside bid and timer; teams below | Same, with squad and history below | Player and actions above; player picker and teams below |
| 1200 px and up | Player and bid take two thirds; teams at the side | Side column shows own budget and squad first | Player picker left, current lot centre, teams right |

- On a 360 x 640 px phone, a manager sees the photo, name, department, position and type, base price, current bid, timer and Bid button without scrolling. Use a small photo beside the name at this size.
- Nothing scrolls sideways at 360 px.
- The live room must be readable on a projector at 1920 x 1080.
- Navigation: managers see Auction and Log out. Admins see Auctions, Setup, Control and Log out. Spectators see no menu.

## 8. Accessibility

- Meet WCAG 2.2 AA.
- Touch targets are at least 44 x 44 px; the Bid button is at least 56 px high.
- Everything works by keyboard with a visible 2 px focus outline in `text`.
- Status is never shown by colour alone.
- Announce new bids, results and connection changes to screen readers. Announce the timer only at 10 and 5 seconds and when bidding closes.
- A player's photo uses their name as its text alternative.
