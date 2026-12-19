import { useState } from 'react';
import { CardFace, ConsumableIcon, RelicIcon } from '../../art';
import { BOSS_BY_ID, CAMPFIRE_CHOICES, CARD_BY_ID, CONSUMABLE_BY_ID, RELIC_BY_ID, SERVICE_BY_ID, SET_BONUSES_BY_ARCHETYPE } from '../../content';
import {
  archetypeCount,
  effectiveWeaponPower,
  getBanishImpactPreview,
  maxGuardFor,
  nextFloorCards,
  rerollCost,
  sellPrice,
  validateAction,
  type BossId,
  type ClassId,
  type ConsumableId,
  type GameAction,
  type RelicArchetype,
  type RunState,
  type ServiceId,
} from '../../engine';
import { gameStore as game, useGame } from '../../store/gameStore';
import { BOSS_RELIC_INTERACTIONS, BossInfo, capSign, label, Page, Utilities } from '../common';

function Purchase({ s, action, text }: { s: RunState; action: GameAction; text: string }) {
  const reason = validateAction(s, action);
  return (
    <button
      className="btn"
      title={reason?.toLowerCase().replaceAll('_', ' ')}
      disabled={!!reason}
      onClick={() => game.dispatch(action)}
    >
      {reason === 'OFFER_SOLD'
        ? 'Sold'
        : reason === 'RELIC_SLOTS_FULL'
          ? 'Slots full'
          : reason === 'BANISH_LIMIT' || reason === 'SERVICE_LIMIT'
            ? 'Limit reached'
            : text}
    </button>
  );
}
const CLASS_ARCHETYPE: Record<ClassId, RelicArchetype> = {
  warden: 'chain-smith',
  pugilist: 'brawler',
  apothecary: 'blood-alchemist',
  cutpurse: 'shadow-scoundrel',
  hexblade: 'chain-smith',
  gambler: 'gilded-gambler',
};
function consumableBossHint(bossId: BossId | null, id: ConsumableId): { text: string; loss: boolean } | null {
  if (!bossId) return null;
  if (bossId === 'gaoler' && id === 'smoke-bomb') return { text: '⚠ Blocked by Gaoler', loss: true };
  if (bossId === 'veiled-widow' && id === 'oracles-eye') return { text: '✦ Counters Widow', loss: false };
  if (bossId === 'rust-king' && id === 'reforge-scroll') return { text: '✦ Counters Rust King', loss: false };
  if (bossId === 'hollow-king' && id === 'execution-seal') return { text: '✦ Counters Hollow King', loss: false };
  if (bossId === 'leech-saint' && id === 'healing-salve') return { text: '✦ Counters Leech Saint', loss: false };
  if ((bossId === 'twin-executioners' || bossId === 'mourning-bell') && id === 'stone-skin')
    return { text: '✦ Good vs next boss', loss: false };
  return null;
}
const PAYOUT_LABELS: Record<string, string> = {
  'room-clear': 'Room',
  'health-bonus': 'Health',
  'boss-bounty': 'Boss',
  interest: 'Interest',
  'usurers-purse': 'Purse',
};
const smithFilters = [
  { id: 'all', label: 'All' },
  { id: 'weapon', label: 'Weapons' },
  { id: 'potion', label: 'Potions' },
  { id: 'monster', label: 'Monsters' },
] as const;
function Smith({ s }: { s: RunState }) {
  const shop = s.shop!,
    cards = nextFloorCards(s);
  const [filter, setFilter] = useState<'all' | 'weapon' | 'potion' | 'monster'>('all');
  const filteredCards = filter === 'all' ? cards : cards.filter((c) => c.kind === filter);
  const [identity, choose] = useState(cards.find((c) => c.kind === 'weapon')?.identity ?? cards[0]?.identity ?? '');
  const [service, pick] = useState<ServiceId>('temper');
  if (!cards.length) return null;
  const visibleCards = filteredCards.length ? filteredCards : cards;
  const card = visibleCards.find((c) => c.identity === identity) ?? visibleCards[0];
  const offers = shop.serviceOffers.filter((o) => o.eligibleTargetKind === card.kind);
  const selected = offers.find((o) => o.serviceId === service) ?? offers[0];
  const id = selected.serviceId;
  const impact = id === 'banish' ? getBanishImpactPreview(s, card.identity) : null;
  const action: GameAction = {
    type: 'SHOP_APPLY_SERVICE',
    expectedRevision: s.revision,
    serviceId: id,
    targetIdentity: card.identity,
  };
  const enchanted = Object.entries(s.persistentEnchantments).filter(([k]) => !!CARD_BY_ID[k]);
  const banished = s.banishedIdentities.filter((k) => !!CARD_BY_ID[k]);
  return (
    <section className="panel stack">
      <div className="between">
        <h2>Deck Tempering &amp; Banish</h2>
        <small className="muted">
          Enchantments {shop.enchantmentsBought}/2 visit · Banishes {s.banishCount}/2 run (
          {shop.banishesBought}/1 visit)
        </small>
      </div>
      {(enchanted.length > 0 || banished.length > 0) && (
        <div className="badge-row smith-mods" aria-label="Deck modifications">
          {enchanted.map(([cid, ench]) => (
            <span className="status-badge is-win" key={cid}>
              ✦ {label(CARD_BY_ID[cid])} · {SERVICE_BY_ID[ench].name}
            </span>
          ))}
          {banished.map((cid) => (
            <span className="status-badge is-loss" key={cid}>
              ✕ {label(CARD_BY_ID[cid])} Banished
            </span>
          ))}
        </div>
      )}
      <div className="smith">
        <div className="stack">
          <div className="row smith-filters" role="group" aria-label="Filter deck cards">
            {smithFilters.map((f) => (
              <button
                key={f.id}
                type="button"
                className="btn"
                data-testid={'smith-filter-' + f.id}
                aria-pressed={filter === f.id}
                onClick={() => {
                  setFilter(f.id);
                  const nextList = f.id === 'all' ? cards : cards.filter((c) => c.kind === f.id);
                  if (nextList[0] && !nextList.some((c) => c.identity === identity)) {
                    choose(nextList[0].identity);
                  }
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="smith-chips" role="group" aria-label="Choose a card to temper or banish">
            {visibleCards.map((c) => (
              <button
                key={c.identity}
                type="button"
                className={'smith-chip kind-' + c.kind}
                aria-pressed={c.identity === card.identity}
                onClick={() => choose(c.identity)}
              >
                {label(c)}
                {c.enchantment && <span className="gold" aria-hidden="true">✦</span>}
              </button>
            ))}
          </div>
          <label>
            Next floor deck{' '}
            <select aria-label="Target card" value={card.identity} onChange={(e) => choose(e.target.value)}>
              {visibleCards.map((c) => (
                <option key={c.identity} value={c.identity}>
                  {label(c)} · {c.kind} {c.enchantment ? '· ' + SERVICE_BY_ID[c.enchantment].name : ''}
                </option>
              ))}
            </select>
          </label>
          <div className="row">
            {offers.map((o) => (
              <button
                key={o.id}
                className="btn"
                aria-pressed={o === selected}
                onClick={() => pick(o.serviceId)}
              >
                {SERVICE_BY_ID[o.serviceId].name} · {o.price}g
              </button>
            ))}
          </div>
          <p>{SERVICE_BY_ID[id].description}</p>
          {card.enchantment && (
            <small className="danger">Replaces {SERVICE_BY_ID[card.enchantment].name}</small>
          )}
          {impact && (
            <div className="gold">
              Threat −{impact.threatRemoved} · Cards {impact.currentCards} → {impact.nextCards} · Rooms{' '}
              {impact.currentRooms} → {impact.nextRooms} · Terminal size {impact.currentTerminalSize} →{' '}
              {impact.nextTerminalSize}
              <p>{impact.mourningBellImpact ?? 'No Mourning Bell on this floor.'}</p>
            </div>
          )}
          <Purchase
            s={s}
            action={action}
            text={SERVICE_BY_ID[id].name + ' ' + label(card) + ' · ' + selected.price + 'g'}
          />
        </div>
        <div className="compare">
          <CardFace uid="before" card={card} />→
          {id === 'banish' ? (
            <span>Removed</span>
          ) : (
            <CardFace uid="after" card={{ ...card, enchantment: id }} />
          )}
        </div>
      </div>
    </section>
  );
}
export function MerchantScreen({ s }: { s: RunState }) {
  const shop = s.shop!,
    expectedRevision = s.revision,
    cost = rerollCost(s);
  const { lastEvents } = useGame();
  const [selling, sell] = useState<string | null>(null);
  const lastFloorScore = s.stats.floorScores.at(-1);
  const payoutItems = lastEvents.flatMap((e) => {
    if (e.type !== 'GOLD_CHANGED') return [];
    const tag = PAYOUT_LABELS[e.reason];
    const delta = e.after - e.before;
    return tag && delta > 0 ? [{ key: e.reason + '-' + e.seq, label: tag + ' +' + delta + 'g' }] : [];
  });
  const guardCap = maxGuardFor(s);
  const baseGuard = Math.min(
    guardCap,
    (s.player.keepsakeId === 'iron-buckle' ? 2 : 0) +
      (s.relics.some((r) => r.definitionId === 'crooked-compass') && shop.nextBossId === 'gaoler' ? 3 : 0) +
      (s.relics.some((r) => r.definitionId === 'usurers-purse') && s.player.gold >= 12 ? 2 : 0),
  );
  const fortifyGuard = Math.min(guardCap, baseGuard + 4);
  const ownedArchetypes = (Object.keys(SET_BONUSES_BY_ARCHETYPE) as RelicArchetype[])
    .map((arch) => ({ arch, count: archetypeCount(s, arch) }))
    .filter((x) => x.count > 0);
  return (
    <Page test="merchant-screen">
      <header className="between">
        <h1>Merchant &amp; Campfire</h1>
        <Utilities />
      </header>
      <div className="between shop-bar">
        <div className="shop-vitals" aria-label="Ending floor vitals">
          <span className="gold">{s.isEndless ? 'Endless · Floor ' + s.floor : 'Floor ' + s.floor + ' end'}</span>
          <span className={s.player.hp <= Math.ceil(s.player.maxHp * 0.4) ? 'danger' : ''}>HP {s.player.hp}/{s.player.maxHp}</span>
          <span>Guard {s.player.guard}</span>
          <span>
            {s.player.weapon
              ? 'Weapon ' +
                effectiveWeaponPower(s, s.player.weapon) +
                ' · ' +
                (s.player.weapon.cap === null ? 'Any' : capSign(s) + ' ' + s.player.weapon.cap)
              : 'Unarmed'}
          </span>
          <span>Relics {s.relics.length}/4</span>
          <span>Belt {s.belt.filter(Boolean).length}/2</span>
          <strong className="gold">{s.player.gold} gold</strong>
          <small>Resets on descend</small>
        </div>
        <div className="descend-wrap">
          <button
            className="btn primary"
            data-testid="btn-descend"
            onClick={() => game.dispatch({ type: 'ADVANCE_FLOOR', expectedRevision })}
          >
            Descend to Floor {shop.forNextFloor}
          </button>
          {!shop.campfireChosen && <small className="gold">Free campfire unused</small>}
        </div>
      </div>
      {lastFloorScore !== undefined && (
        <div className="payout-strip panel" data-testid="floor-payout">
          <strong className="gold">
            Floor {s.floor} cleared · +{lastFloorScore} score
          </strong>
          {payoutItems.length > 0 && (
            <span className="badge-row">
              {payoutItems.map((item) => (
                <span className="status-badge is-win" key={item.key}>
                  {item.label}
                </span>
              ))}
            </span>
          )}
        </div>
      )}
      <h2>
        Floor {shop.forNextFloor} · {shop.nextBossId ? 'Boss curse' : 'No curse'}
      </h2>
      {shop.nextBossId && <BossInfo id={shop.nextBossId} run={s} />}
      <div className="between">
        <h2>Relics</h2>
        <Purchase
          s={s}
          action={{ type: 'SHOP_REROLL', expectedRevision }}
          text={
            'Reroll ' +
            shop.rerollCount +
            '/3 · ' +
            (shop.rerollCount === 3 ? 'Limit' : cost ? cost + 'g' : 'FREE')
          }
        />
      </div>
      <div className="offers">
        {shop.relicOffers.map((o) => {
          const d = RELIC_BY_ID[o.definitionId];
          const ownedMatches = s.relics.filter(
            (r) => RELIC_BY_ID[r.definitionId].archetype === d.archetype,
          ).length;
          const classMatch = !!s.player.classId && CLASS_ARCHETYPE[s.player.classId] === d.archetype;
          const bossInteraction = shop.nextBossId ? BOSS_RELIC_INTERACTIONS[shop.nextBossId] : null;
          const bossConflict =
            bossInteraction?.conflicts.includes(d.id) && shop.nextBossId
              ? BOSS_BY_ID[shop.nextBossId].name
              : null;
          const bossCounter =
            bossInteraction?.counters.includes(d.id) && shop.nextBossId
              ? BOSS_BY_ID[shop.nextBossId].name
              : null;
          const nextTier =
            ownedMatches === 1 ? 2 : ownedMatches === 2 ? 3 : null;
          return (
            <article className="panel stack" key={o.id}>
              <RelicIcon relicId={d.id} />
              <small>{d.archetype.replaceAll('-', ' ')}</small>
              <h3>{d.name}</h3>
              {(ownedMatches > 0 || classMatch || bossConflict || bossCounter || nextTier) && (
                <div className="badge-row">
                  {nextTier && (
                    <span className="status-badge is-win">
                      ✦ Activates {nextTier}-set
                    </span>
                  )}
                  {(ownedMatches > 0 || classMatch) && !nextTier && (
                    <span className="status-badge is-win">
                      {ownedMatches > 0 ? '✦ Synergy (' + ownedMatches + ')' : '✦ Class match'}
                    </span>
                  )}
                  {bossCounter && (
                    <span className="status-badge is-win">✦ Helps vs {bossCounter}</span>
                  )}
                  {bossConflict && (
                    <span className="status-badge is-loss">⚠ Weak vs {bossConflict}</span>
                  )}
                </div>
              )}
              <p>
                {d.description} {d.tooltip}
              </p>
              {o.price !== o.basePrice && (
                <b className="gold">
                  <s>{o.basePrice}g</s> · Merchant’s Ring −{o.basePrice - o.price}g
                </b>
              )}
              <Purchase
                s={s}
                action={{ type: 'SHOP_BUY_RELIC', expectedRevision, offerId: o.id }}
                text={'Buy · ' + o.price + 'g'}
              />
            </article>
          );
        })}
      </div>
      <div className="row">
        <b>Owned · {s.relics.length}/4</b>
        {s.relics.map((r) => (
          <div className="row" key={r.id}>
            <button
              className="btn"
              onClick={() => {
                if (selling === r.id) {
                  game.dispatch({ type: 'SHOP_SELL_RELIC', expectedRevision, relicId: r.definitionId });
                  sell(null);
                } else sell(r.id);
              }}
            >
              {selling === r.id ? 'Confirm sale' : 'Sell'} {RELIC_BY_ID[r.definitionId].name} · {sellPrice(r)}
              g
            </button>
            {selling === r.id && (
              <button className="btn" onClick={() => sell(null)}>
                Cancel
              </button>
            )}
          </div>
        ))}
      </div>
      {ownedArchetypes.length > 0 && (
        <div className="badge-row" aria-label="Archetype set progress">
          {ownedArchetypes.map(({ arch, count }) => (
            <span
              key={arch}
              className={'status-badge ' + (count >= 2 ? 'is-win' : 'is-owned')}
              title={SET_BONUSES_BY_ARCHETYPE[arch].map((b) => b.name + ': ' + b.description).join(' | ')}
            >
              {arch.replaceAll('-', ' ')} {count}/3
            </span>
          ))}
        </div>
      )}
      <h2>Consumables</h2>
      <div className="offers">
        {shop.consumableOffers.map((o) => {
          const d = CONSUMABLE_BY_ID[o.definitionId];
          const buy = { type: 'SHOP_BUY_CONSUMABLE', offerId: o.id, expectedRevision } as const;
          const hint = consumableBossHint(shop.nextBossId, d.id);
          return (
            <article key={o.id} className="panel stack">
              <ConsumableIcon consumableId={d.id} />
              <h3>
                {d.name} · {o.price}g
              </h3>
              {hint && (
                <div className="badge-row">
                  <span className={'status-badge ' + (hint.loss ? 'is-loss' : 'is-win')}>
                    {hint.text}
                  </span>
                </div>
              )}
              <p>{d.description}</p>
              {s.belt.every(Boolean) && !o.sold ? (
                ([0, 1] as const).map((i) => (
                  <Purchase
                    key={i}
                    s={s}
                    action={{ ...buy, replaceSlot: i }}
                    text={
                      'Replace ' + (i ? 'E' : 'Q') + ' · ' + CONSUMABLE_BY_ID[s.belt[i]!.definitionId].name
                    }
                  />
                ))
              ) : (
                <Purchase s={s} action={buy} text={'Buy · ' + o.price + 'g'} />
              )}
            </article>
          );
        })}
      </div>
      <Smith s={s} />
      <h2>Campfire · One free preparation</h2>
      <div className="offers">
        {CAMPFIRE_CHOICES.map((c) => (
          <button
            className="panel stack"
            key={c.id}
            data-testid={'campfire-' + c.id}
            aria-pressed={shop.campfireChosen === c.id}
            disabled={!!shop.campfireChosen}
            onClick={() => game.dispatch({ type: 'CHOOSE_CAMPFIRE', expectedRevision, choice: c.id })}
          >
            <h3>
              {c.name} {shop.campfireChosen === c.id ? '✓' : ''}
            </h3>
            {c.description}
            {c.id === 'fortify' && (
              <small className="gold">
                Entry guard: {baseGuard} → {fortifyGuard}/{guardCap}
                {fortifyGuard - baseGuard < 4 ? ' (cap reached)' : ''}
              </small>
            )}
            {c.id === 'scout' && <small>Confirming your order starts the next floor.</small>}
          </button>
        ))}
      </div>
    </Page>
  );
}
