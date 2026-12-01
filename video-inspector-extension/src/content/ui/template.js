import { t } from '../core/i18n.js';
import { EXT_VERSION, FEEDBACK_URL } from '../core/constants.js';

export const TEMPLATE = `
<style>
[hidden] { display: none !important; }
:host {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  pointer-events: none;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", "PingFang SC", system-ui, sans-serif;
  font-size: 13px;
  line-height: 1.4;
  color: var(--vi-label);
  --vi-label: #1d1d1f;
  --vi-secondary: #6e6e73;
  --vi-tertiary: #86868b;
  --vi-blue: #007aff;
  --vi-green: #34c759;
  --vi-red: #ff3b30;
  --vi-bg: #f5f5f7;
  --vi-surface: #ffffff;
  --vi-surface-2: #f0f0f2;
  --vi-separator: rgba(60, 60, 67, .12);
  --vi-modal-bg: rgba(245, 245, 247, .78);
  --vi-glass-bg: rgba(255, 255, 255, .84);
  --vi-popover-bg: rgba(255, 255, 255, .86);
  --vi-shadow: 0 20px 60px rgba(0, 0, 0, .12), 0 2px 8px rgba(0, 0, 0, .04);
  --vi-radius-control: 8px;
  --vi-radius-card: 12px;
  --vi-radius-sheet: 16px;
  --vi-spring: cubic-bezier(.34, 1.36, .64, 1);
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}
@media (prefers-color-scheme: dark) {
  :host {
    --vi-label: #f5f5f7;
    --vi-secondary: #a1a1a6;
    --vi-tertiary: #8e8e93;
    --vi-blue: #0a84ff;
    --vi-green: #30d158;
    --vi-red: #ff453a;
    --vi-bg: #1c1c1e;
    --vi-surface: #2c2c2e;
    --vi-surface-2: #3a3a3c;
    --vi-separator: rgba(84, 84, 88, .65);
    --vi-modal-bg: rgba(28, 28, 30, .78);
    --vi-glass-bg: rgba(44, 44, 46, .86);
    --vi-popover-bg: rgba(44, 44, 46, .88);
    --vi-shadow: 0 20px 60px rgba(0, 0, 0, .5), 0 2px 8px rgba(0, 0, 0, .3);
  }
}
* { box-sizing: border-box; }
button, input, select { font: inherit; color: inherit; }
:focus-visible { outline: 2px solid var(--vi-blue); outline-offset: 2px; }

/* 探查模式：高亮、框选与提示 */
.vi-tip {
  position: absolute;
  display: none;
  max-width: 420px;
  padding: 8px 12px;
  border-radius: var(--vi-radius-control);
  background: var(--vi-glass-bg);
  border: 1px solid var(--vi-separator);
  backdrop-filter: blur(20px) saturate(180%);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  box-shadow: 0 4px 16px rgba(0, 0, 0, .08);
  font: 12px/1.5 ui-monospace, Consolas, monospace;
  color: var(--vi-label);
  white-space: nowrap;
  z-index: 3;
}
.vi-boxes { position: absolute; inset: 0; overflow: hidden; }
.vi-box { position: absolute; }
.vi-box.element { border: 1.5px solid var(--vi-blue); background: rgba(0, 122, 255, .06); }
.vi-box.video { border: 1.5px dashed rgba(0, 122, 255, .72); background: rgba(0, 122, 255, .04); }
.vi-box-label {
  position: absolute;
  left: 0;
  top: -24px;
  max-width: 360px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 4px 8px;
  border-radius: var(--vi-radius-control);
  background: var(--vi-blue);
  color: #fff;
  font: 11px/1.5 -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif;
}
.vi-box.video .vi-box-label { top: auto; bottom: -24px; background: rgba(0, 122, 255, .85); }
.vi-area-overlay {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  cursor: crosshair;
  background: rgba(0, 0, 0, .12);
  touch-action: none;
  pointer-events: auto;
}
.vi-area-rect {
  position: absolute;
  border: 2px solid var(--vi-blue);
  border-radius: var(--vi-radius-control);
  background: rgba(0, 122, 255, .12);
  box-shadow: 0 0 0 1px rgba(255, 255, 255, .5) inset;
  pointer-events: none;
}
.vi-area-tip, .vi-area-toast {
  position: fixed;
  z-index: 2147483647;
  left: 50%;
  transform: translateX(-50%);
  padding: 8px 16px;
  border-radius: var(--vi-radius-control);
  box-shadow: 0 4px 16px rgba(0, 0, 0, .12);
  pointer-events: none;
  white-space: nowrap;
}
.vi-area-tip {
  top: max(20px, env(safe-area-inset-top));
  background: var(--vi-label);
  color: var(--vi-surface);
  font-size: 13px;
  font-weight: 500;
}
.vi-area-toast {
  top: max(72px, calc(env(safe-area-inset-top) + 52px));
  background: var(--vi-glass-bg);
  border: 1px solid var(--vi-separator);
  backdrop-filter: blur(20px) saturate(180%);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  color: var(--vi-label);
  font-size: 12px;
}

/* 迷你悬浮弹窗：无遮罩、固定 400×650、可拖拽 */
.vi-modal {
  position: fixed;
  inset: 0;
  display: block;
  pointer-events: none;
  background: transparent;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}
.vi-dialog {
  position: fixed;
  left: 50%;
  top: 50%;
  width: 400px;
  height: 650px;
  max-width: calc(100vw - 24px);
  max-height: calc(100vh - 24px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: var(--vi-radius-sheet);
  background: var(--vi-surface);
  border: 1px solid var(--vi-separator);
  box-shadow: var(--vi-shadow);
  pointer-events: auto;
  transform: translate(-50%, -50%);
  animation: vi-sheet-in .28s var(--vi-spring) both;
}
@keyframes vi-sheet-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
.vi-head {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: var(--vi-surface);
  border-bottom: 1px solid var(--vi-separator);
  user-select: none;
  -webkit-user-select: none;
  cursor: grab;
  touch-action: none;
}
.vi-head:active { cursor: grabbing; }
.vi-title-wrap { flex: 1; min-width: 0; }
.vi-head h2 { margin: 0; font-size: 14px; font-weight: 600; letter-spacing: .1px; color: var(--vi-label); }
.vi-count {
  flex: none;
  display: flex;
  align-items: baseline;
  gap: 4px;
  padding: 4px 8px;
  border-radius: var(--vi-radius-control);
  background: var(--vi-surface-2);
}
.vi-count .num { font-size: 16px; font-weight: 600; line-height: 1; color: var(--vi-label); font-variant-numeric: tabular-nums; }
.vi-count .unit { font-size: 12px; color: var(--vi-secondary); }
.vi-x {
  flex: none;
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border: none;
  border-radius: 50%;
  background: var(--vi-surface-2);
  color: var(--vi-secondary);
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  transition: background .24s var(--vi-spring), color .24s var(--vi-spring), transform .24s var(--vi-spring);
}
.vi-x:hover { background: var(--vi-separator); color: var(--vi-label); }
.vi-x:active { transform: scale(.94); }

/* 工具栏：迷你模式单列紧凑排布 */
.vi-toolbar {
  flex: none;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  background: var(--vi-surface);
  border-bottom: 1px solid var(--vi-separator);
}
.vi-search-group, .vi-download-group { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.vi-download-group { justify-content: flex-end; margin-left: auto; }
@media (max-width: 900px) {
  .vi-toolbar { grid-template-columns: minmax(0, 1fr); }
  .vi-download-group { justify-content: flex-start; }
}
.vi-btn {
  height: 32px;
  padding: 0 12px;
  border-radius: var(--vi-radius-control);
  border: 1px solid var(--vi-separator);
  background: var(--vi-surface);
  color: var(--vi-label);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: background .24s var(--vi-spring), border-color .24s var(--vi-spring), color .24s var(--vi-spring), transform .24s var(--vi-spring);
}
.vi-btn:hover { background: var(--vi-surface-2); }
.vi-btn:active { transform: scale(.97); }
.vi-btn.primary { background: var(--vi-blue); border-color: var(--vi-blue); color: #fff; }
.vi-btn.primary:hover { filter: brightness(.94); }
.vi-btn.danger { color: var(--vi-red); }
.vi-btn.danger:hover { background: rgba(255, 59, 48, .08); }
.vi-btn.small { height: 28px; padding: 0 12px; font-size: 12px; }
.vi-btn.vi-loading { display: inline-flex; align-items: center; gap: 6px; }
.vi-btn:disabled { cursor: not-allowed; opacity: .4; }
.vi-spinner {
  display: inline-block;
  width: 12px;
  height: 12px;
  border: 1.5px solid currentColor;
  border-top-color: transparent;
  border-radius: 50%;
  animation: vi-spin .7s linear infinite;
  flex: none;
}
@keyframes vi-spin { to { transform: rotate(360deg); } }
.vi-check-all { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--vi-label); cursor: pointer; white-space: nowrap; }
.vi-check-all input, .vi-card-check input { width: 16px; height: 16px; accent-color: var(--vi-blue); cursor: pointer; margin: 0; }
.vi-format-wrap { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
.vi-format-label { font-size: 12px; color: var(--vi-secondary); }
.vi-format {
  height: 32px;
  min-width: 100px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: var(--vi-radius-control);
  background: var(--vi-surface-2);
  color: var(--vi-label);
  font-size: 13px;
  outline: none;
  cursor: pointer;
  transition: border-color .24s var(--vi-spring), box-shadow .24s var(--vi-spring);
}
.vi-format:focus { border-color: var(--vi-blue); box-shadow: 0 0 0 3px rgba(0, 122, 255, .14); }

/* 内容区：卡片网格与深度扫描列表 */
.vi-grid {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-auto-rows: max-content;
  align-content: start;
  align-items: start;
  gap: 8px;
  padding: 8px;
  background: var(--vi-bg);
  scrollbar-width: thin;
  scrollbar-color: var(--vi-tertiary) transparent;
}
.vi-grid::-webkit-scrollbar { width: 8px; }
.vi-grid::-webkit-scrollbar-track { background: transparent; }
.vi-grid::-webkit-scrollbar-thumb { background: var(--vi-tertiary); border-radius: 8px; border: 2px solid var(--vi-bg); }
.vi-card {
  position: relative;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px;
  border-radius: var(--vi-radius-card);
  background: var(--vi-surface);
  border: 1px solid var(--vi-separator);
  box-shadow: 0 1px 4px rgba(0, 0, 0, .04);
  transition: transform .32s var(--vi-spring), box-shadow .32s var(--vi-spring);
}
.vi-card:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0, 0, 0, .1); }
.vi-media { position: relative; aspect-ratio: 16 / 9; border-radius: var(--vi-radius-control); background: var(--vi-surface-2); overflow: hidden; flex: none; }
.vi-thumb { display: block; width: 100%; height: 100%; object-fit: cover; }
.vi-ph { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; color: var(--vi-tertiary); font-size: 12px; }
.vi-ph .vi-ph-icon { font-size: 24px; opacity: .42; }
.vi-index {
  position: absolute;
  top: 8px;
  left: 8px;
  padding: 4px 8px;
  border-radius: var(--vi-radius-control);
  background: var(--vi-glass-bg);
  border: 1px solid var(--vi-separator);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  color: var(--vi-secondary);
  font: 11px/1.4 ui-monospace, Consolas, monospace;
}
.vi-live { position: absolute; top: 8px; right: 8px; padding: 4px 8px; border-radius: var(--vi-radius-control); background: var(--vi-red); color: #fff; font-size: 11px; }
.vi-card-check {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: var(--vi-radius-control);
  background: var(--vi-glass-bg);
  border: 1px solid var(--vi-separator);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
}
.vi-info { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.vi-info-title {
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--vi-label);
  word-break: break-word;
}
.vi-meta { display: flex; flex-wrap: wrap; gap: 4px; }
.vi-chip { padding: 4px 8px; border-radius: var(--vi-radius-control); background: var(--vi-surface-2); color: var(--vi-secondary); font-size: 11px; }
.vi-chip.done { background: var(--vi-green); color: #fff; }
.vi-body { display: flex; flex-direction: column; gap: 8px; padding: 4px 4px 8px; }
.vi-card-row { display: flex; align-items: flex-end; gap: 8px; }
.vi-card-row .vi-title-field { flex: 1; min-width: 0; margin-bottom: 0; }
.vi-title-label { display: block; margin-bottom: 4px; font-size: 11px; color: var(--vi-secondary); }
.vi-title-input {
  width: 100%;
  height: 32px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: var(--vi-radius-control);
  background: var(--vi-surface-2);
  color: var(--vi-label);
  font-size: 13px;
  outline: none;
  transition: background .24s var(--vi-spring), border-color .24s var(--vi-spring), box-shadow .24s var(--vi-spring);
}
.vi-title-input:focus { background: var(--vi-surface); border-color: var(--vi-blue); box-shadow: 0 0 0 3px rgba(0, 122, 255, .14); }
.vi-title-input::placeholder { color: var(--vi-tertiary); }
.vi-card-actions { display: flex; flex: none; align-items: center; }
.vi-card-actions .vi-card-download { min-width: 88px; }

.vi-empty { grid-column: 1 / -1; padding: 64px 24px; text-align: center; color: var(--vi-secondary); font-size: 13px; line-height: 1.6; }
.vi-empty::before {
  content: '';
  display: block;
  width: 48px;
  height: 48px;
  margin: 0 auto 16px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 52 52' fill='none' stroke='%2386868b' stroke-width='1.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='9' y='12' width='34' height='28' rx='7'/%3E%3Cpath d='M22 21l9 5-9 5z'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;
  opacity: .55;
}
.vi-empty strong { display: block; margin-bottom: 8px; font-size: 17px; font-weight: 600; color: var(--vi-label); }

/* 底部工具栏与队列 Popover */
.vi-footer {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 20px;
  background: var(--vi-surface);
  border-top: 1px solid var(--vi-separator);
}
.vi-shortcut-hint { margin-left: auto; color: var(--vi-tertiary); font-size: 11px; white-space: nowrap; }
.vi-author { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; flex: none; border-radius: var(--vi-radius-control); }
.vi-author img { width: 20px; height: 20px; border-radius: 6px; display: block; }
.vi-author-tip {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 50%;
  padding: 4px 8px;
  border-radius: var(--vi-radius-control);
  background: var(--vi-label);
  color: var(--vi-surface);
  font-size: 12px;
  line-height: 16px;
  white-space: nowrap;
  opacity: 0;
  transform: translate(-50%, 4px);
  pointer-events: none;
  transition: opacity .24s var(--vi-spring), transform .24s var(--vi-spring);
}
.vi-author-tip::after {
  content: '';
  position: absolute;
  top: 100%;
  left: 50%;
  width: 8px;
  height: 8px;
  background: var(--vi-label);
  transform: translate(-50%, -4px) rotate(45deg);
  border-radius: 1px;
}
.vi-author:hover .vi-author-tip { opacity: 1; transform: translate(-50%, 0); }
.vi-ver { color: var(--vi-tertiary); font-size: 11px; white-space: nowrap; }
.vi-queue-fab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--vi-separator);
  border-radius: var(--vi-radius-control);
  background: var(--vi-surface);
  color: var(--vi-label);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background .24s var(--vi-spring), border-color .24s var(--vi-spring), color .24s var(--vi-spring), transform .24s var(--vi-spring);
}
.vi-queue-fab:hover { background: var(--vi-surface-2); }
.vi-queue-fab:active { transform: scale(.97); }
.vi-queue-fab.active { background: rgba(0, 122, 255, .1); border-color: rgba(0, 122, 255, .3); color: var(--vi-blue); }
.vi-queue-fab-icon { font-size: 13px; line-height: 1; }
.vi-queue-fab-count {
  min-width: 20px;
  height: 20px;
  padding: 0 4px;
  border-radius: 10px;
  background: var(--vi-surface-2);
  color: var(--vi-secondary);
  font-size: 11px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.vi-queue-fab.active .vi-queue-fab-count { background: var(--vi-blue); color: #fff; }
.vi-queue-panel {
  position: absolute;
  right: 20px;
  bottom: 64px;
  z-index: 8;
  width: 360px;
  max-width: calc(100% - 40px);
  max-height: min(420px, 52vh);
  display: flex;
  flex-direction: column;
  border-radius: var(--vi-radius-sheet);
  background: var(--vi-popover-bg);
  border: 1px solid var(--vi-separator);
  box-shadow: var(--vi-shadow);
  backdrop-filter: blur(20px) saturate(180%);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  overflow: hidden;
  font-size: 13px;
  color: var(--vi-label);
  transform-origin: bottom right;
  animation: vi-popover-in .36s var(--vi-spring) both;
}
@keyframes vi-popover-in {
  from { opacity: 0; transform: translateY(12px) scale(.96); }
  to { opacity: 1; transform: none; }
}
.vi-queue-head { display: flex; align-items: center; gap: 8px; padding: 12px 16px; border-bottom: 1px solid var(--vi-separator); }
.vi-queue-head strong { font-size: 13px; font-weight: 600; }
.vi-queue-stats { flex: 1; min-width: 0; font-size: 12px; color: var(--vi-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vi-queue-close { flex: none; width: 24px; height: 24px; border: none; border-radius: var(--vi-radius-control); background: transparent; color: var(--vi-secondary); font-size: 16px; line-height: 1; cursor: pointer; transition: background .24s var(--vi-spring), color .24s var(--vi-spring); }
.vi-queue-close:hover { background: var(--vi-separator); color: var(--vi-label); }
.vi-queue-progress { height: 4px; background: var(--vi-surface-2); }
.vi-queue-fill { display: block; height: 100%; width: 0; background: var(--vi-blue); transition: width .24s var(--vi-spring); }
.vi-queue-list { flex: 1; overflow: auto; padding: 8px 0; }
.vi-queue-empty { padding: 32px 16px; text-align: center; color: var(--vi-secondary); font-size: 12px; }
.vi-queue-item { padding: 8px 16px; }
.vi-queue-item + .vi-queue-item { border-top: 1px solid var(--vi-separator); }
.vi-queue-item-top { display: flex; align-items: center; gap: 8px; }
.vi-queue-name { flex: 1; min-width: 0; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vi-queue-state { flex: none; font-size: 11px; color: var(--vi-secondary); }
.vi-queue-state.is-done { color: var(--vi-green); }
.vi-queue-state.is-failed { color: var(--vi-red); }
.vi-queue-state.is-active { color: var(--vi-blue); }
.vi-queue-cancel { flex: none; width: 20px; height: 20px; padding: 0; border: none; border-radius: 10px; background: transparent; color: var(--vi-secondary); font-size: 14px; line-height: 1; cursor: pointer; transition: background .24s var(--vi-spring), color .24s var(--vi-spring); }
.vi-queue-cancel:hover { background: var(--vi-separator); color: var(--vi-red); }
.vi-queue-item-bar { margin-top: 8px; height: 4px; border-radius: 4px; background: var(--vi-surface-2); overflow: hidden; }
.vi-queue-item-bar i { display: block; height: 100%; width: 0; background: var(--vi-blue); transition: width .24s var(--vi-spring); }
.vi-queue-actions { display: flex; gap: 8px; padding: 12px 16px; border-top: 1px solid var(--vi-separator); }
.vi-queue-actions .vi-btn { flex: 1; padding: 0 8px; font-size: 12px; }

/* 迷你模式：横向紧凑卡片与精简列表 */
.vi-card { flex-direction: row; align-items: stretch; gap: 8px; padding: 6px; }
.vi-card:hover { transform: none; }
.vi-media { width: 96px; height: 60px; aspect-ratio: auto; }
.vi-index { top: 4px; left: 4px; padding: 2px 4px; font-size: 9px; }
.vi-card-check { top: 4px; right: 4px; width: 20px; height: 20px; }
.vi-body { flex: 1; min-width: 0; gap: 4px; padding: 0; }
.vi-info-title { font-size: 12px; -webkit-line-clamp: 1; }
.vi-meta { display: none; }
.vi-card-row { flex-direction: row; align-items: center; gap: 6px; }
.vi-card-row .vi-title-field { flex: 1; min-width: 0; margin-bottom: 0; }
.vi-title-label { display: none; }
.vi-title-input { height: 28px; font-size: 11px; }
.vi-card-actions { margin-left: auto; }
.vi-card-actions .vi-card-download {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: auto;
  min-width: 76px;
  height: 28px;
  padding: 0 8px;
  font-size: 11px;
}
.vi-btn-icon { flex: none; display: inline-flex; }
.vi-btn[data-tip] { position: relative; }
.vi-btn[data-tip]::after {
  content: attr(data-tip);
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  max-width: 220px;
  padding: 4px 8px;
  border-radius: var(--vi-radius-control);
  background: var(--vi-label);
  color: var(--vi-surface);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
  opacity: 0;
  transform: translateY(4px);
  pointer-events: none;
  transition: opacity .2s var(--vi-spring), transform .2s var(--vi-spring);
}
.vi-btn[data-tip]:hover::after, .vi-btn[data-tip]:focus-visible::after { opacity: 1; transform: translateY(0); }
.vi-footer { padding: 8px 12px; }
.vi-shortcut-hint { font-size: 10px; }
.vi-queue-panel { right: 12px; bottom: 56px; width: calc(100% - 24px); }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; }
}
</style>

<div class="vi-tip"></div>
<div class="vi-boxes"></div>
<div class="vi-area-overlay" hidden>
<div class="vi-area-rect" hidden></div>
</div>
<div class="vi-area-tip" hidden></div>
<div class="vi-area-toast" hidden></div>

<div class="vi-modal" hidden>
<div class="vi-dialog" role="dialog" aria-modal="true" aria-labelledby="vi-title">
  <header class="vi-head">
    <div class="vi-title-wrap">
      <h2 id="vi-title">${t('kicker')}</h2>
    </div>
    <div class="vi-count"><span class="num">0</span><span class="unit">${t('countUnit')}</span></div>
    <button class="vi-x" type="button" data-action="close" aria-label="${t('close')}">×</button>
  </header>

  <div class="vi-toolbar">
    <div class="vi-search-group">
      <label class="vi-check-all"><input type="checkbox" class="vi-select-all" checked /> ${t('selectAll')}</label>
      <button class="vi-btn" type="button" data-action="refresh">${t('refresh')}</button>
    </div>
    <div class="vi-download-group">
      <button class="vi-btn primary" type="button" data-action="download-all">${t('downloadAll')}</button>
    </div>
  </div>

  <div class="vi-grid"></div>

  <footer class="vi-footer">
    <a class="vi-author" href="${FEEDBACK_URL}" target="_blank" rel="noopener noreferrer" aria-label="联系作者：吴文龙">
      <img src="${chrome.runtime.getURL('bilibili.png')}" alt="B站" />
      <span class="vi-author-tip">联系作者：吴文龙</span>
    </a>
    <span class="vi-ver">v${EXT_VERSION}</span>
    <span class="vi-shortcut-hint">${t('shortcutHint')}</span>
    <button class="vi-queue-fab" type="button" data-action="queue-toggle" hidden aria-label="${t('queueTitle')}">
      <span class="vi-queue-fab-icon">↓</span>
      <span>${t('queueTitle')}</span>
      <span class="vi-queue-fab-count">0</span>
    </button>
  </footer>

  <div class="vi-queue-panel" hidden>
    <div class="vi-queue-head">
      <strong>${t('queueTitle')}</strong>
      <span class="vi-queue-stats"></span>
      <button class="vi-queue-close" type="button" data-action="queue-close" aria-label="${t('close')}">×</button>
    </div>
    <div class="vi-queue-progress"><span class="vi-queue-fill"></span></div>
    <div class="vi-queue-list"></div>
    <div class="vi-queue-actions">
      <button class="vi-btn" type="button" data-action="dl-pause">${t('pauseAll')}</button>
      <button class="vi-btn" type="button" data-action="dl-retry">${t('retryFailed')}</button>
      <button class="vi-btn" type="button" data-action="dl-clear">${t('clearDone')}</button>
    </div>
  </div>

</div>
</div>
`;
