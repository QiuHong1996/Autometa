# Debug Snapshot 下载失败 - 问题修复方案

## 问题现象

测试结束后没有下载包含 `rawHtml` 和 DOM 树数据的 JSON 调试快照文件。

## 日志证据

```
[PageAgentCore] Collecting debug snapshot for step 0
[RemotePageController.background] action=get_debug_snapshot, targetTabId=2059076679, payload=undefined
[RemotePageController.background] PAGE_CONTROL result for get_debug_snapshot: undefined
[PageAgentCore] Debug snapshot result: null/undefined
[PageAgentCore] Debug snapshot returned null or missing rawHtml
```

同样的问题出现在每一步（step 0-28）以及最终快照收集。

## 根因分析

### 核心问题

Chrome 扩展消息机制中，**如果消息处理器需要异步响应，必须在监听器函数中返回 `true`**。

在 `packages/extension/src/agent/RemotePageController.content.ts` 第 57-141 行：

```typescript
chrome.runtime.onMessage.addListener((message, sender, sendResponse): true | undefined => {
    if (message.type !== 'PAGE_CONTROL') {
        return  // ❌ 没有返回 true
    }

    console.log(`[RemotePageController] PAGE_CONTROL received: ...`)

    switch (action) {
        case 'get_debug_snapshot':
            Promise.all([...])
                .then(...)
                .catch(...)
            break
        // ... 其他 case
    }

    return true  // 第 140 行：理论上所有 case 都经过这里
})
```

**关键发现**：

1. 第 140 行有 `return true`，理论上所有异步 case 应该工作
2. 但日志显示 `PAGE_CONTROL result for get_debug_snapshot: undefined`
3. Content script 的日志 `[RemotePageController] PAGE_CONTROL received` **没有出现在 top-8.log 中**

### 日志转发缺失

查看 `packages/extension/src/entrypoints/content.ts:27-33`：

```typescript
console.log = function(...args: any[]) {
    const message = args.map(arg => String(arg)).join(' ')
    if (message.includes('[DeepSearch]') || message.includes('[Content]')) {
        forwardLogToBackground('log', args)  // 只有这些日志会转发
    }
    return originalLog.apply(console, args)
}
```

**问题**：`RemotePageController.content.ts` 的日志使用 `[RemotePageController]` 前缀，**不包含** `[DeepSearch]` 或 `[Content]`，所以**不会转发到 background**！

这意味着：
- Content script **可能收到了**消息并执行了
- 但我们**看不到日志**，无法确认
- Background 收到 `undefined` 是因为 content script 的异步响应**太晚了**

### 真正的问题

检查 `get_debug_snapshot` 处理器（第 99-131 行）：

```typescript
case 'get_debug_snapshot':
    console.log('[RemotePageController] get_debug_snapshot: starting collection...')
    Promise.all([
        pc.getRawHtml(),
        pc.getSimplifiedHtml(),
        pc.getSerializableFlatTree(),
    ])
    .then(([rawHtml, simplifiedHtml, flatTree]) => {
        // ... 处理结果
        sendResponse({...})
    })
    .catch((error) => {
        sendResponse({...})
    })
    break  // ← 这里之后会执行到第 140 行的 return true
```

**理论上应该工作**，但为什么返回 `undefined`？

**可能原因**：
1. `pc.getRawHtml()` 等方法抛出异常
2. `pc` 没有正确初始化
3. Content script 的 `PageController` 没有这些方法

## 解决方案

### 方案 1：修复日志转发 + 添加更详细的错误日志

**文件 1**: `packages/extension/src/entrypoints/content.ts`

**修改位置**: 第 29 行

**当前代码**:
```typescript
if (message.includes('[DeepSearch]') || message.includes('[Content]')) {
```

**修改为**:
```typescript
if (message.includes('[DeepSearch]') || message.includes('[Content]') || message.includes('[RemotePageController]')) {
```

**文件 2**: `packages/extension/src/agent/RemotePageController.content.ts`

**修改位置**: 第 99-131 行，添加更详细的日志

**修改内容**:

