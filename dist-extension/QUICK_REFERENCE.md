# Page Agent Chrome 扩展 - 快速参考卡

## 🚀 快速开始（5 分钟）

### 1. 安装扩展
```
chrome://extensions/ 
→ 开启"开发者模式" 
→ "加载已解压的扩展程序" 
→ 选择 dist-extension/chrome-mv3/
```

### 2. 配置 LLM API
侧面板 → ⚙️ Config
```
Base URL: https://api.openai.com/v1
API Key: sk-...
Model: gpt-4o
```

### 3. 执行任务
侧面板 → 📋 Chat
```
输入: 点击登录按钮
点击: [发送]
```

---

## 📋 快捷命令

### 打开侧面板
- 点击工具栏的 Page Agent Ext 图标
- 或右键 → "打开侧面板"

### 停止任务
- 点击 [停止] 按钮
- 或调用 `window.PAGE_AGENT_EXT?.stop()`

### 清空历史
- 历史 → 选择项目 → 删除

---

## 🔌 API 使用

### 基本调用
```javascript
// 等待扩展准备好
if (window.PAGE_AGENT_EXT) {
  const result = await window.PAGE_AGENT_EXT.execute('task', {
    baseURL: 'https://api.openai.com/v1',
    apiKey: 'sk-...',
    model: 'gpt-4o',
  })
  console.log(result)
}
```

### 完整配置
```javascript
await window.PAGE_AGENT_EXT!.execute('task', {
  baseURL: 'https://api.openai.com/v1',
  apiKey: 'sk-...',
  model: 'gpt-4o',
  includeInitialTab: true,        // 包含初始标签页
  onStatusChange: (status) => {},  // 状态回调
  onActivity: (activity) => {},    // 活动反馈
  onHistoryUpdate: (history) => {}, // 历史更新
})
```

---

## 📂 目录结构

```
dist-extension/
├── chrome-mv3/              ← 直接加载目录
│   ├── manifest.json
│   ├── background.js
│   ├── content-scripts/content.js
│   ├── chunks/sidepanel-*.js
│   └── assets/
├── page-agent-ext-1.5.7-chrome.zip  ← 上传到 Store
├── BUILD_REPORT.md          ← 构建详情
├── INSTALLATION_GUIDE.md    ← 完整指南
└── QUICK_REFERENCE.md       ← 本文件
```

---

## ⚙️ LLM 配置示例

### OpenAI
```
https://api.openai.com/v1 | sk-... | gpt-4o
```

### Qwen（阿里云）
```
https://dashscope.aliyuncs.com/compatible-mode/v1 | sk-... | qwen-plus
```

### 其他兼容 API
```
<Base URL> | <API Key> | <Model Name>
```

---

## 🔐 安全

### 令牌位置
侧面板 → ⚙️ Config → 认证令牌

### 在网页中使用
```javascript
localStorage.setItem('PageAgentExtUserAuthToken', 'your-token')
```

---

## 🐛 调试

### 查看日志
- Service Worker: `chrome://extensions/` → "Service Worker"
- Content Script: 任意网页 F12 → Console

### 日志前缀
- `[Background]` - Service Worker
- `[Content]` - 内容脚本

---

## 📊 任务示例

### 简单操作
```
点击登录按钮
输入邮箱地址为 test@example.com
滚动页面到底部
```

### 复杂操作
```
填写登录表单：
- 邮箱：user@example.com
- 密码：123456
然后点击登录按钮并等待页面加载
```

### 多页面操作
```
打开新标签页
访问 https://example.com
搜索 "page agent"
```

---

## ✅ 权限说明

| 权限 | 用途 |
|------|------|
| tabs | 管理浏览器标签页 |
| tabGroups | 管理标签页分组 |
| sidePanel | 显示侧面板 |
| storage | 保存配置和历史 |
| scripting | 注入和运行脚本 |
| downloads | 下载文件 |
| \<all_urls> | 访问所有网站 |

---

## 📞 帮助链接

| 资源 | 链接 |
|------|------|
| 官方文档 | https://alibaba.github.io/page-agent/ |
| GitHub | https://github.com/alibaba/page-agent |
| API 文档 | packages/extension/docs/extension_api.md |
| 隐私政策 | packages/extension/PRIVACY.md |
| Chrome Store | https://chromewebstore.google.com/detail/page-agent-ext/... |

---

## 🎯 常见场景速查

### 网页自动化脚本
```javascript
(async () => {
  // 自动登录
  await window.PAGE_AGENT_EXT?.execute('登录网站', config)
  // 自动填表
  await window.PAGE_AGENT_EXT?.execute('填写表单', config)
  // 自动提交
  await window.PAGE_AGENT_EXT?.execute('点击提交按钮', config)
})()
```

### 在 iframe 中使用
```javascript
// 从 parent window 调用
if (window.parent.PAGE_AGENT_EXT) {
  const result = await window.parent.PAGE_AGENT_EXT.execute(...)
}
```

### 重试机制
```javascript
async function executeWithRetry(task, config, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await window.PAGE_AGENT_EXT!.execute(task, config)
    } catch (e) {
      if (i === maxRetries - 1) throw e
      await new Promise(r => setTimeout(r, 1000 * (i + 1)))
    }
  }
}
```

---

**版本**: 1.5.7  
**更新日期**: 2026-04-04  
**维护者**: Alibaba Page Agent Team
