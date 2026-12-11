import { useEffect } from 'react';
import { MotionConfig } from 'motion/react';
import {
  BrowserRouter,
  HashRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthModal } from './components/auth/AuthModal';
import { Navbar } from './components/layout/Navbar';
import { SplashTransition } from './components/layout/SplashTransition';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PromptProvider } from './context/PromptContext';
import { CreatePromptPage } from './pages/CreatePromptPage';
import { HomePage } from './pages/HomePage';
import { MyPromptsPage } from './pages/MyPromptsPage';

// http(s) 部署用 history 模式；file:// 与扩展页面等环境 history API 受限，自动回退 hash
const isHistory = window.location.protocol === 'http:' || window.location.protocol === 'https:';
const Router = isHistory ? BrowserRouter : HashRouter;
// 支持部署在子目录（如 /prompt-note/），按当前访问目录推断路由基址
const basename = isHistory
  ? new URL('.', window.location.href).pathname.replace(/\/$/, '') || '/'
  : undefined;

function Footer() {
  const location = useLocation();
  if (location.pathname.endsWith('/create')) return null;
  return (
    <footer className="py-8 text-center text-[12px] text-[#86868B] border-t border-black/[0.04] mt-12">
      文龙AI提示词便签 — AI 提示词工具
    </footer>
  );
}

function CreateRoute() {
  const { user, ready, requireAuth } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      requireAuth('/myprompts');
      navigate('/myprompts', { replace: true });
    }
  }, [ready, user, requireAuth, navigate]);

  if (!ready || !user) return null;
  return <CreatePromptPage />;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <Router basename={basename}>
        <SplashTransition />
        <AuthProvider>
          <PromptProvider>
            <div className="min-h-screen flex flex-col bg-[#F5F5F7] text-[#1D1D1F]">
              <Navbar />

              <div className="flex-1">
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/myprompts" element={<MyPromptsPage />} />
                  <Route path="/myprompts/favorites" element={<MyPromptsPage />} />
                  <Route path="/myprompts/created" element={<MyPromptsPage />} />
                  <Route path="/create" element={<CreateRoute />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </div>

              <Footer />

              <AuthModal />
              <Toaster
                position="bottom-center"
                toastOptions={{
                  style: {
                    borderRadius: '9999px',
                    background: 'rgba(29, 29, 31, 0.92)',
                    color: '#FFFFFF',
                    backdropFilter: 'blur(16px)',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    fontSize: '13px',
                    padding: '10px 18px',
                    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.16)',
                  },
                }}
              />
            </div>
          </PromptProvider>
        </AuthProvider>
      </Router>
    </MotionConfig>
  );
}
