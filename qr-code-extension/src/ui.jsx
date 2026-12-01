import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import QRCode from 'qrcode';
import { HeroUIProvider, Tooltip } from '@heroui/react';

// 文龙二维码助手 —— React 悬浮面板
// content.js 只负责消息桥接，渲染与交互全部在这里完成。

const MAX_CHARS = 2048;
const PANEL_WIDTH = 264;
const PANEL_HEIGHT_ESTIMATE = 520;

const PRESETS = [
  { label: '黑前景 · 白背景', dark: '#111111', light: '#ffffff' },
  { label: '黑背景 · 白前景', dark: '#ffffff', light: '#111111' },
  { label: '蓝前景 · 白背景', dark: '#0a5fd4', light: '#ffffff' },
  { label: '绿前景 · 米白背景', dark: '#0d7a4a', light: '#f5f7f1' }
];

// 7×7 迷你二维码点阵：1 表示前景色，0 表示背景色
const MINI_QR_PATTERN = [
  1, 1, 1, 0, 1, 1, 1,
  1, 1, 1, 0, 1, 1, 1,
  0, 0, 0, 1, 0, 1, 0,
  1, 1, 0, 1, 0, 0, 1,
  0, 1, 1, 0, 1, 1, 0,
  1, 1, 1, 0, 1, 0, 1,
  1, 1, 1, 1, 0, 1, 0
];

const DEFAULT_SETTINGS = { level: 'M', width: 248, margin: 2, dark: '#111111', light: '#ffffff' };

const AUTHOR_URL = 'https://space.bilibili.com/3706965849016893';
const APP_VERSION = (() => {
  try {
    return chrome.runtime.getManifest().version;
  } catch (e) {
    return '';
  }
})();
const AUTHOR_ICON = (() => {
  try {
    return chrome.runtime.getURL('bilibili.png');
  } catch (e) {
    return '';
  }
})();

// 挂载层与 React 之间的桥：content.js 通过它打开 / 关闭面板
const bridge = { open: null, close: null };
let pendingOpen = null;

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function centerPosition(width = PANEL_WIDTH, height = PANEL_HEIGHT_ESTIMATE) {
  if (typeof window === 'undefined') return { x: 24, y: 24 };
  return {
    x: Math.max(12, Math.round((window.innerWidth - width) / 2)),
    y: Math.max(12, Math.round((window.innerHeight - height) / 2))
  };
}

function defaultPosition() {
  return centerPosition();
}

// 面板出现在传入的鼠标坐标；没有坐标时居中
function positionFrom(position, width = PANEL_WIDTH, height = PANEL_HEIGHT_ESTIMATE) {
  if (typeof window === 'undefined') return { x: 24, y: 24 };
  if (typeof position?.x !== 'number' || typeof position?.y !== 'number') {
    return centerPosition(width, height);
  }
  return {
    x: clamp(Math.round(position.x), 0, Math.max(0, window.innerWidth - width)),
    y: clamp(Math.round(position.y), 0, Math.max(0, window.innerHeight - height))
  };
}

// 悬浮窗拖拽：按住标题栏移动，自动限制在视口内
function useDraggable(enabled, positionRef) {
  const [pos, setPos] = useState(defaultPosition);
  const panelRef = useRef(null);
  const dragRef = useRef(null);
  const needsCenterRef = useRef(false);

  const onPointerDown = useCallback((event) => {
    if (!enabled || event.button !== 0) return;
    const panel = panelRef.current;
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    dragRef.current = {
      pointerId: event.pointerId,
      target: event.currentTarget,
      dx: event.clientX - rect.left,
      dy: event.clientY - rect.top
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch (e) {
      /* 某些环境不支持指针捕获时忽略 */
    }
  }, [enabled]);

  const onPointerMove = useCallback((event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    const panel = panelRef.current;
    const width = panel ? panel.offsetWidth : PANEL_WIDTH;
    const height = panel ? panel.offsetHeight : 360;
    setPos({
      x: clamp(event.clientX - drag.dx, 0, Math.max(0, window.innerWidth - width)),
      y: clamp(event.clientY - drag.dy, 0, Math.max(0, window.innerHeight - height))
    });
  }, []);

  const endDrag = useCallback((event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    try {
      drag.target.releasePointerCapture(event.pointerId);
    } catch (e) {
      /* 忽略 */
    }
    dragRef.current = null;
  }, []);

  const reset = useCallback(() => {
    dragRef.current = null;
    needsCenterRef.current = true;
    setPos(positionFrom(positionRef?.current));
  }, [positionRef]);

  // 打开时按真实尺寸放到鼠标坐标；拖动后只做视口边界校正
  useLayoutEffect(() => {
    if (!enabled) return;
    const panel = panelRef.current;
    if (!panel) return;
    if (needsCenterRef.current) {
      needsCenterRef.current = false;
      setPos(positionFrom(positionRef?.current, panel.offsetWidth, panel.offsetHeight));
      return;
    }
    const maxX = Math.max(0, window.innerWidth - panel.offsetWidth);
    const maxY = Math.max(0, window.innerHeight - panel.offsetHeight);
    setPos((prev) => {
      const x = clamp(prev.x, 0, maxX);
      const y = clamp(prev.y, 0, maxY);
      return x === prev.x && y === prev.y ? prev : { x, y };
    });
  }, [enabled, pos.x, pos.y, positionRef]);

  useEffect(() => {
    if (!enabled) dragRef.current = null;
  }, [enabled]);

  return {
    pos,
    panelRef,
    dragHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag
    },
    reset
  };
}

