import "./options.css";

/** 初始化设置页的最小入口，后续任务会接入导入导出功能。 */
function initOptionsPage(): void {
  const root = document.querySelector<HTMLDivElement>("#options-root");
  if (!root) {
    throw new Error("未找到设置页挂载节点");
  }
  root.textContent = "AutoFlow 设置";
}

initOptionsPage();
