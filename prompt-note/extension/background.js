const TOGGLE_MESSAGE = 'toggle-promptnote-panel';
const AUTH_TOKEN_KEY = 'promptnote:auth_token';

chrome.runtime.onMessage.addListener((message) => {
  if (!message) return;
  if (message.type === 'promptnote:setAuthToken') {
    void chrome.storage.local.set({ [AUTH_TOKEN_KEY]: message.token });
  } else if (message.type === 'promptnote:clearAuthToken') {
    void chrome.storage.local.remove([AUTH_TOKEN_KEY]);
  }
});

chrome.action.onClicked.addListener((tab) => {
  void togglePanel(tab && tab.id);
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== TOGGLE_MESSAGE) return;
  void chrome.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
    void togglePanel(tabs[0] && tabs[0].id);
  });
});

async function togglePanel(tabId) {
  if (tabId == null) return;
  try {
    await chrome.tabs.sendMessage(tabId, { type: TOGGLE_MESSAGE });
  } catch {
    // 当前页面不支持内容脚本注入（如 edge://、扩展商店）时不再打开新窗口。
    // 切换到普通网页，或刷新页面让内容脚本重新注入后再点击。
  }
}
