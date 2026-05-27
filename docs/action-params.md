# AutoFlow 动作参数 JSON 使用文档

本文档说明编辑模式中“参数 JSON”文本框的填写方式。当前所有参数值都会按字符串保存，执行时支持使用 `{{变量名}}` 引用流程变量。

## 步骤通用结构

完整步骤对象大致如下，日常编辑时主要填写 `type`、`target`、`params`、`output` 和重试配置。

```json
{
  "id": "step_xxx",
  "name": "步骤名称",
  "type": "click",
  "status": "pending",
  "tabPolicy": "current",
  "managedTabId": null,
  "target": {
    "elementType": "button",
    "locators": [
      {
        "strategy": "text",
        "value": "登录",
        "score": 40
      }
    ]
  },
  "params": {},
  "retry": {
    "count": 3,
    "intervalMs": 1000
  },
  "output": {
    "variableName": ""
  },
  "lastError": ""
}
```

## 通用字段说明

`type` 是动作类型，当前支持：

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

`tabPolicy` 是标签页策略：

```json
{
  "current": "使用当前活动标签页",
  "new": "新建标签页，当前仅 openUrl 会创建新标签页",
  "managed": "使用流程管理的标签页，通常跟随前面的 openUrl 步骤"
}
```

`target.locators` 是元素定位候选，点击“选择元素”后会自动生成。常见格式如下：

```json
{
  "target": {
    "elementType": "button",
    "locators": [
      {
        "strategy": "id",
        "value": "login-button",
        "score": 100
      },
      {
        "strategy": "text",
        "value": "登录",
        "score": 40
      }
    ]
  }
}
```

支持的 `strategy`：

```json
[
  "id",
  "name",
  "testId",
  "ariaLabel",
  "roleText",
  "labelText",
  "placeholder",
  "css",
  "xpath",
  "text"
]
```

## 动作参数速查

### openUrl：打开网页

不需要选择元素。参数 JSON：

```json
{
  "url": "https://chatgpt.com/"
}
```

支持变量：

```json
{
  "url": "{{targetUrl}}"
}
```

说明：

- `url` 必填。
- `tabPolicy` 为 `new` 时会新建标签页。
- `tabPolicy` 为 `current` 或 `managed` 时会更新对应标签页地址。

### click：点击元素

需要选择元素。参数 JSON：

```json
{}
```

示例步骤关键字段：

```json
{
  "type": "click",
  "target": {
    "elementType": "button",
    "locators": [
      {
        "strategy": "text",
        "value": "登录",
        "score": 40
      }
    ]
  },
  "params": {}
}
```

### inputText：输入文本

可以选择输入框、文本域、可编辑区域，也可以选择封装输入组件的外层元素。参数 JSON：

```json
{
  "text": "张三"
}
```

支持变量：

```json
{
  "text": "{{username}}"
}
```

说明：

- `text` 必填。
- 执行时会先点击目标元素，再向获得焦点的 `input`、`textarea` 或 `contenteditable` 元素写入文本。
- 如果点击后没有新的可编辑焦点，会尝试查找目标元素内部的 `input`、`textarea` 或 `contenteditable`。
- 执行后会触发页面的 `input` 和 `change` 事件。

### selectOption：选择下拉框

需要选择 `select` 下拉框。参数 JSON：

```json
{
  "value": "shanghai"
}
```

支持变量：

```json
{
  "value": "{{cityValue}}"
}
```

说明：

- `value` 填的是 `<option value="...">` 的值，不是展示文本。
- 目标元素必须是 `select`。
- 执行后会触发页面的 `input` 和 `change` 事件。

### waitForElement：等待元素

需要选择元素。参数 JSON：

```json
{}
```

说明：

- 当前版本只会尝试定位元素。
- 如果元素不存在，会进入步骤失败和重试逻辑。

### scrollToElement：滚动到元素

需要选择元素。参数 JSON：

```json
{}
```

说明：

- 会把目标元素滚动到视口中间附近。

### readText：读取文本

需要选择元素。参数 JSON：

```json
{}
```

同时需要在“输出变量”中填写变量名，例如：

```json
{
  "output": {
    "variableName": "resultText"
  }
}
```

说明：

- 读取目标元素的 `textContent`。
- 结果会写入流程变量，后续步骤可用 `{{resultText}}` 引用。

### assertText：断言文本

需要选择元素。参数 JSON：

```json
{
  "text": "提交成功"
}
```

支持变量：

```json
{
  "text": "{{expectedText}}"
}
```

说明：

- `text` 必填。
- 判断目标元素文本是否包含 `text`。
- 不包含时步骤失败，并按重试配置重试。

### keyboard：键盘事件

不需要选择元素。参数 JSON：

```json
{
  "key": "Enter"
}
```

常见按键示例：

```json
{
  "key": "Escape"
}
```

```json
{
  "key": "Tab"
}
```

说明：

- `key` 必填。
- 事件会发送给当前页面的 `document.activeElement`。

## 高级自定义

当前源码中还没有 `custom` 或“高级自定义”动作类型，因此参数 JSON 暂无可执行格式。后续如果增加该动作，建议格式保持为：

```json
{
  "script": "return document.title;",
  "timeoutMs": "3000"
}
```

该格式只是建议，当前版本不会执行。

## 内置 ChatGPT 登录流程示例

```json
{
  "name": "内置测试流程：ChatGPT 登录",
  "steps": [
    {
      "type": "openUrl",
      "params": {
        "url": "https://chatgpt.com/"
      }
    },
    {
      "type": "click",
      "target": {
        "elementType": "button",
        "locators": [
          {
            "strategy": "text",
            "value": "Log in",
            "score": 40
          },
          {
            "strategy": "text",
            "value": "登录",
            "score": 40
          }
        ]
      },
      "params": {}
    }
  ]
}
```
