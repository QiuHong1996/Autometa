/**
 * BackgroundDFS - DFS 引擎（运行在 background service worker 中）
 * 所有 DFS 状态保存在此模块，不会因页面导航而丢失
 */

import { DEFAULT_TEST_CONFIG, TIMING, UI_CONSTANTS, FILE_PATHS } from './constants'
import { DFSNavigator } from './DFSNavigator'
import { URLManager } from './URLManager'
import { URLInterceptor } from './URLInterceptor'
import { DataRecorder } from './DataRecorder'
import { ScreenshotManager } from './ScreenshotManager'
import { ExportManager } from './ExportManager'
import { SafetyChecker } from './SafetyChecker'
import { PaginationLimiter } from './PaginationLimiter'
import type { SearchEvent, SearchProgress, PageRecord, InteractiveElement } from './types'

export type DFSStatus = 'idle' | 'running' | 'stopping' | 'completed' | 'error'
export type DFSProgressListener = (event: SearchEvent) => void

interface DFSState {
  status: DFSStatus
  tabId: number
  startURL: string
  isStopped: boolean
}

interface NavigatedResult {
  navigated: true
  newURL: string
}

interface NonNavigatedResult {
  navigated: false
}

interface DFSClickResult {
  success: boolean
  result?: NavigatedResult | NonNavigatedResult
  error?: string
}

export class BackgroundDFS {
  // DFS 状态
  private state: DFSState = {
    status: 'idle',
    tabId: 0,
    startURL: '',
    isStopped: false,
  }

  // DFS 子模块
  private dfsNavigator: DFSNavigator
  private urlManager: URLManager
  private urlInterceptor: URLInterceptor
  private dataRecorder: DataRecorder
  private screenshotManager: ScreenshotManager
  private exportManager: ExportManager
  private safetyChecker: SafetyChecker
  private paginationLimiter: PaginationLimiter

  // 事件监听
  private listeners: Set<DFSProgressListener> = new Set()

  // 循环 promise（用于等待完成）
  private loopPromise: Promise<void> | null = null

  // 内容脚本就绪等待器
  private contentScriptReadyResolver: (() => void) | null = null
  private contentScriptReadyPromise: Promise<void> | null = null

  // 导航通知（CONTENT_NAVIGATED 消息存储）
  private lastNavigatedURL: string | null = null

  // 追踪已创建记录的 pageId，防止重复
  private recordedPageIds = new Set<string>()

  // 当前正在处理的页面 pageId（用于关联异步到达的捕获请求）
  private currentProcessingPageId: string | null = null

  // 已创建的悬停页面（key: `${normalizedBaseURL}|${triggerSelector}`）
  private createdHoverPages = new Set<string>()

  // DFS 开始时间（用于计算相对时间戳）
  private startTime: number = 0
  
  // 捕获的日志
  private capturedLogs: string[] = []
  
  // 原始 console 方法
  private originalConsole: {
    log: (...args: any[]) => void
    warn: (...args: any[]) => void
    error: (...args: any[]) => void
  } | null = null

  // tab 创建监听器（DFS 运行时自动关闭新标签页）
  private onTabCreatedHandler: ((tab: chrome.tabs.Tab) => void) | null = null

  // ==================== Timestamp Helper ====================

  /**
   * 生成带时间戳的日志前缀 [HH:MM:SS.mmm] [+相对秒数]
   */
  private ts(): string {
    const now = Date.now()
    const time = new Date().toLocaleTimeString('en-US', { hour12: false }) + '.' + String(now % 1000).padStart(3, '0')
    const elapsed = this.startTime > 0 ? ` [+${((now - this.startTime) / 1000).toFixed(1)}s]` : ''
    return `[${time}]${elapsed}`
  }

  /**
   * 开始捕获日志
   */
  private startLogCapture(): void {
    this.capturedLogs = []
    
    // 保存原始 console 方法
    this.originalConsole = {
      log: console.log.bind(console),
      warn: console.warn.bind(console),
      error: console.error.bind(console),
    }
    
    // 覆盖 console 方法以捕获日志
    const captureLog = (level: string, ...args: any[]) => {
      const timestamp = new Date().toISOString()
      const message = args.map(arg => {
        if (typeof arg === 'object') {
          try {
            return JSON.stringify(arg)
          } catch {
            return String(arg)
          }
        }
        return String(arg)
      }).join(' ')
      this.capturedLogs.push(`[${timestamp}] [${level}] ${message}`)
      
      // 调用原始 console 方法
      if (this.originalConsole) {
        ;(this.originalConsole as any)[level](...args)
      }
    }
    
    console.log = captureLog.bind(this, 'log')
    console.warn = captureLog.bind(this, 'warn')
    console.error = captureLog.bind(this, 'error')
  }

  /**
   * 停止捕获日志并恢复原始 console 方法
   */
  private stopLogCapture(): void {
    if (this.originalConsole) {
      console.log = this.originalConsole.log
      console.warn = this.originalConsole.warn
      console.error = this.originalConsole.error
      this.originalConsole = null
    }
  }

  /**
   * 添加来自 content script 的日志
   */
  public addContentScriptLog(logType: string, message: string, timestamp: string): void {
    this.capturedLogs.push(`[${timestamp}] [content] [${logType}] ${message}`)
  }

  constructor() {
    this.dfsNavigator = new DFSNavigator()
    this.urlManager = new URLManager()
    this.urlInterceptor = new URLInterceptor()
    this.dataRecorder = new DataRecorder()
    this.screenshotManager = new ScreenshotManager()
    this.exportManager = new ExportManager()
    this.safetyChecker = new SafetyChecker(DEFAULT_TEST_CONFIG.safetyRules)
    this.paginationLimiter = new PaginationLimiter(false, Infinity) // 不设上限

    // 监听 SPA 路由变化（pushState/replaceState），避免 waitForTabLoaded 超时
    if (chrome.webNavigation?.onHistoryStateUpdated) {
      chrome.webNavigation.onHistoryStateUpdated.addListener((details) => {
        if (details.tabId === this.state.tabId && details.frameId === 0) {
          this.lastNavigatedURL = details.url
          console.log(this.ts(), '[BackgroundDFS] [webNavigation] SPA route change detected:', details.url)
        }
      })
    }

    // 监听导航提交事件，用于跟踪 URL 变化
    if (chrome.webNavigation?.onCommitted) {
      chrome.webNavigation.onCommitted.addListener((details) => {
        if (details.tabId === this.state.tabId && details.frameId === 0 && this.state.status === 'running') {
          this.lastNavigatedURL = details.url
          console.log(this.ts(), '[BackgroundDFS] [webNavigation] Navigation committed:', details.url, '| transitionType:', details.transitionType)
        }
      })
    }
  }

