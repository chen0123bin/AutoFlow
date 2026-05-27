import type { ElementLocator } from "../shared/types";

/** 转义 CSS 属性选择器值，避免特殊字符破坏查询语句。 */
function escapeCssAttribute(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

/** 转义 CSS 标识符，在测试环境缺少 CSS.escape 时使用轻量兜底。 */
function escapeCssIdentifier(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }
  return value.replace(/[^a-zA-Z0-9_-]/g, (char) => `\\${char}`);
}

/** 读取元素可见文本，用于文本定位候选。 */
function readVisibleText(element: Element): string {
  return (element.textContent ?? "").trim().replace(/\s+/g, " ");
}

/** 根据元素标签推断简单角色，供 roleText 兜底使用。 */
function inferRole(element: Element): string {
  const explicitRole = element.getAttribute("role");
  if (explicitRole) return explicitRole;
  const tagName = element.tagName.toLowerCase();
  if (tagName === "button") return "button";
  if (tagName === "select") return "combobox";
  if (tagName === "input" || tagName === "textarea") return "textbox";
  return tagName;
}

/** 为元素生成简短 CSS 路径，作为稳定属性缺失时的兜底定位。 */
function buildCssPath(element: Element): string {
  const parts: string[] = [];
  let current: Element | null = element;

  while (current && current !== document.body) {
    const tagName = current.tagName.toLowerCase();
    const parent = current.parentElement;
    if (!parent) {
      parts.unshift(tagName);
      break;
    }

    // 同标签兄弟节点需要 nth-of-type，避免普通标签路径匹配多个元素。
    const sameTagSiblings = Array.from(parent.children).filter((child) => child.tagName === current?.tagName);
    const index = sameTagSiblings.indexOf(current) + 1;
    parts.unshift(sameTagSiblings.length > 1 ? `${tagName}:nth-of-type(${index})` : tagName);
    current = parent;
  }

  return parts.join(" > ");
}

/** 根据用户点选的元素生成按稳定性排序的定位候选。 */
export function buildLocators(element: Element): ElementLocator[] {
  const locators: ElementLocator[] = [];
  const id = element.getAttribute("id");
  const name = element.getAttribute("name");
  const testId = element.getAttribute("data-testid");
  const ariaLabel = element.getAttribute("aria-label");
  const placeholder = element.getAttribute("placeholder");
  const text = readVisibleText(element);

  if (id) locators.push({ strategy: "id", value: id, score: 100 });
  if (name) locators.push({ strategy: "name", value: name, score: 95 });
  if (testId) locators.push({ strategy: "testId", value: testId, score: 90 });
  if (ariaLabel) locators.push({ strategy: "ariaLabel", value: ariaLabel, score: 85 });
  if (placeholder) locators.push({ strategy: "placeholder", value: placeholder, score: 70 });
  if (text) locators.push({ strategy: "roleText", value: `${inferRole(element)}:${text}`, score: 55 });
  if (text) locators.push({ strategy: "text", value: text, score: 40 });
  locators.push({ strategy: "css", value: buildCssPath(element), score: 30 });

  return locators.sort((a, b) => b.score - a.score);
}

/** 按候选顺序解析元素，找不到或匹配多个时返回明确错误。 */
export function resolveElement(root: Document, locators: ElementLocator[]): Element {
  for (const locator of locators) {
    const matches = resolveBySingleLocator(root, locator);
    if (matches.length === 1) {
      return matches[0];
    }
    if (matches.length > 1) {
      throw new Error(`找到多个元素：${locator.strategy}`);
    }
  }

  throw new Error("未找到元素");
}

/** 执行单个定位策略，返回候选元素列表。 */
function resolveBySingleLocator(root: Document, locator: ElementLocator): Element[] {
  switch (locator.strategy) {
    case "id":
      return Array.from(root.querySelectorAll(`#${escapeCssIdentifier(locator.value)}`));
    case "name":
      return Array.from(root.querySelectorAll(`[name="${escapeCssAttribute(locator.value)}"]`));
    case "testId":
      return Array.from(root.querySelectorAll(`[data-testid="${escapeCssAttribute(locator.value)}"]`));
    case "ariaLabel":
      return Array.from(root.querySelectorAll(`[aria-label="${escapeCssAttribute(locator.value)}"]`));
    case "placeholder":
      return Array.from(root.querySelectorAll(`[placeholder="${escapeCssAttribute(locator.value)}"]`));
    case "css":
      return Array.from(root.querySelectorAll(locator.value));
    case "xpath": {
      const result = root.evaluate(locator.value, root, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE);
      return Array.from({ length: result.snapshotLength }, (_item, index) => result.snapshotItem(index)).filter(
        (node): node is Element => node instanceof Element
      );
    }
    case "roleText": {
      const [role, text] = locator.value.split(":", 2);
      return Array.from(root.querySelectorAll("*")).filter(
        (element) => inferRole(element) === role && readVisibleText(element) === text
      );
    }
    case "labelText":
      return Array.from(root.querySelectorAll("label")).filter((element) => readVisibleText(element) === locator.value);
    case "text":
      return Array.from(root.querySelectorAll("*")).filter((element) => readVisibleText(element) === locator.value);
  }
}
