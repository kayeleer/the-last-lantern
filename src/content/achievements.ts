import type { AchievementId } from '../engine/types';
const goal = (id: AchievementId, name: string, description: string) => ({ id, name, description });
export const ACHIEVEMENTS = [
  goal('first-blood', 'First Blood', 'Defeat a monster.'),
  goal('against-all-odds', 'Against All Odds', 'Win Classic with 1 HP.'),
  goal('a-perfect-draught', 'A Perfect Draught', 'Score 30 in Classic.'),
  goal('no-steel', 'No Steel', 'Clear a floor without an armed attack.'),
  goal('untouched', 'Untouched', 'Clear a floor without losing HP.'),
  goal('descending-order', 'Descending Order', 'Defeat five consecutive monsters with one weapon.'),
  goal('waste-nothing', 'Waste Nothing', 'Gain 15 guard from overhealing in one run.'),
  goal('two-steps-ahead', 'Two Steps Ahead', 'Exchange cards six times in a run.'),
  goal('the-miser', 'The Miser', 'Hold 40 gold at once.'),
  goal('blood-money', 'Blood Money', 'Earn 6 gold from barehanded combat rewards in a run.'),
  goal('master-of-the-crypt', 'Master of the Crypt', 'Defeat all eight bosses across runs.'),
  goal('last-light', 'Last Light', 'Complete the five-floor campaign.'),
  goal('blood-moon-rising', 'Blood Moon Rising', 'Complete Descent under the Blood Moon.'),
  goal('the-collector', 'The Collector', 'Discover all 24 purchasable relics.'),
];
