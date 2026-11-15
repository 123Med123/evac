import { useEffect, useRef, useState } from 'react';
import { useT } from '../a11y/i18n';
import { useModalFocus } from '../ui/useModalFocus';

/**
 * A step-by-step "How to play" guide with one picture and one short sentence per step. Works with the
 * keyboard (arrow keys move between steps, Escape closes) and with a screen reader (the step counter is announced).
 */
const STEPS: { art: string; text: string; alt: string }[] = [
  { art: 'how-to-01-easy-mode', text: 'Choose Easy mode for bigger text and simpler controls.', alt: 'A button for Easy mode' },
  { art: 'how-to-02-choose-town', text: 'Type a place or choose a town from the list.', alt: 'A list of towns' },
  { art: 'how-to-03-pack-bag', text: 'Pick what to pack. Take as much time as you need.', alt: 'A bag with items' },
  { art: 'how-to-04-follow-road', text: 'Let the car steer along the road.', alt: 'A car on a road' },
  { art: 'how-to-05-hold-go', text: 'Hold Go or the Up arrow to move. Let go to slow down.', alt: 'A green Go button' },
  { art: 'how-to-06-follow-arrow', text: 'Follow the big arrow. It shows you where to go.', alt: 'A large arrow' },
  { art: 'how-to-07-give-a-ride', text: 'Stop near the person to give them a ride.', alt: 'A person waiting beside a car' },
  { art: 'how-to-08-reach-shelter', text: 'Follow the shelter sign to reach safety in the game.', alt: 'A shelter sign' },
];

export function HowTo({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [i, setI] = useState(0);
  const nextRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  useModalFocus(panelRef);
  const closeNow = useRef(onClose);
  closeNow.current = onClose;
  const last = i === STEPS.length - 1;
  const step = STEPS[i]!;

  useEffect(() => {
    nextRef.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.stopPropagation();
        closeNow.current();
      } else if (e.code === 'ArrowRight') setI((v) => Math.min(STEPS.length - 1, v + 1));
      else if (e.code === 'ArrowLeft') setI((v) => Math.max(0, v - 1));
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);

  return (
    <div className="a11y-backdrop">
      <div className="a11y-panel howto-panel" role="dialog" aria-modal="true" aria-label="How to play" ref={panelRef}>
        <h2>{t('howto.title')}</h2>
        <p className="howto-count" aria-live="polite">
          {t('howto.progress', { n: i + 1 })}
        </p>
        <img className="howto-art" src={`${import.meta.env.BASE_URL}art/${step.art}.svg`} alt={step.alt} width={800} height={500} />
        <p className="howto-text">{t(`howto.step${i + 1}`)}</p>
        <div className="account-actions">
          <button type="button" onClick={() => setI((v) => Math.max(0, v - 1))} disabled={i === 0}>
            {t('howto.back')}
          </button>
          {last ? (
            <button ref={nextRef} type="button" className="easy-primary" onClick={onClose}>
              {t('howto.start')}
            </button>
          ) : (
            <button ref={nextRef} type="button" className="easy-primary" onClick={() => setI((v) => v + 1)}>
              {t('howto.next')}
            </button>
          )}
          {!last && (
            <button type="button" onClick={onClose}>
              {t('howto.skip')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
