import "./sidepanel.css";
import { createDefaultFlow, createDefaultStep, getDefaultStepName } from "../shared/defaults";
import { loadFlows, saveFlows } from "../shared/storage";
import type { FlowDefinition, FlowMode, FlowStep, StepStatus, StepType } from "../shared/types";
import { applyElementSelection, removeStep, resolveInitialFlows, updateStep, type ElementSelectionPayload } from "./model";

const STEP_TYPES: StepType[] = [
  "openUrl",
  "click",
  "inputText",
  "selectOption",
  "waitForElement",
  "scrollToElement",
  "readText",
  "assertText",
  "keyboard"
];

const STEP_TYPE_LABELS: Record<StepType, string> = {
  openUrl: "打开网页",
  click: "点击",
  inputText: "输入文本",
  selectOption: "选择下拉框",
  waitForElement: "等待元素",
  scrollToElement: "滚动到元素",
  readText: "读取文本",
  assertText: "断言文本",
  keyboard: "键盘事件"
};

const STEP_STATUS_LABELS: Record<StepStatus, string> = {
  pending: "未执行",
  running: "进行中",
  done: "已完成"
};

let mode: FlowMode = "edit";
let flow: FlowDefinition = createDefaultFlow("新流程");
let selectedStepId = "";
let statusMessage = "";

/** 转义 HTML 文本，避免用户输入破坏侧栏结构。 */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/** 获取当前选中的步骤。 */
function getSelectedStep(): FlowStep | undefined {
  return flow.steps.find((step) => step.id === selectedStepId);
}

/** 持久化当前流程并刷新界面。 */
async function persistAndRender(nextFlow = flow): Promise<void> {
  flow = nextFlow;
  await saveFlows([flow]);
  render();
}

/** 更新界面状态提示。 */
function setStatusMessage(message: string): void {
  statusMessage = message;
  render();
}

/** 添加新步骤并选中。 */
async function addStep(type: StepType): Promise<void> {
  const step = createDefaultStep(type, getDefaultStepName(type));
  selectedStepId = step.id;
  await persistAndRender({ ...flow, steps: [...flow.steps, step] });
}

/** 更新当前选中的步骤。 */
async function patchSelectedStep(updater: (step: FlowStep) => FlowStep): Promise<void> {
  if (!selectedStepId) return;
  await persistAndRender(updateStep(flow, selectedStepId, updater));
}

/** 安全解析参数 JSON，失败时保留原步骤数据。 */
function parseParamsJson(value: string): Record<string, string> {
  const parsed = JSON.parse(value) as unknown;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("参数必须是 JSON 对象");
  }
  return Object.fromEntries(Object.entries(parsed).map(([key, item]) => [key, String(item)]));
}

/** 渲染动作类型选项。 */
function renderTypeOptions(selectedType: StepType): string {
  return STEP_TYPES.map(
    (type) => `<option value="${type}" ${selectedType === type ? "selected" : ""}>${STEP_TYPE_LABELS[type]}</option>`
  ).join("");
}

/** 渲染步骤状态点和状态文本。 */
function renderStatus(step: FlowStep): string {
  return `<span class="status ${step.status}"></span><span class="status-label">${STEP_STATUS_LABELS[step.status]}</span>`;
}

/** 渲染定位候选摘要。 */
function renderLocatorSummary(step: FlowStep): string {
  if (step.target.locators.length === 0) return "未选择元素";
  const primary = step.target.locators[0];
  return `${step.target.elementType || "元素"} / ${primary.strategy}: ${primary.value}`;
}

/** 渲染步骤列表，运行模式下步骤行承担跳转或重试入口。 */
function renderStepList(): string {
  if (flow.steps.length === 0) {
    return `<p class="empty">暂无步骤</p>`;
  }

  return `
    <ol class="steps">
      ${flow.steps
        .map(
          (step, index) => `
            <li class="step ${step.id === selectedStepId ? "selected" : ""}" data-step-id="${step.id}">
              <div class="step-main">
                <span class="step-index">${index + 1}</span>
                <span class="step-name">${escapeHtml(step.name)}</span>
                <span class="step-type">${STEP_TYPE_LABELS[step.type]}</span>
              </div>
              <div class="step-state">${renderStatus(step)}</div>
              ${mode === "run" ? `<button class="icon-button skip" data-skip-id="${step.id}" title="跳过">⏭</button>` : ""}
            </li>
          `
        )
        .join("")}
    </ol>
  `;
}

