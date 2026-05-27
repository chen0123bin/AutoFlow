import { describe, expect, it, vi } from "vitest";
import { createDefaultFlow, createDefaultStep } from "../shared/defaults";
import { pauseFlowExecution, runCurrentStep, startFlowExecution, type RunnerPorts } from "./runner";

/** 创建测试用端口，让调度器不依赖真实 Chrome API。 */
function createPorts(overrides: Partial<RunnerPorts> = {}): RunnerPorts {
  return {
    executeStep: vi.fn().mockResolvedValue({}),
    persist: vi.fn().mockResolvedValue(undefined),
    sleep: vi.fn().mockResolvedValue(undefined),
    ...overrides
  };
}

describe("runner", () => {
  it("步骤执行成功后保存变量并推进到停止状态", async () => {
    const flow = createDefaultFlow();
    flow.steps = [createDefaultStep("readText", "读取结果")];
    const started = startFlowExecution(flow);
    const ports = createPorts({
      executeStep: vi.fn().mockResolvedValue({ variables: { result: "提交成功" } })
    });

    const result = await runCurrentStep(started.flow, started.runtime, ports);

    expect(result.flow.variables.result).toBe("提交成功");
    expect(result.flow.steps[0].status).toBe("done");
    expect(result.runtime.status).toBe("stopped");
  });

  it("步骤失败会按重试次数重试并暂停", async () => {
    const flow = createDefaultFlow();
    const step = createDefaultStep("click", "点击按钮");
    step.retry = { count: 2, intervalMs: 10 };
    flow.steps = [step];
    const started = startFlowExecution(flow);
    const ports = createPorts({
      executeStep: vi.fn().mockRejectedValue(new Error("未找到元素"))
    });

    const result = await runCurrentStep(started.flow, started.runtime, ports);

    expect(ports.executeStep).toHaveBeenCalledTimes(3);
    expect(ports.sleep).toHaveBeenCalledTimes(2);
    expect(result.flow.steps[0].status).toBe("running");
    expect(result.flow.steps[0].lastError).toBe("未找到元素");
    expect(result.runtime.status).toBe("paused");
  });

  it("手动暂停会保留当前运行步骤", () => {
    const flow = createDefaultFlow();
    flow.steps = [createDefaultStep("click", "点击按钮")];
    const started = startFlowExecution(flow);

    const result = pauseFlowExecution(started.flow, started.runtime);

    expect(result.flow.steps[0].status).toBe("running");
    expect(result.runtime.status).toBe("paused");
    expect(result.runtime.currentStepId).toBe(started.runtime.currentStepId);
  });

  it("运行被外部暂停后不会把当前步骤标记为完成", async () => {
    const flow = createDefaultFlow();
    flow.steps = [createDefaultStep("click", "点击按钮")];
    const started = startFlowExecution(flow);
    let active = true;
    const ports = createPorts({
      executeStep: vi.fn().mockImplementation(async () => {
        active = false;
        return {};
      }),
      isRunActive: () => active
    });

    const result = await runCurrentStep(started.flow, started.runtime, ports);

    expect(result.flow.steps[0].status).toBe("running");
    expect(result.runtime.status).toBe("running");
  });
});
