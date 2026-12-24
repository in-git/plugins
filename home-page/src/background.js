const HOME_URL = chrome.runtime.getURL('index.html');

async function openHomePage(query = '') {
  const targetUrl = `${HOME_URL}${query}`;
  const tabs = await chrome.tabs.query({ url: HOME_URL });
  const existing = tabs.find((tab) => tab.url?.startsWith(HOME_URL));

  if (existing?.id !== undefined) {
    await chrome.tabs.update(existing.id, { active: true, url: targetUrl });
    return;
  }

  await chrome.tabs.create({ url: targetUrl });
}

chrome.action.onClicked.addListener(() => {
  void openHomePage();
});

chrome.runtime.onMessageExternal.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'home:oauth-return') return false;
  const params = new URLSearchParams();
  if (message.oauth) params.set('oauth', String(message.oauth));
  if (message.oauth_error) params.set('oauth_error', String(message.oauth_error));
  if (message.code) params.set('code', String(message.code));
  const query = params.toString();
  void openHomePage(query ? `?${query}` : '').then(() => sendResponse({ ok: true }));
  return true;
});
