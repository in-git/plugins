import React, { useEffect, useState } from 'react';
import { getSettings, onSettingsChanged, updateSettings } from '../shared/storage.js';
import { LANGUAGES } from '../shared/constants.js';
import { Field, Switch } from '../shared/ui.jsx';
import { reportColorScheme } from '../shared/theme.js';

function openShortcutSettings() {
  const isEdge = navigator.userAgent.includes('Edg/');
  const url = isEdge ? 'edge://extensions/shortcuts' : 'chrome://extensions/shortcuts';
  chrome.tabs.create({ url });
}

// 反馈交流入口：与仓库其它扩展一致，指向作者的 B 站空间
const FEEDBACK_URL = 'https://space.bilibili.com/3706965849016893';

export default function App() {
  const [settings, setSettings] = useState(null);
  const [shortcuts, setShortcuts] = useState({ selection: '', page: '' });

  const loadShortcut = () => {
    chrome.commands.getAll().then((list) => {
      const read = (name) => {
        const command = list.find((item) => item.name === name);
        return (command && command.shortcut) || '';
      };
      setShortcuts({ selection: read('translate-selection'), page: read('translate-page') });
    });
  };

  useEffect(() => {
    getSettings().then(setSettings);
    loadShortcut();

    const unsubscribe = onSettingsChanged(setSettings);
    window.addEventListener('focus', loadShortcut);
    return () => {
      unsubscribe();
      window.removeEventListener('focus', loadShortcut);
    };
  }, []);

  if (!settings) {
    return <div className="page-loading">加载中…</div>;
  }

  return (
    <div className="page">
      <header className="page-head">
        <h1>文龙翻译</h1>
        <p>按 Alt+Z 进入审查元素模式，点击页面元素后翻译该元素，再按一次取消；整页翻译会把译文插入原文下方，再按 Alt+Shift+Z 隐藏译文并恢复原文。每次都是即时请求，不保存历史。</p>
      </header>

      <section className="card">
        <h2>翻译行为</h2>
        <Field title="审查元素翻译" description="开启后按 Alt+Z 进入审查元素模式，点击元素后翻译；关闭后快捷键不响应">
          <Switch
            label="快捷键翻译"
            checked={settings.selectionEnabled}
            onChange={(value) => updateSettings({ selectionEnabled: value })}
          />
        </Field>
        <Field title="目标语言" description="默认翻译为所选语言，源语言自动检测">
          <select
            className="et-select"
            value={settings.targetLang}
            onChange={(event) => updateSettings({ targetLang: event.target.value })}
          >
            {LANGUAGES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.label}
              </option>
            ))}
          </select>
        </Field>
        <Field title="整页译文颜色" description="用于整页翻译插入的译文文字与左侧标记">
          <input
            type="color"
            className="et-color"
            value={settings.translationColor}
            onChange={(event) => updateSettings({ translationColor: event.target.value })}
            aria-label="整页译文颜色"
          />
          <span className="color-value">{settings.translationColor.toUpperCase()}</span>
        </Field>
      </section>

      <section className="card">
        <h2>快捷键</h2>
        <Field title="审查元素翻译" description="进入审查模式后再按一次即可取消">
          <span className="shortcut-badge">{shortcuts.selection || '未设置'}</span>
          <button type="button" className="et-button" onClick={openShortcutSettings}>
            修改
          </button>
        </Field>
        <Field title="整页翻译 / 隐藏译文" description="译文插入原文下方，再按一次即可隐藏译文并恢复原文">
          <span className="shortcut-badge">{shortcuts.page || 'Alt+Shift+Z（默认）'}</span>
          <button type="button" className="et-button" onClick={openShortcutSettings}>
            修改
          </button>
        </Field>
        <p className="note">
          浏览器不允许扩展直接写入快捷键，需要在扩展快捷键页中调整；整页翻译未绑定时，页面内会直接响应默认键 Alt+Shift+Z。
        </p>
      </section>

      <section className="card">
        <h2>翻译接口</h2>
        <p className="note">
          译文由 suapi 免费接口提供，无需密钥、自动检测源语言；该接口不可用时自动回退到 MyMemory。
        </p>
        <Field
          title="MyMemory 邮箱"
          description="可选。填写后匿名额度从 5000 字符/天提升到 50000 字符/天，会随兜底请求一起发出"
        >
          <input
            className="et-input mono-input"
            type="email"
            spellCheck={false}
            autoComplete="off"
            value={settings.mymemoryEmail}
            onChange={(event) => updateSettings({ mymemoryEmail: event.target.value })}
            placeholder="you@example.com"
          />
        </Field>
        <p className="note">两个接口都会收到选中的文本；免费额度均按 IP 计算，不提供密钥配置。</p>
      </section>

      <section className="card">
        <h2>反馈交流</h2>
        <Field title="关注B站" description="关注作者的 B 站空间，获取更多工具与更新">
          <a
            className="et-button feedback-link"
            href={FEEDBACK_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="关注B站"
          >
            关注B站
          </a>
        </Field>
      </section>

      <section className="card">
        <h2>说明</h2>
        <ul className="note-list">
          <li>选中文本与整页正文会发送到第三方翻译接口，扩展不做本地缓存与历史记录（整页译文仅在当前页面会话内复用）。</li>
          <li>输入框、地址栏、iframe、封闭 ShadowDOM、原生 PDF 与 Canvas 内容不参与翻译。</li>
          <li>整页翻译最多处理当前页面已加载的前 300 段可见文本，固定高度的容器可能出现排版错位。</li>
          <li>内置黑名单站点（邮箱、网银等）不触发整页翻译，选中文字按 Alt+Z 仍可翻译。</li>
          <li>仅适配 Chromium 内核浏览器，Manifest V3，不包含远程代码。</li>
        </ul>
      </section>
    </div>
  );
}
