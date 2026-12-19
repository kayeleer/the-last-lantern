import { useState } from 'react';
import { CardBack, ClassGlyph, Lantern, TableTrimOverlay } from '../../art';
import { audioEngine } from '../../audio';
import { COSMETICS } from '../../content';
import type { ClassId, CosmeticCardBackId, CosmeticLanternFrameId, CosmeticTableTrimId } from '../../engine';
import { loadoutKeys, metaStore, useMeta } from '../../store/metaStore';
import { useSettings } from '../../store/settingsStore';

type Item = (typeof COSMETICS)[number];
function Art({ item: c }: { item: Item }) {
  switch (c.kind) {
    case 'card-back':
      return <CardBack backId={c.id as CosmeticCardBackId} />;
    case 'lantern-frame':
      return <Lantern frameId={c.id as CosmeticLanternFrameId} hp={20} />;
    case 'table-trim':
      return <TableTrimOverlay trimId={c.id as CosmeticTableTrimId} />;
    case 'mastery-badge':
      return <ClassGlyph classId={c.id as ClassId} />;
  }
}
export function CosmeticsModal() {
  const { profile: p } = useMeta();
  const { cosmetics } = useSettings();
  const [kind, change] = useState<Item['kind']>('card-back');
  return (
    <div className="stack">
      <div className="between">
        <h3 className="gold">{p.embers} Embers</h3>
        <small>
          Owned {p.unlockedCosmetics.length}/{COSMETICS.length}
        </small>
      </div>
      <div className="row">
        {(['card-back', 'lantern-frame', 'table-trim', 'mastery-badge'] as const).map((k, i) => (
          <button key={k} className="btn" aria-pressed={kind === k} onClick={() => change(k)}>
            {['Card Backs', 'Lantern Frames', 'Table Trims', 'Mastery Badges'][i]}
          </button>
        ))}
      </div>
      <div className="catalog">
        {COSMETICS.filter((c) => c.kind === kind).map((c) => {
          const owned = p.unlockedCosmetics.includes(c.id),
            equipped = cosmetics[loadoutKeys[c.kind]] === c.id;
          const actionLabel = owned
            ? equipped
              ? 'Unequip'
              : 'Equip'
            : c.cost
              ? 'Buy · ' + c.cost + ' Embers'
              : 'Win as ' + c.name;
          return (
            <article className="panel stack" key={c.id}>
              <div className="sample" aria-hidden="true">
                <Art item={c} />
              </div>
              <div className="between">
                <b>{c.name}</b>
                {owned && (
                  <span className={'status-badge ' + (equipped ? 'is-win' : 'is-owned')}>
                    {equipped ? 'Equipped' : 'Owned'}
                  </span>
                )}
              </div>
              <button
                className="btn"
                aria-label={actionLabel + ' ' + c.name}
                disabled={!owned && (!c.cost || c.cost > p.embers)}
                onClick={() => {
                  if (owned) {
                    metaStore.equipCosmetic(c.id);
                    if (!equipped) {
                      void audioEngine.unlock().then((ok) => {
                        if (ok) audioEngine.sfx.playCardFlip();
                      });
                    }
                  } else if (metaStore.buyCosmetic(c.id)) {
                    void audioEngine.unlock().then((ok) => {
                      if (ok) audioEngine.sfx.playShopBuy();
                    });
                  }
                }}
              >
                {actionLabel}
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
