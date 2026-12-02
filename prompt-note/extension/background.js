const TOGGLE_MESSAGE = 'toggle-promptnote-panel';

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
