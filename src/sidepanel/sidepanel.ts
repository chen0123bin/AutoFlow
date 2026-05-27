import "./sidepanel.css";

/** 初始化 Side Panel 的最小入口，后续任务会替换为真实工作台。 */
function initSidePanel(): void {
  const app = document.querySelector<HTMLDivElement>("#app");
  if (!app) {
    throw new Error("未找到 Side Panel 挂载节点");
  }
  app.textContent = "AutoFlow";
}

initSidePanel();