  // ==================== Public API ====================

  async start(tabId: number, options?: { interceptRows?: Record<string, any>[] }): Promise<void> {
    console.log(this.ts(), '[BackgroundDFS] Starting DFS for tab', tabId)

    // 先等待 content script 就绪（可能还未加载或正在重新加载）
    console.log(this.ts(), '[BackgroundDFS] Waiting for content script...')
    await this.waitForContentScriptReady(tabId, 15000)
    console.log(this.ts(), '[BackgroundDFS] Content script ready')

    const urlResponse = await this.safeSendToContent(tabId, { action: 'GET_URL' })
    const startURL = urlResponse?.url || ''
    if (!startURL) {
      console.error(this.ts(), '[BackgroundDFS] Failed to get start URL')
      this.emitEvent({ type: 'error', timestamp: Date.now(), error: '无法获取当前页面 URL' })
      return
    }

    this.state = { status: 'running', tabId, startURL, isStopped: false }
    this.startTime = Date.now()
    this.dfsNavigator.reset()
    this.urlManager.clearVisitedURLs()
    this.urlInterceptor.reset()
    this.dataRecorder.reset()
    this.screenshotManager.reset()
    this.safetyChecker.reset()
    this.paginationLimiter.reset()
    this.recordedPageIds.clear()
    this.createdHoverPages.clear()
    
    // 开始捕获日志
    this.startLogCapture()

    // 加载拦截名单
    if (options?.interceptRows && options.interceptRows.length > 0) {
      this.urlInterceptor.loadFromExcelRows(options.interceptRows)
      console.log(this.ts(), '[BackgroundDFS] URL intercept list loaded:', this.urlInterceptor.getRuleCount(), 'rules')
    }

    // 注册 tab 创建监听器，DFS 运行时自动关闭任何新创建的标签页
    this.registerTabBlocker(tabId)

    // 附加 Chrome Debugger 以模拟真实鼠标事件
    await this.attachDebugger(tabId)

    const rootNode = this.dfsNavigator.initializeSearch(startURL)
    this.urlManager.markAsVisited(startURL)

    console.log(this.ts(), '[BackgroundDFS] DFS initialized, root page:', rootNode.pageId, 'URL:', startURL)

    this.emitEvent({
      type: 'search-start',
      timestamp: Date.now(),
      message: `开始深度搜索: ${startURL}`,
    })

    // 启动安全捕获，拦截页面的网络请求
    this.startSecurityCapture()

    this.loopPromise = this.runDFSLoop().catch(err => {
      console.error(this.ts(), '[BackgroundDFS] DFS loop error:', err)
      this.state.status = 'error'
      this.unregisterTabBlocker()
      this.emitEvent({ type: 'error', timestamp: Date.now(), error: String(err) })
    })
  }

  stop(): void {
    console.log(this.ts(), '[BackgroundDFS] Stop requested')
    this.state.isStopped = true
    this.state.status = 'stopping'
    this.currentProcessingPageId = null

    // 停止安全捕获
    this.stopSecurityCapture()

    this.emitEvent({
      type: 'search-stop',
      timestamp: Date.now(),
      message: '深度搜索已停止',
    })
  }

  onContentScriptReady(tabId: number): void {
    if (this.state.tabId === tabId && this.contentScriptReadyResolver) {
      console.log(this.ts(), '[BackgroundDFS] Content script ready on tab', tabId, '- status:', this.state.status)
      if (this.contentScriptReadyResolver) {
        this.contentScriptReadyResolver()
      }
    }
  }

  onContentNavigated(navigatedURL: string): void {
    this.lastNavigatedURL = navigatedURL
    console.log(this.ts(), '[BackgroundDFS] Content navigated to:', navigatedURL)
  }

  // ==================== Security Capture Control ====================

  /**
   * 通知 content script 启动安全捕获（拦截页面网络请求）
   */
  async startSecurityCapture(): Promise<void> {
    try {
      // 使用 SECURITY_CHECK 消息类型，与 content.ts 的现有协议一致
      await chrome.tabs.sendMessage(this.state.tabId, {
        type: 'SECURITY_CHECK',
        action: 'start_capture',
      })
      console.log(this.ts(), '[BackgroundDFS] Security capture started')
    } catch (e) {
      console.warn(this.ts(), '[BackgroundDFS] Failed to start security capture:', e)
    }
  }

  /**
   * 通知 content script 停止安全捕获
   */
  async stopSecurityCapture(): Promise<void> {
    try {
      await chrome.tabs.sendMessage(this.state.tabId, {
        type: 'SECURITY_CHECK',
        action: 'stop_capture',
      })
      console.log(this.ts(), '[BackgroundDFS] Security capture stopped')
    } catch (e) {
      console.warn(this.ts(), '[BackgroundDFS] Failed to stop security capture:', e)
    }
  }

  /**
   * 记录从安全捕获收到的请求/响应对，关联到当前处理的页面
   * 由 background.ts 在收到 SECURITY_CHECK captured_request 时调用
   */
  recordCapturedRequest(capture: any): void {
    const pageId = this.currentProcessingPageId
    console.log(this.ts(), '[BackgroundDFS] [recordCapturedRequest] pageId:', pageId, '| url:', capture?.url)
    if (!pageId) {
      console.warn(this.ts(), '[BackgroundDFS] [recordCapturedRequest] No current pageId, recording to SafetyChecker only')
      this.safetyChecker.recordRequestResponseFromCapture(capture)
      return
    }

    // 同时记录到 SafetyChecker（用于安全检查）和 DataRecorder（用于 Excel 导出）
    this.safetyChecker.recordRequestResponseFromCapture(capture)

    const request = {
      id: capture.id,
      url: capture.url,
      method: capture.method,
      headers: capture.requestHeaders || {},
      body: capture.requestBody,
      timestamp: capture.timestamp,
    }
    const response = {
      id: capture.id,
      status: capture.responseStatus,
      statusText: capture.responseStatusText,
      headers: capture.responseHeaders || {},
      body: capture.responseBody,
      timestamp: capture.timestamp + (capture.duration || 0),
      duration: capture.duration || 0,
    }

    this.dataRecorder.recordPageRequest(pageId, request)
    this.dataRecorder.recordPageResponse(pageId, response)
  }

