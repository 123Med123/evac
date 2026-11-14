import { useEffect, useState } from 'react';
import type { BagItem, BagResult } from '../contracts';
import { useT } from '../a11y/i18n';
import { speakKey } from '../a11y/voice';

/**
 * Easy mode go-bag: the same items as the standard bag, but with no timer. Big tick cards, plain words.
 * What you tick still costs departure time (so a console or photo albums still matter), but nobody is rushed here.
 */
interface Props {
  items: BagItem[];
  placeName: string;
  onDone: (r: BagResult) => void;
}

export function EasyBag({ items, placeName, onDone }: Props) {
  const t = useT();
  const tx = (key: string, fallback: string) => {
    const v = t(key);
    return v === key ? fallback : v;
  };
  const [packed, setPacked] = useState<Set<string>>(new Set());
  useEffect(() => {
    speakKey('pack_now', 'bag.intro');
  }, []);

  const toggle = (id: string) =>
    setPacked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const essentials = items.filter((i) => i.essential);
  const got = essentials.filter((i) => packed.has(i.id)).length;

  return (
    <main className="easy-bag" aria-label="Pack your go-bag">
      <header>
        <p className="easy-kicker">{placeName}</p>
        <h1>{t('bag.title')}</h1>
        <p className="easy-lead">
          {t('bag.intro')} {t('bag.noTimer')}
        </p>
      </header>
      <ul className="easy-bag-list">
        {items.map((it) => {
          const on = packed.has(it.id);
          return (
            <li key={it.id}>
              <button type="button" className="easy-bag-item" aria-pressed={on} onClick={() => toggle(it.id)}>
                <span className="easy-bag-emoji" aria-hidden>
                  {it.emoji}
                </span>
                <span className="easy-bag-text">
                  <strong>{tx(`bag.item.${it.id}.name`, it.label)}</strong>
                  <span>{tx(`bag.item.${it.id}.why`, it.why)}</span>
                </span>
                <span className="easy-bag-tick" aria-hidden>
                  {on ? '✓' : ''}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <footer className="easy-bag-foot">
        <p aria-live="polite">
          You have ticked <strong>{got}</strong> of the <strong>{essentials.length}</strong> most useful things.
        </p>
        <button
          type="button"
          className="easy-primary"
          onClick={() => onDone({ packedIds: [...packed], delaySeconds: items.filter((i) => packed.has(i.id)).reduce((s, i) => s + i.seconds, 0) })}
        >
          {t('bag.done')}
        </button>
      </footer>
    </main>
  );
}
