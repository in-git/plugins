import { useEffect, useState } from 'react';
import { MODES } from '../shared/constants';
import { ActionIcon, ChevronIcon, CloseIcon, ModeIcon, SettingsIcon, TrashIcon } from '../shared/icons';
import { clearHistory, getHistory, getManifest, getStoredMode, openHistoryPage, saveMode } from '../lib/chrome';

const ACTIONS = [
  { id: 'history', label: '已存图片' },
  { id: 'help', label: '帮助' },
  { id: 'info', label: '信息' },
  { id: 'settings', label: '设置' }
];

const HELP_ITEMS = [
  { label: '本地', desc: '从电脑选择或拖入图片' },
  { label: '浏览器', desc: '浏览当前网页中的图片' }
];

export default function App() {
  const [mode, setMode] = useState('browser');
  const [sheet, setSheet] = useState(null);
  const [storedCount, setStoredCount] = useState(0);
  const manifest = getManifest();

  useEffect(() => {
    if (sheet !== 'settings') return;
    getHistory().then((list) => setStoredCount(list.length));
  }, [sheet]);

  useEffect(() => {
    getStoredMode().then((stored) => {
      if (MODES.some((item) => item.id === stored)) setMode(stored);
    });
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape' && sheet) setSheet(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [sheet]);

  const selectMode = (id) => {
    setMode(id);
    saveMode(id);
  };

  const runAction = (id) => {
    if (id === 'history') {
      openHistoryPage();
      window.close();
    } else {
      setSheet(id);
    }
  };

  return (
    <div className="ii-root relative w-[360px] bg-grouped p-[14px] font-sans">
      <div className="grid grid-cols-2 gap-[10px]" role="radiogroup" aria-label="图片模式">
        {MODES.map((item) => {
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => selectMode(item.id)}
              className={`flex flex-col rounded-[14px] border px-[6px] pb-[10px] pt-[6px] outline-none transition-all duration-150 focus-visible:ring-2 focus-visible:ring-blue/70 ${
                active
                  ? 'border-blue/65 bg-blue/[0.06] shadow-[0_0_0_3px_rgb(var(--ii-blue)/0.14)]'
                  : 'border-separator/10 bg-surface hover:-translate-y-px hover:border-separator/20'
              }`}
            >
              <span className={`flex aspect-square items-center justify-center rounded-[10px] transition-colors ${active ? 'bg-blue/10 text-blue' : 'bg-gradient-to-br from-separator/[0.055] to-separator/[0.02] text-secondary/75'}`}>
                <ModeIcon mode={item.id} className="h-[52%] w-[52%]" />
              </span>
              <span className={`mt-[9px] text-center text-[13px] font-medium leading-[1.3] ${active ? 'text-blue' : 'text-label'}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-[14px] overflow-hidden rounded-[12px] border border-separator/10 bg-surface" role="menu">
        {ACTIONS.map((action, index) => (
          <button
            key={action.id}
            type="button"
            role="menuitem"
            onClick={() => runAction(action.id)}
            className={`flex h-[44px] w-full items-center gap-[10px] px-[13px] text-left outline-none transition-colors hover:bg-grouped focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue/70 ${
              index > 0 ? 'border-t border-separator/[0.08]' : ''
            }`}
          >
            {action.id === 'settings' ? (
              <SettingsIcon className="h-[18px] w-[18px] shrink-0 text-blue" />
            ) : (
              <ActionIcon action={action.id} className="h-[18px] w-[18px] shrink-0 text-blue" />
            )}
            <span className="flex-1 text-[13px] font-[450] text-label">{action.label}</span>
            <ChevronIcon className="h-[14px] w-[14px] shrink-0 text-secondary/70" />
          </button>
        ))}
      </div>

      {sheet && (
        <div className="fixed inset-0 z-10 flex flex-col bg-surface">
          <div className="flex h-[48px] shrink-0 items-center justify-between border-b border-separator/[0.08] pl-[18px] pr-[14px]">
            <span className="text-[14px] font-semibold text-label">
              {sheet === 'help' ? '帮助' : sheet === 'settings' ? '设置' : '信息'}
            </span>
            <button
              type="button"
              aria-label="关闭"
              onClick={() => setSheet(null)}
              className="flex h-[28px] w-[28px] items-center justify-center rounded-full text-secondary transition-colors hover:bg-grouped hover:text-label"
            >
              <CloseIcon className="h-[14px] w-[14px]" />
            </button>
          </div>
          <div className="p-[16px] px-[18px] text-[13px] leading-[1.65] text-label">
            {sheet === 'settings' ? (
              <div className="grid gap-[12px]">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-secondary">已存图片</span>
                  <span className="tabular-nums">{storedCount} 张</span>
                </div>
                <button
                  type="button"
                  disabled={!storedCount}
                  onClick={async () => {
                    if (!window.confirm('清空已存图片？')) return;
                    await clearHistory();
                    setStoredCount(0);
                  }}
                  className="flex h-[36px] items-center justify-center gap-[6px] rounded-[8px] border border-separator/10 text-[13px] text-label transition-colors hover:bg-grouped disabled:opacity-40"
                >
                  <TrashIcon className="h-[15px] w-[15px]" />
                  清空已存图片
                </button>
              </div>
            ) : sheet === 'help' ? (
              <ul className="grid gap-[12px]">
                {HELP_ITEMS.map((item) => (
                  <li key={item.label}>
                    <strong className="block font-medium">{item.label}</strong>
                    <span className="text-[12px] text-secondary">{item.desc}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <dl className="grid gap-[8px]">
                <div className="flex justify-between gap-[12px]">
                  <dt className="text-secondary">名称</dt>
                  <dd className="tabular-nums">{manifest.name}</dd>
                </div>
                <div className="flex justify-between gap-[12px]">
                  <dt className="text-secondary">版本</dt>
                  <dd className="tabular-nums">{manifest.version}</dd>
                </div>
              </dl>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