function MiniQr({ dark, light }) {
  return (
    <div className="qr-preset-qr" style={{ background: light }}>
      {MINI_QR_PATTERN.map((on, index) => (
        <span
          key={index}
          className="qr-preset-cell"
          style={on ? { background: dark } : undefined}
        />
      ))}
    </div>
  );
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 2.5v7m0 0 2.5-2.5M8 9.5 5.5 7" />
      <path d="M3 11.5v1.25A1.25 1.25 0 0 0 4.25 14h7.5A1.25 1.25 0 0 0 13 12.75V11.5" />
    </svg>
  );
}

function MoreIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
      <circle cx="3.5" cy="8" r="1.3" />
      <circle cx="8" cy="8" r="1.3" />
      <circle cx="12.5" cy="8" r="1.3" />
    </svg>
  );
}

function PresetPicker({ settings, onApply }) {
  const currentColors = settings.dark + '|' + settings.light;
  return (
    <div className="qr-settings">
      <div className="qr-settings-title">配色预设</div>
      <div className="qr-presets">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            aria-label={preset.label}
            className={'qr-preset-btn' + (preset.dark + '|' + preset.light === currentColors ? ' qr-preset-btn--active' : '')}
            onClick={() => onApply(preset)}
          >
            <MiniQr dark={preset.dark} light={preset.light} />
          </button>
        ))}
      </div>
    </div>
  );
}

function AdvancedSettings({ settings, onPatch }) {
  return (
    <div className="qr-settings">
      <div className="qr-settings-title">高级参数</div>
      <div className="qr-adv-grid">
        <div className="qr-adv-row">
          <label>纠错等级</label>
          <select value={settings.level} onChange={(event) => onPatch('level', event.target.value)}>
            <option value="L">L · 7%</option>
            <option value="M">M · 15%</option>
            <option value="Q">Q · 25%</option>
            <option value="H">H · 30%</option>
          </select>
        </div>
        <div className="qr-adv-row">
          <label>边距</label>
          <input
            type="number"
            min="0"
            max="10"
            step="1"
            value={settings.margin}
            onChange={(event) => onPatch('margin', Number(event.target.value))}
          />
        </div>
        <div className="qr-adv-row">
          <label>前景色</label>
          <input type="color" value={settings.dark} onChange={(event) => onPatch('dark', event.target.value)} />
        </div>
        <div className="qr-adv-row">
          <label>背景色</label>
          <input type="color" value={settings.light} onChange={(event) => onPatch('light', event.target.value)} />
        </div>
      </div>
    </div>
  );
}

function SettingsDrawer({ open, settings, onPatch, onApplyPreset, onClose }) {
  return (
    <section
      className={'qr-drawer' + (open ? ' qr-drawer--open' : '')}
      aria-hidden={!open}
      aria-label="更多设置"
    >
      <header className="qr-drawer-head">
        <span>更多设置</span>
        <button type="button" className="qr-drawer-close" onClick={onClose}>收起</button>
      </header>
      <div className="qr-drawer-body">
        <PresetPicker settings={settings} onApply={onApplyPreset} />
        <AdvancedSettings settings={settings} onPatch={onPatch} />
      </div>
    </section>
  );
}

