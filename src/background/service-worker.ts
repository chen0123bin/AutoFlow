/** 注册扩展安装事件，确保 Service Worker 入口可被 Chrome 加载。 */
function registerInstallListener(): void {
  chrome.runtime.onInstalled.addListener(() => {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  });
}

registerInstallListener();
