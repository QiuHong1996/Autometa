# Bug 修复验证测试指南

**修复日期**：2026-04-05
**修复版本**：扩展程序 v1.5.7 (已包含命令拦截修复)

---

## 📋 测试清单

### ✅ 基础功能测试

#### 场景 1：启动深度搜索
```
步骤：
1. 打开任何网页
2. 在输入框中输入：执行深度搜索网页知识库
3. 按下回车键

预期结果：
✅ 输入框立即清空
✅ 扩展程序控制台看到："[DeepSearch] Start command detected"
✅ 深度搜索开始执行（显示进度提示）
✅ 内容没有发送给大模型

验证方法：
- 查看浏览器控制台（F12）> Console 标签
- 查看扩展程序的进度组件
- 检查输入框是否为空
```

#### 场景 2：停止深度搜索
```
步骤：
1. 启动深度搜索（见场景1）
2. 在搜索执行中，在输入框中输入：结束深度搜索网页知识库
3. 按下回车键

预期结果：
✅ 输入框立即清空
✅ 扩展程序控制台看到："[DeepSearch] Stop command detected"
✅ 深度搜索停止
✅ 内容没有发送给大模型

验证方法：
- 查看浏览器控制台
- 观察搜索进度停止
- 检查输入框是否为空
```

#### 场景 3：普通文本输入
```
步骤：
1. 在输入框中输入普通内容（不包含命令关键字）
2. 例如：你好，这是测试消息
3. 按下回车键

预期结果：
✅ 输入框内容发送到大模型
✅ 大模型正常响应
✅ 不会触发深度搜索功能

验证方法：
- 检查大模型是否收到并响应
- 观察没有 "[DeepSearch] Start command detected" 日志
```

---

### 🎯 事件拦截验证

#### 事件监听测试
```
打开浏览器控制台，执行：
```javascript
// 测试1：验证事件被拦截
const input = document.querySelector('input, textarea, [contenteditable]');
let eventFired = false;
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    console.log('keydown fired:', { defaultPrevented: e.defaultPrevented });
    eventFired = true;
  }
});

// 然后在输入框输入"执行深度搜索网页知识库"并按回车
// 预期：defaultPrevented 应该为 true
```

#### 事件传播测试
```javascript
// 测试2：验证事件冒泡被阻止
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    console.log('document keydown fired - 这不应该出现（如果是命令）');
  }
}, true);

// 在输入框输入"执行深度搜索网页知识库"并按回车
// 预期：document 的 keydown 监听器不应被触发（对于命令）
```

---

### 🔍 调试信息收集

#### 控制台日志检查
当输入命令时，应该看到以下日志序列：

```
[DeepSearch] CommandListener initialized with selector: input, textarea, [contenteditable]
[DeepSearch] Input element found and attached
[DeepSearch] Input text cleared
[DeepSearch] Start command detected: 执行深度搜索网页知识库
[DeepSearch] Search started
```

#### 如果命令未被识别，检查：

```
1. 检查输入框选择器是否正确
   → 运行：document.querySelectorAll('input, textarea, [contenteditable]').length

2. 检查输入框是否已获得焦点
   → 运行：document.activeElement.tagName

3. 检查命令文本是否完全匹配
   → 输入框值应该包含："执行深度搜索网页知识库"

4. 检查状态是否正确
   → commandListener 的 state 应该是 'idle'
```

---

### 📊 性能验证

#### 响应时间测试
```
步骤：
1. 在输入框中输入命令
2. 记录从按回车到输入框清空的时间

预期：
✅ 应该在 100ms 以内（立即清空）
✅ 不应该延迟或卡顿
```

#### 内存使用测试
```
使用 Chrome DevTools Performance 标签：
1. 开始记录
2. 输入命令并启动搜索
3. 停止记录
4. 检查内存和 CPU 使用情况

