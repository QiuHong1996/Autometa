/**
 * 安全捕获数据收集器 - 接收和处理security-capture脚本的数据
 * 在content script中运行，接收来自主世界的捕获数据
 */

// 由于路径问题，这里重新定义类型而不导入
export interface RequestInfo {
  id: string
  url: string
  method: string
  headers: Record<string, string>
  body?: string | null
  timestamp: number
}

export interface ResponseInfo {
  id: string
  status: number
  statusText?: string
  headers: Record<string, string>
  body?: string | null
  timestamp: number
  duration: number
}

/**
 * 从主世界接收的捕获数据格式
 */
export interface CapturedData {
  id: string
  url: string
  method: string
  requestHeaders: Record<string, string>
  requestBody?: any
  responseStatus: number
  responseHeaders: Record<string, string>
  responseBody?: any
  timestamp: number
  duration: number
}

/**
 * 安全捕获数据收集器
 * 负责从security-capture脚本接收数据并转换为SafetyChecker格式
 */
export class SecurityCaptureCollector {
  private capturedData: Map<string, CapturedData> = new Map()
  private listeners: Set<(data: CapturedData) => void> = new Set()
  private isListening = false

  /**
   * 启动监听来自主世界的捕获数据
   * 这个方法应该在content script中调用
   */
  startListening() {
    if (this.isListening) {
      console.warn('[SecurityCaptureCollector] Already listening')
      return
    }

    console.log('[SecurityCaptureCollector] Starting to listen for captured data')

    // 监听来自主世界的postMessage
    window.addEventListener('message', (event) => {
      // 只接收来自同一window的消息
      if (event.source !== window) return

      const { type, payload } = event.data

      // 检查是否是我们的安全捕获消息
      if (type === 'SECURITY_CAPTURE' && payload) {
        this.processCapturedData(payload)
      }
    })

    this.isListening = true
  }

  /**
   * 处理捕获的数据
   */
  private processCapturedData(rawData: any) {
    try {
      const data: CapturedData = {
        id: rawData.id || `capture_${Date.now()}`,
        url: rawData.url || '',
        method: rawData.method || 'GET',
        requestHeaders: rawData.requestHeaders || {},
        requestBody: rawData.requestBody,
        responseStatus: rawData.responseStatus || 0,
        responseHeaders: rawData.responseHeaders || {},
        responseBody: rawData.responseBody,
        timestamp: rawData.timestamp || Date.now(),
        duration: rawData.duration || 0,
      }

      // 存储捕获的数据
      this.capturedData.set(data.id, data)

      console.log('[SecurityCaptureCollector] Captured data processed:', {
        id: data.id,
        url: data.url,
        method: data.method,
        status: data.responseStatus,
      })

      // 通知监听者
      const listenerArray = Array.from(this.listeners)
      for (const listener of listenerArray) {
        listener(data)
      }
    } catch (error) {
      console.error('[SecurityCaptureCollector] Error processing captured data:', error)
    }
  }

  /**
   * 转换为SafetyChecker的RequestInfo格式
   */
  toRequestInfo(data: CapturedData): RequestInfo {
    return {
      id: data.id,
      url: data.url,
      method: data.method,
      headers: data.requestHeaders,
      body: data.requestBody ? JSON.stringify(data.requestBody) : undefined,
      timestamp: data.timestamp,
    }
  }

  /**
   * 转换为SafetyChecker的ResponseInfo格式
   */
  toResponseInfo(data: CapturedData): ResponseInfo {
    return {
      id: data.id,
      status: data.responseStatus,
      statusText: this.getStatusText(data.responseStatus),
      headers: data.responseHeaders,
      body: data.responseBody ? JSON.stringify(data.responseBody) : undefined,
      timestamp: data.timestamp + data.duration,
      duration: data.duration,
    }
  }

  /**
   * 获取HTTP状态文本
   */
  private getStatusText(status: number): string {
    const statusTexts: Record<number, string> = {
      200: 'OK',
      201: 'Created',
      204: 'No Content',
      301: 'Moved Permanently',
      302: 'Found',
      304: 'Not Modified',
      400: 'Bad Request',
      401: 'Unauthorized',
      403: 'Forbidden',
      404: 'Not Found',
      500: 'Internal Server Error',
      502: 'Bad Gateway',
      503: 'Service Unavailable',
    }

    return statusTexts[status] || `HTTP ${status}`
  }

  /**
   * 订阅新的捕获数据
   */
  subscribe(listener: (data: CapturedData) => void): () => void {
    this.listeners.add(listener)

    // 返回取消订阅函数
    return () => {
      this.listeners.delete(listener)
    }
  }

  /**
   * 获取所有捕获的数据
   */
  getAllCapturedData(): CapturedData[] {
    return Array.from(this.capturedData.values())
  }

  /**
   * 获取特定ID的捕获数据
   */
  getCapturedData(id: string): CapturedData | undefined {
    return this.capturedData.get(id)
  }

  /**
   * 清空所有捕获的数据
   */
  clearCapturedData() {
    this.capturedData.clear()
    console.log('[SecurityCaptureCollector] Cleared all captured data')
  }

  /**
   * 获取捕获数据的统计信息
   */
  getStats() {
    const data = Array.from(this.capturedData.values())
    return {
      total: data.length,
      successCount: data.filter(d => d.responseStatus >= 200 && d.responseStatus < 300).length,
      errorCount: data.filter(d => d.responseStatus >= 400).length,
      totalDuration: data.reduce((sum, d) => sum + d.duration, 0),
      avgDuration: data.length > 0
        ? Math.round(data.reduce((sum, d) => sum + d.duration, 0) / data.length)
        : 0,
    }
  }
}

export default SecurityCaptureCollector