/** 渲染编辑模式表单。 */
function renderEditor(): string {
  const step = getSelectedStep();
  if (!step) {
    return `<section class="workspace"><p class="empty">请选择或添加步骤</p></section>`;
  }

  const canSelectElement = step.type !== "openUrl" && step.type !== "keyboard";
  return `
    <section class="workspace">
      <div class="field-row">
        <label>步骤名称<input id="step-name" value="${escapeHtml(step.name)}" /></label>
        <label>动作类型<select id="step-type">${renderTypeOptions(step.type)}</select></label>
      </div>
      <div class="field-row">
        <label>标签页策略
          <select id="tab-policy">
            <option value="current" ${step.tabPolicy === "current" ? "selected" : ""}>当前标签页</option>
            <option value="new" ${step.tabPolicy === "new" ? "selected" : ""}>新标签页</option>
            <option value="managed" ${step.tabPolicy === "managed" ? "selected" : ""}>流程标签页</option>
          </select>
        </label>
        <label>元素类型<input id="element-type" value="${escapeHtml(step.target.elementType)}" /></label>
      </div>
      <div class="element-line">
        <span>${escapeHtml(renderLocatorSummary(step))}</span>
        <button id="select-element" ${canSelectElement ? "" : "disabled"}>选择元素</button>
      </div>
      <label>参数 JSON<textarea id="step-params" rows="5">${escapeHtml(JSON.stringify(step.params, null, 2))}</textarea></label>
      <div class="field-row">
        <label>输出变量<input id="output-variable" value="${escapeHtml(step.output.variableName)}" /></label>
        <label>重试次数<input id="retry-count" type="number" min="0" value="${step.retry.count}" /></label>
        <label>重试间隔 ms<input id="retry-interval" type="number" min="100" value="${step.retry.intervalMs}" /></label>
      </div>
      <div class="toolbar">
        <button id="delete-step">删除步骤</button>
      </div>
    </section>
  `;
}

/** 渲染运行模式控制区。 */
function renderRunner(): string {
  const runningStep = flow.steps.find((step) => step.status === "running");
  return `
    <section class="workspace">
      <div class="run-actions">
        <button id="start">开始</button>
        <button id="pause">暂停</button>
        <button id="stop">停止</button>
      </div>
      <div class="run-summary">
        <strong>${runningStep ? escapeHtml(runningStep.name) : "未运行"}</strong>
        <span>${runningStep?.lastError ? escapeHtml(runningStep.lastError) : " "}</span>
      </div>
    </section>
  `;
}

/** 绑定编辑模式表单事件。 */
function bindEditorEvents(root: HTMLDivElement): void {
  root.querySelector<HTMLInputElement>("#step-name")?.addEventListener("change", (event) => {
    void patchSelectedStep((step) => ({ ...step, name: (event.target as HTMLInputElement).value }));
  });
  root.querySelector<HTMLSelectElement>("#step-type")?.addEventListener("change", (event) => {
    const type = (event.target as HTMLSelectElement).value as StepType;
    void patchSelectedStep((step) => ({ ...step, type, name: getDefaultStepName(type) }));
  });
  root.querySelector<HTMLSelectElement>("#tab-policy")?.addEventListener("change", (event) => {
    const tabPolicy = (event.target as HTMLSelectElement).value as FlowStep["tabPolicy"];
    void patchSelectedStep((step) => ({ ...step, tabPolicy }));
  });
  root.querySelector<HTMLInputElement>("#element-type")?.addEventListener("change", (event) => {
    const elementType = (event.target as HTMLInputElement).value;
    void patchSelectedStep((step) => ({ ...step, target: { ...step.target, elementType } }));
  });
  root.querySelector<HTMLTextAreaElement>("#step-params")?.addEventListener("change", (event) => {
    try {
      const params = parseParamsJson((event.target as HTMLTextAreaElement).value);
      void patchSelectedStep((step) => ({ ...step, params }));
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : String(error));
    }
  });
  root.querySelector<HTMLInputElement>("#output-variable")?.addEventListener("change", (event) => {
    const variableName = (event.target as HTMLInputElement).value;
    void patchSelectedStep((step) => ({ ...step, output: { variableName } }));
  });
  root.querySelector<HTMLInputElement>("#retry-count")?.addEventListener("change", (event) => {
    const count = Number((event.target as HTMLInputElement).value);
    void patchSelectedStep((step) => ({ ...step, retry: { ...step.retry, count: Math.max(0, count) } }));
  });
  root.querySelector<HTMLInputElement>("#retry-interval")?.addEventListener("change", (event) => {
    const intervalMs = Number((event.target as HTMLInputElement).value);
    void patchSelectedStep((step) => ({ ...step, retry: { ...step.retry, intervalMs: Math.max(100, intervalMs) } }));
  });
  root.querySelector<HTMLButtonElement>("#select-element")?.addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "selectElement", stepId: selectedStepId }, (response) => {
      if (!response?.ok) setStatusMessage(response?.error ?? "启动元素选择失败");
    });
  });
  root.querySelector<HTMLButtonElement>("#delete-step")?.addEventListener("click", () => {
    const result = removeStep(flow, selectedStepId);
    selectedStepId = result.selectedStepId;
    void persistAndRender(result.flow);
  });
}

