export interface TabMessagingPorts {
  /** 向指定标签页发送消息。 */
  sendMessage(tabId: number, message: unknown): Promise<unknown>;
  /** 向指定标签页注入 Content Script。 */
  injectContentScript(tabId: number): Promise<void>;
}

/** 判断 Chrome 消息失败是否因为页面没有可接收消息的 Content Script。 */
function isMissingContentScriptReceiver(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("Receiving end does not exist") || message.includes("Could not establish connection");
}

/** 向标签页发送消息，后续会在接收端缺失时注入 Content Script 后重试。 */
export async function sendTabMessageWithContentScriptFallback(
  tabId: number,
  message: unknown,
  ports: TabMessagingPorts
): Promise<unknown> {
  try {
    return await ports.sendMessage(tabId, message);
  } catch (error) {
    if (!isMissingContentScriptReceiver(error)) throw error;
    await ports.injectContentScript(tabId);
    return ports.sendMessage(tabId, message);
  }
}
