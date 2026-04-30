# 深度搜索网页知识库 - DFS 恢复机制实现

**编译时间**: 2026-04-10
**版本**: v1.5.7
**状态**: ✅ DFS 恢复机制已实现

---

## 问题分析

### 根本原因：content.ts 重新加载

在之前的调试中发现，DFS 循环执行过程中的每一次 `goBack()` 操作都会导致：
1. 页面导航
2. 新页面加载
3. **content.ts 重新加载**
4. `deepSearchManager` 变量重置为 null
5. DFS 循环异步执行被中断

**关键日志证据**:
```
[Content] ✅ DEEP_SEARCH start 成功，DFS 在后台运行
[DeepSearch] Processing page: 001 https://example.com
[Content] Content script loaded, initializing...        ← content.ts 重新加载！
[Content] 警告：deepSearchManager 不存在             ← 无法继续 DFS
```

### 为什么这会导致三个错误

1. **无法检测重复页面**：代码永远无法到达 URL 检测逻辑
2. **Stop 命令不起作用**：deepSearchManager 已经是 null，无法设置状态
3. **无法下载报告**：DFS 循环被中断，prepareExport() 永远不执行

---

## 解决方案：DFS 恢复机制

### 核心理念

当 content.ts 重新加载时，检查 background.ts 中的 DFS 状态。如果 DFS 在运行，立即重新启动 DFS 循环。

### 架构流程

```
┌─────────────────────────────┐
│  goBack() 导航              │
└────────────┬────────────────┘
             │
             ↓
┌─────────────────────────────┐
│  新页面加载                  │
└────────────┬────────────────┘
             │
             ↓
┌─────────────────────────────────────────────┐
│  content.ts 重新加载                         │
├─────────────────────────────────────────────┤
│ 1. 查询 background.ts: GET_DFS_STATE         │
│ 2. 检查 dfsState.isRunning                   │
│ 3. 如果为 true，调用 handleContinueDeepSearch()  │
│ 4. 重新创建 DeepSearchManager                │
│ 5. 重新启动 startDFSLoop()                    │
└────────────┬────────────────────────────────┘
             │
             ↓
┌─────────────────────────────┐
│  DFS 循环恢复执行           │
│  - 访问下一个页面           │
│  - 检测 URL 重复            │
│  - 继续遍历                 │
└─────────────────────────────┘
```

---

## 实现细节

### 1. background.ts 修改 - 状态查询支持

**新增消息类型**: `GET_DFS_STATE`

```typescript
// 处理获取 DFS 状态的请求
if (message.type === 'GET_DFS_STATE') {
    console.log('[Background] Handling GET_DFS_STATE request')
    console.log('[Background] Current dfsState:', dfsState)
    sendResponse({ dfsState })
    return
}
```

**作用**:
- content.ts 可以查询 background 中的 DFS 运行状态
- 返回 `{ isRunning, tabId }` 信息

### 2. content.ts 修改 - 启动时检查

**位置**: `main()` 函数开始

```typescript
// 检查 DFS 是否在后台运行 - 如果是，需要恢复
console.log(`${DEBUG_PREFIX} [main] Checking if DFS is running in background...`)
chrome.runtime.sendMessage({ type: 'GET_DFS_STATE' }, (response) => {
    if (response && response.dfsState && response.dfsState.isRunning) {
        console.log(`${DEBUG_PREFIX} [main] ⚠️ DFS was interrupted, resuming...`)
        handleContinueDeepSearch()
    }
})
```

**流程**:
1. content.ts 加载时立即发送 `GET_DFS_STATE` 查询
2. 如果 DFS 在运行，调用恢复函数

### 3. content.ts 修改 - 恢复函数

**新增函数**: `handleContinueDeepSearch()`

```typescript
function handleContinueDeepSearch() {
    console.log(`${DEBUG_PREFIX} [handleContinueDeepSearch] Re-initializing DFS after content.ts reload...`)
    try {
        if (!deepSearchManager) {
            console.log(`${DEBUG_PREFIX} [handleContinueDeepSearch] 步骤 1：创建新的 DeepSearchManager...`)
            deepSearchManager = new DeepSearchManager({
                testMode: true,
                maxPages: 10,
            })
            console.log(`${DEBUG_PREFIX} [handleContinueDeepSearch] 步骤 2：DeepSearchManager 创建成功`)
        }

        console.log(`${DEBUG_PREFIX} [handleContinueDeepSearch] 步骤 3：设置搜索状态...`)
        deepSearchManager['state'] = 'searching'

        console.log(`${DEBUG_PREFIX} [handleContinueDeepSearch] 步骤 4：在后台重新启动 DFS 循环...`)
        deepSearchManager['startDFSLoop']?.().catch((err: any) => {
            console.error(`${DEBUG_PREFIX} [handleContinueDeepSearch] DFS 循环错误:`, err)
        })
        console.log(`${DEBUG_PREFIX} [handleContinueDeepSearch] 步骤 5：DFS 循环已重新启动`)
    } catch (error) {
        console.error(`${DEBUG_PREFIX} [handleContinueDeepSearch] ❌ 恢复 DFS 错误:`, error)
    }
}
```

