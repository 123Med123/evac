import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  clearAuthMessages,
  endRecovery,
  setNewPassword,
  resetPassword,
  sendMagicLink,
  signInEmail,
  signInGuest,
  signOut,
  signUpEmail,
  upgradeGuest,
  useAuth,
  validEmail,
} from '../auth/auth';
import { useProfile } from '../auth/profile';
import { useOnline } from '../app/network';
import { useModalFocus } from '../ui/useModalFocus';

/**
 * Sign in, create an account, or continue as a guest. Three ways in: email and password, an emailed link,
 * or a guest account. Signed in, it shows the saved progress and offers to sign out.
 * Plain words and big controls throughout (this screen is also used in Easy mode).
 */
type Tab = 'password' | 'link' | 'guest';

const TABS: { id: Tab; label: string }[] = [
  { id: 'password', label: 'Email and password' },
  { id: 'link', label: 'Email link' },
  { id: 'guest', label: 'Guest' },
];

export function Account({ onClose }: { onClose: () => void }) {
  const auth = useAuth();
  const online = useOnline();
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  useModalFocus(panelRef);

  const closeNow = useRef(onClose);
  closeNow.current = onClose;
  useEffect(() => {
    clearAuthMessages();
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.stopPropagation();
        closeNow.current();
      }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);

  return (
    <div className="a11y-backdrop">
      <div className="a11y-panel account-panel" role="dialog" aria-modal="true" aria-label="Your account" ref={panelRef}>
        {auth.recovery ? (
          <NewPassword busy={auth.busy} />
        ) : auth.status === 'off' ? (
          <>
            <h2>Accounts are not set up</h2>
            <p>This copy of the game has no online database connected, so progress is saved on this computer only. Everything else works.</p>
          </>
        ) : auth.status === 'in' && auth.user ? (
          <SignedIn />
        ) : (
          <SignedOut online={online} />
        )}
        {auth.error && (
          <p className="start-error" role="alert">
            {auth.error}
          </p>
        )}
        {auth.message && (
          <p className="account-note" role="status">
            {auth.message}
          </p>
        )}
        <button ref={closeRef} type="button" className="easy-primary" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}

function NewPassword({ busy }: { busy: boolean }) {
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [problem, setProblem] = useState('');
  return (
    <form
      className="account-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (password.length < 8) return setProblem('Your password needs at least 8 characters.');
        if (password !== again) return setProblem('The two passwords are not the same.');
        setProblem('');
        void setNewPassword(password);
      }}
    >
      <h2>Choose a new password</h2>
      <p>Type the new password twice, then press Save.</p>
      <label>
        New password
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
      </label>
      <label>
        New password again
        <input type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" />
      </label>
      {problem && (
        <p className="start-error" role="alert">
          {problem}
        </p>
      )}
      <div className="account-actions">
        <button type="submit" className="easy-primary" disabled={busy}>
          {busy ? 'Please wait…' : 'Save new password'}
        </button>
        <button type="button" onClick={endRecovery}>
          Not now
        </button>
      </div>
    </form>
  );
}

function SignedOut({ online }: { online: boolean }) {
  const auth = useAuth();
  const [tab, setTab] = useState<Tab>('password');
  return (
    <>
      <h2>Save your progress</h2>
      <p>Sign in to keep your coins, shop items and best scores on any computer. You can also keep playing without an account.</p>
      {!online && <p className="offline-banner">You are offline. Signing in needs the internet; the game itself still works.</p>}
      <div className="scores-tabs account-tabs" role="tablist" aria-label="How to sign in">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'password' && <PasswordForm busy={auth.busy} />}
      {tab === 'link' && <LinkForm busy={auth.busy} />}
      {tab === 'guest' && (
        <div className="account-social">
          <button type="button" disabled={auth.busy} onClick={() => void signInGuest()}>
            Continue as a guest
          </button>
          <small>No email needed. Your progress is saved to this browser. You can add an email later to keep it for good.</small>
        </div>
      )}
    </>
  );
}

