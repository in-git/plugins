import { useEffect } from 'react';
import { MotionConfig } from 'motion/react';
import {
  BrowserRouter,
  HashRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthModal } from './components/auth/AuthModal';
import { Navbar } from './components/layout/Navbar';
import { AuthProvider, useAuth } from './context/AuthContext';
import { HomeSectionProvider } from './context/HomeSectionContext';
import { PromptProvider } from './context/PromptContext';
import { CreatePromptPage } from './pages/CreatePromptPage';
import { HomePage } from './pages/HomePage';
import { MyPromptsPage } from './pages/MyPromptsPage';
import { SectionPage } from './pages/SectionPage';

// http(s) 部署用 history 模式；file:// 与扩展页面等环境 history API 受限，自动回退 hash
const isHistory = window.location.protocol === 'http:' || window.location.protocol === 'https:';
const Router = isHistory ? BrowserRouter : HashRouter;
// 路由基址与构建产物的资源前缀保持一致（dev 为 /，前端静态包为 /prompt-note/），
// 不能按当前访问目录推断，否则 /section/:id 这类多级路径会被误判成基址。
const basename = isHistory
  ? import.meta.env.BASE_URL.replace(/\/$/, '') || '/'
  : undefined;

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
        <AuthProvider>
          <HomeSectionProvider>
            <PromptProvider>
              <div className="min-h-screen flex flex-col bg-[#F5F5F7] text-[#1D1D1F]">
                <Navbar />

                <div className="flex-1">
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/section/:sectionId" element={<SectionPage />} />
                    <Route path="/myprompts" element={<MyPromptsPage />} />
                    <Route path="/myprompts/favorites" element={<MyPromptsPage />} />
                    <Route path="/myprompts/created" element={<MyPromptsPage />} />
                    <Route path="/create" element={<CreateRoute />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </div>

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
          </HomeSectionProvider>
        </AuthProvider>
      </Router>
    </MotionConfig>
  );
}
