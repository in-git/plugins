// 在任意网页注入可拖拽、可缩放的 Prompt Note 模态框；不改动宿主页面样式。
(() => {
  if (window.__promptNoteExtPanel) return;
  window.__promptNoteExtPanel = true;

  const HOST_ID = 'promptnote-extension-host';
  const API_BASE_KEY = 'promptnoteApiBase';
  const GEOMETRY_KEY = 'promptnote:extensionGeometry';
  const AUTH_TOKEN_KEY = 'promptnote:auth_token';
  const AUTH_MESSAGE_SOURCE = 'promptnote-auth';
  const DEFAULT_API_BASE = 'https://a2eb76d3263cbb385.app.workbuddy.host/api?sharecode=AMYNFESSRT';
  const MIN_WIDTH = 360;
  const MIN_HEIGHT = 420;

  let host = null;
  let shadow = null;
  let panel = null;
  let bar = null;
  let frame = null;
  let resizeHandles = [];
  let geometry = null;
  let apiBase = DEFAULT_API_BASE;
  let settingsLoaded = false;
  let dragState = null;
  let resizeState = null;
  let lastFocused = null;

  async function loadSettings() {
    if (settingsLoaded) return;
    try {
      const data = await chrome.storage.local.get([API_BASE_KEY, GEOMETRY_KEY]);
      if (data[API_BASE_KEY]) apiBase = String(data[API_BASE_KEY]).replace(/\/$/, '');
      if (data[GEOMETRY_KEY]) geometry = data[GEOMETRY_KEY];
    } catch {
      // 存储不可用时保留默认值
    }
    settingsLoaded = true;
  }

  function defaultGeometry() {
    const width = Math.max(320, Math.min(920, window.innerWidth - 48));
    const height = Math.max(360, Math.min(680, window.innerHeight - 48));
    return {
      left: Math.max(16, (window.innerWidth - width) / 2),
      top: Math.max(16, (window.innerHeight - height) / 2),
      width,
      height,
    };
  }

  function clampGeometry(value) {
    const source = value && typeof value === 'object' ? value : defaultGeometry();
    const maxWidth = Math.max(240, window.innerWidth - 16);
    const maxHeight = Math.max(280, window.innerHeight - 16);
    const width = Math.max(Math.min(MIN_WIDTH, maxWidth), Math.min(Number(source.width) || maxWidth, maxWidth));
    const height = Math.max(Math.min(MIN_HEIGHT, maxHeight), Math.min(Number(source.height) || maxHeight, maxHeight));
    const left = Math.max(0, Math.min(Number(source.left) || 0, window.innerWidth - width));
    const top = Math.max(0, Math.min(Number(source.top) || 0, window.innerHeight - height));
    return { left, top, width, height };
  }

  function applyGeometry(value) {
    if (!panel) return;
    geometry = clampGeometry(value);
    panel.style.left = `${geometry.left}px`;
    panel.style.top = `${geometry.top}px`;
    panel.style.width = `${geometry.width}px`;
    panel.style.height = `${geometry.height}px`;
  }

  function persistGeometry() {
    if (!geometry) return;
    try {
      void chrome.storage.local.set({ [GEOMETRY_KEY]: geometry });
    } catch {
      // 存储失败不影响当前会话
    }
  }

  function ensureFrameSource(force = false) {
    if (!frame) return;
    const nextBase = apiBase.replace(/\/$/, '');
    if (!force && frame.dataset.apiBase === nextBase) return;
    frame.dataset.apiBase = nextBase;
    // 每次打开面板都更新 stamp，强制 iframe 重新加载，从而重新拉取后端最新数据
    const stamp = Date.now();
    frame.src = `${chrome.runtime.getURL('index.html')}?panel=1&apiBase=${encodeURIComponent(nextBase)}&t=${stamp}`;
  }

  async function ensurePanel() {
    if (host) return;
    await loadSettings();

    host = document.createElement('div');
    host.id = HOST_ID;
    host.dataset.open = 'false';
    shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>
        :host { position: fixed; inset: 0; z-index: 2147483647; pointer-events: none; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif; }
        .panel { position: absolute; display: none; flex-direction: column; overflow: hidden; pointer-events: auto; background: #fff; border: 1px solid rgba(29,29,31,.10); border-radius: 18px; box-shadow: 0 28px 90px -24px rgba(0,0,0,.35), 0 2px 10px rgba(0,0,0,.08); }
        :host([data-open="true"]) .panel { display: flex; }
        .bar { height: 38px; flex: 0 0 38px; display: flex; align-items: center; justify-content: space-between; padding: 0 7px 0 12px; cursor: grab; user-select: none; touch-action: none; background: rgba(247,247,249,.96); border-bottom: 1px solid rgba(29,29,31,.08); }
        .bar.dragging { cursor: grabbing; }
        .brand { display: inline-flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 600; color: #1D1D1F; letter-spacing: .01em; }
        .grip { opacity: .42; font-size: 14px; line-height: 1; pointer-events: none; }
        .actions { display: inline-flex; align-items: center; gap: 2px; }
        .icon-btn { width: 26px; height: 26px; display: inline-flex; align-items: center; justify-content: center; border: 0; border-radius: 8px; background: transparent; color: #6E6E73; font-size: 16px; line-height: 1; cursor: pointer; }
        .icon-btn[data-action="close"] { width: 28px; height: 28px; font-size: 21px; }
        .icon-btn:hover { background: rgba(0,0,0,.06); color: #1D1D1F; }
        .icon-btn:focus-visible { outline: 2px solid #0071E3; outline-offset: 1px; }
        .frame { flex: 1 1 auto; width: 100%; border: 0; display: block; background: #F5F5F7; }
        .resize-edge { position: absolute; z-index: 2; pointer-events: auto; touch-action: none; }
        .resize-edge.top { top: 0; left: 14px; right: 14px; height: 7px; cursor: ns-resize; }
        .resize-edge.bottom { bottom: 0; left: 14px; right: 14px; height: 7px; cursor: ns-resize; }
        .resize-edge.left { left: 0; top: 14px; bottom: 14px; width: 7px; cursor: ew-resize; }
        .resize-edge.right { right: 0; top: 14px; bottom: 14px; width: 7px; cursor: ew-resize; }
        .resize-corner { position: absolute; z-index: 3; width: 16px; height: 16px; pointer-events: auto; touch-action: none; }
        .resize-corner.top-left { top: 0; left: 0; cursor: nwse-resize; }
        .resize-corner.top-right { top: 0; right: 0; cursor: nesw-resize; }
        .resize-corner.bottom-left { bottom: 0; left: 0; cursor: nesw-resize; }
        .resize-corner.bottom-right { bottom: 0; right: 0; cursor: nwse-resize; background: linear-gradient(135deg, transparent 55%, rgba(29,29,31,.22) 56%, rgba(29,29,31,.22) 62%, transparent 63%, transparent 72%, rgba(29,29,31,.22) 73%, rgba(29,29,31,.22) 79%, transparent 80%); }
        .launcher { position: absolute; right: 24px; bottom: 24px; width: 46px; height: 46px; display: inline-flex; align-items: center; justify-content: center; pointer-events: auto; border: 1px solid rgba(29,29,31,.08); border-radius: 50%; background: #fff; color: #1D1D1F; font-size: 19px; cursor: pointer; box-shadow: 0 10px 30px -8px rgba(0,0,0,.28); }
        .launcher:hover { background: #F5F5F7; }
        :host([data-open="true"]) .launcher { display: none; }
      </style>
      <section class="panel" role="dialog" aria-label="Prompt Note 灵感便签">
        <header class="bar">
          <span class="brand"><span class="grip">⠿</span><span>Prompt Note</span></span>
          <span class="actions">
            <button class="icon-btn" type="button" data-action="reset" title="重置位置与大小" aria-label="重置位置与大小">↺</button>
            <button class="icon-btn" type="button" data-action="close" title="关闭面板" aria-label="关闭面板">×</button>
          </span>
        </header>
        <iframe class="frame" title="Prompt Note"></iframe>
        <div class="resize-edge top" data-resize="top" title="拖动调整高度"></div>
        <div class="resize-edge right" data-resize="right" title="拖动调整宽度"></div>
        <div class="resize-edge bottom" data-resize="bottom" title="拖动调整高度"></div>
        <div class="resize-edge left" data-resize="left" title="拖动调整宽度"></div>
        <div class="resize-corner top-left" data-resize="top-left" title="拖动调整大小"></div>
        <div class="resize-corner top-right" data-resize="top-right" title="拖动调整大小"></div>
        <div class="resize-corner bottom-left" data-resize="bottom-left" title="拖动调整大小"></div>
        <div class="resize-corner bottom-right" data-resize="bottom-right" title="拖动调整大小"></div>
      </section>
      <button class="launcher" type="button" title="打开 Prompt Note（Alt+Shift+P）" aria-label="打开 Prompt Note">✦</button>
    `;

    panel = shadow.querySelector('.panel');
    bar = shadow.querySelector('.bar');
    frame = shadow.querySelector('.frame');
    resizeHandles = Array.from(shadow.querySelectorAll('[data-resize]'));

    applyGeometry(geometry || defaultGeometry());
    bindEvents();
    document.documentElement.appendChild(host);
  }

  function bindEvents() {
    shadow.addEventListener('click', (event) => {
      const action = event.target.closest('[data-action]')?.getAttribute('data-action');
      if (action === 'close') closePanel();
      if (action === 'reset') {
        applyGeometry(defaultGeometry());
        persistGeometry();
      }
    });

    shadow.querySelector('.launcher').addEventListener('click', () => {
      void openPanel();
    });

    bar.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || event.target.closest('button')) return;
      const rect = panel.getBoundingClientRect();
      dragState = { pointerId: event.pointerId, dx: event.clientX - rect.left, dy: event.clientY - rect.top };
      bar.classList.add('dragging');
      bar.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    bar.addEventListener('pointermove', (event) => {
      if (!dragState || event.pointerId !== dragState.pointerId) return;
      applyGeometry({ ...geometry, left: event.clientX - dragState.dx, top: event.clientY - dragState.dy });
    });
    const endDrag = (event) => {
      if (!dragState || event.pointerId !== dragState.pointerId) return;
      dragState = null;
      bar.classList.remove('dragging');
      persistGeometry();
    };
    bar.addEventListener('pointerup', endDrag);
    bar.addEventListener('pointercancel', endDrag);

    resizeHandles.forEach((resizeHandle) => {
      resizeHandle.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        const rect = panel.getBoundingClientRect();
        resizeState = {
          pointerId: event.pointerId,
          direction: resizeHandle.getAttribute('data-resize') || '',
          startX: event.clientX,
          startY: event.clientY,
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
        };
        resizeHandle.setPointerCapture(event.pointerId);
        event.preventDefault();
        event.stopPropagation();
      });

      resizeHandle.addEventListener('pointermove', (event) => {
        if (!resizeState || event.pointerId !== resizeState.pointerId) return;
        const direction = resizeState.direction;
        const minWidth = Math.min(MIN_WIDTH, window.innerWidth - 16);
        const minHeight = Math.min(MIN_HEIGHT, window.innerHeight - 16);
        let dx = event.clientX - resizeState.startX;
        let dy = event.clientY - resizeState.startY;
        const next = {
          left: resizeState.left,
          top: resizeState.top,
          width: resizeState.width,
          height: resizeState.height,
        };

        if (direction.includes('left')) {
          dx = Math.max(dx, -resizeState.left);
          dx = Math.min(dx, resizeState.width - minWidth);
          next.left = resizeState.left + dx;
          next.width = resizeState.width - dx;
        }
        if (direction.includes('right')) {
          dx = Math.max(dx, minWidth - resizeState.width);
          dx = Math.min(dx, window.innerWidth - resizeState.left - resizeState.width);
          next.width = resizeState.width + dx;
        }
        if (direction.includes('top')) {
          dy = Math.max(dy, -resizeState.top);
          dy = Math.min(dy, resizeState.height - minHeight);
          next.top = resizeState.top + dy;
          next.height = resizeState.height - dy;
        }
        if (direction.includes('bottom')) {
          dy = Math.max(dy, minHeight - resizeState.height);
          dy = Math.min(dy, window.innerHeight - resizeState.top - resizeState.height);
          next.height = resizeState.height + dy;
        }

        applyGeometry(next);
      });

      const endResize = (event) => {
        if (!resizeState || event.pointerId !== resizeState.pointerId) return;
        resizeState = null;
        persistGeometry();
      };
      resizeHandle.addEventListener('pointerup', endResize);
      resizeHandle.addEventListener('pointercancel', endResize);
    });

    window.addEventListener('resize', () => {
      if (!host || host.dataset.open !== 'true') return;
      applyGeometry(geometry || defaultGeometry());
    });

    bindAuthBridge();
  }

  // 网页与扩展 iframe 之间双向同步登录态
  function bindAuthBridge() {
    window.addEventListener('message', (event) => {
      const data = event.data;
      if (!data || data.source !== AUTH_MESSAGE_SOURCE || data.fromExtension) return;
      const token = data.type === 'set' && typeof data.token === 'string' ? data.token : null;
      const fromIframe = Boolean(frame && event.source === frame.contentWindow);

      try {
        void chrome.runtime.sendMessage({
          type: token ? 'promptnote:setAuthToken' : 'promptnote:clearAuthToken',
          token,
        });
      } catch {
        // 扩展消息暂时不可用时忽略，刷新面板会重新读取存储
      }

      if (fromIframe) {
        try {
          if (token) window.localStorage.setItem(AUTH_TOKEN_KEY, token);
          else window.localStorage.removeItem(AUTH_TOKEN_KEY);
        } catch {
          // 页面禁止存储时忽略
        }
        const origin = window.location.origin;
        window.postMessage(
          {
            source: AUTH_MESSAGE_SOURCE,
            type: token ? 'set' : 'clear',
            token,
            fromExtension: true,
          },
          origin === 'null' ? '*' : origin
        );
      } else if (frame && host && host.dataset.open === 'true') {
        ensureFrameSource(true);
      }
    });
  }

  async function openPanel() {
    await ensurePanel();
    lastFocused = document.activeElement;
    ensureFrameSource(true);
    host.dataset.open = 'true';
    try {
      frame.focus();
    } catch {
      // iframe 尚未就绪时忽略
    }
  }

  function closePanel() {
    if (!host) return;
    host.dataset.open = 'false';
    if (lastFocused && typeof lastFocused.focus === 'function' && document.contains(lastFocused)) {
      lastFocused.focus();
    }
    lastFocused = null;
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message && message.type === 'toggle-promptnote-panel') void openPanel();
  });
})();
