import { createRoot } from 'react-dom/client';
import { LangProvider } from './i18n';
import { Forge } from './Forge';
import './appStyles';

createRoot(document.getElementById('root')!).render(<LangProvider><Forge/></LangProvider>);