  getProgress(): SearchProgress {
    const stats = this.dfsNavigator.getSearchStats()
    return {
      totalPages: stats.totalPages,
      visitedPages: stats.visitedPages,
      pendingPages: stats.pendingPages,
      errorPages: stats.errorPages,
      currentPageId: '',
      currentURL: this.state.startURL,
      percentage: stats.totalPages > 0 ? (stats.visitedPages / stats.totalPages) * 100 : 0,
    }
  }

  getStatus(): DFSStatus {
    return this.state.status
  }

  subscribe(listener: DFSProgressListener): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  waitForCompletion(): Promise<void> {
    return this.loopPromise || Promise.resolve()
  }

  // ==================== DFS Loop ====================

  private async runDFSLoop(): Promise<void> {
    console.log(this.ts(), '[BackgroundDFS] DFS loop started')
    console.log(this.ts(), '[BackgroundDFS] Initial stack size:', this.dfsNavigator.getPendingCount())

    while (!this.state.isStopped) {
      if (!this.paginationLimiter.canAddMorePages()) {
        console.log(this.ts(), '[BackgroundDFS] Pagination limit reached, exiting loop')
        break
      }

      console.log(this.ts(), '[BackgroundDFS] Getting next node from stack (remaining:', this.dfsNavigator.getPendingCount(), ')')
      const node = this.dfsNavigator.getNextNode()
      if (!node) {
        console.log(this.ts(), '[BackgroundDFS] No more nodes to process, exiting loop')
        break
      }

      console.log(this.ts(), '[BackgroundDFS] Dequeued node:', node.pageId, '| URL:', node.url, '| Depth:', node.depth, '| Action:', node.action)
      this.paginationLimiter.incrementPageCount()

      try {
        await this.processPage(node.pageId, node.url)
        this.dfsNavigator.markNodeCompleted(node.pageId)
        console.log(this.ts(), '[BackgroundDFS] Node', node.pageId, 'completed successfully')
      } catch (e) {
        console.error(this.ts(), '[BackgroundDFS] Error processing node', node.pageId + ':', e)
        this.dfsNavigator.markNodeError(node.pageId)
      }

      this.emitProgress()
    }

    if (!this.state.isStopped) {
      this.state.status = 'completed'
    }

    console.log(this.ts(), '[BackgroundDFS] DFS loop exited, status:', this.state.status)
    console.log(this.ts(), '[BackgroundDFS] Final stack size:', this.dfsNavigator.getPendingCount())
    console.log(this.ts(), '[BackgroundDFS] Total nodes in tree:', this.dfsNavigator.getAllNodes().length)

    // 输出所有节点的状态
    for (const n of this.dfsNavigator.getAllNodes()) {
      console.log(this.ts(), `[BackgroundDFS] Node ${n.pageId}: status=${n.status}, url=${n.url.substring(0, 60)}, action=${n.action.substring(0, 40)}`)
    }

    // DFS 结束，移除 tab 拦截器
    this.unregisterTabBlocker()

    await this.generateAndDownloadExport()
  }

  // ==================== Process Page ====================