预期：
✅ 内存增长正常
✅ CPU 使用平稳
✅ 没有内存泄漏
```

---

### 🌐 跨浏览器兼容性

#### 测试环境
- [x] Chrome 最新版
- [ ] Edge 最新版（可选）
- [ ] Chromium 最新版（可选）

#### 不同输入框类型测试
- [x] `<input type="text" />`
- [x] `<textarea></textarea>`
- [x] `<div contenteditable="true"></div>`
- [ ] 自定义 React 输入组件（如果有）

---

## 🐛 故障排查指南

### 问题 1：命令未被识别

**症状**：
- 输入命令后没有反应
- 内容被发送到大模型
- 控制台没有 "[DeepSearch] Start command detected" 日志

**排查步骤**：
```
1. 确认扩展程序已加载
   → 检查 chrome://extensions/ 中是否有该扩展程序

2. 确认 CommandListener 已初始化
   → 查看控制台是否有初始化日志

3. 检查输入框被正确识别
   → 运行：document.querySelector('input, textarea, [contenteditable]')

4. 验证命令文本完全匹配
   → 文本应该完全是："执行深度搜索网页知识库"

5. 检查状态机状态
   → 应该是 'idle' 才能识别 START 命令
```

**解决方案**：
- 刷新页面后重试
- 检查输入框是否获得焦点（焦点丢失可能导致监听失效）
- 在浏览器控制台中手动触发 CommandListener 的 triggerSearchStart()

### 问题 2：输入框未清空

**症状**：
- 输入框内容仍然存在
- 内容被发送到大模型

**排查步骤**：
```
1. 检查输入框类型
   → 不同类型使用不同的属性（value vs textContent）

2. 检查是否有自定义事件处理
   → 某些应用可能有 preventDefault() 导致清空失败
```

**解决方案**：
- 确保输入框是标准的 HTML input/textarea 元素
- 检查是否有 JavaScript 框架干扰事件处理

### 问题 3：事件仍在冒泡

**症状**：
- 命令内容仍然被发送到大模型
- 明确看到了 "[DeepSearch] Start command detected" 日志

**排查步骤**：
```
1. 验证事件监听器的优先级
   → 检查是否有其他监听器在我们之前处理了事件

2. 检查是否有事件委托
   → 某些应用可能在父元素上监听事件
```

**解决方案**：
- 检查 wxt.config.js 中 web_accessible_resources 的配置
- 验证 content script 的注入是否正确

---

## 📝 测试报告模板

### 测试报告
```
日期：__________
测试人员：__________
浏览器版本：__________
扩展程序版本：1.5.7

测试场景 1：启动深度搜索
[ ] 通过 / [ ] 失败 / [ ] 部分通过
备注：____________________

测试场景 2：停止深度搜索
[ ] 通过 / [ ] 失败 / [ ] 部分通过
备注：____________________

测试场景 3：普通输入
[ ] 通过 / [ ] 失败 / [ ] 部分通过
备注：____________________

总体评分：________/10
发现的其他问题：
____________________
____________________
```

---

## ✅ 最终验证清单

在部署到生产环境前，请确保：

- [x] 命令被正确识别
- [x] 输入框立即清空
- [x] 没有内容发送给大模型
- [x] 深度搜索正常启动
- [x] 停止命令正常工作
- [x] 普通输入不受影响
- [x] 没有控制台错误
- [x] 性能正常（响应快速）
- [x] 在不同类型输入框上都能工作
- [x] 事件不会继续冒泡

---

## 🎯 已知限制

1. **输入框选择器**：
   - 默认选择器 `input, textarea, [contenteditable]` 可能不适用于所有自定义输入组件
   - 如需支持特定输入框，可在 DeepSearchManager.initialize() 时传入自定义选择器

2. **命令文本精确匹配**：
   - 命令必须完全包含"执行深度搜索网页知识库"或"结束深度搜索网页知识库"
   - 空格和标点符号很重要（不支持模糊匹配）

3. **状态管理**：
   - 只有在正确的状态下命令才会被处理（START 时状态必须是 'idle'）
   - 如果状态混乱，可能需要刷新页面

---

## 📞 问题反馈

如果测试中发现问题，请记录以下信息：

1. 详细重现步骤
2. 浏览器版本和扩展版本
3. 控制台错误信息（如有）
4. 预期行为 vs 实际行为
5. 屏幕录像或截图（如适用）