// HeroUI Tooltip 异常时降级为普通按钮，避免整个面板无法启动
class TooltipBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.warn('[二维码助手] Tooltip 降级为普通按钮', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function App() {
  const [visible, setVisible] = useState(false);
  const [text, setText] = useState('');
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [copyState, setCopyState] = useState('idle'); // idle | done | fail
  const [portalNode, setPortalNode] = useState(null);
  const canvasRef = useRef(null);
  const inputRef = useRef(null);
  const timerRef = useRef(0);
  const openPositionRef = useRef(null);
  const { pos, panelRef, dragHandlers, reset: resetPosition } = useDraggable(visible, openPositionRef);

  // 注册打开 / 关闭入口，并处理挂载前就到达的打开请求
  useEffect(() => {
    bridge.open = (value, position) => {
      openPositionRef.current = position || null;
      setText(value || '');
      setSettings(DEFAULT_SETTINGS);
      setCopyState('idle');
      setDrawerOpen(false);
      clearTimeout(timerRef.current);
      resetPosition();
      setVisible(true);
    };
    bridge.close = () => setVisible(false);
    if (pendingOpen !== null) {
      const { text, position } = pendingOpen;
      pendingOpen = null;
      bridge.open(text, position);
    }
    return () => {
      bridge.open = null;
      bridge.close = null;
    };
  }, [resetPosition]);

  const close = useCallback(() => {
    const api = globalThis.__QR_CODE_UI__;
    if (api) api.close();
  }, []);

  // 点击面板以外的页面区域时关闭助手
  useEffect(() => {
    if (!visible) return undefined;
    const onDocumentPointerDown = (event) => {
      const host = globalThis.__QR_CODE_UI_STATE__?.host;
      if (!host) return;
      const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
      if (path.includes(host)) return;
      close();
    };
    document.addEventListener('pointerdown', onDocumentPointerDown, true);
    return () => document.removeEventListener('pointerdown', onDocumentPointerDown, true);
  }, [visible, close]);

  // 打开时聚焦输入框，内容已存在则全选，方便直接替换
  useEffect(() => {
    if (!visible) return;
    const el = inputRef.current;
    if (!el) return;
    el.focus();
    if (el.value) el.select();
  }, [visible]);

  // 生成二维码（输入时轻微防抖）
  useEffect(() => {
    if (!visible || !text) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    let cancelled = false;
    const timer = setTimeout(() => {
      QRCode.toCanvas(canvas, text, {
        width: Number(settings.width) || 248,
        margin: Number(settings.margin) || 0,
        errorCorrectionLevel: settings.level || 'M',
        color: { dark: settings.dark || '#111111', light: settings.light || '#ffffff' }
      }).catch(() => {
        if (!cancelled) console.warn('[二维码助手] 渲染失败');
      });
    }, 50);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [visible, text, settings]);

  const patch = (key, value) => setSettings((prev) => ({ ...prev, [key]: value }));

  const applyPreset = (preset) => {
    setSettings((prev) => ({ ...prev, dark: preset.dark, light: preset.light }));
  };

  const flashCopy = (state) => {
    setCopyState(state);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopyState('idle'), 1500);
  };

  const copyText = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      flashCopy('done');
    } catch (e) {
      flashCopy('fail');
    }
  };

  const download = () => {
    if (!text || !canvasRef.current) return;
    const url = canvasRef.current.toDataURL('image/png');
    const safeName = String(text).replace(/[\\/:*?"<>|\s]/g, '_').slice(0, 16) || 'qrcode';
    const link = document.createElement('a');
    link.href = url;
    link.download = safeName + '.png';
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  if (!visible) return null;

  const over = text.length >= MAX_CHARS;
  const copyLabel = copyState === 'done' ? '已复制' : copyState === 'fail' ? '复制失败' : '复制';
  const moreButton = (
    <button
      type="button"
      className={'qr-icon-btn' + (drawerOpen ? ' qr-icon-btn--active' : '')}
      aria-label={drawerOpen ? '收起设置' : '更多设置'}
      aria-expanded={drawerOpen}
      onClick={() => setDrawerOpen((value) => !value)}
    >
      <MoreIcon />
    </button>
  );

  return (
    <div className="qr-layer">
      <div className="qr-portal-root" ref={setPortalNode} />
      <div
        className="qr-panel"
        ref={panelRef}
        style={{ left: pos.x, top: pos.y }}
        role="dialog"
        aria-label="文龙二维码助手"
      >
        <header className="qr-head" {...dragHandlers}>
          <span className="qr-grip" aria-hidden="true">⠿</span>
          <h2 className="qr-title">文龙二维码助手</h2>
          <button
            type="button"
            className="qr-close"
            aria-label="关闭"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={close}
          >
            ✕
          </button>
        </header>

        <div className="qr-body">
          <div className="qr-wrap">
            {text ? (
              <canvas ref={canvasRef} className="qr-canvas" width="248" height="248" />
            ) : (
              <div className="qr-empty-hint">
                <span className="big">▦</span>
                <span>输入内容后自动生成</span>
              </div>
            )}
            <div className="qr-preview-actions">
              <button type="button" className="qr-icon-btn" data-tip="下载图片" aria-label="下载图片" disabled={!text} onClick={download}>
                <DownloadIcon />
              </button>
              {portalNode ? (
                <TooltipBoundary fallback={moreButton}>
                  <Tooltip
                    content={drawerOpen ? '收起设置' : '更多设置'}
                    placement="top"
                    size="sm"
                    showArrow
                    portalContainer={portalNode}
                    classNames={{ base: 'qr-hero-tooltip-base', content: 'qr-hero-tooltip-content' }}
                  >
                    {moreButton}
                  </Tooltip>
                </TooltipBoundary>
              ) : moreButton}
              <a
                className="qr-author qr-icon-btn"
                data-tip="联系作者：吴文龙"
                href={AUTHOR_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="联系作者：吴文龙"
              >
                <img src={AUTHOR_ICON} alt="B站" />
              </a>
              {APP_VERSION ? <span className="qr-ver">v{APP_VERSION}</span> : null}
            </div>
          </div>

          <label className="qr-section-title" htmlFor="qr-input">内容</label>
          <textarea
            id="qr-input"
            ref={inputRef}
            className={'qr-input' + (over ? ' warn' : '')}
            placeholder="输入文字、链接或任意内容…"
            maxLength={MAX_CHARS}
            spellCheck={false}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                event.preventDefault();
                copyText();
              }
            }}
          />

          <div className="qr-char-row">
            <span>字符数 <b className={over ? 'warn' : ''}>{text.length} / {MAX_CHARS}{over ? ' · 已达上限' : ''}</b></span>
            <button type="button" className="qr-copy-btn" disabled={!text} onClick={copyText}>{copyLabel}</button>
          </div>
        </div>

        <SettingsDrawer
          open={drawerOpen}
          settings={settings}
          onPatch={patch}
          onApplyPreset={applyPreset}
          onClose={() => setDrawerOpen(false)}
        />
      </div>
    </div>
  );
}

