import { describe, expect, it, vi } from "vitest";
import { sendTabMessageWithContentScriptFallback } from "./tabMessaging";

describe("sendTabMessageWithContentScriptFallback", () => {
  it("消息发送成功时不注入 Content Script", async () => {
    const ports = {
      sendMessage: vi.fn().mockResolvedValue({ ok: true }),
      injectContentScript: vi.fn().mockResolvedValue(undefined)
    };

    const result = await sendTabMessageWithContentScriptFallback(1, { type: "startElementSelection" }, ports);

    expect(result).toEqual({ ok: true });
    expect(ports.sendMessage).toHaveBeenCalledTimes(1);
    expect(ports.injectContentScript).not.toHaveBeenCalled();
  });

  it("接收端不存在时注入 Content Script 后重试消息", async () => {
    const ports = {
      sendMessage: vi
        .fn()
        .mockRejectedValueOnce(new Error("Could not establish connection. Receiving end does not exist."))
        .mockResolvedValueOnce({ ok: true }),
      injectContentScript: vi.fn().mockResolvedValue(undefined)
    };

    const result = await sendTabMessageWithContentScriptFallback(1, { type: "startElementSelection" }, ports);

    expect(result).toEqual({ ok: true });
    expect(ports.injectContentScript).toHaveBeenCalledWith(1);
    expect(ports.sendMessage).toHaveBeenCalledTimes(2);
  });

  it("非接收端缺失错误不会注入并会继续抛出", async () => {
    const error = new Error("当前页面不允许执行脚本");
    const ports = {
      sendMessage: vi.fn().mockRejectedValue(error),
      injectContentScript: vi.fn().mockResolvedValue(undefined)
    };

    await expect(sendTabMessageWithContentScriptFallback(1, { type: "startElementSelection" }, ports)).rejects.toBe(error);
    expect(ports.injectContentScript).not.toHaveBeenCalled();
  });
});
