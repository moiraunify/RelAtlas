import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import './settings.css';
import './desktop.css';
import { applyTheme, readTheme } from './themes';

applyTheme(readTheme());
createRoot(document.getElementById('root')!).render(<App />);
