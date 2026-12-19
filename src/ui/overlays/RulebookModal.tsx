import { CardFace } from '../../art';
import { CARD_BY_ID } from '../../content';
const rules = [
  [
    'spades-14',
    'Objective',
    'Survive the dungeon. Start Classic with 20 HP and 44 cards. Clubs and spades are monsters. Jacks, queens, kings and aces have strength 11, 12, 13 and 14. Reach zero HP and the run ends.',
  ],
  [
    'clubs-5',
    'Rooms & carrying',
    'Resolve three of four cards in any order. The fourth stays when the room refills. Before committing, Avoid sends all four to the bottom in order. You normally cannot avoid twice in a row. With no draws left, resolve every card in the terminal room.',
  ],
  [
    'diamonds-7',
    'Armed or barehanded',
    'Diamonds replace your weapon and discard its trophies. A fresh blade can hit any rank. Armed damage is monster rank minus power, down to zero. Strike a 9 with a 7 to lose 2 HP. Your new cap is 9, so the next armed target must be 9 or lower. Classic Strict and the Rust King require less than 9. Barehanded takes the full hit and keeps the cap.',
  ],
  [
    'hearts-5',
    'Potions & guard',
    'The first heart per room restores its rank in HP, up to 20. Further hearts are normally wasted. In Descent, guard absorbs damage before HP and caps at 10. Some relics turn excess healing into guard.',
  ],
  [
    'clubs-11',
    'Descent, relics & bosses',
    'Clear five floors. Each floor resets your class health, weapon and guard. Keep gold, up to four relics, two belt items and deck changes. Spend gold at the Merchant, then prepare at the campfire. Inspect curses before floors 2, 4 and 5. Consecutive clean kills build your Lantern Streak.',
  ],
  [
    'diamonds-10',
    'Controls & digital rulings',
    'Select with 1–4 or ← / →. Choose A for armed or B for barehanded, then Enter. F avoids, Q and E select belt items, D tracks the deck, Alt shows math, ? opens rules and Escape cancels. Classic scores remaining HP plus the last potion’s rank if you finish at 20 with a potion. Defeat scores negative remaining monster threat. Daily uses the UTC date and records only the first result.',
  ],
  [
    'spades-12',
    'Endless, Daily & Challenges',
    'After a Floor 5 Descent victory, continue into Endless (Floor 6+). Endless keeps shops and rotating Boss Curses while adding +1 to +6 Endless Depth bonus monster damage. Daily Classic and Daily Descent give one ranked UTC attempt per day (Daily Descent locks the hero class and Torchlight stake). Four Torchlight Challenge Runs add unique rules and score multipliers: Dry Well (no heart healing), Cursed Vault (boss every floor), Glass Lantern (12 max HP, +3 weapon power), and Iron Vow (no Avoid, strict < cap).',
  ],
  [
    'hearts-9',
    'Sets, Stakes, Elites & Shrines',
    'Collect 2 or 3 relics of the same archetype to trigger Set Bonuses. Higher Lantern Stakes (Blood Moon through Dying Flame) add −2 HP, 0 start gold, +1g rerolls, a Floor 3 boss, max guard 8, and +1 Floor 4+ damage with bigger score multipliers. Floors 3+ mark 1–2 monsters as Elites (Armored, Hoarder, Frenzied) with bonus bounties. After clearing room 3 each floor, choose a risk-reward Mid-Floor Shrine or walk away.',
  ],
];
export function RulebookModal() {
  return (
    <div className="stack">
      {rules.map(([id, title, copy], i) => (
        <section className="rule" key={id}>
          <CardFace card={CARD_BY_ID[id]} />
          <div>
            <h3>
              {i + 1} · {title}
            </h3>
            <p>{copy}</p>
          </div>
        </section>
      ))}
      <small>
        Original Scoundrel rules by Zach Gage &amp; Kurt Bieg, 2011. The Last Lantern adds the Descent
        campaign and digital rulings.
      </small>
    </div>
  );
}
