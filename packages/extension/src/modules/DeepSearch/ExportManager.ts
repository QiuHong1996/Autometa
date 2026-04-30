/**
 * 导出管理模块 - 生成Excel和压缩包
 */

import * as XLSX from 'xlsx'
import JSZip from 'jszip'
import { EXCEL_COLUMNS, FILE_PATHS, UI_CONSTANTS } from './constants'
import type { PageRecord } from './types'

export class ExportManager {
  /**
   * Excel 单元格最大字符数限制（Excel 限制为 32,767）
   * 当请求接口/请求返回字段超出此限制时，需要拆分到多行
   */
  private static readonly MAX_CELL_LENGTH = 32767

  /**
   * 将超长字符串拆分为多个片段，每个片段不超过 MAX_CELL_LENGTH
   * 返回数组，每个元素包含片段文本和序号信息
   */
  private splitCellContent(content: string, totalParts: number): string[] {
    const parts: string[] = []
    const suffix = totalParts > 1 ? ` [${1}/${totalParts}]` : ''
    const maxLen = ExportManager.MAX_CELL_LENGTH - suffix.length

    let remaining = content
    let partIndex = 1
    while (remaining.length > 0) {
      const currentSuffix = totalParts > 1 ? ` [${partIndex}/${totalParts}]` : ''
      const currentMax = ExportManager.MAX_CELL_LENGTH - currentSuffix.length
      const chunk = remaining.substring(0, currentMax)
      parts.push(chunk + currentSuffix)
      remaining = remaining.substring(currentMax)
      partIndex++
    }
    return parts
  }

  /**
   * 计算需要拆分的行数
   */
  private getSplitCount(contentLength: number): number {
    return Math.ceil(contentLength / ExportManager.MAX_CELL_LENGTH)
  }

