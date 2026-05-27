import type { FlowStep } from "../shared/types";
import { executeContentStep } from "./actions";
import { buildLocators } from "./locator";

let selectingStepId = "";
let hoverBox: HTMLDivElement | null = null;

/** 创建或复用元素高亮框。 */
function ensureHoverBox(): HTMLDivElement {
  if (hoverBox) return hoverBox;
  hoverBox = document.createElement("div");
  hoverBox.style.position = "fixed";
  hoverBox.style.pointerEvents = "none";
  hoverBox.style.zIndex = "2147483647";
  hoverBox.style.border = "2px solid #2f6fed";
  hoverBox.style.background = "rgba(47, 111, 237, 0.12)";
  document.documentElement.appendChild(hoverBox);
  return hoverBox;
}

/** 根据鼠标下方元素更新高亮框位置。 */
function updateHoverBox(element: Element): void {
  const rect = element.getBoundingClientRect();
  const box = ensureHoverBox();
  box.style.left = `${rect.left}px`;
  box.style.top = `${rect.top}px`;
  box.style.width = `${rect.width}px`;
  box.style.height = `${rect.height}px`;
}

/** 清理元素选择模式产生的监听和高亮框。 */
function stopElementSelection(): void {
  selectingStepId = "";
  document.removeEventListener("mousemove", handleSelectMove, true);
  document.removeEventListener("click", handleSelectClick, true);
  hoverBox?.remove();
  hoverBox = null;
}

/** 处理选择模式下的鼠标移动。 */
function handleSelectMove(event: MouseEvent): void {
  const element = event.target;
  if (element instanceof Element && element !== hoverBox) {
    updateHoverBox(element);
  }
}

/** 处理选择模式下的元素点击，并把定位候选发回扩展。 */
function handleSelectClick(event: MouseEvent): void {
  event.preventDefault();
  event.stopPropagation();

  const element = event.target;
  if (!(element instanceof Element)) return;

  chrome.runtime.sendMessage({
    type: "elementSelected",
    stepId: selectingStepId,
    elementType: element.tagName.toLowerCase(),
    locators: buildLocators(element)
  });
  stopElementSelection();
}

/** 开始页面元素点选模式。 */
function startElementSelection(stepId: string): void {
  stopElementSelection();
  selectingStepId = stepId;
  document.addEventListener("mousemove", handleSelectMove, true);
  document.addEventListener("click", handleSelectClick, true);
}

/** 初始化 Content Script 消息监听。 */
function initContentScript(): void {
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === "startElementSelection") {
      startElementSelection(message.stepId);
      sendResponse({ ok: true });
      return true;
    }

    if (message.type === "executeStep") {
      const variables = { ...(message.variables ?? {}) };
      executeContentStep(message.step as FlowStep, variables)
        .then(() => sendResponse({ ok: true, variables }))
        .catch((error: unknown) => sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) }));
      return true;
    }

    return false;
  });
}

initContentScript();
