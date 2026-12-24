import { useEffect, useState } from 'react';
import FileTree from './FileTree';
import { FolderIcon } from '../shared/icons';

// [禁止修改] 拖拽面板固定为左右结构：左侧目录树、右侧拖放区，不得改为上下结构
export default function Panel({
  open, over, hoverPanel, position, mode, tree, treeLoading, treeError,
  selectedId, expanded, onExpandedChange, dragVideoUrl,
  onSelectFolder, onRefreshTree
}) {
  const [hoverSide, setHoverSide] = useState(null);
  const [animKey, setAnimKey] = useState(0);
  useEffect(() => {
    if (!open) setHoverSide(null);
  }, [open]);

  if (!open) return null;

  const active = !!hoverSide || hoverPanel || over;

  return (
    <div
      style={{ left: position.x, top: position.y }}
      onMouseLeave={() => setHoverSide(null)}
      className={`ii-root pointer-events-auto fixed z-[2147483647] flex h-[300px] w-[560px] flex-row select-none overflow-hidden rounded-[16px] border bg-surface font-sans text-label shadow-[0_20px_60px_rgba(0,0,0,0.18),0_2px_10px_rgba(0,0,0,0.06)] transition-all duration-150 ${
        active ? 'opacity-100' : 'grayscale opacity-70'
      } ${
        over ? 'border-blue/70 ring-[3px] ring-blue/[0.16]' : 'border-separator/10'
      }`}
    >
      <div
        onMouseEnter={() => setHoverSide('left')}
        className="flex w-[200px] shrink-0 flex-col border-r border-separator/[0.08] bg-sidebar"
      >
        <FileTree
          nodes={tree}
          loading={treeLoading}
          error={treeError}
          selectedId={selectedId}
          expanded={expanded}
          onExpandedChange={onExpandedChange}
          onSelect={onSelectFolder}
          onRefresh={onRefreshTree}
          title={mode === 'local' ? '本地目录' : '浏览器目录'}
          large
        />
      </div>
      <div
        onMouseEnter={() => { setHoverSide('right'); setAnimKey((key) => key + 1); }}
        className="relative min-h-0 flex-1 overflow-y-auto bg-grouped/50 p-[12px]"
      >
        <div className={`flex h-full w-full flex-col items-center justify-center rounded-[12px] border-[1.5px] border-dashed transition-colors ${
          over ? 'border-blue/60 bg-blue/[0.07] text-blue' : 'border-separator/[0.14] text-secondary/55'
        }`}>
          <div className="flex h-[50%] w-[50%] items-center justify-center">
            <DropAnimation key={animKey} />
          </div>
          <div className="mt-[10px] flex max-w-[90%] items-center gap-[5px] rounded-full bg-surface px-[10px] py-[4px] text-[11px] text-secondary shadow-sm">
            <FolderIcon className="h-[12px] w-[12px] shrink-0" />
            <span className="truncate">{dragVideoUrl ? '含视频' : '未分类'}</span>
          </div>
        </div>
        {over && (
          <div className="pointer-events-none absolute inset-0 rounded-[10px] border-2 border-dashed border-blue/60 bg-blue/[0.06]" />
        )}
      </div>
    </div>
  );
}

export function UploadStatus({ status }) {
  if (!status) return null;
  const busy = status.phase === 'preparing' || status.phase === 'uploading';
  const ok = status.phase === 'success';
  const color = busy ? '#007AFF' : ok ? '#10B981' : '#EF4444';
  return (
    <>
      <style>{'@keyframes ii-status-spin{to{transform:rotate(360deg)}}@keyframes ii-status-bar{0%{transform:translateX(-100%)}100%{transform:translateX(350%)}}'}</style>
      <div
        data-image-ie-status={status.phase}
        style={{
          position: 'relative',
          overflow: 'hidden',
          pointerEvents: 'none',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          maxWidth: 'min(420px, 90vw)',
          padding: '10px 16px',
          borderRadius: 10,
          border: busy ? '1px solid rgba(0,122,255,0.28)' : ok ? '1px solid rgba(16,185,129,0.35)' : '1px solid rgba(239,68,68,0.35)',
          background: '#ffffff',
          color: '#1d1d1f',
          boxShadow: '0 10px 30px rgba(0,0,0,0.18)',
          font: '13px/1.4 -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei UI", sans-serif'
        }}
      >
        {busy ? (
          <span style={{
            width: 14,
            height: 14,
            borderRadius: '50%',
            border: '2px solid rgba(0,122,255,0.2)',
            borderTopColor: '#007AFF',
            animation: 'ii-status-spin 0.7s linear infinite',
            flexShrink: 0
          }} />
        ) : (
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: color, flexShrink: 0 }} />
        )}
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{status.text}</span>
        {busy && (
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, background: 'rgba(0,122,255,0.12)' }}>
            <div style={{ height: '100%', width: '35%', background: '#007AFF', animation: 'ii-status-bar 1.1s ease-in-out infinite' }} />
          </div>
        )}
      </div>
    </>
  );
}