  /**
   * 生成Excel工作簿
   * 当请求接口/请求返回字段超长时，自动拆分为多行记录
   */
  generateExcel(records: PageRecord[]): ArrayBuffer {
    try {
      console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Generating Excel with ${records.length} records`)

      // 准备数据：将记录转换为Excel行，处理超长单元格
      const excelRows: Record<string, string>[] = []

      for (const record of records) {
        // 合并请求和响应字符串
        const requestsStr = record.requests.join(FILE_PATHS.SCREENSHOTS_DIR)
        const responsesStr = record.responses.join(FILE_PATHS.SCREENSHOTS_DIR)

        const requestsLen = requestsStr.length
        const responsesLen = responsesStr.length

        // 计算需要拆分的行数（取两者中较大的）
        const reqParts = this.getSplitCount(requestsLen)
        const respParts = this.getSplitCount(responsesLen)
        const totalParts = Math.max(reqParts, respParts)

        if (totalParts <= 1) {
          // 不需要拆分，正常添加
          excelRows.push({
            '网页编码ID': record.pageId,
            '网页截图路径': record.screenshotPath,
            'URL': record.url,
            '上一个网页编码ID': record.parentPageId,
            '动作': record.action,
            '请求接口': requestsStr,
            '请求返回': responsesStr,
            '安全测试结果': record.safetyCheckResult,
            '接口测试结果': record.responseCode,
          })
        } else {
          // 需要拆分：将内容分割后分配到多行
          const reqPartsList = this.splitCellContent(requestsStr, totalParts)
          const respPartsList = this.splitCellContent(responsesStr, totalParts)

          for (let i = 0; i < totalParts; i++) {
            const suffix = ` (${i + 1}/${totalParts})`
            excelRows.push({
              '网页编码ID': record.pageId + suffix,
              '网页截图路径': record.screenshotPath,
              'URL': record.url,
              '上一个网页编码ID': record.parentPageId,
              '动作': record.action + suffix,
              '请求接口': reqPartsList[i] || '-',
              '请求返回': respPartsList[i] || '-',
              '安全测试结果': record.safetyCheckResult,
              '接口测试结果': record.responseCode,
            })
          }

          console.log(
            `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Split record ${record.pageId} into ${totalParts} rows (requests: ${requestsLen} chars, responses: ${responsesLen} chars)`
          )
        }
      }

      console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Total Excel rows after split handling: ${excelRows.length}`)

      // 创建工作簿和工作表
      const workbook = XLSX.utils.book_new()

      // 创建工作表
      const worksheet = XLSX.utils.json_to_sheet(excelRows)

      // 设置列宽
      const columnWidths = EXCEL_COLUMNS.map(col => ({ wch: col.width }))
      worksheet['!cols'] = columnWidths

      // 添加工作表到工作簿
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Deep Search Report')

      // 导出为ArrayBuffer
      const excelBuffer = XLSX.write(workbook, {
        bookType: 'xlsx',
        type: 'array',
      })

      console.log(
        `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Excel generated, size: ${(excelBuffer.length / 1024).toFixed(2)}KB`
      )

      return excelBuffer
    } catch (e) {
      console.error(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Error generating Excel:`, e)
      throw e
    }
  }

  /**
   * 生成压缩包（包含Excel、截图和日志）
   */
  async generateZipPackage(
    excelBuffer: ArrayBuffer,
    screenshots: Map<string, Blob>,
    logs: string[] = []
  ): Promise<Blob> {
    try {
      console.log(
        `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Generating ZIP package with ${screenshots.size} screenshots and ${logs.length} log entries`
      )

      const zip = new JSZip()

      // 添加Excel文件
      zip.file(FILE_PATHS.EXCEL_FILENAME, excelBuffer)

      // 添加日志文件
      if (logs.length > 0) {
        const now = new Date()
        const logFilename = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}-${String(now.getSeconds()).padStart(2, '0')}.log`
        zip.file(logFilename, logs.join('\n'))
      }

      // 添加截图文件夹和所有截图
      if (screenshots.size > 0) {
        const screenshotsFolder = zip.folder(FILE_PATHS.SCREENSHOTS_DIR)
        if (screenshotsFolder) {
          const entries = Array.from(screenshots.entries())
          for (const [pageId, blob] of entries) {
            const filename = `${FILE_PATHS.SCREENSHOT_PREFIX}${pageId}${FILE_PATHS.SCREENSHOT_EXT}`
            screenshotsFolder.file(filename, blob)
          }
        }
      }

      // 生成压缩包
      const zipBlob = await zip.generateAsync({ type: 'blob' })

      console.log(
        `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} ZIP package generated, size: ${(zipBlob.size / 1024 / 1024).toFixed(2)}MB`
      )

      return zipBlob
    } catch (e) {
      console.error(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Error generating ZIP:`, e)
      throw e
    }
  }

  /**
   * 触发浏览器下载（使用 chrome.downloads API，适用于 service worker 上下文）
   */
  async downloadZip(zipBlob: Blob, filename: string = FILE_PATHS.ZIP_FILENAME): Promise<string> {
    try {
      const url = URL.createObjectURL(zipBlob)

      // 在 extension 环境中使用 chrome.downloads API
      if (typeof chrome !== 'undefined' && chrome.downloads?.download) {
        await chrome.downloads.download({
          url: url,
          filename,
          saveAs: true,
        })
      } else {
        // 回退到 DOM 方式（用于非 extension 环境测试）
        const link = document.createElement('a')
        link.href = url
        link.download = filename
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
      }

      console.log(
        `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Download triggered: ${filename}`
      )
      return url
    } catch (e) {
      console.error(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Error triggering download:`, e)
      throw e
    }
  }

  /**
   * 生成下载链接（Blob URL）
   */
  generateDownloadLink(zipBlob: Blob): string {
    const url = URL.createObjectURL(zipBlob)
    console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Download link generated`)
    return url
  }

  /**
   * 撤销下载链接
   */
  revokeDownloadLink(url: string): void {
    URL.revokeObjectURL(url)
    console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Download link revoked`)
  }

  /**
   * 一键生成和下载
   */
  async exportAndDownload(
    records: PageRecord[],
    screenshots: Map<string, Blob>,
    filename?: string
  ): Promise<string> {
    try {
      // 1. 生成Excel
      const excelBuffer = this.generateExcel(records)

      // 2. 生成ZIP
      const zipBlob = await this.generateZipPackage(excelBuffer, screenshots)

      // 3. 触发下载
      this.downloadZip(zipBlob, filename)

      // 4. 返回下载链接（备选方案）
      const downloadUrl = this.generateDownloadLink(zipBlob)
      return downloadUrl
    } catch (e) {
      console.error(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Error in exportAndDownload:`, e)
      throw e
    }
  }

  /**
   * 生成导出报告摘要
   */
  generateSummary(records: PageRecord[]): string {
    const stats = {
      totalPages: records.length,
      successPages: records.filter(r => r.safetyCheckResult === '全部通过').length,
      failedPages: records.filter(r => r.safetyCheckResult !== '全部通过').length,
      totalRequests: records.reduce((sum, r) => sum + r.requests.length, 0),
      totalResponses: records.reduce((sum, r) => sum + r.responses.length, 0),
    }

    return `
深度搜索网页知识库导出报告
============================
生成时间: ${new Date().toLocaleString()}
总页面数: ${stats.totalPages}
通过安全检查: ${stats.successPages}
未通过安全检查: ${stats.failedPages}
总请求数: ${stats.totalRequests}
总响应数: ${stats.totalResponses}
============================
    `.trim()
  }
}

export default ExportManager
