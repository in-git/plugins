import React, { useCallback, useEffect, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { ArrowLeft, KeyRound, LogOut } from 'lucide-react';
import { Toaster } from 'sonner';
import { AuthModal } from './components/auth/AuthModal';
import { StatsDashboard } from './components/admin/StatsDashboard';
import { AuthProvider } from './context/AuthContext';
import { HomeSectionProvider } from './context/HomeSectionContext';
import { PromptProvider } from './context/PromptContext';
import { AdminPage } from './pages/AdminPage';

interface AdminStatus {
  authenticated: boolean;
}

async function parseJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  const where = `请求地址：${res.url}`;
  let data: (T & { error?: string }) | null = null;
  try {
    data = text ? (JSON.parse(text) as T & { error?: string }) : null;
  } catch {
    throw new Error(`服务返回了非预期内容（HTTP ${res.status}），${where}：${text.slice(0, 120)}`);
  }
  if (!res.ok) throw new Error(`${data?.error || `请求失败（HTTP ${res.status}）`}；${where}`);
  if (!data) throw new Error(`服务返回空响应（HTTP ${res.status}），${where}`);
  return data;
}

export default function AdminApp() {
  // 会话 token 只放在内存里，刷新页面即失效
  const [token, setToken] = useState<string | null>(null);
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [view, setView] = useState<'manage' | 'stats'>('manage');

  const checkStatus = useCallback((currentToken: string | null) => {
    return fetch('/api/admin/status', {
      headers: currentToken ? { Authorization: `Bearer ${currentToken}` } : {},
    })
      .then((res) => parseJson<AdminStatus>(res))
      .catch(() => ({ authenticated: false }));
  }, []);

  useEffect(() => {
    let cancelled = false;
    checkStatus(token).then((next) => {
      if (!cancelled) setStatus(next);
    });
    return () => {
      cancelled = true;
    };
  }, [token, checkStatus]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await parseJson<{ token: string }>(res);
      setToken(data.token);
      setUsername('');
      setPassword('');
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : '验证失败，请重试。');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
    } catch {
      // 忽略网络错误，本地直接退出
    }
    setToken(null);
    setPassword('');
  };

  if (!status) {
    return (
      <div className="flex min-h-screen items-center justify-center text-[13px] text-[#86868B]">
        正在检查后台管理状态…
      </div>
    );
  }

  if (!token || !status.authenticated) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="flex min-h-screen items-center justify-center px-4 py-10">
          <div className="w-full max-w-5xl overflow-hidden rounded-[28px] bg-white shadow-[0_24px_70px_rgba(0,113,227,0.10)] ring-1 ring-black/[0.06]">
            <div className="lg:grid lg:grid-cols-2">
              {/* 左侧品牌展示区：参考 PromptVault 的渐变 + 光斑风格 */}
              <div className="relative hidden min-h-[560px] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#f7f9ff] via-[#edf2ff] to-[#dce7ff] px-9 py-20 lg:flex">
                <div className="pointer-events-none absolute -right-20 -top-10 h-72 w-72 rounded-full bg-gradient-to-br from-blue-300/80 to-blue-500/70 blur-2xl" />
                <div className="pointer-events-none absolute right-16 top-40 h-44 w-44 rounded-full bg-gradient-to-br from-blue-400/60 to-indigo-500/50 blur-xl" />
                <div className="pointer-events-none absolute -left-12 bottom-28 h-40 w-40 rounded-full bg-gradient-to-tr from-blue-500/60 to-cyan-300/50 blur-xl" />
                <div className="pointer-events-none absolute bottom-0 right-0 h-52 w-52 rounded-full bg-gradient-to-tl from-indigo-300/50 to-blue-200/40 blur-2xl" />

                <div className="relative z-10 flex items-center gap-2 text-[14px] font-bold text-[#1D1D1F]">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#34C759] text-white shadow-sm">
                    <KeyRound className="h-3.5 w-3.5" />
                  </span>
                  文龙AI提示词便签
                </div>

                <div className="relative z-10 max-w-sm">
                  <h2 className="text-[26px] font-bold leading-snug tracking-tight text-[#1D1D1F]">
                    让每一条提示词，
                    <br />
                    都成为随身资产
                  </h2>
                </div>
              </div>

              {/* 右侧登录表单 */}
              <div className="flex flex-col justify-center px-6 py-20 sm:px-12">
                <div className="mx-auto w-full max-w-sm">
                  <div className="flex flex-col items-center text-center">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F0FBF3] ring-4 ring-[#F0FBF3]">
                      <KeyRound className="h-5 w-5 text-[#34C759]" />
                    </span>
                    <h1 className="mt-9 text-xl font-bold tracking-tight text-[#1D1D1F]">
                      欢迎回来
                    </h1>
                  </div>

                  <form onSubmit={handleAuthSubmit} className="mt-12 space-y-5">
                    <div>
                      <label
                        htmlFor="admin-username"
                        className="block text-[12px] font-medium text-[#1D1D1F]"
                      >
                        管理员账号
                      </label>
                      <input
                        id="admin-username"
                        type="text"
                        required
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="管理员账号"
                        className="mt-3 w-full rounded-xl border border-black/[0.08] bg-[#F5F5F7]/70 px-3.5 py-2.5 text-[13px] text-[#1D1D1F] outline-none transition placeholder:text-[#AEAEB2] focus:border-[#1D1D1F] focus:bg-white focus:ring-2 focus:ring-[#0071E3]/10"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="admin-password"
                        className="block text-[12px] font-medium text-[#1D1D1F]"
                      >
                        密码
                      </label>
                      <input
                        id="admin-password"
                        type="password"
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="密码"
                        className="mt-3 w-full rounded-xl border border-black/[0.08] bg-[#F5F5F7]/70 px-3.5 py-2.5 text-[13px] text-[#1D1D1F] outline-none transition placeholder:text-[#AEAEB2] focus:border-[#1D1D1F] focus:bg-white focus:ring-2 focus:ring-[#0071E3]/10"
                      />
                    </div>
                    {authError && (
                      <p className="text-[12px] text-[#FF3B30]">{authError}</p>
                    )}
                    <button
                      type="submit"
                      disabled={authBusy}
                      className="w-full cursor-pointer rounded-xl bg-[#1D1D1F] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {authBusy ? '验证中…' : '验证并进入后台'}
                    </button>
                  </form>

                  <a
                    href="/"
                    className="mt-11 flex items-center justify-center gap-1.5 text-[12px] font-medium text-[#6E6E73] transition hover:text-[#1D1D1F]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    返回前台
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <HomeSectionProvider>
          <PromptProvider>
        <div className="min-h-screen bg-[#F5F5F7]">
          <header className="sticky top-0 z-40 w-full backdrop-blur-2xl bg-[#F5F5F7]/85 border-b border-black/[0.06]">
            <div className="page-container w-full h-16 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1D1D1F] text-white">
                  <KeyRound className="h-3.5 w-3.5" />
                </span>
                <span className="text-[16px] font-bold tracking-tight text-[#1D1D1F]">
                  文龙AI提示词便签 · 管理后台
                </span>
                <span className="ml-2 px-2 py-0.5 rounded-full bg-[#E8F3FF] text-[#0071E3] text-[11px] font-medium">
                  已登录
                </span>
              </div>
              <div className="flex items-center gap-3">
                <div className="hidden sm:flex items-center gap-1 rounded-full bg-black/[0.04] p-1">
                  <button
                    type="button"
                    onClick={() => setView('manage')}
                    className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-colors cursor-pointer ${
                      view === 'manage'
                        ? 'bg-white text-[#1D1D1F] shadow-xs'
                        : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                    }`}
                  >
                    卡片管理
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('stats')}
                    className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-colors cursor-pointer ${
                      view === 'stats'
                        ? 'bg-white text-[#1D1D1F] shadow-xs'
                        : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                    }`}
                  >
                    用户统计
                  </button>
                </div>
                <a
                  href="/"
                  className="px-3 py-1.5 rounded-full text-[13px] text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-black/[0.04] transition-colors"
                >
                  返回前台
                </a>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] text-[#FF3B30] hover:bg-[#FFF0F0] transition-colors cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  退出登录
                </button>
              </div>
            </div>
          </header>

          {view === 'stats' ? (
            <motion.main
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="page-container w-full py-6 sm:py-8"
            >
              <StatsDashboard token={token} />
            </motion.main>
          ) : (
            <AdminPage token={token} />
          )}
          <AuthModal />
        </div>
          </PromptProvider>
        </HomeSectionProvider>
      </AuthProvider>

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
    </MotionConfig>
  );
}
