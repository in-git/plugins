import { MotionConfig } from 'motion/react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { Navbar } from './components/layout/Navbar';
import { PromptProvider } from './context/PromptContext';
import { CreatePromptPage } from './pages/CreatePromptPage';
import { HomePage } from './pages/HomePage';
import { MyPromptsPage } from './pages/MyPromptsPage';

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <PromptProvider>
        <div className="min-h-screen flex flex-col bg-[#F5F5F7] text-[#1D1D1F]">
          <Navbar />

          <div className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/myprompts" element={<MyPromptsPage />} />
              <Route path="/myprompts/favorites" element={<MyPromptsPage />} />
              <Route path="/myprompts/created" element={<MyPromptsPage />} />
              <Route path="/create" element={<CreatePromptPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>

          <footer className="py-8 text-center text-[12px] text-[#86868B] border-t border-black/[0.04] mt-12">
            Prompt Note — AI Prompt Tool
          </footer>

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
      </BrowserRouter>
    </MotionConfig>
  );
}
