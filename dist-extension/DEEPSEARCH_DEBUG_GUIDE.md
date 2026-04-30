# 深度搜索调试指南 - 详细日志记录版

**日期**：2026-04-10
**版本**：v1.5.7 (含详细日志)
**目的**：通过日志追踪消息流，快速定位问题

---

## 📊 编译状态

✅ **编译成功** (18.8 秒)
- background.js (17.05 kB) - 增加了 DEEP_SEARCH 详细日志
- sidepanel-*.js (2.03 MB) - 增加了 DEEP_SEARCH 详细日志
- content-scripts/content.js (1.19 MB) - 增加了 DEEP_SEARCH 详细日志
- **总大小**：3.34 MB

---

## 🔍 日志追踪路径

### 消息流图

```
┌─────────────────────────────────────┐
│ SidePanel (App.tsx)                 │
│ ========== 启动深度搜索网页知识库   │
│ 时间: HH:MM:SS.mmm                  │
│ 步骤 1：已调用 handleStartDeepSearch │
│ 步骤 2：准备发送消息给 background.ts│
│ 消息内容: {type: 'DEEP_SEARCH'...}  │
└──────────────┬──────────────────────┘
               │ chrome.runtime.sendMessage()
               ↓
┌─────────────────────────────────────┐
│ background.ts (后台脚本)            │
│ ========== 收到 DEEP_SEARCH 消息   │
│ 时间: HH:MM:SS.mmm                  │
│ 消息类型: DEEP_SEARCH               │
│ 操作: start                         │
│ 步骤 1：是有效的 start/stop 操作     │
│ 步骤 2：查询活动标签页...           │
│ 步骤 3：收到 tabs 查询结果          │
│ tabs 数量: 1                        │
│ 标签页 ID: 12345                    │
│ 标签页 URL: https://example.com     │
│ 步骤 5：发送消息给 content.ts...   │
└──────────────┬──────────────────────┘
               │ chrome.tabs.sendMessage()
               ↓
┌─────────────────────────────────────┐
│ content.ts (内容脚本)               │
│ ========== 收到 DEEP_SEARCH 消息   │
│ 时间: HH:MM:SS.mmm                  │
│ 消息类型: DEEP_SEARCH               │
│ 消息操作: start                     │
│ 步骤 1：开始处理 DEEP_SEARCH        │
│ 步骤 2：处理 start 操作             │
│ 步骤 3：检查 deepSearchManager...   │
│ 步骤 4：创建新的 DeepSearchManager  │
│ 步骤 5：调用 initialize()...        │
│ 步骤 6：initialize() 完成          │
│ 步骤 7：调用 startDFSLoop()...      │
│ 步骤 8：startDFSLoop() 调用完成     │
│ ========== DEEP_SEARCH start 成功   │
└──────────────┬──────────────────────┘
               │ sendResponse({ success: true })
               ↓
┌─────────────────────────────────────┐
│ background.ts (返回响应)            │
│ 步骤 6：收到来自 content.ts 的响应  │
│ 响应内容: {success: true}           │
│ ========== DEEP_SEARCH 消息成功     │
└──────────────┬──────────────────────┘
               │ sendResponse(response)
               ↓
┌─────────────────────────────────────┐
│ SidePanel (接收响应)                │
│ 步骤 3：收到响应                    │
│ 响应内容: {success: true}           │
│ 响应成功状态: true                  │
│ ✅ 深度搜索启动成功                 │
└─────────────────────────────────────┘
```

---

## 🛠️ 测试步骤

### 1. 重新加载扩展程序

```
Chrome → chrome://extensions/ → 刷新扩展
```

### 2. 打开浏览器控制台（多个位置）

**SidePanel 控制台**：
- 在 SidePanel 中右键 → 检查
- 打开 DevTools 的 Console 标签

**Background 控制台**：
- Chrome → chrome://extensions
- 找到扩展程序
- 点击 "Service Worker" 进入后台控制台

