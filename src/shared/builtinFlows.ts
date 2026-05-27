import type { FlowDefinition } from "./types";

export const CHATGPT_LOGIN_FLOW_ID = "builtin_chatgpt_login";

/** 创建内置 ChatGPT 登录测试流程，供首次安装或无本地流程时直接试跑。 */
export function createBuiltinFlows(): FlowDefinition[] {
  return [
    {
      id: CHATGPT_LOGIN_FLOW_ID,
      name: "内置测试流程：ChatGPT 登录",
      steps: [
        {
          id: "builtin_chatgpt_login_open",
          name: "打开 ChatGPT",
          type: "openUrl",
          status: "pending",
          tabPolicy: "current",
          managedTabId: null,
          target: {
            elementType: "",
            locators: []
          },
          params: {
            url: "https://chatgpt.com/"
          },
          retry: {
            count: 3,
            intervalMs: 1000
          },
          output: {
            variableName: ""
          },
          lastError: ""
        },
        {
          id: "builtin_chatgpt_login_click",
          name: "点击登录按钮",
          type: "click",
          status: "pending",
          tabPolicy: "current",
          managedTabId: null,
          target: {
            elementType: "button",
            locators: [
              {
                strategy: "roleText",
                value: "button:Log in",
                score: 80
              },
              {
                strategy: "roleText",
                value: "button:登录",
                score: 75
              },
              {
                strategy: "text",
                value: "Log in",
                score: 50
              },
              {
                strategy: "text",
                value: "登录",
                score: 45
              }
            ]
          },
          params: {},
          retry: {
            count: 3,
            intervalMs: 1000
          },
          output: {
            variableName: ""
          },
          lastError: ""
        }
      ],
      variables: {},
      defaultRetry: {
        count: 3,
        intervalMs: 1000
      },
      managedTabIds: []
    }
  ];
}
