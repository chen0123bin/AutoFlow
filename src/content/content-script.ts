/** 初始化 Content Script，后续任务会接入元素点选和页面动作执行。 */
function initContentScript(): void {
  chrome.runtime.onMessage.addListener(() => false);
}

initContentScript();
