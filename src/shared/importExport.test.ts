import { describe, expect, it } from "vitest";
import { createDefaultFlow } from "./defaults";
import { exportFlows, importFlows } from "./importExport";

describe("importExport", () => {
  it("导出后可以导入流程", () => {
    const flow = createDefaultFlow("测试流程");
    const json = exportFlows([flow]);

    const result = importFlows(json);

    expect(result[0].name).toBe("测试流程");
  });

  it("非法 JSON 返回明确错误", () => {
    expect(() => importFlows("{bad")).toThrow("JSON 格式错误");
  });

  it("版本字段缺失时返回明确错误", () => {
    expect(() => importFlows(JSON.stringify({ flows: [] }))).toThrow("导入文件不是 AutoFlow v1 格式");
  });
});