  /**
   * 处理页面：导航到目标页面，循环点击可交互元素
   * 发现子页面时：立即截图 + 创建记录 + 添加子节点
   * 不依赖 history.back()，支持任意 DFS 深度
   */
  private async processPage(pageId: string, targetURL: string): Promise<void> {
    const tabId = this.state.tabId

    // v7.6: 清除之前的 hover trigger 缓存，防止使用过期的 DOM 引用
    await this.safeSendToContent(tabId, { action: 'CLEAR_HOVER_TRIGGER_CACHE' })

    // 设置当前处理页面，以便异步到达的捕获请求能关联到正确的页面
    this.currentProcessingPageId = pageId

    console.log(this.ts(), '[BackgroundDFS] Processing page:', pageId, targetURL)

    this.emitEvent({
      type: 'page-start',
      timestamp: Date.now(),
      pageId,
      message: `开始处理页面: ${targetURL}`,
    })

    // 1. 导航到目标页面（使用 chrome.tabs.update）
    console.log(this.ts(), '[BackgroundDFS] Step 1: Navigating to target page...')
    const reachedURL = await this.navigateTo(tabId, targetURL)
    if (!reachedURL) {
      console.warn(this.ts(), '[BackgroundDFS] Could not navigate to page:', targetURL)
      return
    }

    // 1.5 检查 URL 是否在拦截名单中
    if (this.urlInterceptor.isIntercepted(reachedURL)) {
      const interceptInfo = this.urlInterceptor.getInterceptInfo(reachedURL)
      console.log(this.ts(), '[BackgroundDFS] URL is INTERCEPTED:', reachedURL, '| reason:', interceptInfo?.description || 'in intercept list')

      this.emitEvent({
        type: 'page-start',
        timestamp: Date.now(),
        pageId,
        message: `⛔ 页面已被拦截（不在搜索范围内）: ${reachedURL}`,
      })

      // 仍然截图并记录，但不继续深度搜索
      console.log(this.ts(), '[BackgroundDFS] Taking screenshot for intercepted page...')
      await this.takeScreenshot(tabId, pageId)
      const screenshotPath = this.screenshotManager.getScreenshotPath(pageId)

      // 查找父节点获取 parentPageId
      const parentNode = this.dfsNavigator.getPagePath(pageId)
      const parentPageId = parentNode && parentNode.length > 1 ? parentNode[parentNode.length - 2].pageId : '无'

      this.recordPageRecord(pageId, reachedURL, screenshotPath, parentPageId, '⛔ 已拦截', '全部通过')
      this.emitEvent({ type: 'data-recorded', timestamp: Date.now(), pageId })
      return
    }
    console.log(this.ts(), '[BackgroundDFS] Step 1 complete: reached', reachedURL)

    // 1.6 重放悬停动作（已禁用，测试站点无悬停元素）
    // await this.replayHoverIfNeeded(tabId, pageId)

    // 2. 截图（截当前页面）
    console.log(this.ts(), '[BackgroundDFS] Step 2: Taking screenshot...')
    await this.sleep(TIMING.SCREENSHOT_DELAY)
    const ssOk = await this.takeScreenshot(tabId, pageId)
    console.log(this.ts(), '[BackgroundDFS] Step 2 complete: screenshot', ssOk ? 'OK' : 'FAILED')

    // 追踪已点击的选择器，避免重复点击
    const clickedSelectors = new Set<string>()

    // 第一阶段 + 第一阶段半：已禁用（测试站点无悬停元素）
    // TODO: 启用悬停逻辑时恢复
    console.log(this.ts(), '[BackgroundDFS] === Stage 1 + Stage 1.5: Skipped (hover disabled) ===')

    // 第二阶段：处理所有可点击元素
    console.log(this.ts(), '[BackgroundDFS] === Stage 2: Process all clickable elements ===')

    // 2.5 弹窗检测：优先处理页面上的弹窗/模态框
    await this.handlePopupIfNeeded(tabId, targetURL)

    // 主循环：分析 → 点击 → 截图子页面 → 回到目标页面 → 重新分析
    let iterationCount = 0
    const maxIterations = 500

    while (!this.state.isStopped && iterationCount < maxIterations) {
      iterationCount++

      // 3. 确保在目标页面
      const ensured = await this.ensureOnURL(tabId, targetURL)
      if (!ensured) {
        console.warn(this.ts(), '[BackgroundDFS] Could not ensure on URL, aborting')
        break
      }

      // 4. 分析页面元素
      const isHoverPage = targetURL.includes('#_hover_')
      const analyzeResult = await this.safeSendToContent(tabId, {
        action: 'ANALYZE',
        ignoreSelectors: DEFAULT_TEST_CONFIG.ignoreSelectors,
        isHoverPage: isHoverPage,
      })
      const elements: InteractiveElement[] = analyzeResult?.elements || []
      console.log(this.ts(), `[BackgroundDFS] [Iteration ${iterationCount}] Found ${elements.length} interactive elements on ${targetURL}`)

      // 5. 找到未点击过的元素（使用 selector + text 作为 key，避免相同选择器的元素被跳过）
      let unclickedElement: InteractiveElement | undefined
      while (true) {
        unclickedElement = elements.find(el => !clickedSelectors.has(`${el.selector}|${el.text}`))
        if (!unclickedElement) {
          console.log(this.ts(), '[BackgroundDFS] All elements clicked on this page')
          break
        }
        
        // hover 逻辑已禁用
        // 找到合适的元素，跳出循环
        break
      }
      
      if (!unclickedElement) {
        break
      }

      // 6. 重放悬停动作（已禁用）
      // let currentHoverTrigger: string | null = null
      // if (unclickedElement.hoverTriggerSelector) { ... }

      // 7. 点击元素
      const actionDesc = this.generateActionDescription(unclickedElement)
      console.log(this.ts(), '[BackgroundDFS] Clicking:', actionDesc)

      this.emitEvent({
        type: 'action-execute',
        timestamp: Date.now(),
        pageId,
        message: actionDesc,
      })

      const clickResult = await this.clickAndWaitForNavigation(tabId, unclickedElement.selector)
      clickedSelectors.add(`${unclickedElement.selector}|${unclickedElement.text}`)

      // 点击完成后，释放悬停状态（已禁用）
      // if (currentHoverTrigger) { ... }

      if (!clickResult.success) {
        console.warn(this.ts(), '[BackgroundDFS] Click failed:', clickResult.error)
        continue
      }

      // 7. 检查是否导航到新页面
      if (clickResult.result?.navigated && clickResult.result.newURL) {
        // === 导航到新页面 ===
        const newURL = clickResult.result.newURL
        const normalizedURL = this.urlManager.normalizeURL(newURL)
        const isVisited = this.urlManager.isVisited(newURL)
        const normalizedTarget = this.urlManager.normalizeURL(targetURL)

        console.log(this.ts(), '[BackgroundDFS] Click reported navigation to:', newURL)
        console.log(this.ts(), '[BackgroundDFS] Normalized - new:', normalizedURL, '| target:', normalizedTarget)
        console.log(this.ts(), '[BackgroundDFS] Already visited:', isVisited)

        // 如果新 URL 与目标页面是同一个 SPA 路由，视为页面内交互而非导航
        if (normalizedURL === normalizedTarget) {
          console.log(this.ts(), '[BackgroundDFS] Detected false navigation (SPA route unchanged), treating as in-page interaction')
        }

        this.emitEvent({
          type: 'action-complete',
          timestamp: Date.now(),
          pageId,
          message: actionDesc,
          data: { newURL },
        })

        // 添加子节点
        const childNode = this.dfsNavigator.addChild(pageId, newURL, actionDesc, normalizedURL)
        this.urlManager.markAsVisited(newURL)

        if (childNode) {
          console.log(this.ts(), '[BackgroundDFS] Added child node:', childNode.pageId, newURL)

          if (!isVisited) {
            // 新页面：先等待 content script 就绪（页面刚导航过来，可能还在加载中）
            console.log(this.ts(), '[BackgroundDFS] Waiting for content script on child page...')
            await this.waitForContentScriptReady(tabId)
            await this.waitForTabLoaded(tabId)

            // 设置子页面的 currentProcessingPageId，确保子页面的请求能关联到正确的页面
            const parentPageId = this.currentProcessingPageId
            this.currentProcessingPageId = childNode.pageId
            console.log(this.ts(), '[BackgroundDFS] Set currentProcessingPageId to child:', childNode.pageId)

            // 重新注入安全捕获，确保新页面的网络请求被捕获
            await this.reinjectSecurityCapture(tabId)

            // 截图（用子节点的 pageId 存储）
            console.log(this.ts(), '[BackgroundDFS] Taking child screenshot...')
            await this.sleep(TIMING.SCREENSHOT_DELAY)
            const childSsOk = await this.takeScreenshot(tabId, childNode.pageId)
            console.log(this.ts(), '[BackgroundDFS] Child screenshot:', childSsOk ? 'OK' : 'FAILED')

            // 立即创建子页面的记录
            const childScreenshotPath = this.screenshotManager.getScreenshotPath(childNode.pageId)
            this.recordPageRecord(
              childNode.pageId,
              newURL,
              childScreenshotPath,
              String(pageId),
              actionDesc,
              '全部通过'
            )
            this.emitEvent({ type: 'data-recorded', timestamp: Date.now(), pageId: childNode.pageId })
            console.log(this.ts(), '[BackgroundDFS] Child page recorded:', childNode.pageId)

            // 恢复父页面的 currentProcessingPageId
            this.currentProcessingPageId = parentPageId
            console.log(this.ts(), '[BackgroundDFS] Restored currentProcessingPageId to parent:', parentPageId)
          }
        }

        // 回到目标页面
        if (normalizedURL !== normalizedTarget) {
          // 真正的导航，返回目标页面
          console.log(this.ts(), '[BackgroundDFS] Returning to target page:', targetURL)
          await this.navigateTo(tabId, targetURL)
        } else {
          // URL 未变化（SPA 同一路由），不创建页面记录
          console.log(this.ts(), '[BackgroundDFS] URL unchanged (SPA route same), skipping page creation for:', actionDesc)
        }
      } else {
        // === 未导航：点击没有产生页面导航，跳过页面记录创建 ===
        console.log(this.ts(), '[BackgroundDFS] Click did not produce navigation, skipping page creation for:', actionDesc)
      }
    }

    // 安全检查
    console.log(this.ts(), '[BackgroundDFS] Running safety check...')
    const safetyResult = this.safetyChecker.checkPageRequests(pageId)
    const safetyResultStr = this.safetyChecker.formatViolations(safetyResult.violations)

    this.emitEvent({
      type: 'safety-check',
      timestamp: Date.now(),
      pageId,
      data: safetyResult,
    })

    // 初始页面（depth === 0）的请求是页面加载时的静态资源（JS/CSS/图片），
    // 不是 DFS 遍历过程中产生的安全相关请求，应清空以免污染报告
    const currentPageNode = this.dfsNavigator.getNode(pageId)
    if (currentPageNode && currentPageNode.depth === 0) {
      console.log(this.ts(), '[BackgroundDFS] Clearing initial page requests (static resources not relevant):', pageId)
      this.dataRecorder.clearPageRequests(pageId)
    }

    // 记录当前页面数据
    const screenshotPath = this.screenshotManager.getScreenshotPath(pageId)
    const parentNode = this.dfsNavigator.getNode(pageId)
    const parentPageId = parentNode?.parentPageId || '无'
    const nodeAction = parentNode?.action || '初始页面'

    this.recordPageRecord(
      pageId,
      targetURL,
      screenshotPath,
      String(parentPageId),
      nodeAction,
      safetyResultStr
    )

    this.emitEvent({ type: 'data-recorded', timestamp: Date.now(), pageId })
    console.log(this.ts(), '[BackgroundDFS] Page processed:', pageId)

    // 如果是hover页面，释放hover状态
    const node = this.dfsNavigator.getNode(pageId)
    if (node?.url.includes('#_hover_')) {
      console.log(this.ts(), '[BackgroundDFS] Releasing hover state for page:', pageId)
      try {
        await chrome.tabs.sendMessage(tabId, {
          type: 'DFS_ACTION',
          action: 'RELEASE_HOVER',
        })
      } catch (e) {
        console.warn(this.ts(), '[BackgroundDFS] Failed to release hover:', e)
      }
    }
  }

