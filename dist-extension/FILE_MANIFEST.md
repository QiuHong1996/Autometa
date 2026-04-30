# Page Agent Chrome 扩展 - 文件清单

## 📦 完整文件列表

### 🎯 可直接加载目录（推荐）
```
chrome-mv3/
├── manifest.json                    # Chrome 扩展清单（Manifest V3）
├── background.js                    # Service Worker（后台脚本）
├── sidepanel.html                   # 侧面板 HTML 入口
├── main-world.js                    # 主世界脚本（访问 DOM）
├── security-capture-main-world.js   # 安全捕获脚本
├── content-scripts/
│   └── content.js                   # 内容脚本（376 KB）
├── chunks/
│   └── sidepanel-DIhs0a8e.js        # React UI 包（2.02 MB）
├── assets/
│   ├── page-agent-64.png            # 扩展图标 64x64
│   ├── page-agent-256.webp          # 扩展图标 256x256（高清）
│   └── sidepanel-CAdQuBpo.css       # 样式文件（64.95 KB）
└── _locales/
    ├── en/
    │   └── messages.json            # 英文本地化
    └── zh_CN/
        └── messages.json            # 中文本地化
```

### 📦 压缩包（用于上传）
```
page-agent-ext-1.5.7-chrome.zip      # 528.77 KB
└── 包含上述所有 chrome-mv3 文件
```

### 📖 文档文件
```
README.md                            # 快速开始指南（本说明）
BUILD_REPORT.md                      # 详细构建报告
INSTALLATION_GUIDE.md                # 完整安装和使用指南
QUICK_REFERENCE.md                   # 快速参考卡
FILE_MANIFEST.md                     # 本文件（文件清单）
```

---

## 📊 文件大小统计

| 文件 | 大小 | 说明 |
|------|------|------|
| background.js | 13.8 KB | Service Worker |
| content.js | 376.56 KB | 内容脚本 |
| sidepanel-*.js | 2.02 MB | React UI Bundle |
| sidepanel-*.css | 64.95 KB | 样式文件 |
| main-world.js | 3.65 KB | 主世界脚本 |
| security-capture-main-world.js | 9.36 KB | 安全检查脚本 |
| manifest.json | 708 B | 扩展清单 |
| sidepanel.html | 456 B | 侧面板页面 |
| 图标 (2 个) | ~12.5 KB | 64px 和 256px |
| 本地化 (2 个) | ~470 B | en 和 zh_CN |
| **总计（解包）** | **2.51 MB** | |
| **总计（ZIP）** | **528.77 KB** | 压缩后 |

---

## 🔍 关键文件详细说明

### manifest.json
```json
{
  "manifest_version": 3,           // Chrome Manifest V3 标准
  "name": "__MSG_extName__",       // 扩展名称（国际化）
  "version": "1.5.7",              // 版本号
  "permissions": [                 // 权限列表
    "tabs",
    "tabGroups",
    "sidePanel",
    "storage",
    "scripting",
    "downloads"
  ],
  "host_permissions": ["<all_urls>"], // 主机权限
  "background": {
    "service_worker": "background.js" // Service Worker 入口
  },
  "action": { "default_title": "__MSG_extActionTitle__" },
  "side_panel": { "default_path": "sidepanel.html" }
}
```

### background.js
- **职责**: 处理标签页事件和消息路由
- **大小**: 13.8 KB
- **功能**:
  - 监听标签页创建/更新/删除事件
  - 路由 PAGE_CONTROL 和 TAB_CONTROL 消息
  - 生成和存储用户认证令牌
  - 处理安全检查相关消息

### content.js
- **职责**: 注入到每个网页的内容脚本
- **大小**: 376.56 KB（最大的脚本）
- **功能**:
  - DOM 树提取和简化
  - 页面交互（点击、输入、滚动）
  - 消息转发给 Background Worker
  - 网络请求捕获（可选）

### sidepanel.html / sidepanel-*.js
- **职责**: 用户界面
- **技术**: React 19 + Tailwind CSS
- **功能**:
  - 任务输入和执行
  - LLM API 配置管理
  - 执行历史查看
  - 实时日志和反馈

### main-world.js
- **职责**: 主世界脚本（突破内容脚本沙箱）
- **大小**: 3.65 KB
- **功能**:
  - 访问原生 DOM API
  - 与内容脚本通信
  - 执行可靠的 DOM 操作

### security-capture-main-world.js
- **职责**: 安全检查脚本
- **大小**: 9.36 KB
- **功能**:
  - 捕获网络请求
  - 检查安全问题
  - 分析接口调用

---

## 🌐 国际化文件

