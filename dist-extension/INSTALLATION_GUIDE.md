# Page Agent Chrome 扩展 - 安装和使用指南

## 📥 安装步骤

### 步骤 1：打开 Chrome 扩展管理页面

在 Chrome 浏览器地址栏输入：
```
chrome://extensions/
```

或通过菜单：
- 点击右上角菜单 (⋮)
- 选择 "扩展程序" → "管理扩展程序"

### 步骤 2：启用开发者模式

在扩展管理页面的右上角，打开 **"开发者模式"** 开关。

### 步骤 3：加载扩展

点击 **"加载已解压的扩展程序"** 按钮，然后选择：

```
<项目根目录>/dist-extension/chrome-mv3/
```

### 步骤 4：验证安装

安装成功后，您应该看到：
- 扩展列表中出现 "Page Agent Ext"
- 扩展 ID: 根据您的系统生成
- 状态: 已启用

---

## 🎯 使用指南

### 打开侧面板

1. **点击扩展图标**
   - 在 Chrome 工具栏找到 Page Agent Ext 图标
   - 点击打开侧面板

   或者

2. **使用快捷键**（如果配置）
   - 右键点击扩展 → "管理快捷键"

### 侧面板界面介绍

```
┌─────────────────────────────────┐
│  Page Agent Ext                 │  ← 扩展标题
├─────────────────────────────────┤
│  📋 Chat | ⚙️ Config | 📜 History │  ← 标签页
├─────────────────────────────────┤
│                                 │
│  输入任务描述...                 │
│                                 │  ← 聊天区域
│  [发送] [停止] [配置]             │
│                                 │
└─────────────────────────────────┘
```

### 功能说明

| 功能 | 说明 |
|------|------|
| **Chat** | 输入任务并查看实时执行反馈 |
| **Config** | 配置 LLM API（OpenAI/Qwen/其他） |
| **History** | 查看执行历史和结果 |

---

## ⚙️ 配置 LLM API

### 步骤 1：打开配置面板

在侧面板点击 **"⚙️ Config"** 标签。

### 步骤 2：输入 API 信息

根据您使用的 LLM 提供商，填写以下信息：

#### OpenAI
```
Base URL: https://api.openai.com/v1
API Key: sk-...（您的 API Key）
Model: gpt-4o 或其他模型
```

#### Qwen（阿里云）
```
Base URL: https://dashscope.aliyuncs.com/compatible-mode/v1
API Key: sk-...（您的 API Key）
Model: qwen-plus 或 qwen-max
```

#### 其他 OpenAI 兼容的 API
```
Base URL: <您的服务商地址>
API Key: <您的密钥>
Model: <模型名称>
```

### 步骤 3：保存配置

点击 **"保存"** 按钮，配置将自动保存到浏览器本地存储。

---

## 🚀 执行任务

### 基本用法

1. **在 Chat 标签页输入任务**
   ```
   例如：点击登录按钮
   ```

2. **点击发送按钮**
   - 扩展开始分析当前标签页内容
   - 调用 LLM 生成执行计划
   - 逐步执行 DOM 操作

3. **查看实时反馈**
   - **思考中**: LLM 正在分析
   - **执行中**: 正在执行操作（如点击、输入）
   - **已完成**: 任务结束
   - **错误**: 显示错误信息

### 例子

#### 例 1：登录网站
```
输入: 使用邮箱 test@example.com 登录网站
结果: 填写邮箱字段 → 点击登录按钮 → 等待页面加载
```

#### 例 2：填表
```
输入: 填写联系方式表单，名字输入 "张三"，邮箱输入 "zhangsan@example.com"，然后点击提交
结果: 自动填写表单各字段 → 点击提交按钮
```

#### 例 3：多页面任务（跨标签页）
```
输入: 打开新标签页，访问 example.com
结果: 创建新标签页 → 导航到网站 → 返回结果
```

---

## 🔐 获取和使用认证令牌

### 为什么需要令牌？

扩展提供的 API 具有强大的功能（控制多个标签页、访问所有网站），因此需要认证令牌来保护安全。

### 获取令牌

1. **打开扩展侧面板**
2. **找到"认证令牌"部分**（通常在配置面板）
3. **复制 Token**
   ```
   xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
   ```

### 在网页中使用

在您自己的网页中，可以使用 Page Agent 扩展的 API：

