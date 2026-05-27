import type { ElementLocator, FlowDefinition, FlowStep } from "../shared/types";

export interface ElementSelectionPayload {
  stepId: string;
  elementType: string;
  locators: ElementLocator[];
}

/** 更新指定步骤，并返回新的流程对象。 */
export function updateStep(flow: FlowDefinition, stepId: string, updater: (step: FlowStep) => FlowStep): FlowDefinition {
  return {
    ...flow,
    steps: flow.steps.map((step) => (step.id === stepId ? updater(step) : step))
  };
}

/** 把页面点选得到的元素类型和定位候选写回步骤。 */
export function applyElementSelection(flow: FlowDefinition, payload: ElementSelectionPayload): FlowDefinition {
  return updateStep(flow, payload.stepId, (step) => ({
    ...step,
    target: {
      elementType: payload.elementType,
      locators: payload.locators
    }
  }));
}

/** 删除指定步骤，并返回新的选中步骤 ID。 */
export function removeStep(flow: FlowDefinition, stepId: string): { flow: FlowDefinition; selectedStepId: string } {
  const nextSteps = flow.steps.filter((step) => step.id !== stepId);
  return {
    flow: { ...flow, steps: nextSteps },
    selectedStepId: nextSteps[0]?.id ?? ""
  };
}