### en/messages.json（英文）
```json
{
  "extName": {
    "message": "Page Agent Ext",
    "description": "Extension name"
  },
  "extDescription": {
    "message": "AI-powered UI agent for web automation",
    "description": "Extension description"
  },
  "extActionTitle": {
    "message": "Open Page Agent Ext",
    "description": "Tooltip for extension icon"
  }
}
```

### zh_CN/messages.json（中文）
```json
{
  "extName": {
    "message": "Page Agent 扩展",
    "description": "Extension name"
  },
  "extDescription": {
    "message": "AI 驱动的网页 UI 自动化代理",
    "description": "Extension description"
  },
  "extActionTitle": {
    "message": "打开 Page Agent 扩展",
    "description": "Tooltip for extension icon"
  }
}
```

---

## 📋 加载顺序和依赖关系

```
1. manifest.json
   └─ 定义扩展结构和权限

2. background.js (Service Worker)
   ├─ 监听消息
   └─ 路由到内容脚本

3. Content Script (content.js)
   ├─ 注入到每个网页
   ├─ 加载 main-world.js
   ├─ 加载 security-capture-main-world.js
   └─ 与 Service Worker 通信

4. sidepanel.html (Sidepanel UI)
   ├─ 加载 React 组件
   ├─ 加载 CSS 样式
   ├─ 初始化 UI
   └─ 监听用户操作
```

---

## 🔧 构建和编译

### 构建工具
- **WXT** (v0.20.18) - Web Extension 框架
- **Vite** (v7.3.1) - 前端构建工具
- **TypeScript** (v5.9) - 类型检查

### 编译目标
- **输入**: packages/extension/src/ (TypeScript/React)
- **处理**: 编译、打包、优化
- **输出**: dist-extension/chrome-mv3/ (JavaScript)

### 构建命令
```bash
# 开发模式
npm run dev              # 监听源文件改动

# 生产构建
npm run build:ext        # 构建最终扩展

# 打包
npm run zip             # 生成 ZIP 压缩包
```

---

## 💾 存储位置

### 浏览器本地存储
```
Chrome Local Storage (chrome.storage.local):
├── PageAgentExtUserAuthToken     # 用户认证令牌 (UUID)
├── agentHeartbeat               # 代理心跳检测
└── 其他配置信息

IndexedDB (用于历史记录):
├── pageAgentDB                  # 数据库名
└── sessions                     # 执行历史表
```

### 浏览器缓存
```
chrome.storage.session:
├── isAgentRunning               # 当前是否运行任务
├── currentTask                  # 当前任务信息
└── executionState               # 执行状态
```

---

## 🔐 权限矩阵

| 权限 | 文件 | 用途 |
|------|------|------|
| tabs | background.js | 管理标签页 |
| tabGroups | background.js | 管理标签页分组 |
| sidePanel | manifest.json | 显示侧面板 |
| storage | background.js, content.js | 保存配置和令牌 |
| scripting | content.js | 注入脚本 |
| downloads | content.js | 下载文件 |
| \<all_urls> | content.js | 访问所有网站 |

---

## 📦 压缩包内容

使用命令查看 ZIP 内容：
```bash
unzip -l page-agent-ext-1.5.7-chrome.zip
```

ZIP 包含完整的 chrome-mv3 目录结构，可用于：
1. 上传到 Chrome Web Store
2. 分发给其他用户
3. 备份和版本管理

---

## ✅ 文件完整性检查

所有必需的文件应该包含：

- [x] manifest.json - 扩展清单
- [x] background.js - Service Worker
- [x] content.js - 内容脚本
- [x] sidepanel.html - UI 页面
- [x] sidepanel-*.js - React 包
- [x] sidepanel-*.css - 样式文件
- [x] main-world.js - 主世界脚本
- [x] security-capture-main-world.js - 安全脚本
- [x] assets/page-agent-64.png - 图标
- [x] assets/page-agent-256.webp - 高清图标
- [x] _locales/en/messages.json - 英文翻译
- [x] _locales/zh_CN/messages.json - 中文翻译

---

## 🎯 使用指南

### 安装
将 `chrome-mv3` 目录加载到 Chrome

### 开发
修改源代码后重新构建

### 发布
使用 `page-agent-ext-1.5.7-chrome.zip` 上传

### 备份
保存 ZIP 文件和所有文档

---

## 📞 支持

- **文档**: 查看 README.md、BUILD_REPORT.md 等
- **问题**: 检查 INSTALLATION_GUIDE.md 中的常见问题
- **源代码**: packages/extension/src/

---

**完整构建包已准备就绪！** ✅

所有文件都已生成并保存在 `dist-extension/` 目录中。
