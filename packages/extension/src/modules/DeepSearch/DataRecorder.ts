/**
 * 数据记录模块 - 在内存中记录页面信息
 */

import { SEPARATORS, UI_CONSTANTS } from './constants'
import type { PageRecord, RequestInfo, ResponseInfo } from './types'

export class DataRecorder {
  private records: Map<string, PageRecord> = new Map()
  private pageRequests: Map<string, RequestInfo[]> = new Map() // pageId -> requests
  private pageResponses: Map<string, ResponseInfo[]> = new Map() // pageId -> responses

  /**
   * 添加页面记录
   */
  addPageRecord(record: PageRecord): void {
    this.records.set(record.pageId, record)
    console.log(
      `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Page record added: ${record.pageId}`
    )
  }

  /**
   * 获取所有记录
   */
  getAllRecords(): PageRecord[] {
    return Array.from(this.records.values()).sort((a, b) => {
      // 按pageId字符串排序（因为是001, 002...格式）
      return a.pageId.localeCompare(b.pageId)
    })
  }

  /**
   * 根据pageId获取记录
   */
  getRecordByPageId(pageId: string): PageRecord | undefined {
    return this.records.get(pageId)
  }

  /**
   * 记录页面的请求
   */
  recordPageRequest(pageId: string, request: RequestInfo): void {
    if (!this.pageRequests.has(pageId)) {
      this.pageRequests.set(pageId, [])
    }
    this.pageRequests.get(pageId)!.push(request)
    console.log(
      `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} [DataRecorder] Page request recorded: ${pageId} -> ${request.method} ${request.url}`
    )
  }

  /**
   * 记录页面的响应
   */
  recordPageResponse(pageId: string, response: ResponseInfo): void {
    if (!this.pageResponses.has(pageId)) {
      this.pageResponses.set(pageId, [])
    }
    this.pageResponses.get(pageId)!.push(response)
  }

  /**
   * 获取页面的请求列表
   */
  getPageRequests(pageId: string): RequestInfo[] {
    return this.pageRequests.get(pageId) || []
  }

  /**
   * 获取页面的响应列表
   */
  getPageResponses(pageId: string): ResponseInfo[] {
    return this.pageResponses.get(pageId) || []
  }

  /**
   * 清空指定页面的请求和响应记录
   */
  clearPageRequests(pageId: string): void {
    this.pageRequests.set(pageId, [])
    this.pageResponses.set(pageId, [])
    console.log(
      `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} [DataRecorder] Cleared requests/responses for page: ${pageId}`
    )
  }

  /**
   * 格式化请求为字符串
   */
  formatRequest(request: RequestInfo): string {
    const parts: string[] = [
      `${request.method} ${request.url}`,
    ]

    // 添加重要的请求头
    if (request.headers) {
      const importantHeaders = ['content-type', 'authorization']
      for (const header of importantHeaders) {
        if (request.headers[header]) {
          parts.push(`${header}: ${request.headers[header]}`)
        }
      }
    }

    // 添加请求体（如果有且不太大）
    if (request.body) {
      const bodyStr = typeof request.body === 'string'
        ? request.body
        : JSON.stringify(request.body)

      if (bodyStr.length < 500) {
        parts.push(`body: ${bodyStr}`)
      } else {
        parts.push(`body: [${bodyStr.length} bytes]`)
      }
    }

    return parts.join(SEPARATORS.FIELD_SEPARATOR)
  }

  /**
   * 格式化响应为字符串
   */
  formatResponse(response: ResponseInfo): string {
    const parts: string[] = [
      `${response.status} ${response.statusText || 'OK'}`,
    ]

    // 添加响应头中的关键信息
    if (response.headers) {
      const importantHeaders = ['content-type', 'content-length']
      for (const header of importantHeaders) {
        if (response.headers[header]) {
          parts.push(`${header}: ${response.headers[header]}`)
        }
      }
    }

    // 添加响应体（如果有且不太大）
    if (response.body) {
      const bodyStr = typeof response.body === 'string'
        ? response.body
        : JSON.stringify(response.body)

      if (bodyStr.length < 500) {
        parts.push(`body: ${bodyStr}`)
      } else {
        parts.push(`body: [${bodyStr.length} bytes]`)
      }
    }

    // 添加响应耗时
    if (response.duration) {
      parts.push(`duration: ${response.duration}ms`)
    }

    return parts.join(SEPARATORS.FIELD_SEPARATOR)
  }

  /**
   * 构建页面记录（从记录的数据）
   */
  buildPageRecord(
    pageId: string,
    url: string,
    screenshotPath: string,
    parentPageId: string,
    action: string,
    safetyCheckResult: string
  ): PageRecord {
    const requests = this.getPageRequests(pageId)
    const responses = this.getPageResponses(pageId)

    console.log(
      `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} [DataRecorder] [buildPageRecord] pageId: ${pageId}, requests: ${requests.length}, responses: ${responses.length}`
    )

    // 格式化请求和响应
    const requestStrings = requests.map(req => this.formatRequest(req))
    const responseStrings = responses.map(resp => this.formatResponse(resp))

    // 提取响应码
    const responseCodes = responses.map(resp => String(resp.status)).join(',')

    const record: PageRecord = {
      pageId,
      screenshotPath,
      url,
      parentPageId,
      action,
      requests: requestStrings.length > 0 ? requestStrings : ['-'],
      responses: responseStrings.length > 0 ? responseStrings : ['-'],
      safetyCheckResult,
      responseCode: responseCodes || '-',
      timestamp: Date.now(),
    }

    return record
  }

  /**
   * 获取记录统计
   */
  getRecordStats(): {
    totalRecords: number
    totalRequests: number
    totalResponses: number
  } {
    let totalRequests = 0
    let totalResponses = 0

    const requestValues = Array.from(this.pageRequests.values())
    for (const requests of requestValues) {
      totalRequests += requests.length
    }

    const responseValues = Array.from(this.pageResponses.values())
    for (const responses of responseValues) {
      totalResponses += responses.length
    }

    return {
      totalRecords: this.records.size,
      totalRequests,
      totalResponses,
    }
  }

  /**
   * 清除所有记录
   */
  clear(): void {
    this.records.clear()
    this.pageRequests.clear()
    this.pageResponses.clear()
  }

  /**
   * 重置记录器
   */
  reset(): void {
    this.clear()
  }

  /**
   * 导出为JSON（用于调试）
   */
  toJSON(): any {
    return {
      records: Array.from(this.records.values()),
      pageRequests: Object.fromEntries(this.pageRequests),
      pageResponses: Object.fromEntries(this.pageResponses),
    }
  }
}

export default DataRecorder