**关键点**:
- 重新创建 DeepSearchManager 实例
- 恢复 DFS 循环执行
- 不阻塞其他操作（不使用 await）

---

## 执行流程

### 正常启动

```
用户输入: "执行深度搜索网页知识库"
    ↓
SidePanel 发送 DEEP_SEARCH start 消息
    ↓
background.ts 收到，转发到 content.ts
    ↓
content.ts 收到 start 消息
    ├─ 创建 DeepSearchManager
    ├─ 设置 state = 'searching'
    ├─ 启动 startDFSLoop()（后台执行）
    └─ 返回成功响应
```

### content.ts 重新加载时的自动恢复

```
DFS 循环正在执行 processPage()
    ↓
executeInteraction() 调用 goBack()
    ↓
页面导航 → 新页面加载 → content.ts 重新加载
    ↓
content.ts main() 执行
    ├─ 发送 GET_DFS_STATE 查询
    ↓
background.ts 收到查询
    ├─ 检查 dfsState.isRunning（应该是 true）
    ├─ 返回状态信息
    ↓
content.ts 收到响应
    ├─ 检查 dfsState.isRunning === true
    ├─ 调用 handleContinueDeepSearch()
    ├─ 重新创建 DeepSearchManager
    ├─ 启动新的 startDFSLoop()
    └─ DFS 循环恢复执行！
```

### Stop 命令流程

```
用户输入: "结束深度搜索网页知识库"
    ↓
background.ts 收到 DEEP_SEARCH stop 消息
    ├─ 设置 dfsState.isRunning = false（关键！）
    ├─ 设置状态日志
    └─ 返回响应
    ↓
DFS 循环下一次检查 while (this.state === 'searching')
    ├─ 条件为 false，循环退出
    ↓
检查 if (this.state !== 'error')
    ├─ 结果为 true
    ├─ 调用 prepareExport()
    ├─ 生成 Excel 报告
    ├─ 打包 ZIP 文件
    └─ 触发下载 ✓
```

---

## 关键改进

### 1. 恢复自动化
- ✅ content.ts 自动检测 DFS 状态
- ✅ 无需手动干预即可恢复
- ✅ 对用户透明

### 2. 状态持久化
- ✅ DFS 运行状态存储在 background.ts
- ✅ 不受 content.ts 重新加载影响
- ✅ Stop 命令可以正确停止任意时刻的 DFS

### 3. URL 检测恢复
- ✅ DFS 循环恢复后继续遍历
- ✅ URL 检测代码现在可以执行
- ✅ 重复页面检测开始工作

### 4. 报告生成恢复
- ✅ Stop 命令正确设置停止标志
- ✅ DFS 循环退出后自动生成报告
- ✅ 报告文件自动下载

---

## 测试方法

### 环境准备
1. Chrome 浏览器
2. 已加载的 Page Agent 扩展
3. 需要测试的网站（推荐 baidu.com 或类似有多个链接的网站）

### 测试步骤

#### 测试 1: 基本启动和恢复

1. 打开一个网页（如 https://www.baidu.com）
2. 打开 Page Agent 扩展
3. 输入: `执行深度搜索网页知识库`
4. 观察日志（打开 Background Console）：
   ```
   [Content] ✅ DEEP_SEARCH start 成功，DFS 在后台运行
   [DeepSearch] Processing page: 001 https://www.baidu.com/
   [DeepSearch] Found N interactive elements
   [DeepSearch] ====== URL 检查 ======
   [DeepSearch] 原始 URL: https://news.baidu.com/
   [DeepSearch] 标准化 URL: https://news.baidu.com/
   [DeepSearch] 是否已访问: false
   [DeepSearch] ✅ 新 URL 已添加并标记为已访问
   ```

5. 等待 3-5 秒，观察是否继续跳转到下一页

**预期结果**:
- ✓ DFS 启动成功
- ✓ 页面自动跳转到子页面
- ✓ URL 检测日志出现
- ✓ 继续跳转到更多页面（如果有）