// 彩色文件夹上传动画，SMIL 驱动，随 key 重挂载重播，无外部资源依赖
function DropAnimation() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="16 24 128 128" className="h-full w-full" aria-hidden="true">
      <defs>
        <radialGradient id="iiDropGlow" cx="50%" cy="52%" r="50%">
          <stop offset="0%" stopColor="#DBEAFE" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#DBEAFE" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="iiDropFolderBack" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFE18C" />
          <stop offset="100%" stopColor="#EFA72C" />
        </linearGradient>
        <linearGradient id="iiDropFolderFront" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFE89E" />
          <stop offset="100%" stopColor="#F5B53C" />
        </linearGradient>
        <linearGradient id="iiDropCardA" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
        <linearGradient id="iiDropCardB" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </linearGradient>
        <linearGradient id="iiDropBadge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5B95FF" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
        <filter id="iiDropShadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#1E3A8A" floodOpacity="0.14" />
        </filter>
      </defs>

      <circle cx="80" cy="82" r="66" fill="url(#iiDropGlow)" />
      <ellipse cx="80" cy="130" rx="38" ry="6" fill="#93C5FD" opacity="0.3">
        <animate attributeName="rx" values="38;34;38" dur="2.4s" repeatCount="indefinite" />
      </ellipse>

      <path
        d="M36 68a8 8 0 0 1 8-8h20l8 9h44a8 8 0 0 1 8 8v41a8 8 0 0 1-8 8H44a8 8 0 0 1-8-8Z"
        fill="url(#iiDropFolderBack)"
      />

      <g>
        <animateTransform
          attributeName="transform" type="translate" dur="2.4s" repeatCount="indefinite"
          values="0 20;0 -2;0 -6;0 20" keyTimes="0;0.38;0.58;1"
          calcMode="spline" keySplines="0.16 1 0.3 1;0.42 0 0.58 1;0.42 0 0.58 1"
        />
        <g filter="url(#iiDropShadow)">
          <rect x="52" y="48" width="30" height="38" rx="5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.2" />
          <rect x="55" y="51" width="24" height="24" rx="3" fill="url(#iiDropCardA)" />
          <circle cx="73" cy="57" r="3" fill="#FEF08A" />
          <path d="M55 74l7-8 5 5 4-4 8 7Z" fill="#FFFFFF" fillOpacity="0.85" />
          <rect x="56" y="79" width="16" height="2.6" rx="1.3" fill="#CBD5E1" />
          <rect x="56" y="83" width="10" height="2.6" rx="1.3" fill="#E2E8F0" />
        </g>
      </g>

      <g>
        <animateTransform
          attributeName="transform" type="translate" dur="2.4s" begin="0.22s" repeatCount="indefinite"
          values="0 26;0 0;0 -4;0 26" keyTimes="0;0.38;0.58;1"
          calcMode="spline" keySplines="0.16 1 0.3 1;0.42 0 0.58 1;0.42 0 0.58 1"
        />
        <g transform="rotate(9 93 66)" filter="url(#iiDropShadow)">
          <rect x="78" y="46" width="30" height="38" rx="5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.2" />
          <rect x="81" y="49" width="24" height="24" rx="3" fill="url(#iiDropCardB)" />
          <circle cx="99" cy="55" r="3" fill="#FEF9C3" />
          <path d="M81 72l7-7 5 4 4-3 8 6Z" fill="#FFFFFF" fillOpacity="0.85" />
          <rect x="82" y="77" width="16" height="2.6" rx="1.3" fill="#CBD5E1" />
          <rect x="82" y="81" width="10" height="2.6" rx="1.3" fill="#E2E8F0" />
        </g>
      </g>

      <path
        d="M32 84a6 6 0 0 1 6-6h84a6 6 0 0 1 6 6v38a8 8 0 0 1-8 8H40a8 8 0 0 1-8-8Z"
        fill="url(#iiDropFolderFront)" stroke="#E9A52F" strokeWidth="1.4" filter="url(#iiDropShadow)"
      />
      <path d="M37 85h86" stroke="#FFF5CE" strokeWidth="2" strokeLinecap="round" opacity="0.75" />

      <g>
        <animateTransform
          attributeName="transform" type="translate" dur="2.4s" repeatCount="indefinite"
          values="0 4;0 -4;0 4" keyTimes="0;0.5;1"
          calcMode="spline" keySplines="0.42 0 0.58 1;0.42 0 0.58 1"
        />
        <circle cx="80" cy="100" r="18" fill="none" stroke="#60A5FA" strokeWidth="2" opacity="0.55">
          <animate attributeName="r" values="18;27;18" dur="2.4s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.55;0;0.55" dur="2.4s" repeatCount="indefinite" />
        </circle>
        <circle cx="80" cy="100" r="18" fill="url(#iiDropBadge)" filter="url(#iiDropShadow)" />
        <path
          d="M80 108V92m0 0-6 6m6-6 6 6" fill="none" stroke="#FFFFFF"
          strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
        />
      </g>

      <g fill="#60A5FA">
        <path d="M34 42l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z">
          <animate attributeName="opacity" values="0.2;0.9;0.2" dur="2.4s" repeatCount="indefinite" />
        </path>
        <path d="M124 40l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6Z" fill="#FBBF24">
          <animate attributeName="opacity" values="0.9;0.2;0.9" dur="2.4s" repeatCount="indefinite" />
        </path>
        <circle cx="133" cy="78" r="2.4" fill="#93C5FD">
          <animate attributeName="opacity" values="0.2;0.85;0.2" dur="2.4s" begin="0.4s" repeatCount="indefinite" />
        </circle>
        <circle cx="26" cy="88" r="2" fill="#FBBF24">
          <animate attributeName="opacity" values="0.85;0.2;0.85" dur="2.4s" begin="0.6s" repeatCount="indefinite" />
        </circle>
      </g>
    </svg>
  );
}
