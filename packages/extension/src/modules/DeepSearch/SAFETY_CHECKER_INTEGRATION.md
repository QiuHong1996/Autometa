/**
 * SafetyChecker增强版 - 支持与SecurityCaptureCollector集成
 * 这个文件应该更新到modules/DeepSearch/SafetyChecker.ts中
 */

import type { SafetyCheckRule, RequestInfo, ResponseInfo, SafetyCheckResult } from './types'
import { DEFAULT_SAFETY_RULES, UI_CONSTANTS } from './constants'

/**
 * 这段代码添加到SafetyChecker类中的构造函数之后
 */

// ==================== 以下内容应添加到SafetyChecker类中 ====================

/**
 * 在SafetyChecker类中添加以下方法：
 */

/**
 * 与SecurityCaptureCollector集成
 * 用于接收来自content script的捕获数据
 */
export function integrateWithSecurityCapture(
  safetyChecker: any,
  captureCollector: any
) {
  console.log(
    `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Integrating with SecurityCaptureCollector`
  )

  // 订阅captureCollector的新数据
  const unsubscribe = captureCollector.subscribe((capturedData: any) => {
    try {
      // 转换为SafetyChecker格式
      const request = captureCollector.toRequestInfo(capturedData)
      const response = captureCollector.toResponseInfo(capturedData)

      // 记录到SafetyChecker
      safetyChecker.recordRequest(request)
      safetyChecker.recordResponse(response)

      console.log(
        `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Request recorded:`,
        request.url,
        response.status
      )
    } catch (e) {
      console.error(
        `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Error processing captured data:`,
        e
      )
    }
  })

  return unsubscribe
}

/**
 * 在SafetyChecker类中添加这个方法
 * 用于获取特定页面的请求统计
 */
export function getPageRequestStats(safetyChecker: any, pageId: string) {
  const requests = safetyChecker.getPageRequests(pageId)
  const responses = safetyChecker.getPageResponses(pageId)

  const successCount = responses.filter(
    (r: any) => r.status >= 200 && r.status < 300
  ).length
  const errorCount = responses.filter((r: any) => r.status >= 400).length
  const avgDuration = responses.length > 0
    ? Math.round(
        responses.reduce((sum: number, r: any) => sum + (r.duration || 0), 0) /
          responses.length
      )
    : 0

  return {
    totalRequests: requests.length,
    totalResponses: responses.length,
    successCount,
    errorCount,
    avgDuration,
    maxDuration: responses.length > 0
      ? Math.max(...responses.map((r: any) => r.duration || 0))
      : 0,
    minDuration: responses.length > 0
      ? Math.min(...responses.map((r: any) => r.duration || 0))
      : 0,
  }
}

/**
 * ==================== 下面是完整的集成指南 ====================
 */

/**
 * 在content.ts脚本中集成的示例代码
 */

/*
// 在 packages/extension/src/entrypoints/content.ts 中添加以下代码：

import SecurityCaptureCollector from './SecurityCaptureCollector'
import { integrateWithSecurityCapture } from '../../../modules/DeepSearch/SafetyChecker'

// 创建收集器实例
const captureCollector = new SecurityCaptureCollector()

// 启动监听
captureCollector.startListening()

// 当 DeepSearchManager 初始化时，与其中的 SafetyChecker 集成
// 这通常在 useDeepSearch Hook 中完成

// 监听收集器的数据用于调试
captureCollector.subscribe((data) => {
  console.log('[Content Script] Captured:', {
    url: data.url,
    status: data.responseStatus,
    duration: data.duration,
  })
})

// 导出收集器实例供其他脚本使用
export { captureCollector }
*/

/**
 * ==================== 在 DeepSearchAdapter 中的集成 ====================
 */

/*
// 在 packages/extension/src/entrypoints/sidepanel/adapters/DeepSearchAdapter.ts 中添加：

import SecurityCaptureCollector from '../../content/SecurityCaptureCollector'
import { integrateWithSecurityCapture } from '../../../modules/DeepSearch/SafetyChecker'

export class DeepSearchAdapter {
  private captureCollector: SecurityCaptureCollector | null = null

  async initialize(inputSelector?: string) {
    try {
      await this.manager.initialize(inputSelector)

      // 与content script中的SecurityCaptureCollector集成
      this.integrateSecurityCapture()

      console.log('[DeepSearchAdapter] Initialized successfully')
    } catch (error) {
      console.error('[DeepSearchAdapter] Initialization error:', error)
      this.state.error = String(error)
      this.notifyListeners()
    }
  }

  private integrateSecurityCapture() {
    // 通过消息传递获取captureCollector
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      if (request.type === 'GET_CAPTURE_COLLECTOR') {
        // 这需要在background script中转发
        sendResponse({ success: true })
      }
    })
  }
}
*/

/**
 * ==================== 完整的集成流程 ====================
 *
 * 1. 主世界脚本（security-capture-main-world.ts）
 *    ↓ 捕获fetch/XHR请求和响应
 *    ↓ 通过window.postMessage发送
 *
 * 2. Content脚本（content.ts）
 *    ↓ 通过SecurityCaptureCollector接收数据
 *    ↓ 转换为SafetyChecker格式
 *    ↓ 通过消息API转发到Panel
 *
 * 3. Panel脚本（sidepanel/adapters/DeepSearchAdapter.ts）
 *    ↓ 接收SecurityCaptureCollector数据
 *    ↓ 将其传给DeepSearchManager中的SafetyChecker
 *
 * 4. SafetyChecker
 *    ↓ 记录所有请求/响应
 *    ↓ 应用安全规则进行检查
 *    ↓ 生成检查报告
 *
 * 5. 最终导出
 *    ↓ Excel中包含安全检查结果
 *    ↓ 违反的规则列表
 */

/**
 * ==================== 集成验证检清单 ====================
 *
 * - [ ] SecurityCaptureCollector已创建
 * - [ ] 在content.ts中导入并初始化
 * - [ ] 启动了监听（startListening）
 * - [ ] DeepSearchAdapter与SafetyChecker集成
 * - [ ] 消息传递配置正确
 * - [ ] 捕获的数据能正确转换
 * - [ ] 安全检查能正确应用规则
 * - [ ] Excel导出包含安全检查结果
 * - [ ] 测试环境验证无误
 */

export default {}
