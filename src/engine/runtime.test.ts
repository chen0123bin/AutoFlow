import { describe, expect, it } from "vitest";
import { createDefaultFlow, createDefaultStep } from "../shared/defaults";
import { jumpToStep, markStepDone, pauseAtStep, skipStep, startRun, stopRun } from "./runtime";

describe("runtime", () => {
  it("开始运行时第一个步骤进入进行中", () => {
    const flow = createDefaultFlow();
    flow.steps = [createDefaultStep("openUrl", "打开网页")];

    const result = startRun(flow);

    expect(result.flow.steps[0].status).toBe("running");
    expect(result.runtime.status).toBe("running");
    expect(result.runtime.currentStepId).toBe(flow.steps[0].id);
  });

  it("步骤完成后推进到下一步", () => {
    const flow = createDefaultFlow();
    flow.steps = [createDefaultStep("openUrl", "打开网页"), createDefaultStep("click", "点击按钮")];
    const started = startRun(flow);

    const result = markStepDone(started.flow, started.runtime.currentStepId);

    expect(result.flow.steps[0].status).toBe("done");
    expect(result.flow.steps[1].status).toBe("running");
  });

  it("跳过步骤会把该步骤记为完成并推进", () => {
    const flow = createDefaultFlow();
    flow.steps = [createDefaultStep("click", "点击按钮"), createDefaultStep("readText", "读取文本")];
    const started = startRun(flow);

    const result = skipStep(started.flow, started.runtime.currentStepId);

    expect(result.flow.steps[0].status).toBe("done");
    expect(result.flow.steps[1].status).toBe("running");
  });

  it("跳转步骤会重置目标步骤之后的状态", () => {
    const flow = createDefaultFlow();
    flow.steps = [createDefaultStep("openUrl", "打开网页"), createDefaultStep("click", "点击按钮")];
    flow.steps[0].status = "done";
    flow.steps[1].status = "done";

    const result = jumpToStep(flow, flow.steps[1].id);

    expect(result.flow.steps[0].status).toBe("done");
    expect(result.flow.steps[1].status).toBe("running");
    expect(result.runtime.currentStepId).toBe(flow.steps[1].id);
  });

  it("失败暂停时当前步骤保持进行中并记录错误", () => {
    const flow = createDefaultFlow();
    flow.steps = [createDefaultStep("click", "点击按钮")];
    const started = startRun(flow);

    const result = pauseAtStep(started.flow, started.runtime.currentStepId, "未找到元素");

    expect(result.flow.steps[0].status).toBe("running");
    expect(result.flow.steps[0].lastError).toBe("未找到元素");
    expect(result.runtime.status).toBe("paused");
  });

  it("停止运行会把进行中的步骤重置为未执行", () => {
    const flow = createDefaultFlow();
    flow.steps = [createDefaultStep("click", "点击按钮")];
    const started = startRun(flow);

    const result = stopRun(started.flow);

    expect(result.flow.steps[0].status).toBe("pending");
    expect(result.runtime.status).toBe("stopped");
  });
});
