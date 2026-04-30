/**
 * 深度搜索网页知识库 - 常量定义
 */

import type { DeepSearchConfig, SafetyCheckRule } from './types'

// ==================== 默认配置 ====================

export const DEFAULT_TEST_CONFIG: DeepSearchConfig = {
  testMode: true,
  maxPages: 10,
  timeout: 5000,
  ignoreSelectors: [
    '[data-deep-search-ignore]',
    '.ad-banner',
    '.advertisement',
    '.cookie-notice',
    '.cookies-consent',
    '[role="complementary"]', // 侧边栏
    'nav',
    'footer',
    'script',
    'style',
    'noscript',
  ],
  safetyRules: [],
}

export const DEFAULT_PRODUCTION_CONFIG: DeepSearchConfig = {
  testMode: false,
  maxPages: Infinity,
  timeout: 10000,
  ignoreSelectors: DEFAULT_TEST_CONFIG.ignoreSelectors,
  safetyRules: [],
}

// ==================== 触发指令 ====================

export const TRIGGER_COMMANDS = {
  START: '执行深度搜索网页知识库',
  STOP: '结束深度搜索网页知识库',
}

// ==================== DOM选择器 ====================

/**
 * 可交互元素的选择器
 */
export const INTERACTIVE_SELECTORS = {
  BUTTONS: 'button, [role="button"], input[type="button"], input[type="submit"]',
  LINKS: 'a[href]:not([href="#"])',
  FORM_CONTROLS:
    'input[type="text"], input[type="search"], textarea, select, [contenteditable="true"]',
  CLICKABLE: '[onclick], [role="link"], [role="menuitem"], [role="tab"]',
}

// ==================== 请求/响应相关 ====================

/**
 * 内容类型
 */
export const CONTENT_TYPES = {
  JSON: 'application/json',
  HTML: 'text/html',
  FORM: 'application/x-www-form-urlencoded',
  MULTIPART: 'multipart/form-data',
}

/**
 * HTTP状态码
 */
export const HTTP_STATUS_CODES = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INTERNAL_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
}

// ==================== 分隔符 ====================

/**
 * 数据分隔符
 */
export const SEPARATORS = {
  REQUEST_SEPARATOR: ' | ', // 多个请求之间的分隔符
  RESPONSE_SEPARATOR: ' | ', // 多个响应之间的分隔符
  FIELD_SEPARATOR: '\n', // 同一请求的字段分隔符
}

// ==================== 默认安全规则 ====================

/**
 * 默认的安全检查规则
 * 注：这里提供基础规则，具体规则需要从现有page agent引入
 */
export const DEFAULT_SAFETY_RULES: SafetyCheckRule[] = [
  {
    id: 'rule_001',
    name: '检查响应状态码',
    description: '响应状态码应该在200-299范围内',
    check: (request, response) => {
      return response.status >= 200 && response.status < 300
    },
    severity: 'high',
  },
  {
    id: 'rule_002',
    name: '检查Content-Type',
    description: '检查响应头是否包含适当的Content-Type',
    check: (request, response) => {
      const contentType = response.headers['content-type']
      return contentType ? contentType.length > 0 : false
    },
    severity: 'medium',
  },
  {
    id: 'rule_003',
    name: '检查请求超时',
    description: '请求响应时间不应过长',
    check: (request, response) => {
      // 这个检查需要在执行时获取响应时间
      return true
    },
    severity: 'low',
  },
]

// ==================== 文件和路径 ====================

export const FILE_PATHS = {
  SCREENSHOTS_DIR: 'screenshots',
  SCREENSHOT_PREFIX: 'page_',
  SCREENSHOT_EXT: '.png',
  EXCEL_FILENAME: 'deep_search_report.xlsx',
  ZIP_FILENAME: 'deep_search_result.zip',
}

// ==================== Excel列定义 ====================

export const EXCEL_COLUMNS = [
  { header: '网页编码ID', key: 'pageId', width: 15 },
  { header: '网页截图路径', key: 'screenshotPath', width: 25 },
  { header: 'URL', key: 'url', width: 40 },
  { header: '上一个网页编码ID', key: 'parentPageId', width: 18 },
  { header: '动作', key: 'action', width: 20 },
  { header: '请求接口', key: 'requests', width: 30 },
  { header: '请求返回', key: 'responses', width: 30 },
  { header: '安全测试结果', key: 'safetyCheckResult', width: 20 },
  { header: '接口测试结果', key: 'responseCode', width: 15 },
]

// ==================== 时间配置 ====================

export const TIMING = {
  PAGE_LOAD_TIMEOUT: 3000, // 页面加载超时时间（毫秒）- 降低以减少 SPA 页面等待
  INTERACTION_TIMEOUT: 10000, // 动作执行超时时间
  NON_NAVIGATION_TIMEOUT: 3000, // 非 <a> 元素点击后等待 URL 变化（通常不会变）
  SCREENSHOT_DELAY: 500, // 动作后截图延迟（毫秒）
  NETWORK_IDLE_TIMEOUT: 2000, // 网络空闲判定超时
  SCROLL_STEP_DELAY: 100, // 滚动步进延迟
}

// ==================== UI相关 ====================

export const UI_CONSTANTS = {
  PROGRESS_UPDATE_INTERVAL: 500, // 进度更新间隔（毫秒）
  CONSOLE_LOG_PREFIX: '[DeepSearch]',
}

// ==================== 追踪参数黑名单 ====================

/**
 * URL中需要移除的追踪参数
 */
export const TRACKING_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'fbclid',
  'gclid',
  'msclkid',
  'ga_',
  '_ga',
  '_gid',
]
