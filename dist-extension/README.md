# Page Agent Chrome 扩展 - 完整包

这是一个完整构建的 **Page Agent Chrome 扩展**，可以直接使用。

## 📦 包含内容

### 🔧 构建输出
- **chrome-mv3/** - 可直接加载到 Chrome 的扩展程序
- **page-agent-ext-1.5.7-chrome.zip** - 用于上传到 Chrome Web Store 的压缩包

### 📖 文档
- **README.md** - 本文件
- **BUILD_REPORT.md** - 详细的构建报告和统计信息
- **INSTALLATION_GUIDE.md** - 完整的安装和使用指南
- **QUICK_REFERENCE.md** - 快速参考卡

---

## ⚡ 立即开始（3 步）

### 1️⃣ 安装扩展

在 Chrome 地址栏输入：
```
chrome://extensions/
```

然后：
- ✅ 开启右上角的"开发者模式"开关
- ✅ 点击"加载已解压的扩展程序"
- ✅ 选择本目录的 `chrome-mv3` 文件夹

### 2️⃣ 配置 LLM API

点击扩展图标打开侧面板，进入 ⚙️ **Config** 选项卡：

**选项 A: OpenAI**
```
Base URL:  https://api.openai.com/v1
API Key:   sk-你的密钥
Model:     gpt-4o
```

**选项 B: Qwen（阿里云）**
```
Base URL:  https://dashscope.aliyuncs.com/compatible-mode/v1
API Key:   sk-你的密钥
Model:     qwen-plus
```

### 3️⃣ 开始使用

在侧面板的 📋 **Chat** 标签页输入任务：
```
示例任务：点击登录按钮
```

点击"发送"按钮，扩展将自动完成任务！

---

## 📁 文件说明

```
./
├── chrome-mv3/
│   ├── manifest.json              # 扩展清单
│   ├── background.js              # 后台服务 Worker
│   ├── sidepanel.html             # 侧面板页面
│   ├── main-world.js              # 主世界脚本（DOM 访问）
│   ├── security-capture-main-world.js
│   ├── content-scripts/
│   │   └── content.js             # 内容脚本
│   ├── chunks/
│   │   └── sidepanel-*.js         # React UI 包
│   ├── assets/                    # 图标和样式
│   │   ├── page-agent-64.png
│   │   ├── page-agent-256.webp
│   │   └── sidepanel-*.css
│   └── _locales/                  # 国际化
│       ├── en/messages.json       # 英文
│       └── zh_CN/messages.json    # 中文
│
├── page-agent-ext-1.5.7-chrome.zip  # Chrome Web Store 上传包
│
└── 文档文件
    ├── README.md                  # 本文件（快速开始）
    ├── BUILD_REPORT.md            # 构建详情
    ├── INSTALLATION_GUIDE.md      # 完整指南
    └── QUICK_REFERENCE.md         # 快速参考
```

---

## 🎯 主要功能

### ✨ 核心功能
- **多页面自动化** - 跨标签页的 UI 自动化
- **实时反馈** - 在侧面板查看执行过程
- **历史记录** - 保存所有执行的任务和结果
- **认证安全** - 令牌保护的 API 访问

### 🤖 AI 驱动
- **自然语言输入** - 用中文/英文描述任务
- **智能 DOM 分析** - 自动理解页面结构
- **反思-行动模式** - 生成优化的执行步骤

### 🌐 多语言
- **英文 (English)** - 默认
- **简体中文 (中文)** - 自动检测

---

## 🚀 使用示例

### 简单任务
```
点击登录按钮
```

### 复杂任务
```
在登录表单中：
- 邮箱字段输入 admin@example.com
- 密码字段输入 password123
- 点击登录按钮
- 等待页面加载
```

### 多页面任务
```
打开新标签页，访问 https://example.com，然后搜索 "page agent"
```

---

## 🔌 Web API 集成

在您的网页中调用扩展 API：

```javascript
// 1. 设置认证令牌（从扩展侧面板复制）
localStorage.setItem('PageAgentExtUserAuthToken', 'your-token-here')

// 2. 等待扩展注入
if (window.PAGE_AGENT_EXT) {
  const result = await window.PAGE_AGENT_EXT.execute(
    '点击按钮',
    {
      baseURL: 'https://api.openai.com/v1',
      apiKey: 'sk-...',
      model: 'gpt-4o',
    }
  )
  console.log(result)
}
```

详见 **INSTALLATION_GUIDE.md** 中的 "获取和使用认证令牌" 部分。

---

## 📊 扩展信息

| 属性 | 值 |
|------|-----|
| **版本** | 1.5.7 |
| **大小** | 2.51 MB（解包）/ 528 KB（ZIP）|
| **Manifest** | V3 |
| **支持浏览器** | Chrome 127+, Edge 127+, Brave, Chromium |
| **构建工具** | WXT 0.20.18 + Vite 7.3.1 |
| **UI 框架** | React 19 |
| **构建时间** | 18.7 秒 |

---

## 🔐 安全性

### ✅ 已实现
- **令牌认证** - API 访问需要有效令牌
- **权限最小化** - 仅声明必要权限
- **本地存储** - 历史和配置存储在浏览器本地
- **无数据上传** - 完全离线工作

### 🔒 权限说明
```json
{
  "permissions": [
    "tabs",           // 标签页管理
    "tabGroups",      // 标签页分组
    "sidePanel",      // 侧面板
    "storage",        // 本地存储
    "scripting",      // 脚本注入
    "downloads"       // 文件下载
  ],
  "host_permissions": ["<all_urls>"]
}
```

---

## 📖 更多信息

### 需要详细信息？
- **完整安装指南** → 打开 `INSTALLATION_GUIDE.md`
- **API 文档** → 查看 `packages/extension/docs/extension_api.md`
- **快速参考** → 打开 `QUICK_REFERENCE.md`
- **构建报告** → 打开 `BUILD_REPORT.md`

### 官方资源
- **官方文档**: https://alibaba.github.io/page-agent/
- **GitHub 仓库**: https://github.com/alibaba/page-agent
- **Chrome Web Store**: https://chromewebstore.google.com/detail/page-agent-ext/akldabonmimlicnjlflnapfeklbfemhj
- **报告问题**: https://github.com/alibaba/page-agent/issues

---

## 🆘 常见问题

### Q: 侧面板打不开？
A: 
1. 检查扩展是否已启用（chrome://extensions/）
2. 检查 Chrome 版本是否 127+
3. 刷新页面重新加载扩展

### Q: API 配置不生效？
A:
1. 确认 Base URL、API Key、Model 都正确
2. 检查网络连接
3. 查看浏览器控制台的错误信息（F12）

### Q: 任务执行失败？
A:
1. 等待页面完全加载后重试
2. 尝试滚动显示隐藏的元素
3. 检查 LLM API 配额和速率限制
4. 查看历史记录了解具体错误

### Q: 如何查看详细日志？
A:
1. 打开 `chrome://extensions/`
2. 找到 Page Agent Ext
3. 点击 "Service Worker" 链接打开开发者工具
4. 查看 Console 标签页

---

## 🎓 学习路径

1. **初学者** → 阅读本文件和 `QUICK_REFERENCE.md`
2. **基础使用** → 完成 `INSTALLATION_GUIDE.md` 中的示例
3. **进阶集成** → 学习 Web API 集成章节
4. **深度开发** → 查看源代码和 API 文档

---

## 📝 版本历史

**1.5.7** (2026-04-04)
- ✅ Chrome 扩展完整构建
- ✅ 多页面自动化支持
- ✅ 侧面板 UI 实现
- ✅ 国际化支持（英文/中文）
- ✅ 历史记录功能
- ✅ 认证令牌机制

---

## 💡 快速提示

- 🎯 为每个任务设置清晰的目标
- ⏱️ 长任务建议分解为多个小任务
- 🔧 定期检查和更新 API 配置
- 🧹 清空历史记录释放存储空间
- 📱 在不同网站测试扩展功能

---

## 🤝 贡献

如果您发现问题或有改进建议，请：

1. 检查 GitHub Issues：https://github.com/alibaba/page-agent/issues
2. 提交新 Issue 或 Pull Request
3. 遵守项目的 Code of Conduct

---

## 📄 许可证

本项目采用 **MIT License**。详见项目根目录的 LICENSE 文件。

---

**准备好开始了吗？** 📍 按照上面的"立即开始"步骤安装扩展！

如有任何问题，请查阅详细文档或访问官方 GitHub 仓库。

**祝您使用愉快！** 🎉
