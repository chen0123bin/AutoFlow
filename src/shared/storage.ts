import type { FlowDefinition, RuntimeState } from "./types";

const FLOWS_KEY = "autoflow.flows";
const RUNTIME_KEY = "autoflow.runtime";

/** 用回调形式封装 storage.get，兼容 Chrome 扩展环境的类型定义。 */
function getFromStorage<T>(key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(key, (result) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve(result[key] as T | undefined);
    });
  });
}

/** 用回调形式封装 storage.set，统一处理 Chrome runtime 错误。 */
function setToStorage(value: Record<string, unknown>): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set(value, () => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve();
    });
  });
}

/** 从 chrome.storage.local 读取全部流程。 */
export async function loadFlows(): Promise<FlowDefinition[]> {
  return (await getFromStorage<FlowDefinition[]>(FLOWS_KEY)) ?? [];
}

/** 保存全部流程到 chrome.storage.local。 */
export async function saveFlows(flows: FlowDefinition[]): Promise<void> {
  await setToStorage({ [FLOWS_KEY]: flows });
}

/** 保存当前运行状态，避免 Service Worker 生命周期导致状态丢失。 */
export async function saveRuntime(runtime: RuntimeState): Promise<void> {
  await setToStorage({ [RUNTIME_KEY]: runtime });
}

/** 读取最近一次运行状态。 */
export async function loadRuntime(): Promise<RuntimeState | null> {
  return (await getFromStorage<RuntimeState>(RUNTIME_KEY)) ?? null;
}
