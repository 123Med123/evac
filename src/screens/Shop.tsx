import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import type { ShopCategory, ShopProps } from '../contracts';
import './shop.css';

const TABS: { id: ShopCategory; label: string }[] = [
  { id: 'upgrade', label: 'Upgrades' },
  { id: 'consumable', label: 'Supplies' },
  { id: 'skin', label: 'Skins' },
];

function useDisplayedCoins(coins: number): number {
  const [displayed, setDisplayed] = useState(coins);
  const current = useRef(coins);

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const from = current.current;
    if (from === coins) return;

    let frame = 0;
    const start = performance.now();
    function update(now: number): void {
      const progress = motion.matches ? 1 : Math.min(1, (now - start) / 360);
      current.current = Math.round(from + (coins - from) * (1 - (1 - progress) ** 3));
      setDisplayed(current.current);
      if (progress < 1) frame = window.requestAnimationFrame(update);
    }
    if (motion.matches) update(start);
    else frame = window.requestAnimationFrame(update);
    return () => window.cancelAnimationFrame(frame);
  }, [coins]);

  return displayed;
}

export function Shop({ items, wallet, onBuy, onSell, onEquip, onClose }: ShopProps): JSX.Element {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const focusFrame = useRef<number | undefined>(undefined);
  const [category, setCategory] = useState<ShopCategory>('upgrade');
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState({ itemId: '', revision: 0 });
  const displayedCoins = useDisplayedCoins(wallet.coins);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const opener = document.activeElement;
    element.showModal();
    closeButton.current?.focus();
    return () => {
      if (focusFrame.current !== undefined) window.cancelAnimationFrame(focusFrame.current);
      element.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  function activateTab(next: ShopCategory): void {
    setCategory(next);
    setError(null);
  }

  function navigateTabs(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
    let nextIndex: number;
    switch (event.key) {
      case 'ArrowLeft': nextIndex = (index + TABS.length - 1) % TABS.length; break;
      case 'ArrowRight': nextIndex = (index + 1) % TABS.length; break;
      case 'Home': nextIndex = 0; break;
      case 'End': nextIndex = TABS.length - 1; break;
      default: return;
    }
    const tab = TABS[nextIndex];
    if (!tab) return;
    event.preventDefault();
    activateTab(tab.id);
    document.getElementById(`${id}-tab-${tab.id}`)?.focus();
  }

  function trapFocus(event: KeyboardEvent<HTMLDialogElement>): void {
    if (event.key !== 'Tab') return;
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[data-shop-focus]:not([disabled]):not([tabindex="-1"])'))
      .filter(element => element.getClientRects().length > 0);
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (!first || !last) return;
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !buttons.includes(active as HTMLElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function transact(event: MouseEvent<HTMLButtonElement>, itemId: string, action: (id: string) => string | null): void {
    const button = event.currentTarget;
    const card = button.closest<HTMLElement>('[data-shop-card]');
    const message = action(itemId);
    setError(message);
    if (message !== null) return;
    setFeedback(previous => ({ itemId, revision: previous.revision + 1 }));

    // A buy, sell, or equip can remove or disable the focused control.
    if (focusFrame.current !== undefined) window.cancelAnimationFrame(focusFrame.current);
    focusFrame.current = window.requestAnimationFrame(() => {
      if (!card?.isConnected || (button.isConnected && !button.disabled)) return;
      const active = document.activeElement;
      if (active !== button && active !== document.body && active !== dialog.current && dialog.current?.contains(active)) return;
      card.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus();
      if (document.activeElement === button || !dialog.current?.contains(document.activeElement)) {
        document.getElementById(`${id}-tab-${category}`)?.focus();
      }
    });
  }

  return (
    <dialog ref={dialog} className="shop-overlay" aria-labelledby={`${id}-title`} aria-modal="true" role="dialog"
      onCancel={event => { event.preventDefault(); onClose(); }} onKeyDown={trapFocus}>
      <div className="shop-window">
        <header className="shop-header">
          <h1 className="shop-title" id={`${id}-title`}>Shop</h1>
          <dl className="shop-wallet">
            <div className="shop-balance">
              <dt>Coin balance</dt>
              <dd><span aria-hidden="true">🪙 {displayedCoins.toLocaleString()}</span><span className="shop-sr" role="status">{wallet.coins.toLocaleString()} coins</span></dd>
            </div>
            <div className="shop-best"><dt>Best score</dt><dd>{wallet.bestScore.toLocaleString()}</dd></div>
          </dl>
          <button ref={closeButton} type="button" className="shop-close" aria-label="Close shop" data-shop-focus onClick={onClose}>×</button>
        </header>

        <div className="shop-tabs" role="tablist" aria-label="Shop categories">
          {TABS.map((tab, index) => (
            <button key={tab.id} id={`${id}-tab-${tab.id}`} type="button" className="shop-tab" role="tab"
              aria-controls={`${id}-panel-${tab.id}`} aria-selected={tab.id === category}
              tabIndex={tab.id === category ? 0 : -1} data-shop-focus
              onClick={() => activateTab(tab.id)} onKeyDown={event => navigateTabs(event, index)}>
              {tab.label}
            </button>
          ))}
        </div>

        <div className="shop-feedback" role="alert">{error}</div>

        {TABS.map(tab => (
          <section key={tab.id} className="shop-panel" role="tabpanel" id={`${id}-panel-${tab.id}`}
            aria-labelledby={`${id}-tab-${tab.id}`} hidden={tab.id !== category} tabIndex={0} data-shop-focus>
            {tab.id === category && (
              <ul className="shop-grid">
                {items.filter(item => item.category === category).map(item => {
                  const owned = wallet.owned[item.id] ?? 0;
                  const atLimit = owned >= item.maxOwned;
                  const canAfford = wallet.coins >= item.price;
                  const equipped = category === 'skin' && wallet.equippedSkin === item.id;
                  const label = atLimit ? 'Fully owned' : canAfford ? 'Buy' : 'Need more coins';

                  return (
                    <li className="shop-card" key={item.id} data-shop-card>
                      {feedback.itemId === item.id && <span key={feedback.revision} aria-hidden="true" className="shop-transaction-flash" />}
                      <div className="shop-preview">
                        <span aria-hidden="true" className="shop-emoji">{item.emoji}</span>
                        {category === 'skin' && item.color && <span aria-hidden="true" className="shop-swatch" style={{ backgroundColor: item.color }} />}
                      </div>
                      <div className="shop-item-head">
                        <h2 className="shop-item-name">{item.name}</h2>
                        <span className="shop-price">{item.price === 0 ? 'Free' : <><span aria-hidden="true">🪙 </span>{item.price.toLocaleString()} coins</>}</span>
                      </div>
                      <p className="shop-description">{item.description}</p>
                      <div className="shop-badges">
                        {owned > 0 && <span className="shop-badge">{category === 'consumable' ? `Owned ×${owned}` : 'Owned'}</span>}
                        {equipped && <span className="shop-badge shop-badge-equipped">Equipped</span>}
                      </div>
                      <div className="shop-actions">
                        <button type="button" className="shop-action shop-buy" data-shop-focus disabled={atLimit || !canAfford}
                          aria-label={`${label}: ${item.name}`} onClick={event => transact(event, item.id, onBuy)}>{label}</button>
                        {owned > 0 && !(category === 'skin' && item.price === 0) && (
                          <button type="button" className="shop-action" data-shop-focus
                            aria-label={`Sell ${item.name} for ${Math.floor(item.price / 2)} coins`}
                            onClick={event => transact(event, item.id, onSell)}>Sell · +{Math.floor(item.price / 2)}</button>
                        )}
                        {category === 'skin' && owned > 0 && !equipped && (
                          <button type="button" className="shop-action" data-shop-focus aria-label={`Equip ${item.name}`}
                            onClick={event => transact(event, item.id, onEquip)}>Equip</button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}
        {!items.some(item => item.category === category) && <p className="shop-empty">This category is empty.</p>}
      </div>
    </dialog>
  );
}
