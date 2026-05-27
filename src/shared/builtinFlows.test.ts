import { describe, expect, it } from "vitest";
import { CHATGPT_LOGIN_FLOW_ID, createBuiltinFlows } from "./builtinFlows";

describe("createBuiltinFlows", () => {
  it("创建 ChatGPT 登录内置测试流程", () => {
    const flows = createBuiltinFlows();

    expect(flows).toHaveLength(1);
    expect(flows[0].id).toBe(CHATGPT_LOGIN_FLOW_ID);
    expect(flows[0].name).toBe("内置测试流程：ChatGPT 登录");
    expect(flows[0].steps[0]).toMatchObject({
      name: "打开 ChatGPT",
      type: "openUrl",
      params: { url: "https://chatgpt.com/" }
    });
    expect(flows[0].steps[1]).toMatchObject({
      name: "点击登录按钮",
      type: "click",
      target: {
        elementType: "button"
      }
    });
    expect(flows[0].steps[1].target.locators).toEqual(
      expect.arrayContaining([
        { strategy: "roleText", value: "button:Log in", score: 80 },
        { strategy: "roleText", value: "button:登录", score: 75 }
      ])
    );
  });
});
