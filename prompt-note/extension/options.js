const API_BASE_KEY = 'promptnoteApiBase';
const DEFAULT_API_BASE = 'https://a2eb76d3263cbb385.app.workbuddy.host/api?sharecode=AMYNFESSRT';

const input = document.getElementById('apiBase');
const status = document.getElementById('status');
const save = document.getElementById('save');

chrome.storage.local.get(API_BASE_KEY, (data) => {
  input.value = data[API_BASE_KEY] || DEFAULT_API_BASE;
});

save.addEventListener('click', () => {
  const value = input.value.trim().replace(/\/$/, '');
  if (!/^https?:\/\//.test(value)) {
    status.textContent = '请输入以 http:// 或 https:// 开头的地址';
    return;
  }
  chrome.storage.local.set({ [API_BASE_KEY]: value }, () => {
    status.textContent = '已保存，重新打开面板即可生效';
  });
});
