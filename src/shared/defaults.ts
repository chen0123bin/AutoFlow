import type { FlowDefinition, FlowStep, StepType } from "./types";

/** 生成简单唯一 ID，满足本地单用户流程编辑的第一版需求。 */
export function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/** 创建默认流程，保证新用户打开侧栏时有可编辑对象。 */
export function createDefaultFlow(name = "新流程"): FlowDefinition {
  return {
    id: createId("flow"),
    name,
    steps: [],
    variables: {},
    defaultRetry: {
      count: 3,
      intervalMs: 1000
    },
    managedTabIds: []
  };
}

/** 根据步骤类型生成用户可读的默认步骤名称。 */
export function getDefaultStepName(type: StepType): string {
  const names: Record<StepType, string> = {
    openUrl: "打开网页",
    click: "点击元素",
    inputText: "输入文本",
    selectOption: "选择下拉框",
    waitForElement: "等待元素",
    scrollToElement: "滚动到元素",
    readText: "读取文本",
    assertText: "断言文本",
    keyboard: "键盘事件"
  };
  return names[type];
}

/** 创建默认步骤，所有步骤从未执行状态开始。 */
export function createDefaultStep(type: StepType, name = getDefaultStepName(type)): FlowStep {
  return {
    id: createId("step"),
    name,
    type,
    status: "pending",
    tabPolicy: "current",
    managedTabId: null,
    target: {
      elementType: "",
      locators: []
    },
    params: {},
    retry: {
      count: 3,
      intervalMs: 1000
    },
    output: {
      variableName: ""
    },
    lastError: ""
  };
}
