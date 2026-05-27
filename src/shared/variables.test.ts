import { describe, expect, it } from "vitest";
import { replaceVariables } from "./variables";

describe("replaceVariables", () => {
  it("替换文本中的基础变量", () => {
    const result = replaceVariables("打开 {{url}}，标题 {{title}}", {
      url: "https://example.com",
      title: "示例页面"
    });

    expect(result).toBe("打开 https://example.com，标题 示例页面");
  });

  it("变量缺失时返回明确错误", () => {
    expect(() => replaceVariables("Hello {{name}}", {})).toThrow("缺失变量：name");
  });
});
