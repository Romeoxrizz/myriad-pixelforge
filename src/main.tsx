import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/base.css';
import './styles/landing.css';
import './styles/editor.css';

const container = document.getElementById('root');
if (!container) throw new Error('Root element #root was not found.');

createRoot(container).render(<App />);
