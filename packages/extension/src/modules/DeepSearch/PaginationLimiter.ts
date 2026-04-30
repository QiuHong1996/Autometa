/**
 * 分页限制模块 - 在测试模式下限制页面数
 */

export class PaginationLimiter {
  private isTestMode: boolean = true
  private maxPages: number = 10
  private currentPageCount: number = 0

  constructor(testMode: boolean = true, maxPages: number = 10) {
    this.isTestMode = testMode
    this.maxPages = maxPages
  }

  /**
   * 检查是否可以继续添加更多页面
   */
  canAddMorePages(): boolean {
    if (!this.isTestMode) {
      // 正式模式无限制
      return true
    }
    // 测试模式：检查是否超过限制
    return this.currentPageCount < this.maxPages
  }

  /**
   * 增加页面计数
   */
  incrementPageCount(): void {
    this.currentPageCount++
  }

  /**
   * 获取当前页面计数
   */
  getPageCount(): number {
    return this.currentPageCount
  }

  /**
   * 获取剩余页面数（测试模式）
   */
  getRemainingPages(): number {
    if (!this.isTestMode) {
      return Infinity
    }
    return Math.max(0, this.maxPages - this.currentPageCount)
  }

  /**
   * 获取页面计数百分比（测试模式）
   */
  getPagePercentage(): number {
    if (!this.isTestMode) {
      return 0
    }
    return (this.currentPageCount / this.maxPages) * 100
  }

  /**
   * 设置测试模式
   */
  setTestMode(enabled: boolean): void {
    this.isTestMode = enabled
  }

  /**
   * 获取测试模式状态
   */
  isInTestMode(): boolean {
    return this.isTestMode
  }

  /**
   * 设置最大页面数
   */
  setMaxPages(max: number): void {
    this.maxPages = max
  }

  /**
   * 重置计数
   */
  reset(): void {
    this.currentPageCount = 0
  }

  /**
   * 获取限制信息
   */
  getLimitInfo(): {
    isTestMode: boolean
    maxPages: number
    currentCount: number
    canAdd: boolean
    remaining: number
  } {
    return {
      isTestMode: this.isTestMode,
      maxPages: this.maxPages,
      currentCount: this.currentPageCount,
      canAdd: this.canAddMorePages(),
      remaining: this.getRemainingPages(),
    }
  }
}

export default PaginationLimiter
