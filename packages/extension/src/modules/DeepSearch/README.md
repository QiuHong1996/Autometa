# 深度搜索网页知识库功能文档

## 概述

深度搜索网页知识库（DeepSearch）是一个功能强大的网页自动遍历工具，使用深度优先搜索（DFS）算法自动发现和访问网站中的所有页面和交互元素。

**主要特性：**
- ✅ 深度优先搜索（DFS）遍历网站
- ✅ 自动检测可交互元素（按钮、链接、表单等）
- ✅ URL去重防止循环
- ✅ 自动截图和数据记录
- ✅ 接口安全检查
- ✅ Excel + 压缩包导出
- ✅ 测试/正式模式支持

---

## 快速开始

### 基础用法

```typescript
import DeepSearchManager from '@page-agent/extension/modules/DeepSearch'

// 创建管理器
const manager = new DeepSearchManager({
  testMode: true,
  maxPages: 10,
})

// 初始化（启动指令监听）
await manager.initialize()

// 监听搜索事件
manager.addEventListener('deepsearch', (event: CustomEvent) => {
  const { type, message, data } = event.detail
  console.log(`Event: ${type} - ${message}`)

  if (type === 'progress') {
    console.log(`Progress: ${data.percentage}%`)
  }
})

// 用户在输入框输入 "执行深度搜索网页知识库" 时，搜索自动开始
// 用户在输入框输入 "结束深度搜索网页知识库" 时，搜索停止并导出
```

### 配置选项

```typescript
interface DeepSearchConfig {
  // 是否启用测试模式（限制页面数）
  testMode: boolean

  // 最大页面数（测试模式适用）
  maxPages: number

  // 页面加载超时时间（毫秒）
  timeout: number

  // 忽略的元素选择器（不识别这些元素）
  ignoreSelectors: string[]

  // 安全检查规则
  safetyRules: SafetyCheckRule[]
}
```

### 配置示例

```typescript
// 测试模式：限制10个页面
const testManager = new DeepSearchManager({
  testMode: true,
  maxPages: 10,
})

// 正式模式：无限制
const productionManager = new DeepSearchManager({
  testMode: false,
  maxPages: Infinity,
})

// 自定义配置
const customManager = new DeepSearchManager({
  testMode: true,
  maxPages: 20,
  timeout: 8000,
  ignoreSelectors: [
    '.ad-banner',
    '.cookie-notice',
    'nav',
  ],
})
```

---

## 事件系统

DeepSearchManager 通过 CustomEvent 发送各种事件，你可以订阅这些事件来跟踪搜索进度：

### 事件类型

| 事件类型 | 数据 | 说明 |
|---------|------|------|
| `search-start` | - | 搜索开始 |
| `page-start` | pageId, message | 开始处理某个页面 |
| `action-execute` | pageId, message | 执行交互动作 |
| `action-complete` | pageId, message, newURL | 动作完成 |
| `screenshot-taken` | pageId | 截图已保存 |
| `safety-check` | pageId, safetyResult | 安全检查完成 |
| `data-recorded` | pageId | 数据已记录 |
| `progress` | progress | 进度更新 |
| `search-stop` | message, downloadUrl | 搜索完成，提供下载链接 |
| `error` | error | 发生错误 |

### 事件监听示例

```typescript
manager.addEventListener('deepsearch', (event: CustomEvent) => {
  const { type, pageId, message, data } = event.detail

  switch (type) {
    case 'search-start':
      console.log('搜索开始')
      break

    case 'progress':
      console.log(`进度: ${data.percentage}%`)
      console.log(`已处理: ${data.visitedPages}/${data.totalPages}`)
      break

    case 'safety-check':
      if (data.passed) {
        console.log(`页面 ${pageId} 通过安全检查`)
      } else {
        console.log(`页面 ${pageId} 违反规则: ${data.violations.join(', ')}`)
      }
      break

    case 'search-stop':
      console.log('搜索完成！')
      console.log(`下载链接: ${data.downloadUrl}`)
      break

    case 'error':
      console.error(`错误: ${event.detail.error}`)
      break
  }
})
```

---

## 指令系统

用户通过在输入框中输入特定指令来控制搜索：

### 启动搜索

在输入框输入：`执行深度搜索网页知识库`

系统会：
1. 清空输入框
2. 从当前页面开始DFS搜索
3. 自动识别并访问所有可交互元素
4. 生成截图和数据记录

### 停止搜索

在输入框输入：`结束深度搜索网页知识库`

系统会：
1. 停止继续搜索
2. 生成Excel报告
3. 打包截图和数据
4. 触发浏览器下载

---

## 导出格式

### Excel 文档列定义