/** 绑定渲染后的 DOM 事件。 */
function bindEvents(root: HTMLDivElement): void {
  root.querySelector<HTMLButtonElement>("#add-step")?.addEventListener("click", () => {
    const type = root.querySelector<HTMLSelectElement>("#add-step-type")?.value as StepType | undefined;
    void addStep(type ?? "click");
  });
  root.querySelector<HTMLButtonElement>("#mode-edit")?.addEventListener("click", () => {
    mode = "edit";
    render();
  });
  root.querySelector<HTMLButtonElement>("#mode-run")?.addEventListener("click", () => {
    mode = "run";
    render();
  });
  root.querySelectorAll<HTMLLIElement>("[data-step-id]").forEach((item) => {
    item.addEventListener("click", () => {
      const stepId = item.dataset.stepId ?? "";
      selectedStepId = stepId;
      if (mode === "run") chrome.runtime.sendMessage({ type: "jumpToStep", stepId });
      render();
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-skip-id]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      chrome.runtime.sendMessage({ type: "skipStep", stepId: button.dataset.skipId });
    });
  });
  root.querySelector<HTMLButtonElement>("#start")?.addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "startFlow", flowId: flow.id });
  });
  root.querySelector<HTMLButtonElement>("#pause")?.addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "pauseFlow" });
  });
  root.querySelector<HTMLButtonElement>("#stop")?.addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "stopFlow" });
  });
  if (mode === "edit") bindEditorEvents(root);
}

/** 渲染 Side Panel 根界面。 */
function render(): void {
  const root = document.querySelector<HTMLDivElement>("#app");
  if (!root) throw new Error("未找到 Side Panel 挂载节点");
  root.innerHTML = `
    <main class="app">
      <header class="topbar">
        <div>
          <strong>${escapeHtml(flow.name)}</strong>
          <span>${flow.steps.length} 步</span>
        </div>
        <div class="segmented">
          <button id="mode-edit" class="${mode === "edit" ? "active" : ""}">编辑</button>
          <button id="mode-run" class="${mode === "run" ? "active" : ""}">运行</button>
        </div>
      </header>
      ${
        mode === "edit"
          ? `<div class="add-row">
              <select id="add-step-type">${renderTypeOptions("click")}</select>
              <button id="add-step">添加步骤</button>
            </div>`
          : ""
      }
      ${renderStepList()}
      ${mode === "edit" ? renderEditor() : renderRunner()}
      <p class="message">${escapeHtml(statusMessage)}</p>
    </main>
  `;
  bindEvents(root);
}

/** 处理 Content Script 发回的元素选择结果。 */
async function handleElementSelected(message: ElementSelectionPayload): Promise<void> {
  const nextFlow = applyElementSelection(flow, message);
  selectedStepId = message.stepId;
  statusMessage = "元素已选择";
  await persistAndRender(nextFlow);
}

/** 监听 storage 中的流程变化，同步运行状态。 */
function bindStorageChanges(): void {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    const changedFlows = changes["autoflow.flows"]?.newValue as FlowDefinition[] | undefined;
    if (!changedFlows?.length) return;
    flow = changedFlows.find((item) => item.id === flow.id) ?? changedFlows[0];
    selectedStepId = selectedStepId || flow.steps[0]?.id || "";
    render();
  });
}

/** 监听扩展消息，接收页面点选结果。 */
function bindRuntimeMessages(): void {
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === "elementSelected") {
      void handleElementSelected(message as ElementSelectionPayload);
    }
    return false;
  });
}

/** 初始化 Side Panel，加载本地流程，没有流程时创建默认流程。 */
async function initSidePanel(): Promise<void> {
  const flows = resolveInitialFlows(await loadFlows());
  flow = flows[0] ?? createDefaultFlow("新流程");
  selectedStepId = flow.steps[0]?.id ?? "";
  await saveFlows(flows);
  bindStorageChanges();
  bindRuntimeMessages();
  render();
}

void initSidePanel();
