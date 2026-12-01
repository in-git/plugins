// Shadow DOM 根节点与界面元素引用
import { TEMPLATE } from './template.js';

export let host = null;
export let shadow = null;

export const q = (selector) => shadow.querySelector(selector);

export let tip = null;
export let boxes = null;
export let areaOverlay = null;
export let areaRect = null;
export let areaTip = null;
export let areaToast = null;
export let modal = null;
export let dialog = null;
export let head = null;
export let numEl = null;
export let grid = null;
export let selectAll = null;

export function mountUi() {
  host = document.createElement('div');
  host.id = '__video_inspector_host__';
  document.documentElement.appendChild(host);

  shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = TEMPLATE;

  tip = q('.vi-tip');
  boxes = q('.vi-boxes');
  areaOverlay = q('.vi-area-overlay');
  areaRect = q('.vi-area-rect');
  areaTip = q('.vi-area-tip');
  areaToast = q('.vi-area-toast');
  modal = q('.vi-modal');
  dialog = q('.vi-dialog');
  head = q('.vi-head');
  numEl = q('.vi-count .num');
  grid = q('.vi-grid');
  selectAll = q('.vi-select-all');
}
