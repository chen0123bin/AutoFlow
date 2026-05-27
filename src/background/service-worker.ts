import {
  jumpFlowToStep,
  pauseFlowExecution,
  runCurrentStep,
  skipFlowStep,
  startFlowExecution,
  stopFlowExecution,
  type RunnerPorts,
  type StepExecutionResult
} from "./runner";
import { sendTabMessageWithContentScriptFallback, type TabMessagingPorts } from "./tabMessaging";
import { loadFlows, saveFlows, saveRuntime } from "../shared/storage";
import type { ElementLocator, FlowDefinition, FlowStep, RuntimeState } from "../shared/types";
import { replaceVariables } from "../shared/variables";

let activeFlow: FlowDefinition | null = null;
let activeRuntime: RuntimeState | null = null;
let runGeneration = 0;

/** 等待指定标签页加载完成，避免打开网页后立即执行下一步。 */
function waitForTabComplete(tabId: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      resolve();
    }, 10000);

    const listener = (updatedTabId: number, changeInfo: chrome.tabs.TabChangeInfo): void => {
      if (updatedTabId === tabId && changeInfo.status === "complete") {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    };

    chrome.tabs.onUpdated.addListener(listener);
  });
}

/** 查询当前窗口活动标签页 ID。 */
async function getActiveTabId(): Promise<number> {
  const [currentTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (currentTab?.id === undefined) throw new Error("未找到当前标签页");
  return currentTab.id;
}

/** 使用 Chrome API 向指定标签页发送消息。 */
async function sendChromeTabMessage(tabId: number, message: unknown): Promise<unknown> {
  return chrome.tabs.sendMessage(tabId, message);
}

/** 动态注入 AutoFlow 的 Content Script，修复扩展重载后旧页面没有接收端的问题。 */
async function injectAutoFlowContentScript(tabId: number): Promise<void> {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["assets/content-script.js"]
  });
}

const tabMessagingPorts: TabMessagingPorts = {
  sendMessage: sendChromeTabMessage,
  injectContentScript: injectAutoFlowContentScript
};

/** 根据步骤策略解析执行标签页。 */
async function resolveTabId(flow: FlowDefinition, step: FlowStep): Promise<number> {
  if (step.tabPolicy === "managed") {
    if (step.managedTabId !== null) return step.managedTabId;
    const lastManagedTabId = flow.managedTabIds.at(-1);
    if (lastManagedTabId !== undefined) return lastManagedTabId;
  }
  return getActiveTabId();
}

/** 执行打开网页步骤，并按策略创建或更新标签页。 */
async function executeOpenUrl(flow: FlowDefinition, step: FlowStep): Promise<StepExecutionResult> {
  const url = replaceVariables(step.params.url ?? "", flow.variables);
  if (!url) throw new Error("打开网页缺少 URL");

  if (step.tabPolicy === "new") {
    const tab = await chrome.tabs.create({ url, active: true });
    if (tab.id === undefined) throw new Error("新建标签页失败");
    await waitForTabComplete(tab.id);
    return { managedTabId: tab.id };
  }

  const tabId = await resolveTabId(flow, step);
  await chrome.tabs.update(tabId, { url, active: true });
  await waitForTabComplete(tabId);
  return {};
}

/** 向 Content Script 发送步骤执行命令。 */
async function executeInContent(flow: FlowDefinition, step: FlowStep): Promise<StepExecutionResult> {
  const tabId = await resolveTabId(flow, step);
  const response = (await sendTabMessageWithContentScriptFallback(
    tabId,
    {
      type: "executeStep",
      step,
      variables: flow.variables
    },
    tabMessagingPorts
  )) as { ok?: boolean; error?: string; variables?: FlowDefinition["variables"] };
  if (!response?.ok) {
    throw new Error(response?.error ?? "页面动作执行失败");
  }
  return { variables: response.variables ?? flow.variables };
}

/** 创建调度器端口，把核心调度逻辑连接到 Chrome API 和 storage。 */
function createRunnerPorts(generation = runGeneration): RunnerPorts {
  return {
    executeStep(flow, step) {
      return step.type === "openUrl" ? executeOpenUrl(flow, step) : executeInContent(flow, step);
    },
    async persist(flow, runtime) {
      activeFlow = flow;
      activeRuntime = runtime;
      const flows = await loadFlows();
      const nextFlows = flows.some((item) => item.id === flow.id)
        ? flows.map((item) => (item.id === flow.id ? flow : item))
        : [...flows, flow];
      await saveFlows(nextFlows);
      await saveRuntime(runtime);
    },
    sleep(ms) {
      return new Promise((resolve) => setTimeout(resolve, ms));
    },
    isRunActive() {
      return generation === runGeneration && activeRuntime?.status === "running";
    }
  };
}

