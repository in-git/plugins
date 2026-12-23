import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Github, LogIn, UserPlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';

export function AuthModal() {
  const { authModal, closeAuth, login, register, loginWithGithub } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>(authModal.mode);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [githubBusy, setGithubBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authModal.open) return;
    setMode(authModal.mode);
    setUsername('');
    setPassword('');
    setError('');
    setGithubBusy(false);
  }, [authModal.open, authModal.mode]);

  useEffect(() => {
    if (!authModal.open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeAuth();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModal.open, closeAuth]);

  if (!authModal.open) return null;

  const isRegister = mode === 'register';

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      if (isRegister) await register(username.trim(), password);
      else await login(username.trim(), password);
    } catch (err) {
      const message = err instanceof Error ? err.message : '登录失败，请稍后重试';
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const handleGithub = async () => {
    if (githubBusy || busy) return;
    setError('');
    setGithubBusy(true);
    try {
      await loginWithGithub();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'GitHub 登录失败，请稍后重试';
      setError(message);
      toast.error(message);
      setGithubBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={closeAuth} />
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-[420px] rounded-[24px] bg-white p-6 shadow-[0_24px_80px_rgba(0,0,0,0.22)] sm:p-8"
      >
        <button
          type="button"
          onClick={closeAuth}
          aria-label="关闭"
          className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.05] text-[#6E6E73] transition hover:bg-black/[0.1] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex flex-col items-center text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E8F3FF] text-[#0071E3]">
            {isRegister ? <UserPlus className="h-5 w-5" /> : <LogIn className="h-5 w-5" />}
          </span>
          <h2 className="mt-4 text-[20px] font-bold tracking-tight text-[#1D1D1F]">
            {isRegister ? '注册账号' : '登录'}
          </h2>
          <p className="mt-1.5 text-[12px] text-[#86868B]">
            {isRegister ? '注册成功后自动登录，开始创建属于自己的卡片' : '登录后即可创建卡片与收藏'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          <div>
            <label htmlFor="auth-username" className="block text-[12px] font-medium text-[#1D1D1F]">
              用户名
            </label>
            <input
              id="auth-username"
              type="text"
              required
              minLength={3}
              maxLength={12}
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="3–12 位字母或数字"
              className="mt-2 w-full rounded-xl border border-black/[0.08] bg-[#F5F5F7]/70 px-3.5 py-2.5 text-[13px] outline-none transition placeholder:text-[#AEAEB2] focus:border-[#1D1D1F] focus:bg-white focus:ring-2 focus:ring-[#0071E3]/10"
            />
          </div>
          <div>
            <label htmlFor="auth-password" className="block text-[12px] font-medium text-[#1D1D1F]">
              密码
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={4}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="至少 4 位"
              className="mt-2 w-full rounded-xl border border-black/[0.08] bg-[#F5F5F7]/70 px-3.5 py-2.5 text-[13px] outline-none transition placeholder:text-[#AEAEB2] focus:border-[#1D1D1F] focus:bg-white focus:ring-2 focus:ring-[#0071E3]/10"
            />
          </div>
          {error && <p className="text-[12px] text-[#FF3B30]">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="w-full cursor-pointer rounded-xl bg-[#1D1D1F] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? '请稍候…' : isRegister ? '注册并登录' : '登录'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <span className="h-px flex-1 bg-black/[0.08]" />
          <span className="text-[11px] text-[#AEAEB2]">或</span>
          <span className="h-px flex-1 bg-black/[0.08]" />
        </div>

        <button
          type="button"
          onClick={handleGithub}
          disabled={githubBusy || busy}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-black/[0.12] bg-white px-4 py-2.5 text-[13px] font-semibold text-[#1D1D1F] transition hover:bg-[#F5F5F7] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Github className="h-4 w-4" />
          {githubBusy ? '正在跳转…' : '使用 GitHub 登录'}
        </button>

        <p className="mt-5 text-center text-[12px] text-[#86868B]">
          {isRegister ? '已有账号？' : '还没有账号？'}
          <button
            type="button"
            onClick={() => {
              setMode(isRegister ? 'login' : 'register');
              setError('');
            }}
            className="ml-1 cursor-pointer font-medium text-[#0071E3] hover:underline"
          >
            {isRegister ? '去登录' : '立即注册'}
          </button>
        </p>
      </motion.div>
    </div>
  );
}
