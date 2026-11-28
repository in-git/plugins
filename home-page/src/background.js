const HOME_URL = chrome.runtime.getURL('index.html');

async function openHomePage() {
  const tabs = await chrome.tabs.query({ url: HOME_URL });
  const existing = tabs.find((tab) => tab.url === HOME_URL);

  if (existing?.id !== undefined) {
    await chrome.tabs.update(existing.id, { active: true });
    return;
  }

  await chrome.tabs.create({ url: HOME_URL });
}

chrome.action.onClicked.addListener(() => {
  void openHomePage();
});
