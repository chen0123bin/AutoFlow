import { describe, expect, it } from "vitest";
import { createDefaultFlow, createDefaultStep } from "../shared/defaults";
import { applyElementSelection, resolveInitialFlows, updateStep } from "./model";

describe("sidepanel model", () => {
  it("把元素选择结果写回指定步骤", () => {
    const flow = createDefaultFlow();
    const step = createDefaultStep("click", "点击按钮");
    flow.steps = [step];

    const result = applyElementSelection(flow, {
      stepId: step.id,
      elementType: "button",
      locators: [{ strategy: "id", value: "submit", score: 100 }]
    });

    expect(result.steps[0].target.elementType).toBe("button");
    expect(result.steps[0].target.locators[0].value).toBe("submit");
  });

  it("更新步骤时不改变其他步骤", () => {
    const flow = createDefaultFlow();
    const first = createDefaultStep("click", "点击按钮");
    const second = createDefaultStep("readText", "读取文本");
    flow.steps = [first, second];

    const result = updateStep(flow, first.id, (step) => ({ ...step, name: "点击提交" }));

    expect(result.steps[0].name).toBe("点击提交");
    expect(result.steps[1].name).toBe("读取文本");
  });

  it("没有本地流程时使用内置流程", () => {
    const result = resolveInitialFlows([]);

    expect(result[0].name).toBe("内置测试流程：ChatGPT 登录");
  });

  it("已有本地流程时保留用户流程", () => {
    const flow = createDefaultFlow("用户流程");

    const result = resolveInitialFlows([flow]);

    expect(result).toEqual([flow]);
  });
});
