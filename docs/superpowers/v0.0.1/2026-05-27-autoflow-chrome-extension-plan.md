# AutoFlow Chrome 扩展第一版实现计划

> **给代理执行者：** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development`（推荐）或 `superpowers:executing-plans` 按任务逐项实现本计划。步骤使用 checkbox（`- [ ]`）语法跟踪。

**目标：** 构建一个最小可运行的 Chrome MV3 自动化流程扩展，让用户在 Side Panel 中手动编排步骤、点选页面元素，并执行跨标签页串行流程。

**架构：** Side Panel 负责编辑与运行两种模式，Service Worker 负责流程调度和标签页协调，Content Script 负责元素点选和页面动作执行。核心状态机、变量替换、定位器解析先做成可测试的纯 TypeScript 模块，再接入 Chrome API。

**技术栈：** Chrome Manifest V3、TypeScript、Vite、Vitest、jsdom、原生 DOM UI、`chrome.storage.local`。

---

## 当前前提

- 当前项目目录：`D:\OtherProject\2026\AutoFlow`。
- 当前目录尚不是 Git 仓库。执行 Task 1 时先初始化本地 Git 仓库，方便按任务提交。
- 所有新增函数必须添加函数级中文注释；复杂逻辑块也添加中文注释。
- 生成文档使用中文。

## 文件结构

- Create: `.gitignore`：忽略依赖、构建产物和视觉讨论临时目录。
- Create: `package.json`：项目脚本和开发依赖。
- Create: `tsconfig.json`：TypeScript 编译配置。
- Create: `vite.config.ts`：Vite 多入口构建，固定扩展脚本输出文件名。
- Create: `manifest.json`：Chrome MV3 扩展清单。
- Create: `sidepanel.html`：Side Panel 页面入口。
- Create: `options.html`：导入导出配置页入口。
- Create: `src/shared/types.ts`：流程、步骤、定位器、运行状态类型。
- Create: `src/shared/defaults.ts`：默认流程、默认步骤、ID 生成。
- Create: `src/shared/variables.ts`：基础变量替换。
- Create: `src/shared/importExport.ts`：JSON 导入导出校验。
- Create: `src/shared/storage.ts`：`chrome.storage.local` 读写封装。
- Create: `src/engine/runtime.ts`：流程状态机和重试、跳过、跳转逻辑。
- Create: `src/content/locator.ts`：元素点选后生成定位候选，执行时解析元素。
- Create: `src/content/actions.ts`：点击、输入、选择下拉框、高级动作执行。
- Create: `src/content/content-script.ts`：Content Script 消息入口和点选模式。
- Create: `src/background/service-worker.ts`：Service Worker 消息路由、标签页调度、流程执行循环。
- Create: `src/sidepanel/sidepanel.ts`：Side Panel UI 状态、编辑模式、运行模式。
- Create: `src/sidepanel/sidepanel.css`：Side Panel 样式。
- Create: `src/options/options.ts`：JSON 导入导出页面逻辑。
- Create: `src/options/options.css`：配置页样式。
- Create: `tests/fixtures/demo-page.html`：手动验收页面。
- Create: `tests/setup.ts`：测试环境准备。

---

### Task 1: 建立扩展项目骨架

**Files:**
- Create: `.gitignore`
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `manifest.json`
- Create: `sidepanel.html`
- Create: `options.html`
- Create: `src/background/service-worker.ts`
- Create: `src/content/content-script.ts`
- Create: `src/sidepanel/sidepanel.ts`
- Create: `src/sidepanel/sidepanel.css`
- Create: `src/options/options.ts`
- Create: `src/options/options.css`
- Create: `tests/setup.ts`

- [ ] **Step 1: 初始化 Git 仓库**

Run:

```powershell
git init
```

Expected: 输出包含 `Initialized empty Git repository`。

- [ ] **Step 2: 创建项目配置文件**

Create `.gitignore`:

```gitignore
node_modules/
dist/
coverage/
.superpowers/
*.log
```

Create `package.json`:

```json
{
  "name": "autoflow",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "vite build",
    "test": "vitest run",
    "test:watch": "vitest",
    "preview": "vite preview"
  },
  "devDependencies": {
    "@types/chrome": "^0.0.269",
    "jsdom": "^24.1.1",
    "typescript": "^5.5.4",
    "vite": "^5.4.2",
    "vitest": "^2.0.5"
  }
}
```

Create `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "allowJs": false,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "strict": true,
    "forceConsistentCasingInFileNames": true,
    "module": "ESNext",
    "moduleResolution": "Node",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "types": ["chrome", "vitest/globals"]
  },
  "include": ["src", "tests", "vite.config.ts"]
}
```

Create `vite.config.ts`:

```ts
import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        sidepanel: resolve(__dirname, "sidepanel.html"),
        options: resolve(__dirname, "options.html"),
        "service-worker": resolve(__dirname, "src/background/service-worker.ts"),
        "content-script": resolve(__dirname, "src/content/content-script.ts")
      },
      output: {
        entryFileNames: "assets/[name].js",
        chunkFileNames: "assets/[name].js",
        assetFileNames: "assets/[name][extname]"
      }
    }
  },
  test: {
    environment: "jsdom",
    setupFiles: ["tests/setup.ts"],
    globals: true
  }
});
```

Create `manifest.json`:

```json
{
  "manifest_version": 3,
  "name": "AutoFlow",
  "description": "手动编排并执行浏览器自动化流程。",
  "version": "0.0.1",
  "action": {
    "default_title": "AutoFlow"
  },
  "side_panel": {
    "default_path": "sidepanel.html"
  },
  "options_page": "options.html",
  "permissions": ["activeTab", "scripting", "sidePanel", "storage", "tabs"],
  "host_permissions": ["<all_urls>"],
  "background": {
    "service_worker": "assets/service-worker.js",
    "type": "module"
  },
  "content_scripts": [
    {
      "matches": ["<all_urls>"],
      "js": ["assets/content-script.js"],
      "run_at": "document_idle"
    }
  ]
}
```

- [ ] **Step 3: 创建最小页面入口**

Create `sidepanel.html`:

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AutoFlow</title>
    <script type="module" src="/src/sidepanel/sidepanel.ts"></script>
  </head>
  <body>
    <div id="app"></div>
  </body>
</html>
```

