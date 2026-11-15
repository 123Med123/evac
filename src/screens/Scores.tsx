import { useCallback, useEffect, useRef, useState } from 'react';
import { useModalFocus } from '../ui/useModalFocus';
import { MAX_NAME, getScoreRepository, type PlayMode, type ScoreEntry } from '../game/highScores';

/**
 * The high-score table: best scores per mode, with rename and delete. It only uses the ScoreRepository
 * interface, so it works the same on local storage or any other store plugged in behind it.
 */
type Tab = PlayMode | 'mine';

export function Scores({ initialMode, userId, onClose }: { initialMode: PlayMode; userId?: string; onClose: () => void }) {
  const [mode, setMode] = useState<Tab>(initialMode);
  const [rows, setRows] = useState<ScoreEntry[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      setRows(await getScoreRepository().list(mode === 'mine' ? { userId, limit: 50 } : { mode, limit: 20 }));
      setError('');
    } catch {
      setError('Could not load the scores right now.');
    }
  }, [mode, userId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const panelRef = useRef<HTMLDivElement>(null);
  useModalFocus(panelRef);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onClose();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);

  const saveName = async (id: string) => {
    try {
      await getScoreRepository().update(id, { name: draft });
      setEditing(null);
      await refresh();
    } catch {
      setError('Could not change that name.');
    }
  };
  const remove = async (id: string) => {
    try {
      await getScoreRepository().remove(id);
      setConfirm(null);
      await refresh();
    } catch {
      setError('Could not delete that score.');
    }
  };

  return (
    <div className="a11y-backdrop">
      <div className="scores-panel" role="dialog" aria-modal="true" aria-label="High scores" ref={panelRef}>
        <header>
          <h2>High scores</h2>
          <div className="scores-tabs" role="tablist">
            {([...(['easy', 'standard'] as const), ...(userId ? (['mine'] as const) : [])] as Tab[]).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)}>
                {m === 'easy' ? 'Easy mode' : m === 'standard' ? 'Standard mode' : 'My scores'}
              </button>
            ))}
          </div>
        </header>

        {rows.length === 0 ? (
          <div className="scores-empty">
            <img src={`${import.meta.env.BASE_URL}art/empty-leaderboard.svg`} alt="" width={200} height={150} />
            <p>No scores yet. Finish a drive and save yours.</p>
          </div>
        ) : (
          <ol className="scores-list">
            {rows.map((r, i) => (
              <li key={r.id}>
                <span className="scores-rank">{i + 1}</span>
                <span className="scores-main">
                  {editing === r.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void saveName(r.id);
                      }}
                    >
                      <input value={draft} maxLength={MAX_NAME} onChange={(e) => setDraft(e.target.value)} aria-label="Player name" autoFocus />
                      <button type="submit">Save</button>
                      <button type="button" onClick={() => setEditing(null)}>
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <>
                      <strong>{r.name}</strong>
                      <small>
                        {r.town} · {r.rescues} rescued · {new Date(r.createdAt).toLocaleDateString()}
                      </small>
                    </>
                  )}
                </span>
                <span className="scores-score">{r.score.toLocaleString()}</span>
                {editing !== r.id && (
                  <span className="scores-actions">
                    {confirm === r.id ? (
                      <>
                        <button type="button" className="scores-danger" onClick={() => void remove(r.id)}>
                          Yes, delete
                        </button>
                        <button type="button" onClick={() => setConfirm(null)}>
                          Keep
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(r.id);
                            setDraft(r.name);
                          }}
                          aria-label={`Change the name on the score by ${r.name}`}
                        >
                          Rename
                        </button>
                        <button type="button" onClick={() => setConfirm(r.id)} aria-label={`Delete the score by ${r.name}`}>
                          Delete
                        </button>
                      </>
                    )}
                  </span>
                )}
              </li>
            ))}
          </ol>
        )}
        {error && (
          <p className="start-error" role="alert">
            {error}
          </p>
        )}
        <button type="button" className="easy-primary" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