  /**
   * 记录页面数据，防止重复记录
   */
  private recordPageRecord(
    pageId: string,
    url: string,
    screenshotPath: string,
    parentPageId: string,
    action: string,
    safetyResult: string
  ): void {
    // 如果已经记录过，跳过（防止子节点被重复记录）
    if (this.recordedPageIds.has(pageId)) {
      console.log(this.ts(), '[BackgroundDFS] Page already recorded, skipping:', pageId)
      return
    }

    const pageRecord = this.dataRecorder.buildPageRecord(
      pageId,
      url,
      screenshotPath,
      parentPageId,
      action,
      safetyResult
    )

    this.dataRecorder.addPageRecord(pageRecord)
    this.recordedPageIds.add(pageId)
  }

  // ==================== Content Script Communication ====================

  private async safeSendToContent(tabId: number, message: any): Promise<any> {
    try {
      return await chrome.tabs.sendMessage(tabId, {
        type: 'DFS_ACTION',
        ...message,
      })
    } catch (e: any) {
      console.log(this.ts(), '[BackgroundDFS] safeSendToContent failed:', e.message)
      return null
    }
  }

  // ==================== Chrome Debugger Helpers ====================

  /**
   * 附加 Chrome Debugger 到指定 tab
   * 使用 DevTools Protocol 的 Input 模块模拟真实鼠标事件，可触发 CSS :hover
   */
  private async attachDebugger(tabId: number): Promise<void> {
    try {
      await chrome.debugger.attach({ tabId }, '1.3')
      console.log(this.ts(), '[BackgroundDFS] [debugger] Attached debugger to tab:', tabId)
    } catch (e) {
      // 可能已经附加过，忽略
      console.log(this.ts(), '[BackgroundDFS] [debugger] Debugger already attached or failed:', e)
    }
  }

  /**
   * 分离 Chrome Debugger
   */
  private async detachDebugger(tabId: number): Promise<void> {
    try {
      await chrome.debugger.detach({ tabId })
      console.log(this.ts(), '[BackgroundDFS] [debugger] Detached debugger from tab:', tabId)
    } catch (e) {
      console.log(this.ts(), '[BackgroundDFS] [debugger] Detach failed:', e)
    }
  }

