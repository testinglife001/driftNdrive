// 📁 extension/background.js
chrome.tabs.onCreated.addListener((tab) => {
  chrome.tabs.update(tab.id, { active: true });
});