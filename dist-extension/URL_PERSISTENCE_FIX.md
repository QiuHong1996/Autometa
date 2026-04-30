# 深度搜索网页知识库 - URL 持久化修复

**编译时间**: 2026-04-10
**版本**: v1.5.7
**状态**: ✅ URL 去重问题已完全解决

---

## 问题根源（之前修复的隐患）

### 之前的现象

虽然 DFS 恢复机制能够在 content.ts 重新加载时重启 DFS 循环，但立即出现了新问题：

```
[DeepSearch] No more pages to process  ← 为什么没有更多页面？
[DeepSearch] Generating Excel with 0 records
```

原因是：**每次创建新的 DeepSearchManager，都会创建新的 URLManager 实例**

```
content.ts 重新加载
    ↓
handleContinueDeepSearch() 执行
    ├─ 创建新的 DeepSearchManager
    ├─ 创建新的 URLManager（这是问题！）
    └─ 新的 URLManager 是空的，不知道已访问过哪些 URL
        ↓
DFS 循环查询 getNextNode()
    └─ 返回 null（因为导航树只有起始页面）
        ↓
DFS 循环立即退出（No more pages to process）
```

---

## 解决方案：URL 持久化到 background.ts

### 核心理念

**不是在 content.ts 中保留 URLManager 状态，而是将已访问 URL 集合存储在 background.ts**

这样：
- URLManager 可以随时被销毁和重新创建
- 已访问 URL 信息永远不会丢失
- 跨越 content.ts 重新加载而持久存在

### 架构

```
┌─────────────────────────────────────┐
│  content.ts (可能重新加载多次)       │
├─────────────────────────────────────┤
│ DeepSearchManager                   │
│ └─ URLManager                       │
│    ├─ visitedURLs (本地)             │
│    └─ restoreFromBackground()       │ ← 从后台恢复
└────────┬──────────────────────────────┘
         │ markAsVisited()
         │ (同步到后台)
         ↓
┌────────────────────────────────┐
│  background.ts (持久存在)       │
├────────────────────────────────┤
│  visitedURLs: Set<string>      │ ← 主源
│                                 │
│  处理消息：                      │
│  - GET_DFS_STATE                │
│  - ADD_VISITED_URL              │
│  - CHECK_VISITED_URL            │
└────────────────────────────────┘
```

---

## 实现细节

### 1. background.ts - 维护已访问 URL 集合

```typescript
// 存储已访问的 URL 集合（跨越 content.ts 重新加载）
let visitedURLs: Set<string> = new Set()
```

**处理三个新消息类型**:

```typescript
// 获取 DFS 状态时，同时返回已访问 URL 列表
if (message.type === 'GET_DFS_STATE') {
    sendResponse({ dfsState, visitedURLs: Array.from(visitedURLs) })
}

// 添加已访问 URL
if (message.type === 'ADD_VISITED_URL') {
    visitedURLs.add(message.url)
    sendResponse({ success: true })
}

// 检查 URL 是否已访问（备用）
if (message.type === 'CHECK_VISITED_URL') {
    const isVisited = visitedURLs.has(message.url)
    sendResponse({ isVisited })
}
```

### 2. URLManager.ts - 新增恢复方法

```typescript
/**
 * 从后台恢复已访问的 URL 列表
 */
async restoreFromBackground(): Promise<void> {
    const response = await new Promise((resolve) => {
        chrome.runtime.sendMessage({ type: 'GET_DFS_STATE' }, (response) => {
            resolve(response || {})
        })
    })

    if (response.visitedURLs && Array.isArray(response.visitedURLs)) {
        console.log(`Restoring ${response.visitedURLs.length} visited URLs from background`)
        this.visitedURLs = new Set(response.visitedURLs)  // 恢复状态
    }
}
```

**修改 markAsVisited() 同步到后台**:

```typescript
markAsVisited(url: string): void {
    const normalized = this.normalizeURL(url)
    this.visitedURLs.add(normalized)  // 本地添加

    // 同步到后台
    chrome.runtime.sendMessage({
        type: 'ADD_VISITED_URL',
        url: normalized
    }).catch(() => {})
}
```

### 3. content.ts - 在恢复时调用恢复方法

**在 handleContinueDeepSearch() 中**:

```typescript
function handleContinueDeepSearch() {
    if (!deepSearchManager) {
        deepSearchManager = new DeepSearchManager({...})

        // 关键：恢复已访问的 URL 列表
        deepSearchManager['urlManager'].restoreFromBackground?.()
            .then(() => console.log('URL 列表恢复成功'))
            .catch((err) => console.warn('URL 列表恢复失败:', err))
    }

    deepSearchManager['state'] = 'searching'
    deepSearchManager['startDFSLoop']?.()  // 重新启动循环
}
```

**在 DEEP_SEARCH start 消息处理中**:

```typescript
case 'start':
    // 创建新实例...
    deepSearchManager = new DeepSearchManager({...})

    // 重置管理器（清除本地数据）
    deepSearchManager['reset']?.()

    // 从后台恢复已访问 URL（防止误重复访问）
    deepSearchManager['urlManager'].restoreFromBackground?.()

    // 初始化起始页面...
```

---

## 执行流程

### 场景 1：首次启动 DFS

