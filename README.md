# THE LAST LANTERN

A self-contained browser roguelike card RPG built around **Scoundrel**'s four-card dungeon puzzle.

## Credits

Original **Scoundrel** (August 15, 2011) rules designed by **Zach Gage** and **Kurt Bieg**.  
Digital edition, roguelike Descent campaign, procedural SVG artwork, multi-theme engine, and procedural Web Audio synthesizer created originally for **THE LAST LANTERN**.

## Modes

- **Classic Scoundrel**: Faithful 44-card deck, 20 HP, binding weapons with inclusive (`<=`) attack cap, optional **Classic Strict** (`<`), and **Daily Classic** (UTC seed).
- **Descent Campaign**: 5-floor roguelike descent (`20 -> 26 -> 32 -> 38 -> 44` cards), 4 starter classes, 4 keepsakes, 24 relics, 8 boss curses, 8 consumables, 10 Merchant services, 3 Campfire preparations, Torchlight & Blood Moon stakes, Lantern Streak, 32 Embers cosmetics, and 14 achievements.

## Themes (All Unlocked, Live-Switchable)

- **Cursed Crypt** (default) — Candlelit tavern oak, parchment cards, forged steel, embers.
- **Electric Reverie** — Deep violet neon arcade, phosphor ink, scanlines, electronic swing.
- **Ghost Protocol** — Graphite terminal, wireframe grid, chamfered modules, digital pulses.
- **Royal Velvet** — Emerald felt, porcelain cards, engraved brass, chamber lounge.

## Development

```bash
npm install
npm run dev
```

## Verification

```bash
npm run typecheck
npm run test
npm run test:sim
npm run build
npm run test:e2e
```

## Controls

- **Mouse / Touch**: Select a card to preview exact outcomes; commit explicitly via the Action Tray (Armed / Barehanded / Equip / Drink / Avoid).
- **Keyboard**: `1`–`4` select room cards, `ArrowLeft`/`ArrowRight` move selection, `A` select Armed, `B` select Barehanded, `Enter` confirm, `F` avoid room, `D` deck tracker, `Q`/`E` consumable belt slots, `Esc` cancel/close, `?` rulebook, `Alt` expand full calculation trace.