**Page (网页) 控制台**：
- F12 → Console
- 这会显示 content.ts 的日志

### 3. 打开任意网页

```
https://example.com
```

### 4. 打开 SidePanel

点击页面右侧的扩展 icon

### 5. 输入命令

```
输入：执行深度搜索网页知识库
按回车
```

### 6. 观察日志

**第一步：观察 SidePanel 控制台**

应该看到：
```
[SidePanel] ========== 启动深度搜索网页知识库 ==========
[SidePanel] 时间: 14:23:45.123
[SidePanel] 步骤 1：已调用 handleStartDeepSearch
[SidePanel] 步骤 2：准备发送消息给 background.ts...
[SidePanel] 消息内容: {type: "DEEP_SEARCH", action: "start"}
[SidePanel] 步骤 3：收到响应
[SidePanel] 响应内容: {success: true}
[SidePanel] 响应成功状态: true
[SidePanel] ✅ 深度搜索启动成功
```

**如果没看到**，说明：
- ❌ SidePanel 中的 handleStartDeepSearch 没有被执行
- ❌ 可能命令识别有问题

---

**第二步：观察 Background (Service Worker) 控制台**

打开 chrome://extensions → 你的扩展 → Service Worker

应该看到：
```
[Background] ========== 收到 DEEP_SEARCH 消息 ==========
[Background] 时间: 14:23:45.234
[Background] 消息类型: DEEP_SEARCH
[Background] 操作: start
[Background] 步骤 1：是有效的 start/stop 操作
[Background] 步骤 2：查询活动标签页...
[Background] 步骤 3：收到 tabs 查询结果
[Background] tabs 数量: 1
[Background] 第一个 tab ID: 12345
[Background] 第一个 tab URL: https://example.com
[Background] 步骤 4：找到活动标签页
[Background] 标签页 ID: 12345
[Background] 标签页 URL: https://example.com
[Background] 步骤 5：准备发送消息给 content.ts...
[Background] 消息内容: {"type":"DEEP_SEARCH","action":"start"}
[Background] 步骤 6：收到来自 content.ts 的响应
[Background] 响应内容: {"success":true}
[Background] ========== DEEP_SEARCH 消息处理成功 ==========
```

**如果没看到**，说明：
- ❌ background.ts 没有接收到消息（chrome.runtime.sendMessage 失败了）
- ❌ 或 message.type 不是 'DEEP_SEARCH'

**如果看到错误**：
```
❌ 步骤 3 失败：没有找到活动标签页
tabs 数组: []
```
- ❌ 没有找到活动标签页，可能是网页没打开或者标签页不是活动的

**如果看到错误**：
```
❌ 步骤 5 失败：无法发送消息给 content.ts
错误名称: Receiving end does not exist
```
- ❌ content.ts 未加载，需要刷新网页

---

**第三步：观察 Page (网页) 控制台**

打开 F12 → Console 标签

应该看到：
```
[Content] ========== 收到 DEEP_SEARCH 消息 ==========
[Content] 时间: 14:23:45.345
[Content] 消息类型: DEEP_SEARCH
[Content] 消息操作: start
[Content] [onMessage] 步骤 1：开始处理 DEEP_SEARCH
[Content] [onMessage] 步骤 2：处理 start 操作
[Content] [onMessage] 步骤 3：检查 deepSearchManager...
[Content] [onMessage] 步骤 4：创建新的 DeepSearchManager 实例...
[Content] [onMessage] 步骤 5：调用 initialize()...
[Content] [onMessage] 步骤 6：initialize() 完成
[Content] [onMessage] 步骤 7：调用 startDFSLoop()...
[Content] [onMessage] 步骤 8：startDFSLoop() 调用完成
[Content] ========== DEEP_SEARCH start 处理成功 ==========
```

