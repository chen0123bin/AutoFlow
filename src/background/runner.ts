import { jumpToStep, markStepDone, pauseAtStep, skipStep, startRun, stopRun, type RuntimeResult } from "../engine/runtime";
import type { FlowDefinition, FlowStep, RuntimeState } from "../shared/types";

export interface StepExecutionResult {
  variables?: Record<string, string>;
  managedTabId?: number;
}

export interface RunnerPorts {
  executeStep(flow: FlowDefinition, step: FlowStep): Promise<StepExecutionResult>;
  persist(flow: FlowDefinition, runtime: RuntimeState): Promise<void>;
  sleep(ms: number): Promise<void>;
  isRunActive?(): boolean;
}

/** 把单步执行结果合并回流程数据。 */
function mergeExecutionResult(flow: FlowDefinition, result: StepExecutionResult): FlowDefinition {
  const nextFlow = structuredClone(flow);
  if (result.variables) {
    nextFlow.variables = result.variables;
  }
  if (result.managedTabId !== undefined && !nextFlow.managedTabIds.includes(result.managedTabId)) {
    nextFlow.managedTabIds = [...nextFlow.managedTabIds, result.managedTabId];
  }
  return nextFlow;
}

/** 开始流程执行，返回第一步进入运行中的状态。 */
export function startFlowExecution(flow: FlowDefinition): RuntimeResult {
  return startRun(flow);
}

/** 停止流程执行，清理当前运行中步骤。 */
export function stopFlowExecution(flow: FlowDefinition): RuntimeResult {
  return stopRun(flow);
}

/** 暂停流程执行，保留当前运行步骤，等待用户接管。 */
export function pauseFlowExecution(flow: FlowDefinition, runtime: RuntimeState): RuntimeResult {
  if (!runtime.currentStepId) {
    return {
      flow,
      runtime: {
        ...runtime,
        status: "paused",
        error: ""
      }
    };
  }
  return pauseAtStep(flow, runtime.currentStepId, "");
}

/** 跳过指定步骤，并持久化跳过后的运行状态。 */
export async function skipFlowStep(flow: FlowDefinition, stepId: string, ports: RunnerPorts): Promise<RuntimeResult> {
  const result = skipStep(flow, stepId);
  await ports.persist(result.flow, result.runtime);
  return result;
}

/** 跳转到指定步骤，并持久化跳转后的运行状态。 */
export async function jumpFlowToStep(flow: FlowDefinition, stepId: string, ports: RunnerPorts): Promise<RuntimeResult> {
  const result = jumpToStep(flow, stepId);
  await ports.persist(result.flow, result.runtime);
  return result;
}

/** 执行当前步骤，成功后推进，失败重试耗尽后暂停。 */
export async function runCurrentStep(flow: FlowDefinition, runtime: RuntimeState, ports: RunnerPorts): Promise<RuntimeResult> {
  if (runtime.status !== "running") {
    return { flow, runtime };
  }
  if (ports.isRunActive && !ports.isRunActive()) {
    return { flow, runtime };
  }

  const step = flow.steps.find((item) => item.id === runtime.currentStepId);
  if (!step) {
    const stopped = stopRun(flow);
    await ports.persist(stopped.flow, stopped.runtime);
    return stopped;
  }

  const maxAttempt = Math.max(1, step.retry.count + 1);
  for (let attempt = 1; attempt <= maxAttempt; attempt += 1) {
    try {
      const executionResult = await ports.executeStep(flow, step);
      if (ports.isRunActive && !ports.isRunActive()) {
        return { flow, runtime };
      }
      const mergedFlow = mergeExecutionResult(flow, executionResult);
      const done = markStepDone(mergedFlow, step.id);
      await ports.persist(done.flow, done.runtime);

      // 步骤成功后继续推进，直到流程结束或某一步暂停。
      if (done.runtime.status === "running") {
        return runCurrentStep(done.flow, done.runtime, ports);
      }
      return done;
    } catch (error) {
      if (attempt >= maxAttempt) {
        const paused = pauseAtStep(flow, step.id, error instanceof Error ? error.message : String(error));
        await ports.persist(paused.flow, paused.runtime);
        return paused;
      }
      await ports.sleep(step.retry.intervalMs);
    }
  }

  const paused = pauseAtStep(flow, step.id, "步骤执行失败");
  await ports.persist(paused.flow, paused.runtime);
  return paused;
}
