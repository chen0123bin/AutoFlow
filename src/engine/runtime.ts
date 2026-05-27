import type { FlowDefinition, FlowStep, RuntimeState } from "../shared/types";

export interface RuntimeResult {
  flow: FlowDefinition;
  runtime: RuntimeState;
}

/** 深拷贝流程，避免状态机修改调用方持有的对象。 */
function cloneFlow(flow: FlowDefinition): FlowDefinition {
  return structuredClone(flow);
}

/** 查找步骤索引，找不到时抛出包含步骤 ID 的错误。 */
function findStepIndex(flow: FlowDefinition, stepId: string): number {
  const index = flow.steps.findIndex((step) => step.id === stepId);
  if (index < 0) {
    throw new Error(`未找到步骤：${stepId}`);
  }
  return index;
}

/** 将指定索引的步骤置为运行中，并重置其后的步骤为未执行。 */
function runFromIndex(flow: FlowDefinition, index: number): RuntimeResult {
  const nextFlow = cloneFlow(flow);
  nextFlow.steps = nextFlow.steps.map((step, stepIndex): FlowStep => {
    if (stepIndex < index && step.status === "done") {
      return step;
    }
    if (stepIndex === index) {
      return { ...step, status: "running", lastError: "" };
    }
    return { ...step, status: "pending", lastError: "" };
  });

  return {
    flow: nextFlow,
    runtime: {
      flowId: nextFlow.id,
      status: "running",
      currentStepId: nextFlow.steps[index]?.id ?? "",
      error: ""
    }
  };
}

/** 从第一步开始运行流程。 */
export function startRun(flow: FlowDefinition): RuntimeResult {
  if (flow.steps.length === 0) {
    return {
      flow: cloneFlow(flow),
      runtime: {
        flowId: flow.id,
        status: "stopped",
        currentStepId: "",
        error: "流程没有步骤"
      }
    };
  }
  return runFromIndex(flow, 0);
}

/** 标记步骤完成，并把运行状态推进到下一步或停止。 */
export function markStepDone(flow: FlowDefinition, stepId: string): RuntimeResult {
  const nextFlow = cloneFlow(flow);
  const index = findStepIndex(nextFlow, stepId);
  nextFlow.steps[index] = { ...nextFlow.steps[index], status: "done", lastError: "" };

  const nextIndex = index + 1;
  if (nextIndex >= nextFlow.steps.length) {
    return {
      flow: nextFlow,
      runtime: {
        flowId: nextFlow.id,
        status: "stopped",
        currentStepId: "",
        error: ""
      }
    };
  }

  return runFromIndex(nextFlow, nextIndex);
}

/** 暂停在指定步骤，并记录用户可见的失败原因。 */
export function pauseAtStep(flow: FlowDefinition, stepId: string, error: string): RuntimeResult {
  const nextFlow = cloneFlow(flow);
  const index = findStepIndex(nextFlow, stepId);
  nextFlow.steps[index] = { ...nextFlow.steps[index], status: "running", lastError: error };

  return {
    flow: nextFlow,
    runtime: {
      flowId: nextFlow.id,
      status: "paused",
      currentStepId: stepId,
      error
    }
  };
}

/** 跳过指定步骤，把它记为完成后继续执行下一步。 */
export function skipStep(flow: FlowDefinition, stepId: string): RuntimeResult {
  return markStepDone(flow, stepId);
}

/** 从指定步骤开始运行，目标步骤之后全部重置为未执行。 */
export function jumpToStep(flow: FlowDefinition, stepId: string): RuntimeResult {
  const index = findStepIndex(flow, stepId);
  return runFromIndex(flow, index);
}

/** 停止当前运行，把进行中步骤恢复为未执行。 */
export function stopRun(flow: FlowDefinition): RuntimeResult {
  const nextFlow = cloneFlow(flow);
  nextFlow.steps = nextFlow.steps.map((step) => ({
    ...step,
    status: step.status === "running" ? "pending" : step.status
  }));

  return {
    flow: nextFlow,
    runtime: {
      flowId: nextFlow.id,
      status: "stopped",
      currentStepId: "",
      error: ""
    }
  };
}