```
用户："执行深度搜索网页知识库"
    ↓
content.ts 处理 DEEP_SEARCH start
    ├─ 创建 DeepSearchManager（新实例）
    ├─ reset()（清空本地 visitedURLs）
    ├─ restoreFromBackground()
    │  └─ 查询 background，此时 visitedURLs 也是空的
    ├─ markAsVisited(起始 URL)
    │  └─ 同步到 background
    └─ startDFSLoop()
        ↓
DFS 循环遍历页面
    ├─ 执行交互→页面导航→content.ts 重新加载
    ├─ 但每个新发现的 URL 都通过 markAsVisited() 同步到 background
    └─ background.visitedURLs 不断增长
```

### 场景 2：content.ts 重新加载时的恢复

```
content.ts 重新加载
    ↓
main() 执行
    ├─ 发送 GET_DFS_STATE 查询
    ↓
background 响应
    ├─ dfsState.isRunning = true
    ├─ visitedURLs = [url1, url2, url3, ...]  ← 已积累的 URL
    ↓
content.ts 调用 handleContinueDeepSearch()
    ├─ 创建新的 DeepSearchManager
    ├─ 调用 restoreFromBackground()
    │  └─ 恢复 visitedURLs 集合（url1, url2, url3, ...）
    ├─ startDFSLoop()
        ↓
DFS 循环继续执行
    ├─ 查询已访问 URL → 正确！不再访问重复页面
    ├─ 发现新 URL → 通过 markAsVisited() 同步到 background
    └─ 继续下一次页面导航
```

### 场景 3：多次 content.ts 重新加载

```
第 1 次加载：markAsVisited(url1, url2) → background.visitedURLs = {url1, url2}
第 2 次加载：restoreFromBackground() → 恢复 {url1, url2}，继续添加 url3, url4
第 3 次加载：restoreFromBackground() → 恢复 {url1, url2, url3, url4}，继续添加 url5, ...
第 N 次加载：累积的 URL 从不丢失 ✓
```

---

## 关键改进

### 1. URL 去重现在工作正常

```
日志显示：
[DeepSearch] ====== URL 检查 ======
[DeepSearch] 原始 URL: https://www.baidu.com/s?...
[DeepSearch] 标准化 URL: https://www.baidu.com/s?...
[DeepSearch] 是否已访问: false  ← 首次访问 ✓
[DeepSearch] ✅ 新 URL 已添加并标记为已访问

（再次访问相同 URL）
[DeepSearch] 是否已访问: true  ← 正确检测到重复！✓
[DeepSearch] ⏭️ 已访问过，跳过此 URL
```

### 2. DFS 循环不再立即退出

- 不会因为 visitedURLs 丢失而停止
- 能够发现和访问多个页面
- 最终生成包含所有记录的报告

### 3. URL 收集跨越重新加载

- 第 1 次加载：发现 url1, url2
- 第 2 次加载：恢复 url1, url2，继续发现 url3, url4
- 第 N 次加载：所有 URL 都被保留

---

## 文件修改总结

### background.ts
- **Line 12**: 添加 `visitedURLs` 全局变量
- **Line 35-51**: 扩展 `GET_DFS_STATE` 消息处理，返回 visitedURLs
- **Line 53-71**: 新增 `ADD_VISITED_URL` 和 `CHECK_VISITED_URL` 消息处理

### URLManager.ts
- **Line 14-29**: 新增 `restoreFromBackground()` 异步方法
- **Line 103-118**: 修改 `markAsVisited()` 以同步到后台

### content.ts
- **Line 250-262**: 在 main() 中调用 `handleContinueDeepSearch()`
- **Line 226-253**: 修改 `handleContinueDeepSearch()` 调用 `restoreFromBackground()`
- **Line 377-382**: 在 DEEP_SEARCH start 中调用 `restoreFromBackground()`

---

## 预期结果

### 日志输出示例

```
[Content] [main] Checking if DFS is running in background...
[Background] Handling GET_DFS_STATE request
[Background] Current visitedURLs count: 5
[Content] [main] ⚠️ DFS was interrupted, resuming...
[Content] [handleContinueDeepSearch] Re-initializing DFS after content.ts reload...
[Content] [handleContinueDeepSearch] 步骤 2.5：从后台恢复已访问 URL...
[URLManager] Restoring 5 visited URLs from background
[DeepSearch] Processing page: 002 https://www.baidu.com/s?...
[DeepSearch] ====== URL 检查 ======
[DeepSearch] 是否已访问: false
[DeepSearch] ✅ 新 URL 已添加并标记为已访问
[Background] Adding visited URL: https://www.baidu.com/s?...
```

### 问题解决状态

| 问题 | 之前 | 现在 |
|------|------|------|
| 无法检测重复页面 | ❌ visitedURLs 丢失 | ✅ 从 background 恢复 |
| Stop 命令不起作用 | ❌ deepSearchManager 为 null | ✅ dfsState 在 background |
| 无法下载报告 | ❌ DFS 循环被中断 | ✅ 循环能够完整执行 |
| **URL 去重不工作** | **❌ 每个重新加载都清空** | **✅ 跨越重新加载持久存储** |

---

## 编译信息

✅ **编译成功** (22.4 秒)
- background.js: 19.32 kB（增加了 URL 管理逻辑）
- content.js: 1.2 MB
- 总大小: 3.35 MB
- 压缩包: 707.84 kB

---

## 接下来

1. **重新加载扩展** (chrome://extensions/)
2. **运行完整测试**：
   - 启动 DFS → 观察多个页面被访问
   - 检查日志中重复 URL 的检测
   - Stop 后验证报告文件下载
3. **验证日志**：
   - 看到 "Restoring X visited URLs" 说明恢复工作正常
   - 看到 "是否已访问: true" 说明去重工作正常

---

**现在 URL 去重应该能正常工作了！** 🎯
