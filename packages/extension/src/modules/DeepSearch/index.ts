/**
 * 深度搜索网页知识库 - 主导出文件
 */

// 导出类
export { BackgroundDFS, type DFSStatus, type DFSProgressListener } from './BackgroundDFS'
export { analyzePage, clickElement, captureScreenshot, goBack, getCurrentURL, waitForURLChange } from './ContentDOMHandler'
export { DFSNavigator } from './DFSNavigator'
export { URLManager } from './URLManager'
export { URLInterceptor, type InterceptRule } from './URLInterceptor'
export { DataRecorder } from './DataRecorder'
export { ScreenshotManager } from './ScreenshotManager'
export { ExportManager } from './ExportManager'
export { SafetyChecker } from './SafetyChecker'
export { PaginationLimiter } from './PaginationLimiter'

// 导出类型
export type {
  InteractionType,
  SearchState,
  NodeStatus,
  InteractiveElement,
  RequestInfo,
  ResponseInfo,
  RequestResponsePair,
  SearchNode,
  SafetyCheckResult,
  PageRecord,
  SafetyCheckRule,
  DeepSearchConfig,
  SearchEventType,
  SearchEvent,
  SearchProgress,
  ExportOptions,
} from './types'

// 导出常量
export {
  DEFAULT_TEST_CONFIG,
  DEFAULT_PRODUCTION_CONFIG,
  TRIGGER_COMMANDS,
  INTERACTIVE_SELECTORS,
  CONTENT_TYPES,
  HTTP_STATUS_CODES,
  SEPARATORS,
  DEFAULT_SAFETY_RULES,
  FILE_PATHS,
  EXCEL_COLUMNS,
  TIMING,
  UI_CONSTANTS,
  TRACKING_PARAMS,
} from './constants'