/** 启动指定流程，并异步执行到完成或暂停。 */
async function startFlow(flowId: string): Promise<void> {
  const flows = await loadFlows();
  const flow = flows.find((item) => item.id === flowId);
  if (!flow) throw new Error("未找到流程");
  runGeneration += 1;
  const started = startFlowExecution(flow);
  activeFlow = started.flow;
  activeRuntime = started.runtime;
  const ports = createRunnerPorts(runGeneration);
  await ports.persist(activeFlow, activeRuntime);
  void runCurrentStep(activeFlow, activeRuntime, ports);
}

/** 对当前活动流程执行跳过、跳转、停止等手动接管动作。 */
async function handleRunControl(message: { type: string; stepId?: string }): Promise<void> {
  if (!activeFlow) {
    const flows = await loadFlows();
    activeFlow = flows[0] ?? null;
  }
  if (!activeFlow) throw new Error("没有正在运行的流程");

  runGeneration += 1;
  const ports = createRunnerPorts(runGeneration);
  if (message.type === "skipStep" && message.stepId) {
    const skipped = await skipFlowStep(activeFlow, message.stepId, ports);
    if (skipped.runtime.status === "running") void runCurrentStep(skipped.flow, skipped.runtime, ports);
    return;
  }
  if (message.type === "jumpToStep" && message.stepId) {
    const jumped = await jumpFlowToStep(activeFlow, message.stepId, ports);
    void runCurrentStep(jumped.flow, jumped.runtime, ports);
    return;
  }
  if (message.type === "pauseFlow") {
    const runtime = activeRuntime ?? {
      flowId: activeFlow.id,
      status: "running" as const,
      currentStepId: activeFlow.steps.find((step) => step.status === "running")?.id ?? "",
      error: ""
    };
    const paused = pauseFlowExecution(activeFlow, runtime);
    await ports.persist(paused.flow, paused.runtime);
    return;
  }
  if (message.type === "stopFlow") {
    const stopped = stopFlowExecution(activeFlow);
    await ports.persist(stopped.flow, stopped.runtime);
  }
}

/** 在当前活动标签页启动元素选择模式。 */
async function startElementSelection(stepId: string): Promise<void> {
  const tabId = await getActiveTabId();
  await sendTabMessageWithContentScriptFallback(tabId, { type: "startElementSelection", stepId }, tabMessagingPorts);
}

/** 保存 Content Script 发回的元素选择结果。 */
async function saveElementSelection(message: { stepId: string; elementType: string; locators: ElementLocator[] }): Promise<void> {
  const flows = await loadFlows();
  const nextFlows = flows.map((item) => ({
    ...item,
    steps: item.steps.map((step) =>
      step.id === message.stepId
        ? {
            ...step,
            target: {
              elementType: message.elementType,
              locators: message.locators
            }
          }
        : step
    )
  }));
  await saveFlows(nextFlows);
  activeFlow = activeFlow
    ? nextFlows.find((item) => item.id === activeFlow?.id) ?? activeFlow
    : nextFlows.find((item) => item.steps.some((step) => step.id === message.stepId)) ?? null;
}

/** 初始化 Service Worker 事件和消息监听。 */
function initServiceWorker(): void {
  chrome.runtime.onInstalled.addListener(() => {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  });

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    void (async () => {
      try {
        if (message.type === "startFlow") {
          await startFlow(message.flowId);
          sendResponse({ ok: true });
          return;
        }
        if (message.type === "skipStep" || message.type === "jumpToStep" || message.type === "pauseFlow" || message.type === "stopFlow") {
          await handleRunControl(message);
          sendResponse({ ok: true });
          return;
        }
        if (message.type === "selectElement") {
          await startElementSelection(message.stepId);
          sendResponse({ ok: true });
          return;
        }
        if (message.type === "elementSelected") {
          await saveElementSelection(message);
          sendResponse({ ok: true });
          return;
        }
        sendResponse({ ok: false, error: "未知消息类型" });
      } catch (error) {
        sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) });
      }
    })();
    return true;
  });
}

initServiceWorker();
