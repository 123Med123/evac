import { useEffect, useState } from 'react';
import type { BagItem, BagResult } from '../contracts';
import { EASY_TEXT } from '../a11y/easyText';
import { say } from '../a11y/voice';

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
  const [packed, setPacked] = useState<Set<string>>(new Set());
  useEffect(() => {
    say(`${EASY_TEXT.bagTitle}. ${EASY_TEXT.bagIntro}`);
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
        <h1>{EASY_TEXT.bagTitle}</h1>
        <p className="easy-lead">{EASY_TEXT.bagIntro}</p>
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
                  <strong>{it.label}</strong>
                  <span>{it.why}</span>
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
          {EASY_TEXT.bagReady}
        </button>
      </footer>
    </main>
  );
}
