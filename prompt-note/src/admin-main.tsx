import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import AdminApp from './AdminApp';
import './index.css';
import { configureApiBase } from './utils/apiBase';

configureApiBase();

// 后台是独立页面，不需要真实 URL 路由；
// 但复用的创作页依赖 useNavigate/Link，因此提供内存路由上下文。
createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <AdminApp />
  </MemoryRouter>
);
