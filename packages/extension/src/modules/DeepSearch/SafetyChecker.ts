/**
 * 安全检查模块 - 检查接口请求和响应的安全性
 */

import { DEFAULT_SAFETY_RULES, UI_CONSTANTS } from './constants'
import type { SafetyCheckRule, RequestInfo, ResponseInfo, SafetyCheckResult } from './types'

export class SafetyChecker {
  private rules: SafetyCheckRule[] = []
  private requestHistory: Map<string, RequestInfo> = new Map()
  private responseHistory: Map<string, ResponseInfo> = new Map()
  private checkResults: Map<string, SafetyCheckResult> = new Map()

  constructor(rules?: SafetyCheckRule[]) {
    this.initRules(rules)
  }

  /**
   * 初始化安全检查规则
   */
  private initRules(customRules?: SafetyCheckRule[]): void {
    if (customRules && customRules.length > 0) {
      this.rules = customRules
    } else {
      this.rules = DEFAULT_SAFETY_RULES
    }
    console.log(
      `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Initialized ${this.rules.length} safety rules`
    )
  }

  /**
   * 检查单个请求/响应对
   */
  checkRequest(request: RequestInfo, response: ResponseInfo): {
    passed: boolean
    violations: string[]
  } {
    const violations: string[] = []

    try {
      for (const rule of this.rules) {
        const passed = rule.check(request, response)
        if (!passed) {
          violations.push(rule.name)
        }
      }
    } catch (e) {
      console.warn(
        `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Error checking safety rules:`,
        e
      )
      violations.push('规则检查异常')
    }

    return {
      passed: violations.length === 0,
      violations,
    }
  }

  /**
   * 检查页面的所有请求
   */
  checkPageRequests(pageId: string): SafetyCheckResult {
    const pageRequests = this.getPageRequests(pageId)
    const violations = new Set<string>()
    let requestCount = 0

    for (const request of pageRequests) {
      requestCount++
      const response = this.responseHistory.get(request.id)

      if (!response) {
        violations.add('请求无响应')
        continue
      }

      const result = this.checkRequest(request, response)
      if (!result.passed) {
        result.violations.forEach(v => violations.add(v))
      }
    }

    const passed = violations.size === 0
    const violationArray = passed ? ['全部通过'] : Array.from(violations)

    const checkResult: SafetyCheckResult = {
      passed,
      violations: violationArray,
      requestCount,
      checkedAt: Date.now(),
      details: passed ? '所有请求均通过安全检查' : `发现 ${violations.size} 个安全问题`,
    }

    this.checkResults.set(pageId, checkResult)
    return checkResult
  }

  /**
   * 记录请求
   */
  recordRequest(request: RequestInfo): void {
    this.requestHistory.set(request.id, request)
  }

  /**
   * 记录响应
   */
  recordResponse(response: ResponseInfo): void {
    this.responseHistory.set(response.id, response)
  }

  /**
   * 记录请求-响应对（从安全捕获脚本）
   */
  recordRequestResponseFromCapture(capture: any): void {
    const request: RequestInfo = {
      id: capture.id,
      url: capture.url,
      method: capture.method,
      headers: capture.requestHeaders || {},
      body: capture.requestBody,
      timestamp: capture.timestamp,
    }

    const response: ResponseInfo = {
      id: capture.id,
      status: capture.responseStatus,
      statusText: capture.responseStatusText,
      headers: capture.responseHeaders || {},
      body: capture.responseBody,
      timestamp: capture.timestamp + (capture.duration || 0),
      duration: capture.duration || 0,
    }

    this.recordRequest(request)
    this.recordResponse(response)
  }

  /**
   * 获取页面的所有请求
   */
  private getPageRequests(pageId: string): RequestInfo[] {
    // 注：这需要与InteractionExecutor配合，记录每个页面触发的请求
    // 这里先返回所有请求，后续需要改进为按pageId过滤
    return Array.from(this.requestHistory.values())
  }

  /**
   * 获取请求记录
   */
  getRequest(requestId: string): RequestInfo | undefined {
    return this.requestHistory.get(requestId)
  }

  /**
   * 获取响应记录
   */
  getResponse(responseId: string): ResponseInfo | undefined {
    return this.responseHistory.get(responseId)
  }

  /**
   * 获取页面的安全检查结果
   */
  getCheckResult(pageId: string): SafetyCheckResult | undefined {
    return this.checkResults.get(pageId)
  }

  /**
   * 获取所有规则
   */
  getRules(): SafetyCheckRule[] {
    return this.rules
  }

  /**
   * 添加自定义规则
   */
  addRule(rule: SafetyCheckRule): void {
    this.rules.push(rule)
  }

  /**
   * 清除规则
   */
  clearRules(): void {
    this.rules = []
  }

  /**
   * 格式化违反规则的信息
   */
  formatViolations(violations: string[]): string {
    if (violations.includes('全部通过')) {
      return '全部通过'
    }
    return violations.join(' | ')
  }

  /**
   * 获取所有记录的请求数
   */
  getRecordedRequestCount(): number {
    return this.requestHistory.size
  }

  /**
   * 获取所有记录的响应数
   */
  getRecordedResponseCount(): number {
    return this.responseHistory.size
  }

  /**
   * 清除记录
   */
  clearRecords(): void {
    this.requestHistory.clear()
    this.responseHistory.clear()
    this.checkResults.clear()
  }

  /**
   * 重置检查器
   */
  reset(): void {
    this.clearRecords()
  }
}

export default SafetyChecker
