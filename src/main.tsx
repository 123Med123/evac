import '@fontsource-variable/space-grotesk';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import './a11y/easy.css';
import { initI18n } from './a11y/i18n';
import { registerOfflineCache } from './app/offlineCache';
import { initAuth } from './auth/auth';
import { installScoreRepository } from './game/supabaseScores';

const root = document.getElementById('root');
if (!root) throw new Error('#root missing');
installScoreRepository(); // uses Supabase when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set
initI18n(); // Easy mode language (English is built in)
void initAuth();
registerOfflineCache(); // the hosted site also opens offline after the first visit // restores a saved sign-in (does nothing without those settings)
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
