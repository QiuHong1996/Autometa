/**
 * 深度搜索适配器 - 用于在 SidePanel 中集成 DeepSearch
 * 通过消息传递与 BackgroundDFS 通信，不直接实例化管理器
 */

import type { SearchProgress, SearchEvent, PageRecord } from '../../../modules/DeepSearch/types'

export interface DeepSearchAdapterState {
  isRunning: boolean
  progress: SearchProgress | null
  currentEvent: SearchEvent | null
  records: PageRecord[]
  error: string | null
}

export class DeepSearchAdapter {
  private state: DeepSearchAdapterState = {
    isRunning: false,
    progress: null,
    currentEvent: null,
    records: [],
    error: null,
  }

  private listeners: Set<(state: DeepSearchAdapterState) => void> = new Set()
  private eventListener: ((message: any) => void) | null = null

  constructor() {
    // 监听来自 background 的 DFS 事件
    this.eventListener = (message: any) => {
      if (message.type === 'DEEP_SEARCH_EVENT') {
        this.handleDFSMessage(message.event)
      }
    }

    // 注册为内容脚本（在 sidepanel 中也能收到 runtime 消息）
    chrome.runtime.onMessage.addListener(this.eventListener)
  }

  /**
   * 处理 DFS 事件消息
   */
  private handleDFSMessage(event: SearchEvent) {
    console.log('[DeepSearchAdapter] Event received:', event.type)

    this.state.currentEvent = event

    switch (event.type) {
      case 'search-start':
        this.state.isRunning = true
        this.state.error = null
        this.state.records = []
        break

      case 'progress':
        this.state.progress = event.data as SearchProgress
        break

      case 'search-stop':
        this.state.isRunning = false
        if (event.data?.recordCount !== undefined) {
          console.log('[DeepSearchAdapter] Export completed, records:', event.data.recordCount)
        }
        break

      case 'error':
        this.state.isRunning = false
        this.state.error = event.error || '未知错误'
        break
    }

    this.notifyListeners()
  }

  /**
   * 初始化 adapter（无需实际初始化，纯消息通信）
   */
  async initialize() {
    console.log('[DeepSearchAdapter] Initialized (message-based, no manager needed)')
  }

  /**
   * 获取当前状态
   */
  getState(): DeepSearchAdapterState {
    return { ...this.state }
  }

  /**
   * 手动启动搜索
   * @param interceptRows 可选的拦截名单 Excel 行数据
   */
  async startSearch(interceptRows?: Record<string, any>[]) {
    try {
      console.log('[DeepSearchAdapter] Starting search via background...', interceptRows ? `with ${interceptRows.length} intercept rules` : '')

      const response = await chrome.runtime.sendMessage({
        type: 'DEEP_SEARCH',
        action: 'start',
        interceptRows,
      })

      console.log('[DeepSearchAdapter] Start response:', response)

      if (!response?.success) {
        this.state.error = response?.error || '启动失败'
        this.notifyListeners()
      }
    } catch (error) {
      console.error('[DeepSearchAdapter] Start error:', error)
      this.state.error = String(error)
      this.notifyListeners()
    }
  }

  /**
   * 手动停止搜索
   */
  async stopSearch() {
    try {
      console.log('[DeepSearchAdapter] Stopping search via background...')

      await chrome.runtime.sendMessage({
        type: 'DEEP_SEARCH',
        action: 'stop',
      })
    } catch (error) {
      console.error('[DeepSearchAdapter] Stop error:', error)
      this.state.error = String(error)
      this.notifyListeners()
    }
  }

  /**
   * 订阅状态更新
   */
  subscribe(listener: (state: DeepSearchAdapterState) => void): () => void {
    this.listeners.add(listener)

    return () => {
      this.listeners.delete(listener)
    }
  }

  /**
   * 通知所有监听者
   */
  private notifyListeners() {
    const currentState = { ...this.state }
    const listenerArray = Array.from(this.listeners)
    for (const listener of listenerArray) {
      listener(currentState)
    }
  }

  /**
   * 销毁 adapter
   */
  destroy() {
    if (this.eventListener) {
      chrome.runtime.onMessage.removeListener(this.eventListener)
    }
    this.listeners.clear()
    console.log('[DeepSearchAdapter] Destroyed')
  }
}

export default DeepSearchAdapter
