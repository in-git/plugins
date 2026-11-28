import React from 'react';

// 开关：受控组件，样式由 ui.css 提供
export function Switch({ checked, onChange, disabled = false, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={`et-switch${checked ? ' is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="et-switch-thumb" />
    </button>
  );
}

// 设置项行：左侧标题与说明，右侧控件
export function Field({ title, description, children }) {
  return (
    <div className="et-field">
      <div className="et-field-text">
        <div className="et-field-title">{title}</div>
        {description ? <div className="et-field-desc">{description}</div> : null}
      </div>
      <div className="et-field-control">{children}</div>
    </div>
  );
}