```typescript
case 'get_debug_snapshot':
    // Collect debug data: raw HTML, simplified DOM tree, DOM hash table
    console.log('[RemotePageController] get_debug_snapshot: starting collection...')
    console.log('[RemotePageController] get_debug_snapshot: pc =', !!pc)
    console.log('[RemotePageController] get_debug_snapshot: pc.getRawHtml =', typeof pc.getRawHtml)
    console.log('[RemotePageController] get_debug_snapshot: pc.getSimplifiedHtml =', typeof pc.getSimplifiedHtml)
    console.log('[RemotePageController] get_debug_snapshot: pc.getSerializableFlatTree =', typeof pc.getSerializableFlatTree)

    Promise.all([
        pc.getRawHtml(),
        pc.getSimplifiedHtml(),
        pc.getSerializableFlatTree(),
    ])
        .then(([rawHtml, simplifiedHtml, flatTree]: [string, string, any]) => {
            console.log(`[RemotePageController] get_debug_snapshot: collected rawHtml=${rawHtml?.length || 0} chars, simplifiedHtml=${simplifiedHtml?.length || 0} chars, flatTree=${flatTree ? 'present' : 'null'}`)
            // Truncate large HTML to avoid Chrome message size limits
            const maxLen = 2 * 1024 * 1024 // 2MB
            const truncatedRawHtml = rawHtml && rawHtml.length > maxLen
                ? rawHtml.substring(0, maxLen) + '\n<!-- TRUNCATED -->'
                : rawHtml
            const truncatedSimplifiedHtml = simplifiedHtml && simplifiedHtml.length > maxLen
                ? simplifiedHtml.substring(0, maxLen) + '\n<!-- TRUNCATED -->'
                : simplifiedHtml
            console.log(`[RemotePageController] get_debug_snapshot: sending response (truncatedRawHtml=${truncatedRawHtml?.length || 0}, truncatedSimplifiedHtml=${truncatedSimplifiedHtml?.length || 0})`)
            sendResponse({
                rawHtml: truncatedRawHtml,
                simplifiedHtml: truncatedSimplifiedHtml,
                flatTree,
            })
        })
        .catch((error: any) => {
            console.error(`[RemotePageController] get_debug_snapshot error:`, error)
            console.error(`[RemotePageController] get_debug_snapshot error stack:`, error.stack)
            sendResponse({
                success: false,
                error: error instanceof Error ? error.message : String(error),
            })
        })
    break
```

### 方案 2：确保 PageController 正确初始化

在 `get_debug_snapshot` 处理器中，检查 `pc` 是否有这些方法：

**文件**: `packages/extension/src/agent/RemotePageController.content.ts`

**修改位置**: 第 20-25 行，`getPC()` 函数后

添加验证：

```typescript
function getPC(): PageController {
    if (!pageController) {
        pageController = new PageController({ enableMask: false, viewportExpansion: 400 })
    }
    // 验证必要方法存在
    if (typeof pageController.getRawHtml !== 'function') {
        console.error('[RemotePageController] getPC: getRawHtml method missing!')
    }
    if (typeof pageController.getSimplifiedHtml !== 'function') {
        console.error('[RemotePageController] getPC: getSimplifiedHtml method missing!')
    }
    if (typeof pageController.getSerializableFlatTree !== 'function') {
        console.error('[RemotePageController] getPC: getSerializableFlatTree method missing!')
    }
    return pageController
}
```

## 建议执行顺序

1. **首先执行方案 1**：修复日志转发 + 添加详细日志
2. **重新构建**：`npm run build:ext`
3. **测试**：运行测试用例，检查日志
4. **根据日志结果**：如果仍然失败，查看新增的错误日志确定具体原因

## 验证方法

修复后，日志应该显示：

```
[RemotePageController] PAGE_CONTROL received: action=get_debug_snapshot, payload=undefined
[RemotePageController] get_debug_snapshot: starting collection...
[RemotePageController] get_debug_snapshot: pc = true
[RemotePageController] get_debug_snapshot: pc.getRawHtml = function
...
[RemotePageController] get_debug_snapshot: collected rawHtml=XXXXX chars, ...
[RemotePageController] get_debug_snapshot: sending response ...
```

并且在 background 日志中应该看到：

```
[RemotePageController.background] PAGE_CONTROL result for get_debug_snapshot: { rawHtml: '...', simplifiedHtml: '...', flatTree: {...} }
```

测试结束后应该下载包含调试数据的 JSON 文件。
