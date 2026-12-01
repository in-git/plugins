import React, { useEffect, useState } from 'react';
import { getSettings, onSettingsChanged, updateSettings } from '../shared/storage.js';
import { LANGUAGES } from '../shared/constants.js';
import { Field, Switch } from '../shared/ui.jsx';
import { reportColorScheme } from '../shared/theme.js';

export default function App() {
  const [settings, setSettings] = useState(null);
  const [shortcuts, setShortcuts] = useState({ selection: '', page: '' });

  useEffect(() => {
    getSettings().then(setSettings);
    const unsubscribe = onSettingsChanged(setSettings);
    chrome.commands.getAll().then((list) => {
      const read = (name) => {
        const command = list.find((item) => item.name === name);
        return (command && command.shortcut) || '';
      };
      setShortcuts({ selection: read('translate-selection'), page: read('translate-page') });
    });
    return unsubscribe;
  }, []);

  if (!settings) {
    return <div className="popup-loading">加载中…</div>;
  }

  return (
    <div className="popup">
      <header className="popup-head">
        <span className="popup-title">文龙翻译</span>
        <span className="popup-shortcut">{shortcuts.selection || '未设置快捷键'}</span>
      </header>

      <p className="popup-hint">整页翻译：{shortcuts.page || 'Alt+Shift+Z（默认）'}，再按一次隐藏译文/恢复原文</p>

      <Field title="快捷键翻译" description="开启后按 Alt+Z 进入审查元素模式，点击元素后翻译；再按一次取消">
        <Switch
          label="快捷键翻译"
          checked={settings.selectionEnabled}
          onChange={(value) => updateSettings({ selectionEnabled: value })}
        />
      </Field>

      <Field title="目标语言">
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

      <Field title="译文颜色" description="整页翻译的译文颜色">
        <input
          type="color"
          className="et-color"
          value={settings.translationColor}
          onChange={(event) => updateSettings({ translationColor: event.target.value })}
          aria-label="整页译文颜色"
        />
        <span className="color-value">{settings.translationColor.toUpperCase()}</span>
      </Field>

      <footer className="popup-foot">
        <button type="button" className="et-button primary" onClick={() => chrome.runtime.openOptionsPage()}>
          打开设置
        </button>
      </footer>
    </div>
  );
}
