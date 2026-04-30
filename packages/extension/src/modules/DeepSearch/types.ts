/**
 * 深度搜索网页知识库 - 类型定义
 */

// ==================== 基础类型 ====================

/**
 * 可交互元素类型
 */
export type InteractionType = 'click' | 'submit' | 'navigate' | 'input' | 'hover'

/**
 * 搜索状态
 */
export type SearchState = 'idle' | 'searching' | 'paused' | 'completed' | 'error'

/**
 * 节点状态
 */
export type NodeStatus = 'pending' | 'searching' | 'completed' | 'skipped' | 'error'

// ==================== 页面交互相关 ====================

/**
 * 可交互元素
 */
export interface InteractiveElement {
  /** 唯一标识 */
  id: string
  /** 元素类型 */
  type: InteractionType
  /** CSS选择器 */
  selector: string
  /** 元素文本内容 */
  text: string
  /** 页面位置（用于排序） */
  position: {
    x: number
    y: number
    top: number
    left: number
  }
  /** 导航链接 */
  href?: string
  /** 是否预期导航 */
  expectedNavigation?: boolean
  /** ARIA标签 */
  ariaLabel?: string
  /** 元素标签 */
  tagName: string
  /** 点击前的滚动位置 */
  scrollOffset?: { x: number; y: number }
  /** 仅对 hover 发现的元素有效，记录触发隐藏元素的父元素选择器 */
  hoverTriggerSelector?: string
}

/**
 * 请求信息
 */
export interface RequestInfo {
  id: string
  url: string
  method: string
  headers: Record<string, string>
  body?: string | null
  timestamp: number
}

/**
 * 响应信息
 */
export interface ResponseInfo {
  id: string
  status: number
  statusText?: string
  headers: Record<string, string>
  body?: string | null
  timestamp: number
  duration: number // 响应耗时（毫秒）
}

/**
 * 请求响应对
 */
export interface RequestResponsePair {
  request: RequestInfo
  response: ResponseInfo
  matched: boolean
}

// ==================== 搜索树相关 ====================

/**
 * DFS搜索节点
 */
export interface SearchNode {
  /** 唯一页面编码ID (001, 002, ...) */
  pageId: string
  /** 当前页面URL */
  url: string
  /** 标准化后的URL（用于去重） */
  normalizedURL: string
  /** 父页面ID */
  parentPageId: string | 'root'
  /** 从父页面跳转的动作描述 */
  action: string
  /** 搜索深度 */
  depth: number
  /** 节点状态 */
  status: NodeStatus
  /** 子页面列表 */
  children: SearchNode[]
  /** 创建时间戳 */
  timestamp: number
  /** 完成时间戳 */
  completedAt?: number
}

// ==================== 数据记录相关 ====================

/**
 * 安全检查结果
 */
export interface SafetyCheckResult {
  passed: boolean
  violations: string[] // ["规则1", "规则2"] 或 ["全部通过"]
  requestCount: number
  checkedAt: number
  details?: string
}

/**
 * 页面记录
 */
export interface PageRecord {
  /** 网页编码ID (001, 002, ...) */
  pageId: string
  /** 网页截图相对路径 */
  screenshotPath: string
  /** 页面URL */
  url: string
  /** 上一个网页编码ID (无则为"无") */
  parentPageId: string
  /** 动作描述 (如"点击确认按钮") */
  action: string
  /** 请求列表 */
  requests: string[]
  /** 响应列表 */
  responses: string[]
  /** 安全测试结果 */
  safetyCheckResult: string
  /** 接口测试结果 (响应码) */
  responseCode: string
  /** 创建时间戳 */
  timestamp: number
}

// ==================== 配置相关 ====================

/**
 * 安全检查规则
 */
export interface SafetyCheckRule {
  id: string
  name: string
  description?: string
  check: (request: RequestInfo, response: ResponseInfo) => boolean
  severity: 'high' | 'medium' | 'low'
}

/**
 * 深度搜索配置
 */
export interface DeepSearchConfig {
  testMode: boolean
  maxPages: number
  timeout: number
  ignoreSelectors: string[]
  safetyRules: SafetyCheckRule[]
}

// ==================== 事件和回调相关 ====================

/**
 * 搜索事件类型
 */
export type SearchEventType =
  | 'search-start'
  | 'search-stop'
  | 'page-start'
  | 'page-complete'
  | 'action-execute'
  | 'action-complete'
  | 'screenshot-taken'
  | 'data-recorded'
  | 'safety-check'
  | 'error'
  | 'progress'

/**
 * 搜索事件
 */
export interface SearchEvent {
  type: SearchEventType
  timestamp: number
  pageId?: string
  message?: string
  data?: any
  error?: string
}

/**
 * 搜索进度
 */
export interface SearchProgress {
  totalPages: number
  visitedPages: number
  pendingPages: number
  errorPages: number
  currentPageId?: string
  currentURL?: string
  percentage: number
}

/**
 * 导出选项
 */
export interface ExportOptions {
  includeScreenshots: boolean
  format: 'zip' | 'xlsx'
  filename?: string
}
