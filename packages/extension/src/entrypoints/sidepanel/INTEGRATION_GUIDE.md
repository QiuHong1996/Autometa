# 深度搜索功能集成指南

## 概述

这份指南说明如何在Panel的App.tsx中集成DeepSearch功能。

## 集成步骤

### 1. 导入必要的模块

在App.tsx的顶部添加以下导入：

```typescript
import { useDeepSearch } from './hooks/useDeepSearch'
import { DeepSearchProgress } from './components/DeepSearchProgress'
```

### 2. 在App组件中使用Hook

在App组件的初始化部分，添加以下代码：

```typescript
export default function App() {
  // ... 现有代码 ...

  // 集成DeepSearch
  const deepSearch = useDeepSearch()

  // ... 其他状态 ...
}
```

### 3. 添加UI显示

在App的render部分（通常在chat视图中），添加DeepSearchProgress组件：

```typescript
{view.name === 'chat' && (
  <div className="space-y-4">
    {/* 深度搜索进度显示 */}
    <DeepSearchProgress
      isRunning={deepSearch.isRunning}
      progress={deepSearch.progress}
      currentEvent={deepSearch.currentEvent}
      onStart={deepSearch.startSearch}
      onStop={deepSearch.stopSearch}
    />

    {/* ... 现有的其他UI ... */}
  </div>
)}
```

## 文件结构

```
sidepanel/
├── App.tsx                          # 主应用组件（需要修改）
├── components/
│   ├── DeepSearchProgress.tsx       # ✨ 新增：搜索进度显示组件
│   ├── cards.tsx
│   ├── misc.tsx
│   └── ...
├── adapters/
│   └── DeepSearchAdapter.ts         # ✨ 新增：DeepSearchManager适配器
├── hooks/
│   └── useDeepSearch.ts             # ✨ 新增：React Hook
└── ...
```

## 工作流程

### 1. 初始化阶段
```
App组件加载
  ↓
useDeepSearch Hook初始化
  ↓
DeepSearchAdapter创建DeepSearchManager
  ↓
CommandListener开始监听输入框指令
```

### 2. 搜索阶段
```
用户输入："执行深度搜索网页知识库"
  ↓
CommandListener触发onSearchStart
  ↓
DeepSearchManager启动DFS循环
  ↓
事件发送给Adapter
  ↓
状态更新传到React组件
  ↓
DeepSearchProgress实时显示进度
```

### 3. 完成阶段
```
用户输入："结束深度搜索网页知识库"
  或
搜索自动完成（所有页面处理完）
  ↓
生成Excel和截图压缩包
  ↓
浏览器自动下载
  ↓
显示完成消息
```

## 事件流

### 事件类型

| 事件 | 说明 | 数据 |
|------|------|------|
| search-start | 搜索开始 | - |
| page-start | 页面处理开始 | pageId, url |
| action-execute | 执行动作 | message |
| action-complete | 动作完成 | newURL |
| screenshot-taken | 截图保存 | - |
| safety-check | 安全检查 | safetyResult |
| data-recorded | 数据记录 | - |
| progress | 进度更新 | progress对象 |
| search-stop | 搜索完成 | downloadUrl |
| error | 错误发生 | error信息 |

### React中监听事件

如果需要在其他地方监听事件，可以直接访问Manager：

```typescript
const { getAdapter } = useDeepSearch()

useEffect(() => {
  const adapter = getAdapter()
  if (adapter) {
    const manager = adapter.getManager()
    manager.addEventListener('deepsearch', (event: CustomEvent) => {
      const { type, message } = event.detail
      console.log(`Event: ${type} - ${message}`)
    })
  }
}, [getAdapter])
```

## 与现有系统的集成

### 与输入框的集成

DeepSearchManager会自动监听页面上的所有输入框，寻找以下指令：

- 启动：`执行深度搜索网页知识库`
- 停止：`结束深度搜索网页知识库`

这意味着用户可以在任何输入框中输入这些指令来控制搜索。

### 与现有组件的协作

- **InputGroup**：用户输入指令的地方
- **Panel视图**：搜索进度显示的地方
- **浏览器下载**：导出文件自动下载

## 配置选项

### 在DeepSearchAdapter中修改配置

编辑 `adapters/DeepSearchAdapter.ts`：

```typescript
constructor() {
  // 修改这里的配置
  this.manager = new DeepSearchManager({
    testMode: true,      // 测试模式（限制10页）
    maxPages: 10,        // 最大页面数
    timeout: 5000,       // 页面加载超时
    ignoreSelectors: [
      // 添加需要忽略的选择器
      '.ad-banner',
      '.cookie-notice',
    ],
  })
}
```

### 配置项说明

| 配置项 | 默认值 | 说明 |
|--------|--------|------|
| testMode | true | 测试模式开关 |
| maxPages | 10 | 最大页面数 |
| timeout | 5000 | 页面加载超时(ms) |
| ignoreSelectors | [...] | 忽略的元素选择器 |

## 调试

### 控制台日志

所有日志以 `[DeepSearch]` 前缀开头，便于过滤：

```javascript
// 在控制台中过滤Deep Search日志
filter: "[DeepSearch]"
```

### 常见问题

1. **搜索没有启动**
   - 确保输入框输入了完整的指令
   - 检查浏览器控制台是否有错误

2. **没有显示进度**
   - 确认DeepSearchProgress组件已添加到App中
   - 检查Hook是否正确初始化

3. **下载失败**
   - 检查浏览器下载权限
   - 查看浏览器控制台错误

## 性能优化

### 建议配置

**开发测试：**
```typescript
{
  testMode: true,
  maxPages: 5,
  timeout: 3000,
}
```

**正式环境：**
```typescript
{
  testMode: false,
  maxPages: Infinity,
  timeout: 10000,
}
```

## 高级用法

### 直接使用Manager

如果需要更多控制，可以直接使用Manager：

```typescript
const { getAdapter } = useDeepSearch()

const adapter = getAdapter()
const manager = adapter?.getManager()

// 获取当前进度
const progress = manager?.getProgress()
console.log(`已处理: ${progress?.visitedPages}/${progress?.totalPages}`)

// 获取当前状态
const state = manager?.getState()
console.log(`状态: ${state}`)
```

### 自定义安全规则

可以通过获取SafetyChecker来添加自定义规则：

```typescript
// 获取manager后，可以添加自定义规则
const manager = getAdapter()?.getManager()
// ... (需要通过内部API访问SafetyChecker)
```

## 迁移清单

- [ ] 在App.tsx中添加useDeepSearch Hook
- [ ] 在App.tsx中添加DeepSearchProgress组件
- [ ] 测试搜索启动和停止指令
- [ ] 验证进度显示正常
- [ ] 测试导出功能
- [ ] 验证安全检查规则生效
- [ ] 在不同网站上进行集成测试

## 下一步

1. 修改App.tsx集成Deep Search
2. 连接安全捕获脚本的请求数据
3. 进行完整的集成测试
4. 性能和兼容性测试