Create `options.html`:

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AutoFlow 设置</title>
    <script type="module" src="/src/options/options.ts"></script>
  </head>
  <body>
    <div id="options-root"></div>
  </body>
</html>
```

Create `src/sidepanel/sidepanel.css`:

```css
:root {
  color: #172033;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  background: #f6f8fb;
}

body {
  margin: 0;
}

button,
input,
select,
textarea {
  font: inherit;
}
```

Create `src/sidepanel/sidepanel.ts`:

```ts
import "./sidepanel.css";

/** 初始化 Side Panel 的最小入口，后续任务会替换为真实工作台。 */
function initSidePanel(): void {
  const app = document.querySelector<HTMLDivElement>("#app");
  if (!app) {
    throw new Error("未找到 Side Panel 挂载节点");
  }
  app.textContent = "AutoFlow";
}

initSidePanel();
```

Create `src/options/options.css`:

```css
body {
  margin: 0;
  padding: 24px;
  color: #172033;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
```

Create `src/options/options.ts`:

```ts
import "./options.css";

/** 初始化设置页的最小入口，后续任务会接入导入导出功能。 */
function initOptionsPage(): void {
  const root = document.querySelector<HTMLDivElement>("#options-root");
  if (!root) {
    throw new Error("未找到设置页挂载节点");
  }
  root.textContent = "AutoFlow 设置";
}

initOptionsPage();
```

Create `src/background/service-worker.ts`:

```ts
/** 注册扩展安装事件，确保 Service Worker 入口可被 Chrome 加载。 */
function registerInstallListener(): void {
  chrome.runtime.onInstalled.addListener(() => {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  });
}

registerInstallListener();
```

Create `src/content/content-script.ts`:

```ts
/** 初始化 Content Script，后续任务会接入元素点选和页面动作执行。 */
function initContentScript(): void {
  chrome.runtime.onMessage.addListener(() => false);
}

initContentScript();
```

Create `tests/setup.ts`:

```ts
import { afterEach } from "vitest";

afterEach(() => {
  document.body.innerHTML = "";
});
```

- [ ] **Step 4: 安装依赖并验证构建**

Run:

```powershell
npm install
npm run build
```

Expected: `npm run build` exit code 为 `0`，生成 `dist/manifest.json`、`dist/sidepanel.html`、`dist/options.html`、`dist/assets/service-worker.js`、`dist/assets/content-script.js`。

- [ ] **Step 5: 提交骨架**

```powershell
git add .gitignore package.json package-lock.json tsconfig.json vite.config.ts manifest.json sidepanel.html options.html src tests
git commit -m "chore: scaffold chrome extension project"
```

---

### Task 2: 定义共享模型、默认流程和变量替换

**Files:**
- Create: `src/shared/types.ts`
- Create: `src/shared/defaults.ts`
- Create: `src/shared/variables.ts`
- Create: `src/shared/variables.test.ts`

- [ ] **Step 1: 写变量替换失败测试**

Create `src/shared/variables.test.ts`:

```ts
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
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```powershell
npm test -- src/shared/variables.test.ts
```

Expected: FAIL，错误包含 `Cannot find module './variables'`。

- [ ] **Step 3: 编写共享类型和最小实现**

Create `src/shared/types.ts`:

```ts
export type StepStatus = "pending" | "running" | "done";
export type FlowMode = "edit" | "run";
export type FlowRunStatus = "idle" | "running" | "paused" | "stopped";

export type StepType =
  | "openUrl"
  | "click"
  | "inputText"
  | "selectOption"
  | "waitForElement"
  | "scrollToElement"
  | "readText"
  | "assertText"
  | "keyboard";

export type LocatorStrategy =
  | "id"
  | "name"
  | "testId"
  | "ariaLabel"
  | "roleText"
  | "labelText"
  | "placeholder"
  | "css"
  | "xpath"
  | "text";

export interface ElementLocator {
  strategy: LocatorStrategy;
  value: string;
  score: number;
}

export interface StepTarget {
  elementType: string;
  locators: ElementLocator[];
}

export interface StepRetry {
  count: number;
  intervalMs: number;
}

export interface FlowStep {
  id: string;
  name: string;
  type: StepType;
  status: StepStatus;
  tabPolicy: "current" | "new" | "managed";
  target: StepTarget;
  params: Record<string, string>;
  retry: StepRetry;
  output: {
    variableName: string;
  };
  lastError: string;
}

export interface FlowDefinition {
  id: string;
  name: string;
  steps: FlowStep[];
  variables: Record<string, string>;
  defaultRetry: StepRetry;
  managedTabIds: number[];
}

export interface RuntimeState {
  flowId: string;
  status: FlowRunStatus;
  currentStepId: string;
  error: string;
}
```

Create `src/shared/defaults.ts`:

```ts
import type { FlowDefinition, FlowStep, StepType } from "./types";

/** 生成简单唯一 ID，满足本地单用户流程编辑的第一版需求。 */
export function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/** 创建默认流程，保证新用户打开侧栏时有可编辑对象。 */
export function createDefaultFlow(name = "新流程"): FlowDefinition {
  return {
    id: createId("flow"),
    name,
    steps: [],
    variables: {},
    defaultRetry: {
      count: 3,
      intervalMs: 1000
    },
    managedTabIds: []
  };
}

/** 创建默认步骤，所有步骤从未执行状态开始。 */
export function createDefaultStep(type: StepType, name: string): FlowStep {
  return {
    id: createId("step"),
    name,
    type,
    status: "pending",
    tabPolicy: "current",
    target: {
      elementType: "",
      locators: []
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
  };
}
```

Create `src/shared/variables.ts`:

```ts
/** 替换字符串中的 {{变量名}}，变量缺失时抛出明确错误。 */
export function replaceVariables(input: string, variables: Record<string, string>): string {
  return input.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_match, name: string) => {
    const value = variables[name];
    if (value === undefined) {
      throw new Error(`缺失变量：${name}`);
    }
    return value;
  });
}
```

- [ ] **Step 4: 运行测试确认通过**

Run:

```powershell
npm test -- src/shared/variables.test.ts
```

Expected: PASS，2 个测试通过。

- [ ] **Step 5: 提交共享模型**

```powershell
git add src/shared
git commit -m "feat: add flow model and variable replacement"
```

---

### Task 3: 实现流程状态机

**Files:**
- Create: `src/engine/runtime.ts`
- Create: `src/engine/runtime.test.ts`

- [ ] **Step 1: 写状态机失败测试**

Create `src/engine/runtime.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { createDefaultFlow, createDefaultStep } from "../shared/defaults";
import { jumpToStep, markStepDone, pauseAtStep, skipStep, startRun } from "./runtime";

describe("runtime", () => {
  it("开始运行时第一个步骤进入进行中", () => {
    const flow = createDefaultFlow();
    flow.steps = [createDefaultStep("openUrl", "打开网页")];

    const result = startRun(flow);

    expect(result.flow.steps[0].status).toBe("running");
    expect(result.runtime.status).toBe("running");
    expect(result.runtime.currentStepId).toBe(flow.steps[0].id);
  });

  it("步骤完成后推进到下一步", () => {
    const flow = createDefaultFlow();
    flow.steps = [createDefaultStep("openUrl", "打开网页"), createDefaultStep("click", "点击按钮")];
    const started = startRun(flow);

    const result = markStepDone(started.flow, started.runtime.currentStepId);

    expect(result.flow.steps[0].status).toBe("done");
    expect(result.flow.steps[1].status).toBe("running");
  });

  it("跳过步骤会把该步骤记为完成并推进", () => {
    const flow = createDefaultFlow();
    flow.steps = [createDefaultStep("click", "点击按钮"), createDefaultStep("readText", "读取文本")];
    const started = startRun(flow);

    const result = skipStep(started.flow, started.runtime.currentStepId);

    expect(result.flow.steps[0].status).toBe("done");
    expect(result.flow.steps[1].status).toBe("running");
  });

  it("跳转步骤会重置目标步骤之后的状态", () => {
    const flow = createDefaultFlow();
    flow.steps = [createDefaultStep("openUrl", "打开网页"), createDefaultStep("click", "点击按钮")];
    flow.steps[0].status = "done";
    flow.steps[1].status = "done";

    const result = jumpToStep(flow, flow.steps[1].id);

    expect(result.flow.steps[0].status).toBe("done");
    expect(result.flow.steps[1].status).toBe("running");
    expect(result.runtime.currentStepId).toBe(flow.steps[1].id);
  });

  it("失败暂停时当前步骤保持进行中并记录错误", () => {
    const flow = createDefaultFlow();
    flow.steps = [createDefaultStep("click", "点击按钮")];
    const started = startRun(flow);

    const result = pauseAtStep(started.flow, started.runtime.currentStepId, "未找到元素");

    expect(result.flow.steps[0].status).toBe("running");
    expect(result.flow.steps[0].lastError).toBe("未找到元素");
    expect(result.runtime.status).toBe("paused");
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```powershell
npm test -- src/engine/runtime.test.ts
```

Expected: FAIL，错误包含 `Cannot find module './runtime'`。

- [ ] **Step 3: 编写状态机实现**

Create `src/engine/runtime.ts`:

```ts
import type { FlowDefinition, FlowStep, RuntimeState } from "../shared/types";

export interface RuntimeResult {
  flow: FlowDefinition;
  runtime: RuntimeState;
}

/** 深拷贝流程，避免状态机修改调用方持有的对象。 */
function cloneFlow(flow: FlowDefinition): FlowDefinition {
  return structuredClone(flow);
}

/** 查找步骤索引，找不到时抛出包含步骤 ID 的错误。 */
function findStepIndex(flow: FlowDefinition, stepId: string): number {
  const index = flow.steps.findIndex((step) => step.id === stepId);
  if (index < 0) {
    throw new Error(`未找到步骤：${stepId}`);
  }
  return index;
}

/** 将指定索引的步骤置为运行中，并重置其后的步骤为未执行。 */
function runFromIndex(flow: FlowDefinition, index: number): RuntimeResult {
  const nextFlow = cloneFlow(flow);
  nextFlow.steps = nextFlow.steps.map((step, stepIndex): FlowStep => {
    if (stepIndex < index && step.status === "done") {
      return step;
    }
    if (stepIndex === index) {
      return { ...step, status: "running", lastError: "" };
    }
    return { ...step, status: "pending", lastError: "" };
  });

  return {
    flow: nextFlow,
    runtime: {
      flowId: nextFlow.id,
      status: "running",
      currentStepId: nextFlow.steps[index]?.id ?? "",
      error: ""
    }
  };
}

/** 从第一步开始运行流程。 */
export function startRun(flow: FlowDefinition): RuntimeResult {
  if (flow.steps.length === 0) {
    return {
      flow: cloneFlow(flow),
      runtime: {
        flowId: flow.id,
        status: "stopped",
        currentStepId: "",
        error: "流程没有步骤"
      }
    };
  }
  return runFromIndex(flow, 0);
}

/** 标记步骤完成，并把运行状态推进到下一步或停止。 */
export function markStepDone(flow: FlowDefinition, stepId: string): RuntimeResult {
  const nextFlow = cloneFlow(flow);
  const index = findStepIndex(nextFlow, stepId);
  nextFlow.steps[index] = { ...nextFlow.steps[index], status: "done", lastError: "" };

  const nextIndex = index + 1;
  if (nextIndex >= nextFlow.steps.length) {
    return {
      flow: nextFlow,
      runtime: {
        flowId: nextFlow.id,
        status: "stopped",
        currentStepId: "",
        error: ""
      }
    };
  }

  return runFromIndex(nextFlow, nextIndex);
}

/** 暂停在指定步骤，并记录用户可见的失败原因。 */
export function pauseAtStep(flow: FlowDefinition, stepId: string, error: string): RuntimeResult {
  const nextFlow = cloneFlow(flow);
  const index = findStepIndex(nextFlow, stepId);
  nextFlow.steps[index] = { ...nextFlow.steps[index], status: "running", lastError: error };

  return {
    flow: nextFlow,
    runtime: {
      flowId: nextFlow.id,
      status: "paused",
      currentStepId: stepId,
      error
    }
  };
}

/** 跳过指定步骤，把它记为完成后继续执行下一步。 */
export function skipStep(flow: FlowDefinition, stepId: string): RuntimeResult {
  return markStepDone(flow, stepId);
}

/** 从指定步骤开始运行，目标步骤之后全部重置为未执行。 */
export function jumpToStep(flow: FlowDefinition, stepId: string): RuntimeResult {
  const index = findStepIndex(flow, stepId);
  return runFromIndex(flow, index);
}
```

- [ ] **Step 4: 运行测试确认通过**

Run:

```powershell
npm test -- src/engine/runtime.test.ts
```

Expected: PASS，5 个测试通过。

- [ ] **Step 5: 提交流程状态机**

```powershell
git add src/engine src/shared
git commit -m "feat: add flow runtime state machine"
```

---

### Task 4: 实现元素定位候选生成与解析

**Files:**
- Create: `src/content/locator.ts`
- Create: `src/content/locator.test.ts`

- [ ] **Step 1: 写定位器失败测试**

Create `src/content/locator.test.ts`:

```ts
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
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```powershell
npm test -- src/content/locator.test.ts
```

Expected: FAIL，错误包含 `Cannot find module './locator'`。

- [ ] **Step 3: 编写定位器实现**

Create `src/content/locator.ts`:

```ts
import type { ElementLocator } from "../shared/types";

/** 转义 CSS 属性选择器值，避免特殊字符破坏查询语句。 */
function cssEscape(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

/** 读取元素可见文本，用于文本定位候选。 */
function readVisibleText(element: Element): string {
  return (element.textContent ?? "").trim().replace(/\s+/g, " ");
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
      return Array.from(root.querySelectorAll(`#${CSS.escape(locator.value)}`));
    case "name":
      return Array.from(root.querySelectorAll(`[name="${cssEscape(locator.value)}"]`));
    case "testId":
      return Array.from(root.querySelectorAll(`[data-testid="${cssEscape(locator.value)}"]`));
    case "ariaLabel":
      return Array.from(root.querySelectorAll(`[aria-label="${cssEscape(locator.value)}"]`));
    case "placeholder":
      return Array.from(root.querySelectorAll(`[placeholder="${cssEscape(locator.value)}"]`));
    case "css":
      return Array.from(root.querySelectorAll(locator.value));
    case "xpath": {
      const result = root.evaluate(locator.value, root, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE);
      return Array.from({ length: result.snapshotLength }, (_item, index) => result.snapshotItem(index)).filter(
        (node): node is Element => node instanceof Element
      );
    }
    case "text":
    case "roleText":
    case "labelText":
      return Array.from(root.querySelectorAll("*")).filter((element) => readVisibleText(element) === locator.value);
  }
}
```

- [ ] **Step 4: 运行测试确认通过**

Run:

```powershell
npm test -- src/content/locator.test.ts
```

Expected: PASS，3 个测试通过。

- [ ] **Step 5: 提交定位器**

```powershell
git add src/content/locator.ts src/content/locator.test.ts
git commit -m "feat: add element locator candidates"
```

---

### Task 5: 实现页面动作执行器

**Files:**
- Create: `src/content/actions.ts`
- Create: `src/content/actions.test.ts`

- [ ] **Step 1: 写动作执行失败测试**

Create `src/content/actions.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import type { FlowStep } from "../shared/types";
import { executeContentStep } from "./actions";

