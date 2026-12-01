import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LANGUAGE_MAP } from '../shared/constants.js';

const MARGIN = 8;
// 与选区保持更明显的间距，避免卡片挤住原文
const GAP = 16;
const MAX_WIDTH = 360;

// 面板内部按钮等复制能力，避免 content 脚本写进页面 DOM
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch (error) {
    // 部分站点无剪贴板权限时降级
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.cssText = 'position:fixed;top:-1000px;opacity:0;';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    document.execCommand('copy');
  } catch (error) {
    // 忽略：复制失败时按钮仍会恢复
  }
  textarea.remove();
}

export default function Panel({
  visible,
  status,
  original,
  translated,
  detectedLang,
  targetLang,
  truncated,
  errorText,
  provider,
  anchor,
  translationColor = '#5a77ed',
  onColorChange,
  onClose,
  onTranslatePage,
}) {
  const panelRef = useRef(null);
  const copyTimer = useRef(0);
  const [position, setPosition] = useState(null);
  const [copied, setCopied] = useState(false);

  // 先渲染测量真实高度，再按视口边缘避让定位
  useLayoutEffect(() => {
    if (!visible || !anchor) return undefined;

    const place = () => {
      const node = panelRef.current;
      if (!node) return;
      const width = Math.min(MAX_WIDTH, window.innerWidth - MARGIN * 2);
      // 先恢复自然高度再测量，避免上一次的限高影响本次判断
      node.style.maxHeight = 'none';
      const height = node.offsetHeight;

      let left = anchor.left + anchor.width / 2 - width / 2;
      left = Math.max(MARGIN, Math.min(left, window.innerWidth - width - MARGIN));

      const belowTop = anchor.bottom + GAP;
      const belowSpace = Math.max(0, window.innerHeight - MARGIN - belowTop);
      const aboveSpace = Math.max(0, anchor.top - GAP - MARGIN);
      // 优先放在原文下方；空间不足时选更宽的一侧，并限制高度，
      // 保证卡片始终不覆盖选中的原文
      const placeBelow = height <= belowSpace || belowSpace >= aboveSpace;
      const maxHeight = placeBelow ? belowSpace : aboveSpace;
      const top = placeBelow
        ? belowTop
        : Math.max(MARGIN, anchor.top - GAP - Math.min(height, maxHeight));

      setPosition({ left, top, width, maxHeight });
    };

    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [visible, anchor, status, translated, errorText]);

  useEffect(() => () => clearTimeout(copyTimer.current), []);

  if (!visible) return null;

  const style = {
    left: `${position ? position.left : 0}px`,
    top: `${position ? position.top : 0}px`,
    width: `${position ? position.width : MAX_WIDTH}px`,
    maxHeight: position ? `${position.maxHeight}px` : undefined,
    visibility: position ? 'visible' : 'hidden',
  };

  const sourceLabel = detectedLang ? LANGUAGE_MAP[detectedLang] || detectedLang.toUpperCase() : '自动检测';
  const targetLabel = LANGUAGE_MAP[targetLang] || targetLang;

  const handleCopy = async () => {
    await copyText(translated);
    setCopied(true);
    clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div className="et-panel" role="dialog" aria-label="文龙翻译" ref={panelRef} style={style}>
      <div className="et-decor" aria-hidden="true">
        <span className="et-planet" />
      </div>

      <div className="et-head">
        <div className="et-heading">
          <h2 className="et-title">
            <span className="et-title-from">{sourceLabel}</span>
            <span className="et-title-to">{targetLabel}</span>
          </h2>
          <p className="et-subtitle">Alt+Z 取消</p>
        </div>
        <button className="et-icon" type="button" title="关闭" aria-label="关闭" onClick={onClose}>
          ✕
        </button>
      </div>

      <div className="et-body" aria-live="polite" aria-busy={status === 'loading'}>
        {status === 'loading' && (
          <div className="et-loading">
            <span className="et-spinner" aria-hidden="true" />
            翻译中…
          </div>
        )}

        {status === 'error' && <p className="et-error">{errorText}</p>}

        {status === 'done' && (
          <>
            <div className="et-field">
              <p className="et-original">{original}</p>
              <div className="et-result">
                <p className="et-translated">{translated}</p>
              </div>
            </div>
            <span className="et-count">{translated.length} 字</span>
            {truncated && <p className="et-hint">原文过长，已截取前 1000 字</p>}
            {provider === 'mymemory' && (
              <p className="et-source">主接口暂不可用，已切换备用接口</p>
            )}
          </>
        )}
      </div>

      <div className="et-foot">
        {status === 'done' ? (
          <label className="et-color-field">
            <span>译文色</span>
            <input
              type="color"
              className="et-color"
              value={translationColor}
              onChange={(event) => onColorChange && onColorChange(event.target.value)}
              aria-label="整页译文颜色"
            />
          </label>
        ) : (
          <span />
        )}
        <div className="et-actions">
          <button
            className="et-btn-ghost"
            type="button"
            title="翻译整页 / 隐藏译文（Alt+Shift+Z）"
            onClick={onTranslatePage}
          >
            整页翻译
          </button>
          {status === 'done' && (
            <>
              <button className="et-btn-ghost" type="button" onClick={onClose}>
                关闭
              </button>
              <button className="et-btn" type="button" onClick={handleCopy}>
                {copied ? '已复制' : '复制'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
