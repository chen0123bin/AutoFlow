import type { FlowStep } from "../shared/types";
import { resolveElement } from "./locator";

type TextEditableElement = HTMLInputElement | HTMLTextAreaElement | HTMLElement;

/** 替换 Content Script 参数中的变量，避免页面脚本产物依赖共享 ESM chunk。 */
function replaceContentVariables(input: string, variables: Record<string, string>): string {
  return input.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_match, name: string) => {
    const value = variables[name];
    if (value === undefined) {
      throw new Error(`缺失变量：${name}`);
    }
    return value;
  });
}

/** 派发 input/change 事件，确保页面框架能感知表单值变化。 */
function dispatchInputEvents(element: Element): void {
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

/** 读取并替换步骤参数中的变量。 */
function readParam(step: FlowStep, key: string, variables: Record<string, string>): string {
  return replaceContentVariables(step.params[key] ?? "", variables);
}

/** 获取步骤目标元素，定位失败时把底层错误直接交给调用方展示。 */
function getStepElement(step: FlowStep): Element {
  return resolveElement(document, step.target.locators);
}

/** 判断元素是否是可以通过 value 写入的原生文本控件。 */
function isNativeTextInput(element: Element | null): element is HTMLInputElement | HTMLTextAreaElement {
  return element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement;
}

/** 判断元素是否是可编辑文本区域。 */
function isContentEditableElement(element: Element | null): element is HTMLElement {
  return element instanceof HTMLElement && element.isContentEditable;
}

/** 判断元素是否可以承载输入文本。 */
function isTextEditableElement(element: Element | null): element is TextEditableElement {
  return isNativeTextInput(element) || isContentEditableElement(element);
}

/** 在封装组件中寻找实际接收文本的元素。 */
function resolveTextEditableElement(target: Element): TextEditableElement {
  const activeElement = document.activeElement;
  if (isTextEditableElement(activeElement) && (activeElement === target || target.contains(activeElement))) return activeElement;
  if (isTextEditableElement(target)) return target;

  const innerEditable = Array.from(target.querySelectorAll("input, textarea, [contenteditable]")).find(isTextEditableElement);
  if (innerEditable) return innerEditable;

  throw new Error("元素不可输入");
}

/** 向可编辑元素写入文本，并通知页面框架表单值发生变化。 */
function writeTextValue(element: TextEditableElement, text: string): void {
  if (isNativeTextInput(element)) {
    element.value = text;
  } else {
    element.textContent = text;
  }
  dispatchInputEvents(element);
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
      if (element instanceof HTMLElement) element.click();
      writeTextValue(resolveTextEditableElement(element), readParam(step, "text", variables));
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
