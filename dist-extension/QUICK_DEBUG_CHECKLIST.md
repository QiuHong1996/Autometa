# 快速调试清单

**用于快速定位深度搜索问题的检查表**

---

## 🚀 快速开始

1. **重新加载扩展**
   ```
   Chrome → chrome://extensions → 刷新
   ```

2. **打开网页**
   ```
   https://example.com
   ```

3. **打开控制台 (3 个位置)**
   - F12 (网页控制台)
   - Chrome extensions → Service Worker (后台控制台)
   - SidePanel 右键 → 检查 (SidePanel 控制台)

4. **输入命令**
   ```
   执行深度搜索网页知识库
   ```

5. **观察日志**

---

## 📊 日志观察步骤

### Step 1: SidePanel 控制台 (F12 → 选 SidePanel)

**应该看到**：
```
[SidePanel] ========== 启动深度搜索网页知识库 ==========
[SidePanel] 步骤 1：已调用 handleStartDeepSearch
[SidePanel] 步骤 2：准备发送消息给 background.ts...
[SidePanel] 步骤 3：收到响应
[SidePanel] ✅ 深度搜索启动成功
```

**如果没看到**：
- ❌ 命令没被识别
- 检查：App.tsx 中的 "执行深度搜索网页知识库" 字符串匹配

---

### Step 2: Background 控制台 (Extensions → Service Worker)

**应该看到**：
```
[Background] ========== 收到 DEEP_SEARCH 消息 ==========
[Background] 步骤 3：收到 tabs 查询结果
[Background] tabs 数量: 1
[Background] 标签页 URL: https://example.com
[Background] 步骤 6：收到来自 content.ts 的响应
[Background] ========== DEEP_SEARCH 消息处理成功 ==========
```

**可能的错误**：
```
❌ 步骤 3 失败：没有找到活动标签页
```
→ 没打开网页或网页不是活动的

```
❌ 步骤 5 失败：无法发送消息给 content.ts
错误: Receiving end does not exist
```
→ 需要刷新网页

---

### Step 3: Page 控制台 (F12 → Console)

**应该看到**：
```
[Content] ========== 收到 DEEP_SEARCH 消息 ==========
[Content] 步骤 1：开始处理 DEEP_SEARCH
[Content] 步骤 7：调用 startDFSLoop()...
[Content] 步骤 8：startDFSLoop() 调用完成
[Content] ========== DEEP_SEARCH start 处理成功 ==========
```

然后是 DeepSearchManager 的日志：
```
[DeepSearch] Processing page: 001 https://example.com
[DeepSearch] Found N interactive elements
[DeepSearch] Executing action: Click...
```

**如果没看到**：
- ❌ content.ts 没收到消息
- 原因：Background 没发送消息

---

## ✅ 完整检查流程

| 检查项 | 预期 | 不符合时 |
|--------|------|---------|
| **SidePanel 日志** | "启动深度搜索网页知识库" | 命令识别有问题 |
| **Background 日志** | "收到 DEEP_SEARCH 消息" | runtime.sendMessage 失败 |
| **background tabs 数量** | 1 | 没打开网页 |
| **Page 日志** | "收到 DEEP_SEARCH 消息" | content.ts 未加载 |
| **DeepSearch 日志** | "Processing page:" | startDFSLoop 失败 |
| **网页遍历** | 点击和导航 | DeepSearchManager 有问题 |

---

## 🔧 常见快速修复

| 问题 | 快速修复 |
|------|---------|
| 无任何日志 | 重新加载扩展 + 刷新网页 |
| SidePanel 有日志，Background 无 | 检查 chrome.runtime.sendMessage() |
| Background 有日志，Page 无 | 刷新网页 (F5) |
| Page 有日志，无遍历 | 检查 DeepSearchManager 初始化 |
| 其他错误 | 查看 Console 中的红色错误消息 |

---

## 💡 技巧

**如何快速找到错误**：
1. 按 F12 打开 DevTools
2. 在 Console 中搜索 "❌" 符号
3. 这会快速显示所有错误日志

**如何追踪消息流**：
1. 搜索 "=========="
2. 这会显示所有关键的消息流开始和结束点

**如何看错误堆栈**：
- 找到红色错误消息
- 点击它会显示完整的堆栈跟踪

---

## 📞 需要帮助？

检查这个顺序：
1. ✅ 有没有输入正确的命令？("执行深度搜索网页知识库")
2. ✅ 有没有打开网页？(https://example.com)
3. ✅ 有没有刷新网页？(F5)
4. ✅ 有没有重新加载扩展？(Extensions → 刷新)
5. 如果还是不工作，查看 3 个控制台的日志，找出是哪个步骤失败了

---

**版本**：v1.5.7
**日期**：2026-04-10
**包含**：详细的日志追踪
