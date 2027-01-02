import '@mantine/core/styles.css';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './app.css';
import { applyLanguage } from './i18n/index.ts';
import { useStore } from './state/store.ts';

// Before the first picture, so that English texts do not flash up.
applyLanguage(useStore.getState().language);

createRoot(document.getElementById('root')!).render(<App />);