| 列名 | 说明 | 示例 |
|------|------|------|
| 网页编码ID | 自动生成的唯一ID | 001, 002, 003 |
| 网页截图路径 | 截图相对路径 | screenshots/page_001.png |
| URL | 页面URL | https://example.com/page |
| 上一个网页编码ID | 父页面ID（无则为"无"） | 001 或 无 |
| 动作 | 从父页面跳转的动作 | 点击"下一页"按钮 |
| 请求接口 | 发起的请求信息 | GET /api/users; POST /api/login |
| 请求返回 | 响应信息 | 200 OK; 201 Created |
| 安全测试结果 | 安全检查结果 | 全部通过 或 规则违反 |
| 接口测试结果 | HTTP响应码 | 200,201,200 |

### 压缩包结构

```
deep_search_result.zip
├── deep_search_report.xlsx     # Excel报告
└── screenshots/
    ├── page_001.png
    ├── page_002.png
    ├── page_003.png
    └── ...
```

---

## 模块说明

### 1. CommandListener（指令监听）
监听输入框的输入指令，识别启动和停止指令。

### 2. PageAnalyzer（页面分析）
分析页面DOM，识别所有可交互元素（按钮、链接、表单等），并按DOM顺序排序。

### 3. URLManager（URL管理）
标准化URL并管理访问记录，防止重复访问相同的页面。

### 4. DFSNavigator（搜索导航）
管理DFS搜索树，维护页面节点和子页面关系。

### 5. InteractionExecutor（动作执行）
执行可交互动作（点击、提交、输入等），管理页面加载等待。

### 6. SafetyChecker（安全检查）
检查网络请求和响应，应用安全检查规则。

### 7. ScreenshotManager（截图管理）
管理页面截图，支持完整长页面截图。

### 8. DataRecorder（数据记录）
在内存中记录页面信息和请求/响应数据。

### 9. ExportManager（导出管理）
生成Excel文档和压缩包，提供下载功能。

### 10. PaginationLimiter（分页限制）
在测试模式下限制页面数量。

### 11. DeepSearchManager（主控制器）
协调所有模块，管理搜索流程和事件发送。

---

## 高级用法

### 自定义安全规则

```typescript
const customManager = new DeepSearchManager()

// 添加自定义安全规则
const customRule = {
  id: 'custom_rule_001',
  name: '检查响应头安全',
  check: (request, response) => {
    // 检查是否有安全相关的响应头
    return !!(
      response.headers['x-content-type-options'] ||
      response.headers['x-frame-options'] ||
      response.headers['content-security-policy']
    )
  },
  severity: 'high' as const,
}

// 在SafetyChecker中添加规则
// 需要通过内部API访问
```

### 获取搜索进度

```typescript
// 获取当前进度
const progress = manager.getProgress()
console.log(`已处理 ${progress.visitedPages}/${progress.totalPages} 页面`)
console.log(`完成度: ${progress.percentage.toFixed(1)}%`)
console.log(`当前页面: ${progress.currentPageId}`)
console.log(`当前URL: ${progress.currentURL}`)
```

### 获取搜索状态

```typescript
const state = manager.getState()
console.log(state) // 'idle' | 'searching' | 'paused' | 'completed' | 'error'
```

---

## 限制和注意事项

1. **跨域限制**：由于浏览器安全策略，无法访问跨域页面
2. **动态内容**：只能识别已经渲染的DOM元素，不能识别通过JavaScript动态生成的元素
3. **登录限制**：需要用户已登录的页面才能访问
4. **测试模式**：默认限制10个页面以进行快速测试
5. **截图大小**：过大的页面截图可能受到浏览器内存限制

---

## 故障排查

### 搜索没有启动

- 确保输入框输入了完整的指令：`执行深度搜索网页知识库`
- 检查浏览器控制台是否有错误信息

### 没有识别到可交互元素

- 页面可能没有可交互元素
- 检查 `ignoreSelectors` 配置是否过度过滤
- 在浏览器控制台查看日志

### 截图为空白

- 页面可能还在加载中
- html2canvas库可能不可用（回退到简单方案）
- 尝试增加 `timeout` 参数

### 下载失败

- 检查浏览器下载权限
- 确认浏览器没有阻止下载
- 查看浏览器控制台错误

---

## 性能优化建议

1. **测试模式**：使用 `testMode: true` 进行开发测试
2. **选择器优化**：合理配置 `ignoreSelectors` 减少分析时间
3. **超时配置**：根据网络速度调整 `timeout` 参数
4. **内存管理**：大规模搜索时使用流式导出

---

## 许可证

MIT

---

## 更新日志

### v1.0.0 (2024-04-04)
- 初始版本发布
- 实现核心DFS搜索功能
- 支持Excel导出和压缩包下载
- 完整的安全检查系统