function PasswordForm({ busy }: { busy: boolean }) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!validEmail(email)) return setProblem('Please type a valid email address.');
    if (password.length < 8) return setProblem('Your password needs at least 8 characters.');
    setProblem('');
    if (creating) void signUpEmail(email, password, name || email.split('@')[0]!);
    else void signInEmail(email, password);
  };

  return (
    <form className="account-form" onSubmit={submit} noValidate>
      {creating && (
        <label>
          Your name
          <input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </label>
      )}
      <label>
        Email address
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" />
      </label>
      <label>
        Password
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={creating ? 'new-password' : 'current-password'} />
      </label>
      {problem && (
        <p className="start-error" role="alert">
          {problem}
        </p>
      )}
      <div className="account-actions">
        <button type="submit" className="easy-primary" disabled={busy}>
          {busy ? 'Please wait…' : creating ? 'Create my account' : 'Sign in'}
        </button>
        <button type="button" onClick={() => setCreating((v) => !v)}>
          {creating ? 'I already have an account' : 'Create a new account'}
        </button>
        {!creating && (
          <button
            type="button"
            onClick={() => {
              if (validEmail(email)) void resetPassword(email);
              else setProblem('Type your email address first, then press this again.');
            }}
          >
            I forgot my password
          </button>
        )}
      </div>
    </form>
  );
}

function LinkForm({ busy }: { busy: boolean }) {
  const [email, setEmail] = useState('');
  const [problem, setProblem] = useState('');
  return (
    <form
      className="account-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!validEmail(email)) return setProblem('Please type a valid email address.');
        setProblem('');
        void sendMagicLink(email);
      }}
    >
      <p>No password to remember: we email you a link, and opening it signs you in.</p>
      <label>
        Email address
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" />
      </label>
      {problem && (
        <p className="start-error" role="alert">
          {problem}
        </p>
      )}
      <div className="account-actions">
        <button type="submit" className="easy-primary" disabled={busy}>
          {busy ? 'Please wait…' : 'Email me a link'}
        </button>
      </div>
    </form>
  );
}

function SignedIn() {
  const auth = useAuth();
  const { profile, status } = useProfile();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState('');
  const user = auth.user!;
  const via = user.guest ? 'a guest account' : 'email';

  return (
    <>
      <h2>Hello, {user.name}</h2>
      <p>
        Signed in with {via}
        {user.email ? ` (${user.email})` : ''}.
      </p>
      <dl className="account-stats" aria-label="Your saved progress">
        <div>
          <dt>Coins</dt>
          <dd>{(profile?.wallet?.coins ?? 0).toLocaleString()}</dd>
        </div>
        <div>
          <dt>Best score, Easy mode</dt>
          <dd>{(profile?.bestEasy ?? 0).toLocaleString()}</dd>
        </div>
        <div>
          <dt>Best score, Standard mode</dt>
          <dd>{(profile?.bestStandard ?? 0).toLocaleString()}</dd>
        </div>
        <div>
          <dt>Drives completed</dt>
          <dd>{profile?.runs ?? 0}</dd>
        </div>
      </dl>
      <p className="account-note" role="status">
        {status === 'syncing' ? 'Saving your progress…' : status === 'saved' ? 'Your progress is saved online.' : status === 'error' ? 'Could not reach the online save. It is kept on this computer and will save next time.' : ''}
      </p>

      {user.guest && (
        <form
          className="account-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!validEmail(email)) return setProblem('Please type a valid email address.');
            if (password.length < 8) return setProblem('Your password needs at least 8 characters.');
            setProblem('');
            void upgradeGuest(email, password);
          }}
        >
          <h3>Keep this progress for good</h3>
          <label>
            Email address
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" />
          </label>
          <label>
            Choose a password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          </label>
          {problem && (
            <p className="start-error" role="alert">
              {problem}
            </p>
          )}
          <div className="account-actions">
            <button type="submit" disabled={auth.busy}>
              Add my email
            </button>
          </div>
        </form>
      )}

      <div className="account-actions">
        <button type="button" onClick={() => void signOut()}>
          Sign out
        </button>
      </div>
    </>
  );
}
