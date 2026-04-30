/**
 * URL 拦截器 - 防止深度搜索遍历到其他网站
 */

/**
 * 拦截规则
 */
export interface InterceptRule {
  /** 要拦截的 URL（精确匹配） */
  url: string
  /** 网址信息描述 */
  description?: string
  /** 备注 */
  remark?: string
}

/**
 * Excel 文件解析后的拦截规则（从 xlsx 库导入的数据格式）
 */
interface InterceptRow {
  'URL': string
  '网址信息': string
  '备注': string
}

export class URLInterceptor {
  private rules: InterceptRule[] = []
  private enabled: boolean = false

  /**
   * 从 Excel 文件数据加载拦截规则
   * @param rows xlsx 解析后的行数据数组
   */
  loadFromExcelRows(rows: Record<string, any>[]): void {
    this.rules = []
    for (const row of rows) {
      const url = row['URL'] || row['url']
      if (url && typeof url === 'string' && url.trim()) {
        this.rules.push({
          url: url.trim(),
          description: row['网址信息'] || row['description'] || '',
          remark: row['备注'] || row['remark'] || '',
        })
      }
    }
    this.enabled = true
    console.log(`[URLInterceptor] Loaded ${this.rules.length} intercept rules`)
  }

  /**
   * 直接设置拦截规则
   */
  setRules(rules: InterceptRule[]): void {
    this.rules = rules
    this.enabled = rules.length > 0
  }

  /**
   * 检查 URL 是否被拦截
   */
  isIntercepted(url: string): boolean {
    if (!this.enabled) return false

    const normalizedURL = this.normalizeForComparison(url)
    return this.rules.some(rule => {
      const ruleURL = this.normalizeForComparison(rule.url)
      return normalizedURL === ruleURL || normalizedURL.startsWith(ruleURL + '/')
    })
  }

  /**
   * 获取拦截规则信息
   */
  getInterceptInfo(url: string): InterceptRule | null {
    if (!this.enabled) return null

    const normalizedURL = this.normalizeForComparison(url)
    return this.rules.find(rule => {
      const ruleURL = this.normalizeForComparison(rule.url)
      return normalizedURL === ruleURL || normalizedURL.startsWith(ruleURL + '/')
    }) || null
  }

  /**
   * 标准化 URL 用于比较（忽略协议和尾部斜杠）
   */
  private normalizeForComparison(url: string): string {
    try {
      const parsed = new URL(url)
      return (parsed.hostname + parsed.pathname).replace(/\/+$/, '')
    } catch {
      return url.replace(/\/+$/, '')
    }
  }

  /**
   * 获取规则数量
   */
  getRuleCount(): number {
    return this.rules.length
  }

  /**
   * 是否已启用
   */
  isEnabled(): boolean {
    return this.enabled
  }

  /**
   * 重置
   */
  reset(): void {
    this.rules = []
    this.enabled = false
  }
}
