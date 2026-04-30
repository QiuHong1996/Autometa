/**
 * URL管理模块 - 负责URL标准化和去重
 */

import { TRACKING_PARAMS } from './constants'

export class URLManager {
  private visitedURLs: Set<string> = new Set()
  private urlNormalizationCache: Map<string, string> = new Map()

  /**
   * 标准化URL
   * 移除片段、追踪参数、排序查询参数等
   */
  normalizeURL(url: string): string {
    // 检查缓存
    if (this.urlNormalizationCache.has(url)) {
      return this.urlNormalizationCache.get(url)!
    }

    try {
      const urlObj = new URL(url)

      // 注意：不移除 URL 片段（hash），因为 SPA 站点使用 hash 路由
      // 如 beian.mps.gov.cn/#/query/webSearch 和 #/appSearch 是不同页面

      // 1. 排序查询参数，保证相同参数的不同顺序被识别为同一URL
      const params = new URLSearchParams(urlObj.search)
      const entries = Array.from(params.entries())
      const sortedParams = new URLSearchParams(
        entries.sort(([keyA], [keyB]) => keyA.localeCompare(keyB))
      )

      // 2. 移除追踪参数
      TRACKING_PARAMS.forEach(param => {
        // 处理精确匹配的参数
        sortedParams.delete(param)

        // 处理前缀匹配的参数（如 ga_xxxxxxx）
        const keys = Array.from(sortedParams.keys())
        for (const key of keys) {
          if (key.startsWith(param)) {
            sortedParams.delete(key)
          }
        }
      })

      // 3. 重新构建URL
      urlObj.search = sortedParams.toString()

      // 4. 标准化协议（http -> https）
      if (urlObj.protocol === 'http:') {
        urlObj.protocol = 'https:'
      }

      // 5. 移除末尾斜杠（除非是根路径）
      let normalized = urlObj.toString()
      if (normalized.endsWith('/') && urlObj.pathname !== '/') {
        normalized = normalized.slice(0, -1)
      }

      // 缓存结果
      this.urlNormalizationCache.set(url, normalized)
      return normalized
    } catch (e) {
      console.warn('[URLManager] Failed to normalize URL:', url, e)
      // 如果URL无效，返回原始URL
      return url
    }
  }

  /**
   * 检查URL是否已被访问过（本地检查）
   */
  isVisited(url: string): boolean {
    const normalized = this.normalizeURL(url)
    return this.visitedURLs.has(normalized)
  }

  /**
   * 标记URL为已访问（仅本地）
   */
  markAsVisited(url: string): void {
    const normalized = this.normalizeURL(url)
    this.visitedURLs.add(normalized)
  }

  /**
   * 清除访问记录
   */
  clearVisitedURLs(): void {
    this.visitedURLs.clear()
  }

  /**
   * 获取访问统计
   */
  getVisitStats(): {
    totalVisited: number
    uniqueVisited: number
  } {
    return {
      totalVisited: this.visitedURLs.size,
      uniqueVisited: this.visitedURLs.size,
    }
  }

  /**
   * 获取所有已访问的URL
   */
  getVisitedURLs(): string[] {
    return Array.from(this.visitedURLs)
  }

  /**
   * 比较两个URL是否相同（标准化后）
   */
  isSameURL(url1: string, url2: string): boolean {
    return this.normalizeURL(url1) === this.normalizeURL(url2)
  }

  /**
   * 重置管理器
   */
  reset(): void {
    this.visitedURLs.clear()
    this.urlNormalizationCache.clear()
  }
}

export default URLManager
