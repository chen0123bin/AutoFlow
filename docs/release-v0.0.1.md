# AutoFlow v0.0.1 MVP 收尾说明

> 收尾时间：2026-05-27 16:19:36  
> 时间格式：yyyy-MM-dd HH:mm:ss

## 版本定位

v0.0.1 作为 AutoFlow 的第一个 MVP 版本，目标是验证“用 Chrome Side Panel 手工编排浏览器自动化流程”这条主线是否跑得通。当前版本已经具备基础可用形态，可以继续作为后续迭代的起点。

## 当前已具备的能力

- Chrome MV3 扩展骨架，可以通过 `dist` 目录加载到浏览器。
- Side Panel 包含编辑模式和运行模式。
- 支持手动添加步骤，并为步骤配置名称、动作类型、标签页策略、参数 JSON、输出变量和重试策略。
- 支持元素选择辅助工具，能够把页面元素定位候选保存到步骤中。
- 支持步骤状态：未执行、进行中、已完成。
- 支持运行时手动接管：跳过、跳转、暂停、停止。
- 支持重试次数和重试间隔；多次失败后暂停，等待用户接管。
- 支持本地流程存储，以及 JSON 导入导出。
- 内置一个 ChatGPT 登录测试流程：打开 `https://chatgpt.com/` 并点击登录按钮。
- 已补充动作参数 JSON 使用文档：`docs/action-params.md`。

## 当前动作类型

```json
[
  "openUrl",
  "click",
  "inputText",
  "selectOption",
  "waitForElement",
  "scrollToElement",
  "readText",
  "assertText",
  "keyboard"
]
```

## 本轮收尾已纳入的修复

- 修复扩展重载后旧页面没有 Content Script，导致点击“选择元素”时报 `Could not establish connection. Receiving end does not exist.` 的问题。
- 修复动态注入 Content Script 时产物包含 ESM `import`，导致 `Cannot use import statement outside a module` 的问题。
- 增加构建回归测试，防止 Content Script 再次被构建成带顶层 `import/export` 的脚本。

## 验收方式

本地代码验证：

```powershell
npm test
npm run build
```

浏览器手动验收：

1. 执行 `npm run build`。
2. 打开 Chrome 扩展管理页。
3. 重新加载当前项目的 `dist` 扩展。
4. 打开普通网页，进入 AutoFlow Side Panel。
5. 在编辑模式中选择或新增步骤，点击“选择元素”。
6. 确认页面出现元素选择高亮，点击目标元素后步骤能保存定位信息。
7. 切换到运行模式，执行内置 ChatGPT 登录流程或自定义流程。

## 已知限制

- `chrome://`、Chrome Web Store 等受限页面不能注入 Content Script。
- 高级自定义动作尚未实现，当前没有可执行的 `custom` 类型。
- 元素定位候选已经能自动生成，但候选列表的可视化编辑还比较粗糙。
- 流程管理仍是最小版本，暂未提供多流程列表、步骤拖拽排序和流程复制。
- 真实浏览器端到端自动化测试还没有接入，只能用单元测试和手动验收覆盖主路径。

## 后续版本建议

- v0.0.2 之后优先强化编辑体验：步骤排序、流程列表、定位候选选择和更友好的错误提示。
- 增加“高级自定义”动作类型，但需要明确安全边界和执行沙箱。
- 增加端到端测试页面和浏览器自动化验收，覆盖选择元素、执行流程、失败暂停和手动接管。
- 增加内置流程恢复入口，避免用户删除内置流程后只能通过清空存储恢复。

## 当前结论

当前 v0.0.1 可以作为“功能大概跑通”的 MVP 版本结束。后续开发应从体验完善、定位可靠性和真实浏览器验收三个方向继续推进。
