import { describe, expect, it, vi } from "vitest";
import type { FlowStep } from "../shared/types";
import { executeContentStep } from "./actions";

/** 创建动作测试所需的最小步骤对象。 */
function createStep(type: FlowStep["type"], params: Record<string, string>): FlowStep {
  return {
    id: "step_1",
    name: "测试步骤",
    type,
    status: "running",
    tabPolicy: "current",
    managedTabId: null,
    target: {
      elementType: "",
      locators: [{ strategy: "css", value: "#target", score: 30 }]
    },
    params,
    retry: { count: 3, intervalMs: 1000 },
    output: { variableName: "" },
    lastError: ""
  };
}

describe("executeContentStep", () => {
  it("执行点击动作", async () => {
    const onClick = vi.fn();
    document.body.innerHTML = `<button id="target">提交</button>`;
    document.querySelector("#target")?.addEventListener("click", onClick);

    await executeContentStep(createStep("click", {}), {});

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("执行输入文本动作", async () => {
    document.body.innerHTML = `<input id="target" />`;

    await executeContentStep(createStep("inputText", { text: "张三" }), {});

    expect((document.querySelector("#target") as HTMLInputElement).value).toBe("张三");
  });

  it("输入文本前先点击封装组件并写入获得焦点的输入框", async () => {
    document.body.innerHTML = `<div id="target"><input id="inner" /></div>`;
    document.querySelector("#target")?.addEventListener("click", () => {
      document.querySelector<HTMLInputElement>("#inner")?.focus();
    });

    await executeContentStep(createStep("inputText", { text: "李四" }), {});

    expect((document.querySelector("#inner") as HTMLInputElement).value).toBe("李四");
  });

  it("输入文本不会写入目标元素外部已有焦点的输入框", async () => {
    document.body.innerHTML = `<input id="other" /><div id="target"><input id="inner" /></div>`;
    document.querySelector<HTMLInputElement>("#other")?.focus();

    await executeContentStep(createStep("inputText", { text: "王五" }), {});

    expect((document.querySelector("#other") as HTMLInputElement).value).toBe("");
    expect((document.querySelector("#inner") as HTMLInputElement).value).toBe("王五");
  });

  it("执行下拉框选择动作", async () => {
    document.body.innerHTML = `<select id="target"><option value="sh">上海</option></select>`;

    await executeContentStep(createStep("selectOption", { value: "sh" }), {});

    expect((document.querySelector("#target") as HTMLSelectElement).value).toBe("sh");
  });

  it("读取文本并写入变量", async () => {
    document.body.innerHTML = `<div id="target">提交成功</div>`;
    const step = createStep("readText", {});
    step.output.variableName = "result";
    const variables: Record<string, string> = {};

    await executeContentStep(step, variables);

    expect(variables.result).toBe("提交成功");
  });

  it("断言文本不匹配时失败", async () => {
    document.body.innerHTML = `<div id="target">失败</div>`;

    await expect(executeContentStep(createStep("assertText", { text: "成功" }), {})).rejects.toThrow("断言文本不匹配");
  });
});
