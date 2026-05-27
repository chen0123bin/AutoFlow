import type { FlowStep } from "../shared/types";
import { replaceVariables } from "../shared/variables";
import { resolveElement } from "./locator";

/** 派发 input/change 事件，确保页面框架能感知表单值变化。 */
function dispatchInputEvents(element: Element): void {
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

/** 读取并替换步骤参数中的变量。 */
function readParam(step: FlowStep, key: string, variables: Record<string, string>): string {
  return replaceVariables(step.params[key] ?? "", variables);
}

/** 获取步骤目标元素，定位失败时把底层错误直接交给调用方展示。 */
function getStepElement(step: FlowStep): Element {
  return resolveElement(document, step.target.locators);
}

/** 执行当前页面内的单个步骤。 */
export async function executeContentStep(step: FlowStep, variables: Record<string, string>): Promise<void> {
  if (step.type === "keyboard") {
    const key = readParam(step, "key", variables);
    document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    return;
  }

  const element = getStepElement(step);

  switch (step.type) {
    case "click":
      if (!(element instanceof HTMLElement)) throw new Error("元素不可点击");
      element.click();
      return;
    case "inputText":
      if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) throw new Error("元素不可输入");
      element.value = readParam(step, "text", variables);
      dispatchInputEvents(element);
      return;
    case "selectOption":
      if (!(element instanceof HTMLSelectElement)) throw new Error("元素不是下拉框");
      element.value = readParam(step, "value", variables);
      dispatchInputEvents(element);
      return;
    case "waitForElement":
      return;
    case "scrollToElement":
      element.scrollIntoView({ block: "center", inline: "nearest" });
      return;
    case "readText":
      if (!step.output.variableName) throw new Error("读取文本缺少变量名");
      variables[step.output.variableName] = (element.textContent ?? "").trim();
      return;
    case "assertText": {
      const expected = readParam(step, "text", variables);
      const actual = (element.textContent ?? "").trim();
      if (!actual.includes(expected)) {
        throw new Error(`断言文本不匹配：期望 ${expected}，实际 ${actual}`);
      }
      return;
    }
    default:
      throw new Error(`Content Script 不支持步骤类型：${step.type}`);
  }
}
