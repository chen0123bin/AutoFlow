import { describe, expect, it } from "vitest";
import { buildLocators, resolveElement } from "./locator";

describe("locator", () => {
  it("优先生成稳定属性定位器", () => {
    document.body.innerHTML = `<button id="submit" data-testid="submit-order">提交订单</button>`;
    const button = document.querySelector("button");
    if (!button) throw new Error("测试按钮未创建");

    const locators = buildLocators(button);

    expect(locators[0]).toMatchObject({ strategy: "id", value: "submit" });
    expect(locators.some((item) => item.strategy === "testId")).toBe(true);
  });

  it("可以按候选定位解析元素", () => {
    document.body.innerHTML = `<input name="username" value="张三" />`;

    const element = resolveElement(document, [{ strategy: "name", value: "username", score: 90 }]);

    expect(element).toBeInstanceOf(HTMLInputElement);
  });

  it("没有匹配元素时抛出明确错误", () => {
    document.body.innerHTML = `<button>取消</button>`;

    expect(() => resolveElement(document, [{ strategy: "text", value: "提交", score: 20 }])).toThrow("未找到元素");
  });

  it("匹配多个元素时抛出明确错误", () => {
    document.body.innerHTML = `<button class="action">确认</button><button class="action">取消</button>`;

    expect(() => resolveElement(document, [{ strategy: "css", value: ".action", score: 30 }])).toThrow("找到多个元素");
  });
});