function createStep(type: FlowStep["type"], params: Record<string, string>): FlowStep {
  return {
    id: "step_1",
    name: "测试步骤",
    type,
    status: "running",
    tabPolicy: "current",
    target: {
      elementType: "",
      locators: [{ strategy: "css", value: "#target", score: 30 }]
    },
    params,
    retry: { count: 3, intervalMs: 1000 },
    output: { variableName: "" },
    lastError: ""
  };
}

describe("executeContentStep", () => {
  it("执行输入文本动作", async () => {
    document.body.innerHTML = `<input id="target" />`;

    await executeContentStep(createStep("inputText", { text: "张三" }), {});

    expect((document.querySelector("#target") as HTMLInputElement).value).toBe("张三");
  });

  it("执行下拉框选择动作", async () => {
    document.body.innerHTML = `<select id="target"><option value="sh">上海</option></select>`;

    await executeContentStep(createStep("selectOption", { value: "sh" }), {});

    expect((document.querySelector("#target") as HTMLSelectElement).value).toBe("sh");
  });

  it("读取文本并写入变量", async () => {
    document.body.innerHTML = `<div id="target">提交成功</div>`;
    const step = createStep("readText", {});
    step.output.variableName = "result";
    const variables: Record<string, string> = {};

    await executeContentStep(step, variables);

    expect(variables.result).toBe("提交成功");
  });

  it("断言文本不匹配时失败", async () => {
    document.body.innerHTML = `<div id="target">失败</div>`;

    await expect(executeContentStep(createStep("assertText", { text: "成功" }), {})).rejects.toThrow("断言文本不匹配");
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```powershell
npm test -- src/content/actions.test.ts
```

Expected: FAIL，错误包含 `Cannot find module './actions'`。

- [ ] **Step 3: 编写动作执行器**

Create `src/content/actions.ts`:

```ts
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

/** 执行需要页面元素的单个步骤。 */
export async function executeContentStep(step: FlowStep, variables: Record<string, string>): Promise<void> {
  if (step.type === "keyboard") {
    document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: readParam(step, "key", variables) }));
    return;
  }

  const element = resolveElement(document, step.target.locators);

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
```

- [ ] **Step 4: 运行测试确认通过**

Run:

```powershell
npm test -- src/content/actions.test.ts
```

Expected: PASS，4 个测试通过。

- [ ] **Step 5: 提交动作执行器**

```powershell
git add src/content/actions.ts src/content/actions.test.ts
git commit -m "feat: add content action executor"
```

---

### Task 6: 接入 Content Script 消息和元素点选模式

**Files:**
- Modify: `src/content/content-script.ts`

- [ ] **Step 1: 编写 Content Script 消息入口**

Replace `src/content/content-script.ts`:

```ts
import type { FlowStep } from "../shared/types";
import { executeContentStep } from "./actions";
import { buildLocators } from "./locator";

let selectingStepId = "";
let hoverBox: HTMLDivElement | null = null;

/** 创建或复用元素高亮框。 */
function ensureHoverBox(): HTMLDivElement {
  if (hoverBox) return hoverBox;
  hoverBox = document.createElement("div");
  hoverBox.style.position = "fixed";
  hoverBox.style.pointerEvents = "none";
  hoverBox.style.zIndex = "2147483647";
  hoverBox.style.border = "2px solid #2f6fed";
  hoverBox.style.background = "rgba(47, 111, 237, 0.12)";
  document.documentElement.appendChild(hoverBox);
  return hoverBox;
}

/** 根据鼠标下方元素更新高亮框位置。 */
function updateHoverBox(element: Element): void {
  const rect = element.getBoundingClientRect();
  const box = ensureHoverBox();
  box.style.left = `${rect.left}px`;
  box.style.top = `${rect.top}px`;
  box.style.width = `${rect.width}px`;
  box.style.height = `${rect.height}px`;
}

/** 清理元素选择模式产生的监听和高亮框。 */
function stopElementSelection(): void {
  selectingStepId = "";
  document.removeEventListener("mousemove", handleSelectMove, true);
  document.removeEventListener("click", handleSelectClick, true);
  hoverBox?.remove();
  hoverBox = null;
}

/** 处理选择模式下的鼠标移动。 */
function handleSelectMove(event: MouseEvent): void {
  const element = event.target;
  if (element instanceof Element && element !== hoverBox) {
    updateHoverBox(element);
  }
}

/** 处理选择模式下的元素点击，并把定位候选发回扩展。 */
function handleSelectClick(event: MouseEvent): void {
  event.preventDefault();
  event.stopPropagation();

  const element = event.target;
  if (!(element instanceof Element)) return;

  chrome.runtime.sendMessage({
    type: "elementSelected",
    stepId: selectingStepId,
    elementType: element.tagName.toLowerCase(),
    locators: buildLocators(element)
  });
  stopElementSelection();
}

/** 开始页面元素点选模式。 */
function startElementSelection(stepId: string): void {
  stopElementSelection();
  selectingStepId = stepId;
  document.addEventListener("mousemove", handleSelectMove, true);
  document.addEventListener("click", handleSelectClick, true);
}

/** 初始化 Content Script 消息监听。 */
function initContentScript(): void {
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === "startElementSelection") {
      startElementSelection(message.stepId);
      sendResponse({ ok: true });
      return true;
    }

    if (message.type === "executeStep") {
      executeContentStep(message.step as FlowStep, message.variables ?? {})
        .then(() => sendResponse({ ok: true, variables: message.variables ?? {} }))
        .catch((error: unknown) => sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) }));
      return true;
    }

    return false;
  });
}

initContentScript();
```

- [ ] **Step 2: 构建验证**

Run:

```powershell
npm run build
```

Expected: PASS，`dist/assets/content-script.js` 生成。

- [ ] **Step 3: 提交 Content Script 集成**

```powershell
git add src/content/content-script.ts
git commit -m "feat: wire content script messages"
```

---

### Task 7: 实现导入导出和本地存储

**Files:**
- Create: `src/shared/importExport.ts`
- Create: `src/shared/importExport.test.ts`
- Create: `src/shared/storage.ts`
- Modify: `src/options/options.ts`
- Modify: `src/options/options.css`

- [ ] **Step 1: 写导入校验失败测试**

Create `src/shared/importExport.test.ts`:

```ts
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
});
```

- [ ] **Step 2: 运行测试确认失败**

Run:

```powershell
npm test -- src/shared/importExport.test.ts
```

Expected: FAIL，错误包含 `Cannot find module './importExport'`。

- [ ] **Step 3: 编写导入导出和存储模块**

Create `src/shared/importExport.ts`:

```ts
import type { FlowDefinition } from "./types";

interface ExportPayload {
  version: 1;
  flows: FlowDefinition[];
}

/** 将流程导出为稳定格式 JSON，便于备份和迁移。 */
export function exportFlows(flows: FlowDefinition[]): string {
  return JSON.stringify({ version: 1, flows } satisfies ExportPayload, null, 2);
}

/** 从 JSON 文本导入流程，并校验第一版要求的基础结构。 */
export function importFlows(json: string): FlowDefinition[] {
  let payload: ExportPayload;
  try {
    payload = JSON.parse(json) as ExportPayload;
  } catch {
    throw new Error("JSON 格式错误");
  }

  if (payload.version !== 1 || !Array.isArray(payload.flows)) {
    throw new Error("导入文件不是 AutoFlow v1 格式");
  }

  return payload.flows;
}
```

Create `src/shared/storage.ts`:

```ts
import type { FlowDefinition, RuntimeState } from "./types";

const FLOWS_KEY = "autoflow.flows";
const RUNTIME_KEY = "autoflow.runtime";

/** 从 chrome.storage.local 读取全部流程。 */
export async function loadFlows(): Promise<FlowDefinition[]> {
  const result = await chrome.storage.local.get(FLOWS_KEY);
  return (result[FLOWS_KEY] as FlowDefinition[] | undefined) ?? [];
}

/** 保存全部流程到 chrome.storage.local。 */
export async function saveFlows(flows: FlowDefinition[]): Promise<void> {
  await chrome.storage.local.set({ [FLOWS_KEY]: flows });
}

/** 保存当前运行状态，避免 Service Worker 生命周期导致状态丢失。 */
export async function saveRuntime(runtime: RuntimeState): Promise<void> {
  await chrome.storage.local.set({ [RUNTIME_KEY]: runtime });
}

/** 读取最近一次运行状态。 */
export async function loadRuntime(): Promise<RuntimeState | null> {
  const result = await chrome.storage.local.get(RUNTIME_KEY);
  return (result[RUNTIME_KEY] as RuntimeState | undefined) ?? null;
}
```

- [ ] **Step 4: 运行测试确认通过**

Run:

```powershell
npm test -- src/shared/importExport.test.ts
```

Expected: PASS，2 个测试通过。

- [ ] **Step 5: 实现设置页导入导出 UI**

Replace `src/options/options.ts`:

```ts
import "./options.css";
import { exportFlows, importFlows } from "../shared/importExport";
import { loadFlows, saveFlows } from "../shared/storage";

/** 渲染设置页，提供 JSON 导入和导出。 */
async function initOptionsPage(): Promise<void> {
  const root = document.querySelector<HTMLDivElement>("#options-root");
  if (!root) {
    throw new Error("未找到设置页挂载节点");
  }

  root.innerHTML = `
    <main class="options-page">
      <h1>AutoFlow 设置</h1>
      <button id="export">导出 JSON</button>
      <textarea id="json" rows="16" aria-label="JSON 内容"></textarea>
      <button id="import">导入 JSON</button>
      <p id="message" role="status"></p>
    </main>
  `;

  const jsonInput = root.querySelector<HTMLTextAreaElement>("#json");
  const message = root.querySelector<HTMLParagraphElement>("#message");
  const exportButton = root.querySelector<HTMLButtonElement>("#export");
  const importButton = root.querySelector<HTMLButtonElement>("#import");
  if (!jsonInput || !message || !exportButton || !importButton) {
    throw new Error("设置页控件创建失败");
  }

  exportButton.addEventListener("click", async () => {
    jsonInput.value = exportFlows(await loadFlows());
    message.textContent = "已生成导出 JSON";
  });

  importButton.addEventListener("click", async () => {
    try {
      await saveFlows(importFlows(jsonInput.value));
      message.textContent = "导入成功";
    } catch (error) {
      message.textContent = error instanceof Error ? error.message : String(error);
    }
  });
}

void initOptionsPage();
```

Replace `src/options/options.css`:

```css
body {
  margin: 0;
  color: #172033;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  background: #f6f8fb;
}

.options-page {
  max-width: 760px;
  padding: 24px;
}

button {
  margin-right: 8px;
  padding: 8px 12px;
}

textarea {
  box-sizing: border-box;
  display: block;
  width: 100%;
  margin: 12px 0;
  font: 13px ui-monospace, SFMono-Regular, Consolas, monospace;
}
```

- [ ] **Step 6: 提交导入导出**

```powershell
git add src/shared src/options
git commit -m "feat: add local import export"
```

---

### Task 8: 实现 Service Worker 流程调度

**Files:**
- Modify: `src/background/service-worker.ts`

- [ ] **Step 1: 编写 Service Worker 调度实现**

Replace `src/background/service-worker.ts`:

```ts
import { jumpToStep, markStepDone, pauseAtStep, skipStep, startRun } from "../engine/runtime";
import { loadFlows, saveFlows, saveRuntime } from "../shared/storage";
import type { FlowDefinition, FlowStep, RuntimeState } from "../shared/types";
import { replaceVariables } from "../shared/variables";

let activeFlow: FlowDefinition | null = null;
let activeRuntime: RuntimeState | null = null;

/** 根据流程和步骤策略解析执行标签页。 */
async function resolveTabId(flow: FlowDefinition, step: FlowStep): Promise<number> {
  if (step.type === "openUrl" && step.tabPolicy === "new") {
    const url = replaceVariables(step.params.url ?? "about:blank", flow.variables);
    const tab = await chrome.tabs.create({ url, active: true });
    if (tab.id === undefined) throw new Error("新建标签页失败");
    flow.managedTabIds = [...flow.managedTabIds, tab.id];
    return tab.id;
  }

  const [currentTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (currentTab?.id === undefined) throw new Error("未找到当前标签页");
  return currentTab.id;
}

/** 执行打开网页步骤，并按策略创建或更新标签页。 */
async function executeOpenUrl(flow: FlowDefinition, step: FlowStep): Promise<void> {
  const url = replaceVariables(step.params.url ?? "", flow.variables);
  if (!url) throw new Error("打开网页缺少 URL");

  if (step.tabPolicy === "new") {
    const tab = await chrome.tabs.create({ url, active: true });
    if (tab.id === undefined) throw new Error("新建标签页失败");
    flow.managedTabIds = [...flow.managedTabIds, tab.id];
    return;
  }

  const tabId = await resolveTabId(flow, step);
  await chrome.tabs.update(tabId, { url, active: true });
}

/** 向 Content Script 发送步骤执行命令。 */
async function executeInContent(flow: FlowDefinition, step: FlowStep): Promise<void> {
  const tabId = await resolveTabId(flow, step);
  const response = await chrome.tabs.sendMessage(tabId, {
    type: "executeStep",
    step,
    variables: flow.variables
  });
  if (!response?.ok) {
    throw new Error(response?.error ?? "页面动作执行失败");
  }
  flow.variables = response.variables ?? flow.variables;
}

/** 执行当前步骤，失败时按重试规则处理。 */
async function runCurrentStep(): Promise<void> {
  if (!activeFlow || !activeRuntime || activeRuntime.status !== "running") return;
  const step = activeFlow.steps.find((item) => item.id === activeRuntime?.currentStepId);
  if (!step) return;

  let attempt = 0;
  const maxAttempt = Math.max(1, step.retry.count + 1);

  while (attempt < maxAttempt) {
    try {
      if (step.type === "openUrl") {
        await executeOpenUrl(activeFlow, step);
      } else {
        await executeInContent(activeFlow, step);
      }

      const result = markStepDone(activeFlow, step.id);
      activeFlow = result.flow;
      activeRuntime = result.runtime;
      await saveFlows([activeFlow]);
      await saveRuntime(activeRuntime);
      await runCurrentStep();
      return;
    } catch (error) {
      attempt += 1;
      if (attempt >= maxAttempt) {
        const result = pauseAtStep(activeFlow, step.id, error instanceof Error ? error.message : String(error));
        activeFlow = result.flow;
        activeRuntime = result.runtime;
        await saveFlows([activeFlow]);
        await saveRuntime(activeRuntime);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, step.retry.intervalMs));
    }
  }
}

/** 启动指定流程。 */
async function startFlow(flowId: string): Promise<void> {
  const flows = await loadFlows();
  const flow = flows.find((item) => item.id === flowId);
  if (!flow) throw new Error("未找到流程");
  const result = startRun(flow);
  activeFlow = result.flow;
  activeRuntime = result.runtime;
  await saveFlows([activeFlow]);
  await saveRuntime(activeRuntime);
  await runCurrentStep();
}

/** 初始化 Service Worker 事件和消息监听。 */
function initServiceWorker(): void {
  chrome.runtime.onInstalled.addListener(() => {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    void (async () => {
      if (message.type === "startFlow") {
        await startFlow(message.flowId);
        sendResponse({ ok: true });
        return;
      }

      if (message.type === "skipStep" && activeFlow) {
        const result = skipStep(activeFlow, message.stepId);
        activeFlow = result.flow;
        activeRuntime = result.runtime;
        await saveFlows([activeFlow]);
        await saveRuntime(activeRuntime);
        await runCurrentStep();
        sendResponse({ ok: true });
        return;
      }

      if (message.type === "jumpToStep" && activeFlow) {
        const result = jumpToStep(activeFlow, message.stepId);
        activeFlow = result.flow;
        activeRuntime = result.runtime;
        await saveFlows([activeFlow]);
        await saveRuntime(activeRuntime);
        await runCurrentStep();
        sendResponse({ ok: true });
        return;
      }

      if (message.type === "selectElement" && sender.tab?.id) {
        await chrome.tabs.sendMessage(sender.tab.id, { type: "startElementSelection", stepId: message.stepId });
        sendResponse({ ok: true });
        return;
      }

      sendResponse({ ok: false, error: "未知消息类型" });
    })();
    return true;
  });
}

initServiceWorker();
```

- [ ] **Step 2: 构建验证**

Run:

```powershell
npm run build
```

Expected: PASS，Service Worker 能被 Vite 打包。

- [ ] **Step 3: 提交调度器**

```powershell
git add src/background/service-worker.ts
git commit -m "feat: add service worker flow runner"
```

---

### Task 9: 实现 Side Panel 编辑模式和运行模式

**Files:**
- Modify: `src/sidepanel/sidepanel.ts`
- Modify: `src/sidepanel/sidepanel.css`

- [ ] **Step 1: 编写 Side Panel UI**

Replace `src/sidepanel/sidepanel.ts`:

```ts
import "./sidepanel.css";
import { createDefaultFlow, createDefaultStep } from "../shared/defaults";
import { loadFlows, saveFlows } from "../shared/storage";
import type { FlowDefinition, FlowMode, FlowStep, StepType } from "../shared/types";

let mode: FlowMode = "edit";
let flow: FlowDefinition = createDefaultFlow("新流程");
let selectedStepId = "";

/** 读取当前选中的步骤。 */
function getSelectedStep(): FlowStep | undefined {
  return flow.steps.find((step) => step.id === selectedStepId);
}

/** 保存当前流程并重新渲染。 */
async function persistAndRender(): Promise<void> {
  await saveFlows([flow]);
  render();
}

/** 添加一个新步骤并选中。 */
async function addStep(type: StepType): Promise<void> {
  const step = createDefaultStep(type, type === "openUrl" ? "打开网页" : "新步骤");
  flow.steps = [...flow.steps, step];
  selectedStepId = step.id;
  await persistAndRender();
}

/** 更新当前步骤字段。 */
async function updateSelectedStep(patch: Partial<FlowStep>): Promise<void> {
  flow.steps = flow.steps.map((step) => (step.id === selectedStepId ? { ...step, ...patch } : step));
  await persistAndRender();
}

/** 渲染步骤列表，运行模式下点击行负责重试或跳转，行尾按钮负责跳过。 */
function renderStepList(): string {
  return flow.steps
    .map(
      (step) => `
        <li class="step ${step.id === selectedStepId ? "selected" : ""}" data-step-id="${step.id}">
          <span class="dot ${step.status}"></span>
          <span class="step-name">${step.name}</span>
          ${mode === "run" ? `<button class="skip" data-skip-id="${step.id}" title="跳过">⏭</button>` : ""}
        </li>
      `
    )
    .join("");
}

/** 渲染编辑模式的步骤配置表单。 */
function renderEditor(): string {
  const step = getSelectedStep();
  if (!step) return `<p class="empty">请选择或添加步骤</p>`;
  return `
    <section class="panel">
      <label>步骤名称<input id="step-name" value="${step.name}" /></label>
      <label>动作类型
        <select id="step-type">
          ${["openUrl", "click", "inputText", "selectOption", "waitForElement", "scrollToElement", "readText", "assertText", "keyboard"]
            .map((type) => `<option value="${type}" ${step.type === type ? "selected" : ""}>${type}</option>`)
            .join("")}
        </select>
      </label>
      <label>元素类型<input id="element-type" value="${step.target.elementType}" /></label>
      <button id="select-element">选择元素</button>
      <label>参数 JSON<textarea id="step-params">${JSON.stringify(step.params, null, 2)}</textarea></label>
      <label>重试次数<input id="retry-count" type="number" min="0" value="${step.retry.count}" /></label>
      <label>重试间隔 ms<input id="retry-interval" type="number" min="100" value="${step.retry.intervalMs}" /></label>
    </section>
  `;
}

/** 渲染运行模式的控制区。 */
function renderRunner(): string {
  return `
    <section class="panel">
      <button id="start">开始</button>
      <button id="stop">停止</button>
      <p class="hint">点击当前失败步骤重试；点击其他步骤跳转；行尾图标跳过。</p>
    </section>
  `;
}

/** 绑定渲染后的 DOM 事件。 */
function bindEvents(root: HTMLDivElement): void {
  root.querySelector<HTMLButtonElement>("#add-step")?.addEventListener("click", () => void addStep("click"));
  root.querySelector<HTMLButtonElement>("#mode-edit")?.addEventListener("click", () => {
    mode = "edit";
    render();
  });
  root.querySelector<HTMLButtonElement>("#mode-run")?.addEventListener("click", () => {
    mode = "run";
    render();
  });
  root.querySelectorAll<HTMLLIElement>("[data-step-id]").forEach((item) => {
    item.addEventListener("click", () => {
      const stepId = item.dataset.stepId ?? "";
      selectedStepId = stepId;
      if (mode === "run") chrome.runtime.sendMessage({ type: "jumpToStep", stepId });
      render();
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-skip-id]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      chrome.runtime.sendMessage({ type: "skipStep", stepId: button.dataset.skipId });
    });
  });
  root.querySelector<HTMLButtonElement>("#start")?.addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "startFlow", flowId: flow.id });
  });
  root.querySelector<HTMLButtonElement>("#select-element")?.addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "selectElement", stepId: selectedStepId });
  });
  root.querySelector<HTMLInputElement>("#step-name")?.addEventListener("change", (event) => {
    void updateSelectedStep({ name: (event.target as HTMLInputElement).value });
  });
}

/** 渲染 Side Panel 根界面。 */
function render(): void {
  const root = document.querySelector<HTMLDivElement>("#app");
  if (!root) throw new Error("未找到 Side Panel 挂载节点");
  root.innerHTML = `
    <main class="app">
      <header class="topbar">
        <strong>${flow.name}</strong>
        <div class="segmented">
          <button id="mode-edit" class="${mode === "edit" ? "active" : ""}">编辑</button>
          <button id="mode-run" class="${mode === "run" ? "active" : ""}">运行</button>
        </div>
      </header>
      <button id="add-step">添加步骤</button>
      <ol class="steps">${renderStepList()}</ol>
      ${mode === "edit" ? renderEditor() : renderRunner()}
    </main>
  `;
  bindEvents(root);
}

/** 初始化 Side Panel，加载本地流程，没有流程时创建默认流程。 */
async function initSidePanel(): Promise<void> {
  const flows = await loadFlows();
  flow = flows[0] ?? createDefaultFlow("新流程");
  selectedStepId = flow.steps[0]?.id ?? "";
  await saveFlows([flow]);
  render();
}

void initSidePanel();
```

Replace `src/sidepanel/sidepanel.css`:

```css
:root {
  color: #172033;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  background: #f6f8fb;
}

body {
  margin: 0;
}

button,
input,
select,
textarea {
  box-sizing: border-box;
  font: inherit;
}

.app {
  padding: 12px;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.segmented {
  display: flex;
  border: 1px solid #cfd7e3;
  border-radius: 8px;
  overflow: hidden;
}

.segmented button {
  border: 0;
  padding: 6px 10px;
  background: #fff;
}

.segmented .active {
  color: #fff;
  background: #2f6fed;
}

.steps {
  padding: 0;
  margin: 12px 0;
  list-style: none;
  border: 1px solid #d8dee8;
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
}

.step {
  display: grid;
  grid-template-columns: 14px 1fr 28px;
  gap: 8px;
  align-items: center;
  padding: 10px;
  border-bottom: 1px solid #e5e9f0;
  cursor: pointer;
}

.step:last-child {
  border-bottom: 0;
}

.step.selected {
  background: #eef5ff;
}

.dot {
  width: 10px;
  height: 10px;
  border-radius: 999px;
  background: #9aa5b1;
}

.dot.running {
  background: #f59e0b;
}

.dot.done {
  background: #25a55f;
}

.panel {
  display: grid;
  gap: 10px;
  padding: 12px;
  border: 1px solid #d8dee8;
  border-radius: 8px;
  background: #fff;
}

label {
  display: grid;
  gap: 4px;
}

input,
select,
textarea {
  width: 100%;
  padding: 7px 8px;
}

.skip {
  padding: 2px;
}

.hint,
.empty {
  color: #62708a;
}
```

- [ ] **Step 2: 构建验证**

Run:

```powershell
npm run build
```

Expected: PASS，`dist/sidepanel.html` 可加载。

- [ ] **Step 3: 提交 Side Panel**

```powershell
git add src/sidepanel
git commit -m "feat: add side panel edit and run modes"
```

---

### Task 10: 添加手动验收页面并完成端到端验收

**Files:**
- Create: `tests/fixtures/demo-page.html`

- [ ] **Step 1: 创建手动验收页面**

Create `tests/fixtures/demo-page.html`:

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <title>AutoFlow 验收页面</title>
  </head>
  <body>
    <h1>AutoFlow 验收页面</h1>
    <label>姓名 <input id="name" name="name" /></label>
    <label>
      城市
      <select id="city" name="city">
        <option value="sh">上海</option>
        <option value="bj">北京</option>
      </select>
    </label>
    <button id="submit" data-testid="submit-order">提交订单</button>
    <p id="result"></p>
    <script>
      document.querySelector("#submit").addEventListener("click", () => {
        document.querySelector("#result").textContent = "提交成功";
      });
    </script>
  </body>
</html>
```

- [ ] **Step 2: 执行自动化验证**

Run:

```powershell
npm test
npm run build
```

Expected: 两个命令 exit code 均为 `0`。

- [ ] **Step 3: 执行 Chrome 手动验收**

Run:

```powershell
npm run build
```

Manual:

1. 打开 Chrome 扩展管理页。
2. 开启开发者模式。
3. 加载 `D:\OtherProject\2026\AutoFlow\dist`。
4. 打开 `D:\OtherProject\2026\AutoFlow\tests\fixtures\demo-page.html`。
5. 打开 AutoFlow Side Panel。
6. 添加“输入文本”步骤，选择姓名输入框，参数填入 `{"text":"张三"}`。
7. 添加“选择下拉框”步骤，选择城市下拉框，参数填入 `{"value":"sh"}`。
8. 添加“点击”步骤，选择提交按钮。
9. 添加“断言文本”步骤，选择结果文本，参数填入 `{"text":"提交成功"}`。
10. 切换运行模式并点击开始。

Expected:

- 步骤按顺序从未执行变为进行中，再变为已完成。
- 姓名输入框变为“张三”。
- 城市下拉框变为“上海”。
- 点击提交后结果文本变为“提交成功”。
- 断言文本步骤完成。

- [ ] **Step 4: 失败接管验收**

Manual:

1. 把“断言文本”步骤参数改为 `{"text":"不存在的文本"}`。
2. 切换运行模式并点击开始。
3. 等待重试耗尽。
4. 点击当前失败步骤行。
5. 点击行尾跳过图标。

Expected:

- 断言失败后流程暂停在当前步骤。
- 当前步骤保持进行中，并展示失败原因。
- 点击失败步骤行会重新执行该步骤。
- 点击行尾跳过图标后，该步骤变为已完成。

- [ ] **Step 5: 提交验收资产**

```powershell
git add tests/fixtures/demo-page.html
git commit -m "test: add manual acceptance page"
```

---

## 计划自审结果

- 规格覆盖：本计划覆盖 Side Panel 双模式、手动添加步骤、元素点选、三态步骤、重试失败暂停、点击步骤行重试或跳转、行尾跳过、本地存储、JSON 导入导出、基础变量、当前或新标签页执行。
- 范围控制：未加入云同步、定时任务、录制回放、条件分支、循环、表达式、自定义 JavaScript。
- 空泛描述扫描：未发现未完成标记或含糊描述。
- 类型一致性：步骤状态使用 `pending | running | done`，模式使用 `edit | run`，定位候选使用 `ElementLocator`，流程运行状态使用 `RuntimeState`。
