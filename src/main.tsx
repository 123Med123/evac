import '@fontsource-variable/space-grotesk';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import './a11y/easy.css';
import { installScoreRepository } from './game/supabaseScores';

const root = document.getElementById('root');
if (!root) throw new Error('#root missing');
installScoreRepository(); // uses Supabase when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