```typescript
// 1. 设置认证令牌
localStorage.setItem('PageAgentExtUserAuthToken', 'your-token-here')

// 2. 等待扩展注入
async function waitForExtension(timeout = 1000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (window.PAGE_AGENT_EXT) return true
    await new Promise(r => setTimeout(r, 100))
  }
  return false
}

// 3. 调用 API
if (await waitForExtension()) {
  const result = await window.PAGE_AGENT_EXT!.execute(
    '点击按钮',
    {
      baseURL: 'https://api.openai.com/v1',
      apiKey: 'sk-...',
      model: 'gpt-4o',
      onStatusChange: (status) => console.log('Status:', status),
      onActivity: (activity) => console.log('Activity:', activity),
    }
  )
  console.log('Result:', result)
}
```

---

## 📜 查看执行历史

### 打开历史面板

点击侧面板的 **"📜 History"** 标签。

### 历史记录包含

| 信息 | 说明 |
|------|------|
| 时间 | 执行时间戳 |
| 任务 | 原始任务描述 |
| 状态 | 成功/失败/中止 |
| 步骤 | 执行的 DOM 操作详情 |
| 耗时 | 总执行时间 |

### 导出历史

某些版本支持导出历史为 JSON 或 Excel 格式（如果配置了此功能）。

---

## 🛑 停止正在执行的任务

### 方法 1：点击停止按钮

在侧面板中点击 **"停止"** 按钮，任务将立即停止。

### 方法 2：使用 API 停止
```typescript
if (window.PAGE_AGENT_EXT) {
  window.PAGE_AGENT_EXT.stop()
}
```

---

## 🐛 常见问题

### Q1：侧面板打不开

**解决方案**：
1. 检查扩展是否已启用（扩展管理页面）
2. 检查是否在支持的浏览器版本（Chrome 127+）
3. 尝试刷新页面重新加载扩展

### Q2：API 配置保存后不生效

**解决方案**：
1. 检查 API 地址和密钥是否正确
2. 检查网络连接
3. 尝试刷新侧面板（F5）
4. 检查浏览器控制台是否有错误信息

### Q3：任务执行失败

**可能原因和解决方案**：
- ❌ 网络问题 → 检查网络连接和 API 地址
- ❌ LLM API 超时 → 检查 API 配额和速率限制
- ❌ 页面动态加载 → 等待页面完全加载后重试
- ❌ 元素隐藏 → 尝试滚动页面显示隐藏元素

### Q4：如何查看详细的错误信息

**解决方案**：
1. 打开 Chrome DevTools (F12)
2. 查看 Console 标签页
3. 查找 `[Background]` 或 `[Content]` 前缀的日志信息

### Q5：扩展占用过多内存

**解决方案**：
1. 检查是否有长时间运行的任务
2. 清空历史记录
3. 关闭并重新加载扩展

---

## 🔍 调试和开发

### 查看 Service Worker 日志

1. 打开 `chrome://extensions/`
2. 找到 "Page Agent Ext"
3. 点击 "Service Worker" 下的链接打开开发者工具
4. 查看 Console 标签页的日志

### 查看 Content Script 日志

1. 在任意网页上按 F12 打开 DevTools
2. 打开 Console 标签页
3. 查找 `[Content]` 前缀的日志

### 启用详细日志

在扩展代码中搜索 `DEBUG_PREFIX`，可以启用更详细的日志输出。

---

## 📋 性能优化建议

1. **限制历史记录**
   - 定期清空老旧的执行历史
   - 可以释放存储空间

2. **合理使用多页面功能**
   - 每次只在必要时打开新标签页
   - 完成后及时关闭不需要的标签页

3. **分解复杂任务**
   - 将大任务分解为多个小任务
   - 提高任务成功率

4. **选择合适的 LLM**
   - 使用更快速的模型（如 gpt-4o-mini）进行快速迭代
   - 使用更强大的模型（如 gpt-4 Turbo）处理复杂任务

---

## 🔐 隐私和安全建议

1. **不在控制台输入敏感信息**
   - 密码、信用卡信息等
   - 日志可能被记录

2. **定期检查权限**
   - 审查扩展访问的网站
   - 如果不需要可以禁用访问特定网站

3. **使用安全的 API 密钥**
   - 不要在公开场合分享 API 密钥
   - 定期轮换密钥

4. **数据隐私**
   - 所有历史记录存储在本地
   - 未经同意不会上传任何数据

---

## 📞 获取帮助

### 官方资源
- **文档**: https://alibaba.github.io/page-agent/
- **GitHub**: https://github.com/alibaba/page-agent
- **问题反馈**: https://github.com/alibaba/page-agent/issues

### 本地文件
- **API 文档**: `packages/extension/docs/extension_api.md`
- **隐私政策**: `packages/extension/PRIVACY.md`
- **构建报告**: `dist-extension/BUILD_REPORT.md`

---

**安装完成！现在可以开始使用 Page Agent 扩展了。** 🎉
