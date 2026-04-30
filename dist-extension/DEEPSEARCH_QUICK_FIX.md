# 快速修复说明

**问题**：深度搜索无法遍历，控制台无流量

**根本原因**：未按照"执行网页知识库"的正确消息流设计

**修复方案**：采用**两层消息路由**

---

## 消息流对比

### ❌ 昨天的错误流程
```
SidePanel → chrome.tabs.sendMessage() → content.ts ❌
```
问题：content.ts 可能未加载，消息丢失

### ✅ 正确流程（参考"执行网页知识库"）
```
SidePanel → chrome.runtime.sendMessage() → background.ts → chrome.tabs.sendMessage() → content.ts ✅
```
优势：background.ts 总是运行，可靠中转

---

## 修改的文件

### 1. `packages/extension/src/entrypoints/sidepanel/App.tsx`

**变更**：handleStartDeepSearch 和 handleStopDeepSearch

从：
```typescript
await chrome.tabs.sendMessage(tab.id, { type: 'DEEP_SEARCH', action: 'start' })
```

改为：
```typescript
await chrome.runtime.sendMessage({ type: 'DEEP_SEARCH', action: 'start' })
```

### 2. `packages/extension/src/entrypoints/background.ts`

**新增**：DEEP_SEARCH 消息处理器（第 133-163 行）

完整处理：
1. 接收来自 App.tsx 的 DEEP_SEARCH 消息
2. 查询活动标签页
3. 使用 `chrome.tabs.sendMessage()` 转发给 content.ts
4. 返回 content.ts 的响应给 App.tsx

### 3. `packages/extension/src/entrypoints/content.ts`

**无需改动**：已有完整的消息处理逻辑

---

## 编译结果

✅ 成功（18.9 秒）
- 总大小：3.33 MB
- 位置：`dist-extension/.output/chrome-mv3/`

---

## 测试步骤

1. **重新加载扩展**：Chrome → chrome://extensions → 刷新
2. **打开网页**：如 example.com
3. **打开控制台**：F12
4. **输入命令**："执行深度搜索网页知识库"
5. **观察日志**：
   - SidePanel → background.ts → content.ts → DeepSearch
   - 应该看到网页实际点击、导航、遍历

---

**核心改进**：参考"执行网页知识库"的成功模式，采用标准的两层消息路由架构。
