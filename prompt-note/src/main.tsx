import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { configureApiBase } from './utils/apiBase';

configureApiBase();

createRoot(document.getElementById('root')!).render(<App />);
