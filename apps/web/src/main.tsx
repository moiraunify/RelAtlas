import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import './desktop.css';
import './settings.css';
import { initializeAppearance } from './useTheme';

initializeAppearance();
createRoot(document.getElementById('root')!).render(<App />);
