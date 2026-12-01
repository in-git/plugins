import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from './ui/button';

interface TryNowModalProps {
  open: boolean;
  onClose: () => void;
}

export function TryNowModal({ open, onClose }: TryNowModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('请输入有效的企业邮箱地址。');
      return;
    }
    setErrorMsg(null);
    setSubmitted(true);
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="try-now-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#0D1016]"
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/10">
              <div>
                <h2
                  id="try-now-title"
                  className="text-lg font-semibold text-slate-900 dark:text-white"
                >
                  预约演示与免费试用
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  输入工作邮箱，立即获取独立测试接入点。
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭弹窗"
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5">
              {submitted ? (
                <div className="flex items-start gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-300">
                  <Check className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    专属工作区已准备就绪，接入密钥已发送至 <strong>{email}</strong>。
                  </span>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="contact-name"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      您的称呼（选填）
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="例如：张明 · 技术架构师"
                      className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-[#165DFF] dark:border-white/15 dark:bg-white/5 dark:text-white"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="work-email"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      企业邮箱
                    </label>
                    <input
                      id="work-email"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="name@company.com"
                      className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-[#165DFF] dark:border-white/15 dark:bg-white/5 dark:text-white"
                    />
                    {errorMsg && (
                      <p className="text-xs text-rose-500">{errorMsg}</p>
                    )}
                  </div>

                  <Button type="submit" className="w-full">
                    获取工作区接入点
                  </Button>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
