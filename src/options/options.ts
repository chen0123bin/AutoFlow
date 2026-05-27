import "./options.css";
import { exportFlows, importFlows } from "../shared/importExport";
import { loadFlows, saveFlows } from "../shared/storage";

/** 设置状态提示文字。 */
function setMessage(root: HTMLElement, text: string): void {
  const message = root.querySelector<HTMLParagraphElement>("#message");
  if (message) message.textContent = text;
}

/** 渲染设置页，提供 JSON 导入和导出。 */
async function initOptionsPage(): Promise<void> {
  const root = document.querySelector<HTMLDivElement>("#options-root");
  if (!root) {
    throw new Error("未找到设置页挂载节点");
  }

  root.innerHTML = `
    <main class="options-page">
      <h1>AutoFlow 设置</h1>
      <div class="toolbar">
        <button id="export">导出 JSON</button>
        <button id="import">导入 JSON</button>
      </div>
      <textarea id="json" rows="16" aria-label="JSON 内容"></textarea>
      <p id="message" role="status"></p>
    </main>
  `;

  const jsonInput = root.querySelector<HTMLTextAreaElement>("#json");
  const exportButton = root.querySelector<HTMLButtonElement>("#export");
  const importButton = root.querySelector<HTMLButtonElement>("#import");
  if (!jsonInput || !exportButton || !importButton) {
    throw new Error("设置页控件创建失败");
  }

  exportButton.addEventListener("click", async () => {
    jsonInput.value = exportFlows(await loadFlows());
    setMessage(root, "已生成导出 JSON");
  });

  importButton.addEventListener("click", async () => {
    try {
      await saveFlows(importFlows(jsonInput.value));
      setMessage(root, "导入成功");
    } catch (error) {
      setMessage(root, error instanceof Error ? error.message : String(error));
    }
  });
}

void initOptionsPage();