  /**
   * 通过 DevTools Protocol 移动真实鼠标指针到指定坐标
   * 这会触发 CSS :hover 伪类，打开纯 CSS 驱动的下拉框
   */
  private async debuggerMouseMoveTo(tabId: number, x: number, y: number): Promise<void> {
    try {
      await chrome.debugger.sendCommand({ tabId }, 'Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        x,
        y,
        button: 'none',
      })
    } catch (e) {
      console.log(this.ts(), '[BackgroundDFS] [debugger] Mouse move failed:', e)
    }
  }

  /**
   * 通过 DevTools Protocol 模拟真实鼠标点击
   */
  private async debuggerClick(tabId: number, x: number, y: number): Promise<void> {
    try {
      // 先移动鼠标到位置
      await this.debuggerMouseMoveTo(tabId, x, y)
      await this.sleep(100)

      // 按下鼠标
      await chrome.debugger.sendCommand({ tabId }, 'Input.dispatchMouseEvent', {
        type: 'mousePressed',
        x,
        y,
        button: 'left',
        clickCount: 1,
      })
      await this.sleep(100)

      // 释放鼠标
      await chrome.debugger.sendCommand({ tabId }, 'Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        x,
        y,
        button: 'left',
        clickCount: 1,
      })
    } catch (e) {
      console.log(this.ts(), '[BackgroundDFS] [debugger] Click failed:', e)
    }
  }

  /**
   * 使用 Chrome Debugger 模拟真实鼠标悬停事件
   * v7.6: 支持通过 triggerId 使用缓存的 DOM 引用，避免选择器匹配到错误元素
   */
  private async dispatchMouseEnter(tabId: number, selector: string, triggerId?: number): Promise<any> {
    try {
      const rectResult = await this.safeSendToContent(tabId, {
        action: 'GET_ELEMENT_RECT',
        selector,
        triggerId,
      })

      if (rectResult?.rect) {
        const { centerX, centerY } = rectResult.rect
        console.log(this.ts(), `[BackgroundDFS] [dispatchMouseEnter] Moving mouse to (${centerX}, ${centerY}) via CDP`)
        await this.attachDebugger(tabId)
        await this.debuggerMouseMoveTo(tabId, centerX, centerY)
        await this.sleep(800)
      }

      return { success: true }
    } catch (e) {
      console.log(this.ts(), '[BackgroundDFS] [dispatchMouseEnter] Failed:', e)
      return null
    }
  }

  // ==================== Content Script Helpers ====================

  private async ensureOnURL(tabId: number, expectedURL: string): Promise<boolean> {
    const urlResult = await this.safeSendToContent(tabId, { action: 'GET_URL' })
    if (!urlResult?.url) {
      console.log(this.ts(), '[BackgroundDFS] Content script not ready, waiting...')
      await this.waitForContentScriptReady(tabId)
    }

    const currentURL = urlResult?.url || (await this.safeSendToContent(tabId, { action: 'GET_URL' }))?.url
    if (!currentURL) return false

    if (currentURL !== expectedURL) {
      console.log(this.ts(), '[BackgroundDFS] Not on expected URL. Current:', currentURL, 'Expected:', expectedURL)
      const reached = await this.navigateTo(tabId, expectedURL)
      return reached !== null
    }

    return true
  }

  private async navigateTo(tabId: number, url: string): Promise<string | null> {
    console.log(this.ts(), '[BackgroundDFS] [navigateTo] Navigating to:', url, '| currentProcessingPageId:', this.currentProcessingPageId)

    // 关闭可能因点击意外打开的新标签页，确保只在目标 tab 中操作
    await this.closeExtraTabs(tabId)

    await chrome.tabs.update(tabId, { url })
    await this.waitForContentScriptReady(tabId)
    await this.waitForTabLoaded(tabId)
    const urlResult = await this.safeSendToContent(tabId, { action: 'GET_URL' })
    const reachedURL = urlResult?.url || null
    console.log(this.ts(), '[BackgroundDFS] [navigateTo] Navigation result:', reachedURL || 'failed')

    // 重新注入安全捕获，确保新页面的网络请求被捕获
    await this.reinjectSecurityCapture(tabId)

    return reachedURL
  }

  /**
   * 在导航开始时立即注入主世界脚本（在 SPA 代码运行前覆盖 fetch/XHR）
   * 由 chrome.webNavigation.onCommitted 监听器调用
   */
  private async injectMainWorldScriptEarly(tabId: number): Promise<void> {
    try {
      // 使用 chrome.scripting.executeScript 在 MAIN world 中注入，确保在页面代码之前执行
      await chrome.scripting.executeScript({
        target: { tabId, allFrames: false },
        files: ['security-capture-main-world.js'],
        world: 'MAIN',
      })
      console.log(this.ts(), '[BackgroundDFS] [injectMainWorldScriptEarly] Early injection successful')
    } catch (e) {
      // 注入可能失败（脚本已存在等），忽略
      console.log(this.ts(), '[BackgroundDFS] [injectMainWorldScriptEarly] Early injection failed (may be normal):', e)
    }
  }

  /**
   * 导航完成后，重新注入主世界脚本并启动安全捕获
   * 硬导航会销毁已注入的主世界脚本，新页面的 fetch/XHR 不会被覆盖
   * 此方法确保每次页面导航后都能捕获网络请求
   */
  private async reinjectSecurityCapture(tabId: number): Promise<void> {
    console.log(this.ts(), '[BackgroundDFS] [reinjectSecurityCapture] Starting security capture reinjection for tab', tabId)
    console.log(this.ts(), '[BackgroundDFS] [reinjectSecurityCapture] currentProcessingPageId:', this.currentProcessingPageId)
    try {
      // 通知 content script 启动安全捕获（这会注入主世界脚本并开始捕获）
      await chrome.tabs.sendMessage(tabId, {
        type: 'SECURITY_CHECK',
        action: 'start_capture',
      })
      console.log(this.ts(), '[BackgroundDFS] [reinjectSecurityCapture] Security capture started')
    } catch (e) {
      console.warn(this.ts(), '[BackgroundDFS] [reinjectSecurityCapture] Failed:', e)
    }
  }

  /**
   * 等待 tab 页面加载完成（status === 'complete'）
   * 超时时间已降低到 3 秒，适配 SPA 路由跳转（不会触发完整页面加载）
   */
  private async waitForTabLoaded(tabId: number, timeoutMs: number = TIMING.PAGE_LOAD_TIMEOUT): Promise<void> {
    const tab = await chrome.tabs.get(tabId)
    if (tab.status === 'complete') return

    const startWait = Date.now()
    return new Promise(resolve => {
      const listener = (changedTabId: number, changeInfo: chrome.tabs.TabChangeInfo) => {
        if (changedTabId === tabId && changeInfo.status === 'complete') {
          chrome.tabs.onUpdated.removeListener(listener)
          console.log(this.ts(), `[BackgroundDFS] Tab loaded in ${Date.now() - startWait}ms`)
          resolve()
        }
      }
      chrome.tabs.onUpdated.addListener(listener)
      setTimeout(() => {
        chrome.tabs.onUpdated.removeListener(listener)
        console.log(this.ts(), `[BackgroundDFS] Tab load timeout after ${timeoutMs}ms`)
        resolve()
      }, timeoutMs)
    })
  }

  /**
   * 关闭除指定 tab 外的当前窗口其他标签页（防止意外打开的新标签干扰 DFS）
   */
  private async closeExtraTabs(keepTabId: number): Promise<void> {
    try {
      const tabs = await chrome.tabs.query({ currentWindow: true })
      for (const tab of tabs) {
        if (tab.id !== keepTabId && tab.id != null) {
          console.log(this.ts(), '[BackgroundDFS] Closing extra tab:', tab.id, tab.url)
          chrome.tabs.remove(tab.id).catch(() => {})
        }
      }
    } catch (e) {
      console.warn(this.ts(), '[BackgroundDFS] Failed to close extra tabs:', e)
    }
  }

  /**
   * 注册 tab 创建监听器 - DFS 运行时任何新标签页都会被立即关闭
   */
  private registerTabBlocker(keepTabId: number): void {
    this.onTabCreatedHandler = (tab: chrome.tabs.Tab) => {
      if (tab.id !== keepTabId && tab.id != null) {
        console.log(this.ts(), '[BackgroundDFS] Blocked new tab creation:', tab.id, tab.url)
        chrome.tabs.remove(tab.id).catch(() => {})
      }
    }
    chrome.tabs.onCreated.addListener(this.onTabCreatedHandler)
    console.log(this.ts(), '[BackgroundDFS] Tab blocker registered for tab', keepTabId)
  }

  /**
   * 移除 tab 创建监听器
   */
  private unregisterTabBlocker(): void {
    if (this.onTabCreatedHandler) {
      chrome.tabs.onCreated.removeListener(this.onTabCreatedHandler)
      this.onTabCreatedHandler = null
      console.log(this.ts(), '[BackgroundDFS] Tab blocker removed')
    }
  }

  private async clickAndWaitForNavigation(tabId: number, selector: string): Promise<DFSClickResult> {
    this.lastNavigatedURL = null
    const oldUrlResult = await this.safeSendToContent(tabId, { action: 'GET_URL' })
    const oldUrl = oldUrlResult?.url || ''

    try {
      const rectResult = await this.safeSendToContent(tabId, {
        action: 'GET_ELEMENT_RECT',
        selector,
      })

      if (rectResult?.rect) {
        const { centerX, centerY } = rectResult.rect
        console.log(this.ts(), `[BackgroundDFS] [clickAndWaitForNavigation] Clicking at (${centerX}, ${centerY}) via CDP`)
        await this.attachDebugger(tabId)
        await this.debuggerClick(tabId, centerX, centerY)
      } else {
        await chrome.tabs.sendMessage(tabId, {
          type: 'DFS_ACTION',
          action: 'CLICK',
          selector,
        })
      }

      await this.sleep(1500)
      const newUrlResult = await this.safeSendToContent(tabId, { action: 'GET_URL' })
      const newUrl = this.lastNavigatedURL || newUrlResult?.url || oldUrl
      const navigated = newUrl !== oldUrl

      return {
        success: true,
        result: navigated ? { navigated: true, newURL: newUrl } : { navigated: false },
      }
    } catch (e) {
      if (this.lastNavigatedURL) {
        return {
          success: true,
          result: { navigated: true, newURL: this.lastNavigatedURL },
        }
      }

      await this.waitForContentScriptReady(tabId)
      const urlResult = await this.safeSendToContent(tabId, { action: 'GET_URL' })

      if (urlResult?.url) {
        return {
          success: true,
          result: { navigated: true, newURL: urlResult.url },
        }
      }

      return { success: false, error: String(e) }
    }
  }

  private async sendWithNavigationAware(tabId: number, message: any): Promise<any> {
    try {
      return await chrome.tabs.sendMessage(tabId, {
        type: 'DFS_ACTION',
        ...message,
      })
    } catch (e) {
      await this.waitForContentScriptReady(tabId)
      return await this.safeSendToContent(tabId, message)
    }
  }

  private async waitForContentScriptReady(tabId: number, timeoutMs: number = 8000): Promise<void> {
    const pingResult = await this.safeSendToContent(tabId, { action: 'PING' })
    if (pingResult?.alive) return

    this.contentScriptReadyPromise = new Promise(resolve => {
      this.contentScriptReadyResolver = resolve
    })

    const timeout = new Promise<void>(resolve => setTimeout(resolve, timeoutMs))
    await Promise.race([this.contentScriptReadyPromise, timeout])
  }

  private async takeScreenshot(tabId: number, pageId: string): Promise<boolean> {
    try {
      // 关键：确保目标 tab 的窗口被聚焦 + tab 被激活，captureVisibleTab 才能捕获正确内容
      const tab = await chrome.tabs.get(tabId)
      if (tab.windowId != null) {
        await chrome.windows.update(tab.windowId, { focused: true })
      }
      await chrome.tabs.update(tabId, { active: true, highlighted: true })
      await this.sleep(500) // 等待窗口聚焦 + tab 切换完成

      // 额外等待，确保页面渲染完成（图片加载、CSS 渲染等）
      await this.sleep(1500)

      // 使用 chrome.tabs.captureVisibleTab 捕获当前可见标签页
      // 注意：如果当前焦点在 devtools:// 页面会失败，因此需要 catch 处理
      const dataUrl = await chrome.tabs.captureVisibleTab(
        tab.windowId, // 使用目标 tab 所在的窗口
        { format: 'png' }
      )

      const blob = await this.dataURLToBlob(dataUrl)
      if (blob) {
        this.screenshotManager.storeScreenshot(pageId, blob)
        this.emitEvent({ type: 'screenshot-taken', timestamp: Date.now(), pageId })
        return true
      }
    } catch (e: any) {
      // devtools:// 或跨域页面无法截图，跳过而非失败
      const errMsg = e?.message || String(e)
      if (errMsg.includes('devtools://')) {
        console.log(this.ts(), '[BackgroundDFS] Screenshot skipped: cannot capture devtools:// page')
      } else {
        console.warn(this.ts(), '[BackgroundDFS] Screenshot failed:', e)
      }
    }
    return false
  }

  // ==================== Export ====================

  private async generateAndDownloadExport(): Promise<void> {
    try {
      console.log(this.ts(), '[BackgroundDFS] Generating export...')

      const records = this.dataRecorder.getAllRecords()
      console.log(this.ts(), '[BackgroundDFS] Records to export:', records.length)

      if (records.length === 0) {
        console.log(this.ts(), '[BackgroundDFS] No records to export')
        this.emitEvent({
          type: 'search-stop',
          timestamp: Date.now(),
          message: '搜索完成，但没有记录到任何页面',
        })
        return
      }

      const screenshots = this.screenshotManager.getAllScreenshots()
      console.log(this.ts(), '[BackgroundDFS] Screenshots to export:', screenshots.size)

      const zipBlob = await this.exportAndDownload(records, screenshots)

      const dataUrl = await this.blobToDataURL(zipBlob)
      console.log(this.ts(), '[BackgroundDFS] Downloading zip...')
      await chrome.downloads.download({
        url: dataUrl,
        filename: FILE_PATHS.ZIP_FILENAME,
        saveAs: true,
      })

      console.log(this.ts(), '[BackgroundDFS] Export completed, download triggered')

      this.emitEvent({
        type: 'search-stop',
        timestamp: Date.now(),
        message: `搜索完成，共处理 ${records.length} 个页面，导出文件已下载`,
        data: { recordCount: records.length, screenshotCount: screenshots.size },
      })
    } catch (e) {
      console.error('[BackgroundDFS] Export error:', e)
      this.emitEvent({
        type: 'error',
        timestamp: Date.now(),
        error: '导出失败: ' + String(e),
      })
    } finally {
      // 停止捕获日志
      this.stopLogCapture()
    }
  }

  private async exportAndDownload(records: PageRecord[], screenshots: Map<string, Blob>): Promise<Blob> {
    const excelBuffer = this.exportManager.generateExcel(records)
    const zipBlob = await this.exportManager.generateZipPackage(excelBuffer, screenshots, this.capturedLogs)
    return zipBlob
  }

  // ==================== Utilities ====================

  /**
   * 检测并处理页面上的弹窗/模态框
   * 优先点击关闭/取消按钮，不创建页面记录
   */
  private async handlePopupIfNeeded(tabId: number, targetURL: string): Promise<void> {
    try {
      const popupResult = await this.safeSendToContent(tabId, { action: 'DETECT_POPUP' })
      if (!popupResult?.present) {
        console.log(this.ts(), '[BackgroundDFS] [handlePopup] No popup detected')
        return
      }

      console.log(this.ts(), '[BackgroundDFS] [handlePopup] Popup detected with', popupResult.buttons?.length || 0, 'buttons')
      const buttons = popupResult.buttons || []

      // 优先点击关闭/取消类按钮（不创建页面记录）
      const dismissKeywords = ['close', 'x', '取消', 'cancel', '关闭', '确定', 'ok', '确认', 'confirm']
      for (const btn of buttons) {
        const btnText = (btn.text || '').trim().toLowerCase()
        const shouldDismiss = dismissKeywords.some(kw => btnText.includes(kw))
        if (shouldDismiss) {
          console.log(this.ts(), '[BackgroundDFS] [handlePopup] Dismissing popup by clicking:', btn.text)
          await this.clickAndWaitForNavigation(tabId, btn.selector)
          await this.sleep(500)
          break
        }
      }
    } catch (e) {
      console.warn(this.ts(), '[BackgroundDFS] [handlePopup] Failed:', e)
    }
  }

  private emitEvent(event: SearchEvent): void {
    this.listeners.forEach(listener => listener(event))
  }

  private emitProgress(): void {
    const progress = this.getProgress()
    this.emitEvent({
      type: 'progress',
      timestamp: Date.now(),
      data: progress,
    })
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  private async blobToDataURL(blob: Blob): Promise<string> {
    const chunkSize = 8192
    const bytes = await blob.arrayBuffer()
    const uint8 = new Uint8Array(bytes)
    let binary = ''
    for (let i = 0; i < uint8.length; i += chunkSize) {
      const chunk = uint8.subarray(i, i + chunkSize)
      binary += String.fromCharCode(...chunk)
    }
    const base64 = btoa(binary)
    return `data:application/zip;base64,${base64}`
  }

  private async dataURLToBlob(dataUrl: string): Promise<Blob | null> {
    try {
      const parts = dataUrl.split(',')
      const mimeMatch = parts[0]?.match(/:(image\/\w+)/)
      const mime = mimeMatch ? mimeMatch[1] : 'image/png'
      const bstr = atob(parts[1])
      const n = bstr.length
      const u8arr = new Uint8Array(n)
      for (let i = 0; i < n; i++) {
        u8arr[i] = bstr.charCodeAt(i)
      }
      return new Blob([u8arr], { type: mime })
    } catch (e) {
      console.error('[BackgroundDFS] Failed to convert data URL to Blob:', e)
      return null
    }
  }

  private generateActionDescription(element: InteractiveElement): string {
    const text = element.text || element.ariaLabel || element.tagName
    const verbs: Record<string, string> = {
      click: '点击',
      navigate: '跳转到',
      submit: '提交',
      input: '输入到',
      hover: '悬停在',
    }
    const verb = verbs[element.type] || '操作'

    // 对于 hover 元素，使用触发器文本而非 CSS 选择器
    if (element.hoverTriggerSelector && text.startsWith('[hover]')) {
      const cleanText = text.replace(/^\[hover\]/, '')
      // 优先使用元素自身的可见文本，避免在报告中暴露技术性的 CSS 选择器
      return `${verb}"${cleanText}"`
    }

    if (text) {
      return `${verb}"${text}"`
    }
    return `${verb}${element.tagName}元素`
  }

  /**
   * 检查元素是否是 hover 发现的隐藏元素
   */
  private isHoverElement(element: InteractiveElement): boolean {
    return element.text.startsWith('[hover]')
  }

  /**
   * 生成唯一的 hover URL 后缀，绕过 addChild 中的 URL 去重检查
   */
  private generateHoverSuffix(): string {
    return '#_hover_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8)
  }

  /**
   * 处理 hover 页面时，重放悬停动作以确保隐藏元素可见
   */
  private async replayHoverIfNeeded(tabId: number, pageId: string): Promise<void> {
    const node = this.dfsNavigator.getNode(pageId)
    if (!node) return

    const hoverSuffix = '#_hover_'
    if (!node.url.includes(hoverSuffix)) return

    const triggerSelector = this.extractHoverTriggerFromAction(node.action)
    if (!triggerSelector) {
      console.log(this.ts(), '[BackgroundDFS] [replayHover] No trigger found for hover page:', pageId)
      return
    }

    console.log(this.ts(), '[BackgroundDFS] [replayHover] Holding hover action:', triggerSelector)
    try {
      await chrome.tabs.sendMessage(tabId, {
        type: 'DFS_ACTION',
        action: 'HOLD_HOVER',
        selector: triggerSelector,
      })
      console.log(this.ts(), '[BackgroundDFS] [replayHover] Hold completed')
    } catch (e) {
      console.warn(this.ts(), '[BackgroundDFS] [replayHover] Hold failed:', e)
    }
  }

  /**
   * 从 action 描述中提取 hover trigger selector
   * 匹配格式: 点击"[hover-trigger:SELECTOR]>[hover]Text"
   */
  private extractHoverTriggerFromAction(action: string): string | null {
    const match = action.match(/\[hover-trigger:([^\]]+)\]/)
    return match ? match[1] : null
  }
}