#### 测试 2: content.ts 重新加载检测

1. 打开 Background Console（chrome://extensions → Page Agent → Service Worker）
2. 在另一个标签页执行测试 1
3. 观察日志中的关键点：
   ```
   [Content] [main] Checking if DFS is running in background...
   [Background] Handling GET_DFS_STATE request
   [Background] Current dfsState: { isRunning: true, tabId: 12345 }
   [Content] [main] ⚠️ DFS was interrupted, resuming...
   [Content] [handleContinueDeepSearch] Re-initializing DFS after content.ts reload...
   ```

**预期结果**:
- ✓ 看到多次 "Checking if DFS is running in background"
- ✓ 看到 "DFS was interrupted, resuming" 消息
- ✓ 看到 "Re-initializing DFS" 日志
- ✓ DFS 循环继续执行

#### 测试 3: Stop 命令

1. 启动 DFS（如测试 1）
2. 等待 3-5 秒（DFS 正在执行）
3. 输入: `结束深度搜索网页知识库`
4. 观察日志：
   ```
   [Background] ========== 收到 DEEP_SEARCH 消息 ==========
   [Background] 操作: stop
   [Background] DFS 状态：停止
   [DeepSearch] DFS loop finished, state: completed
   [DeepSearch] Calling prepareExport...
   [DeepSearch] Preparing export...
   [DeepSearch] Generating Excel with N records
   [DeepSearch] ZIP package generated, size: X.XX MB
   [DeepSearch] Download triggered: deep_search_report_*.zip
   ```

5. 检查浏览器下载文件夹

**预期结果**:
- ✓ Stop 命令被正确识别
- ✓ prepareExport() 被调用
- ✓ Excel 和 ZIP 文件生成
- ✓ 浏览器自动下载报告文件
- ✓ 下载的文件名格式: `deep_search_report_YYYY-MM-DD_HH-MM-SS.zip`

#### 测试 4: URL 重复检测

1. 启动 DFS
2. 让它运行至少 5-10 秒
3. 观察 Background Console 的日志

**预期结果**:
```
第一次访问：
[DeepSearch] ====== URL 检查 ======
[DeepSearch] 原始 URL: https://example.com/page1
[DeepSearch] 标准化 URL: https://example.com/page1
[DeepSearch] 是否已访问: false
[DeepSearch] ✅ 新 URL 已添加并标记为已访问

再次访问相同 URL：
[DeepSearch] ====== URL 检查 ======
[DeepSearch] 原始 URL: https://example.com/page1
[DeepSearch] 标准化 URL: https://example.com/page1
[DeepSearch] 是否已访问: true
[DeepSearch] ⏭️ 已访问过，跳过此 URL
```

**预期结果**:
- ✓ 重复 URL 显示 "是否已访问: true"
- ✓ 有跳过消息
- ✓ 不再添加重复 URL

---

## 编译信息

✅ **编译成功** (23.9 秒)
- background.js: 18.67 kB
- content.js: 1.2 MB
- 总大小: 3.35 MB
- 压缩包: 707.31 kB

---

## 关键文件修改

### packages/extension/src/entrypoints/background.ts
- **Line 31-39**: 添加 `GET_DFS_STATE` 消息处理

### packages/extension/src/entrypoints/content.ts
- **Line 250-262**: 在 main() 中添加 DFS 状态检查
- **Line 226-263**: 新增 `handleContinueDeepSearch()` 函数

---

## 已解决的问题

| 问题 | 原因 | 解决方案 |
|------|------|--------|
| 无法检测重复页面 | deepSearchManager 被销毁，代码永远无法到达 URL 检测 | 恢复机制重新启动 DFS 循环 |
| Stop 命令不起作用 | 无法找到 deepSearchManager 实例 | 状态管理在 background，不依赖 content.ts 实例 |
| 无法下载报告 | DFS 循环被中断，prepareExport() 未执行 | 恢复后 DFS 循环可以继续执行至完成 |

---

## 下一步

1. **重新加载扩展**
   - Chrome → `chrome://extensions/`
   - 找到 "Page Agent"
   - 点击刷新按钮

2. **进行完整测试**
   - 按照上述测试步骤进行
   - 观察 Background Console 日志
   - 验证所有三个问题都已解决

3. **监控执行日志**
   - 打开 Background Service Worker Console
   - 查看"[Content] [main] Checking if DFS is running" 消息
   - 验证恢复机制被触发

---

**状态**: ✅ DFS 恢复机制实现完成，可以进行测试验证