// ---------- Shadow DOM 挂载 ----------

const state = globalThis.__QR_CODE_UI_STATE__ || (globalThis.__QR_CODE_UI_STATE__ = {
  host: null,
  shadow: null,
  root: null
});

function ensureHost() {
  if (state.host) return;
  const host = document.createElement('div');
  host.id = '__QR_CODE_EXT_HOST__';
  // 宿主铺满视口但不拦截事件，只有面板与抽屉可交互，不遮挡页面其他元素
  host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;display:none;';
  const shadow = host.attachShadow({ mode: 'closed' });

  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(globalThis.__QR_CODE_CSS__ || '');
    shadow.adoptedStyleSheets = [sheet];
  } catch (e) {
    const style = document.createElement('style');
    style.textContent = globalThis.__QR_CODE_CSS__ || '';
    shadow.appendChild(style);
  }

  state.host = host;
  state.shadow = shadow;
  state.root = createRoot(shadow);
  state.root.render(
    <HeroUIProvider>
      <App />
    </HeroUIProvider>
  );
}

globalThis.__QR_CODE_UI__ = {
  open(text, position) {
    ensureHost();
    const host = state.host;
    if (!host.isConnected) (document.body || document.documentElement).appendChild(host);
    host.style.display = 'block';
    if (bridge.open) bridge.open(text, position);
    else pendingOpen = { text: text || '', position };
  },
  close() {
    if (bridge.close) bridge.close();
    if (state.host) state.host.style.display = 'none';
  },
  isOpen() {
    return !!state.host && state.host.style.display !== 'none';
  },
  dispose() {
    try {
      if (state.root) state.root.unmount();
    } catch (e) {
      /* 忽略 */
    }
    if (state.host && state.host.parentNode) state.host.remove();
    state.host = null;
    state.shadow = null;
    state.root = null;
  }
};