然后应该看到 DeepSearchManager 的日志：
```
[DeepSearch] Starting search...
[DeepSearch] Processing page: 001 https://example.com
[DeepSearch] Found N interactive elements
[DeepSearch] Executing action: Click button "..."
```

**如果没看到 DEEP_SEARCH 日志**，说明：
- ❌ content.ts 没有接收到消息
- ❌ 原因：background.ts 没有发送消息

**如果看到日志但没有 DeepSearchManager 日志**，说明：
- ❌ startDFSLoop() 没有执行
- ❌ 或 DeepSearchManager 初始化失败

---

## 🐛 常见问题排查

### 问题 1：SidePanel 没有日志

**原因**：handleStartDeepSearch 没被调用

**检查**：
1. 输入的命令是否正确？应该是 "执行深度搜索网页知识库"
2. App.tsx 中的命令识别是否有问题？
3. 查看 handleSubmit() 函数

### 问题 2：SidePanel 有日志，但 Background 没有日志

**原因**：chrome.runtime.sendMessage() 失败了

**检查**：
1. 在 SidePanel 控制台查看是否有 try/catch 错误
2. 可能的错误：
   ```
   Error: Could not establish connection. Receiving end does not exist.
   ```
   这说明 background.ts 没有监听这个消息

### 问题 3：Background 有日志，但 Page (content.ts) 没有日志

**原因**：chrome.tabs.sendMessage() 失败了

**检查**：
1. 在 Background 控制台查看错误：
   ```
   Error: Receiving end does not exist.
   ```
   这说明 content.ts 未加载
2. **解决办法**：刷新网页（F5）

### 问题 4：Page 有日志，但没看到网页遍历

**原因**：startDFSLoop() 执行了，但没有看到 DeepSearchManager 的日志

**检查**：
1. DeepSearchManager 是否正确初始化了？
2. startDFSLoop() 方法是否存在？
3. 查看是否有 JavaScript 错误

---

## 📋 日志检查清单

使用这个清单来快速排查问题：

- [ ] **步骤 1**：在 SidePanel 控制台看到日志
  - [ ] 看到 "========== 启动深度搜索网页知识库"
  - [ ] 看到 "步骤 2：准备发送消息给 background.ts"

- [ ] **步骤 2**：在 Background 控制台看到日志
  - [ ] 看到 "========== 收到 DEEP_SEARCH 消息"
  - [ ] 看到 "步骤 3：收到 tabs 查询结果"
  - [ ] 看到 "tabs 数量: 1" (不是 0！)
  - [ ] 看到 "步骤 5：准备发送消息给 content.ts..."

- [ ] **步骤 3**：在 Page 控制台看到日志
  - [ ] 看到 "========== 收到 DEEP_SEARCH 消息"
  - [ ] 看到 "步骤 8：startDFSLoop() 调用完成"

- [ ] **步骤 4**：看到网页遍历日志
  - [ ] 看到 "[DeepSearch] Processing page:"
  - [ ] 看到网页实际点击和导航

---

## 🎯 快速诊断

**没看到任何日志？**
1. 重新加载扩展程序：Chrome → extensions → 刷新
2. 刷新网页：F5
3. 重新输入命令

**看到日志但没有遍历？**
1. 检查 content.ts 控制台是否有错误
2. 检查 DeepSearchManager 是否正确初始化
3. 查看 startDFSLoop() 是否被调用

**需要更多日志？**
可以在以下文件中添加更多 console.log()：
- `packages/extension/src/entrypoints/sidepanel/App.tsx`（handleStartDeepSearch）
- `packages/extension/src/entrypoints/background.ts`（DEEP_SEARCH 处理器）
- `packages/extension/src/entrypoints/content.ts`（DEEP_SEARCH 处理器）
- `packages/extension/src/modules/DeepSearch/index.ts`（DeepSearchManager）

---

**修复完成时间**：2026-04-10
**版本**：v1.5.7
**状态**：✅ 带详细日志的版本已编译完成

现在可以通过日志追踪消息流，快速定位任何问题！
