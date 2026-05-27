export type StepStatus = "pending" | "running" | "done";
export type FlowMode = "edit" | "run";
export type FlowRunStatus = "idle" | "running" | "paused" | "stopped";

export type StepType =
  | "openUrl"
  | "click"
  | "inputText"
  | "selectOption"
  | "waitForElement"
  | "scrollToElement"
  | "readText"
  | "assertText"
  | "keyboard";

export type LocatorStrategy =
  | "id"
  | "name"
  | "testId"
  | "ariaLabel"
  | "roleText"
  | "labelText"
  | "placeholder"
  | "css"
  | "xpath"
  | "text";

export interface ElementLocator {
  strategy: LocatorStrategy;
  value: string;
  score: number;
}

export interface StepTarget {
  elementType: string;
  locators: ElementLocator[];
}

export interface StepRetry {
  count: number;
  intervalMs: number;
}

export interface FlowStep {
  id: string;
  name: string;
  type: StepType;
  status: StepStatus;
  tabPolicy: "current" | "new" | "managed";
  managedTabId: number | null;
  target: StepTarget;
  params: Record<string, string>;
  retry: StepRetry;
  output: {
    variableName: string;
  };
  lastError: string;
}

export interface FlowDefinition {
  id: string;
  name: string;
  steps: FlowStep[];
  variables: Record<string, string>;
  defaultRetry: StepRetry;
  managedTabIds: number[];
}

export interface RuntimeState {
  flowId: string;
  status: FlowRunStatus;
  currentStepId: string;
  error: string;
}

export interface StoredState {
  flows: FlowDefinition[];
  runtime: RuntimeState | null;
}
