/**
 * 注入到网页主世界的脚本，用于捕获真实的 fetch 和 XHR 请求
 *
 * 关键设计：
 * 1. 脚本加载时立即覆盖 fetch/XHR（不等待 start_capture 消息）
 * 2. 不管 isCapturing 状态都发送捕获的数据（避免页面导航后状态丢失）
 * 3. 使用 performance.getEntriesByType('resource') 作为补充捕获手段
 */

export default defineUnlistedScript(() => {
  // 生成唯一ID
  function generateRequestId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }

  // 向内容脚本发送消息
  function sendToContentScript(data: any) {
    window.postMessage({
      type: 'SECURITY_CAPTURE',
      payload: data
    }, '*')
  }

  // 发送调试日志到内容脚本
  function sendLog(message: string) {
    window.postMessage({
      type: 'SECURITY_CAPTURE_LOG',
      payload: { message, timestamp: Date.now() }
    }, '*')
  }

  sendLog('[SecurityCapture] Main world script loaded')

  // 保存原始的 fetch 和 XHR
  const originalFetch = window.fetch
  const originalXHROpen = XMLHttpRequest.prototype.open
  const originalXHRSend = XMLHttpRequest.prototype.send
  let isCapturing = false
  let fetchOverrideActive = false

  sendLog(`[SecurityCapture] Original fetch type: ${typeof originalFetch}`)

  // 重写 fetch - 不管 isCapturing 状态都捕获
  function overrideFetch() {
    if (fetchOverrideActive) {
      sendLog('[SecurityCapture] Fetch override already active, skipping')
      return
    }
    sendLog('[SecurityCapture] Overriding fetch in main world')

    const wrappedFetch = async function(...args: any[]) {
      sendLog(`[SecurityCapture] Wrapped fetch called, args: ${JSON.stringify(args[0]?.url || args[0])}`)
      // 记录到 console 以便在浏览器开发者工具中确认
      console.log('[MainWorld] FETCH intercepted:', args[0]?.url || args[0])

      const requestId = generateRequestId()
      const [input, init] = args
      let url: string
      let method = init?.method || 'GET'
      let requestHeaders: Record<string, string> = {}
      let requestBody: any = null

      // 解析 URL
      if (typeof input === 'string') {
        url = input
      } else if (input instanceof URL) {
        url = input.toString()
      } else if (input instanceof Request) {
        url = input.url
        method = input.method
        input.headers.forEach((value, key) => {
          requestHeaders[key] = value
        })
        if (input.body) {
          try {
            const clonedRequest = input.clone()
            requestBody = await clonedRequest.text()
          } catch (e) {
            sendLog(`[SecurityCapture] Failed to get request body: ${e}`)
          }
        }
      } else {
        url = String(input)
      }

      // 解析 init 参数
      if (init) {
        if (init.headers) {
          if (init.headers instanceof Headers) {
            init.headers.forEach((value, key) => {
              requestHeaders[key] = value
            })
          } else if (Array.isArray(init.headers)) {
            init.headers.forEach(([key, value]) => {
              requestHeaders[key] = value
            })
          } else {
            requestHeaders = { ...requestHeaders, ...init.headers }
          }
        }
        if (init.body) {
          requestBody = init.body
        }
      }

      const startTime = Date.now()
      let responseStatus = 0
      let responseHeaders: Record<string, string> = {}
      let responseBody: any = null

      try {
        const response = await originalFetch.apply(window, args)
        responseStatus = response.status
        sendLog(`[SecurityCapture] Got fetch response: ${responseStatus}`)

        response.headers.forEach((value, key) => {
          responseHeaders[key] = value
        })

        const clonedResponse = response.clone()
        try {
          const contentType = response.headers.get('content-type') || ''
          if (contentType.includes('application/json')) {
            responseBody = await clonedResponse.json()
          } else {
            responseBody = await clonedResponse.text()
          }
          sendLog(`[SecurityCapture] Got fetch response body`)
        } catch (e) {
          sendLog(`[SecurityCapture] Failed to get fetch response body: ${e}`)
        }

        return response
      } catch (error) {
        sendLog(`[SecurityCapture] Fetch error: ${error}`)
        responseStatus = 0
        responseBody = String(error)
        throw error
      } finally {
        sendLog(`[SecurityCapture] Sending captured fetch: ${url}`)
        sendToContentScript({
          id: requestId,
          url,
          method,
          requestHeaders,
          requestBody,
          responseStatus,
          responseHeaders,
          responseBody,
          timestamp: startTime,
          duration: Date.now() - startTime
        })
      }
    }

    Object.defineProperty(wrappedFetch, 'name', { value: 'fetch' })
    Object.defineProperty(wrappedFetch, 'length', { value: 1 })

    window.fetch = wrappedFetch
    fetchOverrideActive = true
    sendLog('[SecurityCapture] Fetch override completed')
  }

  // 恢复原始 fetch
  function restoreFetch() {
    sendLog('[SecurityCapture] Restoring original fetch in main world')
    window.fetch = originalFetch
    fetchOverrideActive = false
  }

  // 重写 XMLHttpRequest - 不管 isCapturing 状态都捕获
  function overrideXHR() {
    sendLog('[SecurityCapture] Overriding XMLHttpRequest in main world')

    const origOpen = XMLHttpRequest.prototype.open
    const origSend = XMLHttpRequest.prototype.send
    const origSetRequestHeader = XMLHttpRequest.prototype.setRequestHeader

    XMLHttpRequest.prototype.open = function(...args: any[]) {
      // @ts-ignore
      this._securityCaptureRequestId = generateRequestId()
      // @ts-ignore
      this._securityCaptureMethod = args[0] || 'GET'
      // @ts-ignore
      this._securityCaptureUrl = args[1] || ''
      // @ts-ignore
      this._securityCaptureRequestHeaders = {}
      // @ts-ignore
      this._securityCaptureStartTime = Date.now()
      return origOpen.apply(this, args)
    }

    XMLHttpRequest.prototype.setRequestHeader = function(name: string, value: string) {
      // @ts-ignore
      if (this._securityCaptureRequestHeaders) {
        // @ts-ignore
        this._securityCaptureRequestHeaders[name] = value
      }
      return origSetRequestHeader.apply(this, arguments)
    }

    XMLHttpRequest.prototype.send = function(body?: any) {
      // @ts-ignore
      sendLog(`[SecurityCapture] Intercepted XHR send: ${this._securityCaptureUrl || 'unknown'}`)

      // @ts-ignore
      this._securityCaptureRequestBody = body

      const xhr = this
      this.addEventListener('load', function() {
        // @ts-ignore
        sendLog(`[SecurityCapture] XHR load event: ${xhr._securityCaptureUrl}`)
        // @ts-ignore
        const requestId = xhr._securityCaptureRequestId
        // @ts-ignore
        const method = xhr._securityCaptureMethod
        // @ts-ignore
        const url = xhr._securityCaptureUrl
        // @ts-ignore
        const requestHeaders = xhr._securityCaptureRequestHeaders || {}
        // @ts-ignore
        const requestBody = xhr._securityCaptureRequestBody
        // @ts-ignore
        const startTime = xhr._securityCaptureStartTime || Date.now()
        const responseStatus = xhr.status
        const responseHeaders: Record<string, string> = {}
        let responseBody: any = null

        const headerLines = xhr.getAllResponseHeaders().split('\r\n')
        headerLines.forEach(line => {
          const [key, value] = line.split(': ', 2)
          if (key && value) {
            responseHeaders[key] = value
          }
        })

        try {
          const contentType = xhr.getResponseHeader('content-type') || ''
          if (contentType.includes('application/json')) {
            responseBody = JSON.parse(xhr.responseText)
          } else {
            responseBody = xhr.responseText
          }
        } catch (e) {
          responseBody = xhr.responseText
        }

        sendLog(`[SecurityCapture] XHR sending to content script: ${url}`)
        sendToContentScript({
          id: requestId,
          url,
          method,
          requestHeaders,
          requestBody,
          responseStatus,
          responseHeaders,
          responseBody,
          timestamp: startTime,
          duration: Date.now() - startTime
        })
      })

      return origSend.apply(this, arguments)
    }
  }

  // 恢复原始 XMLHttpRequest
  function restoreXHR() {
    sendLog('[SecurityCapture] Restoring original XMLHttpRequest in main world')
    XMLHttpRequest.prototype.open = originalXHROpen
    XMLHttpRequest.prototype.send = originalXHRSend
  }

  // 通过 Performance API 扫描已有的资源请求
  function scanPerformanceEntries() {
    try {
      const perfEntries = performance.getEntriesByType('resource')
      sendLog(`[SecurityCapture] Scanning ${perfEntries.length} performance entries`)
      for (const entry of perfEntries) {
        const perfEntry = entry as PerformanceResourceTiming
        sendToContentScript({
          id: generateRequestId(),
          url: perfEntry.name,
          method: 'GET',
          requestHeaders: {},
          requestBody: null,
          responseStatus: 200,
          responseHeaders: {},
          responseBody: null,
          timestamp: perfEntry.startTime + perfEntry.responseEnd,
          duration: perfEntry.duration,
          fromPerformanceAPI: true
        })
      }
    } catch (e) {
      sendLog(`[SecurityCapture] Failed to scan performance entries: ${e}`)
    }
  }

  // 监听来自内容脚本的消息
  window.addEventListener('message', (event) => {
    if (event.source !== window) return
    if (!event.data || event.data.type !== 'SECURITY_CAPTURE_CONTROL') return

    sendLog(`[SecurityCapture] Received control message: ${event.data.action}`)

    switch (event.data.action) {
      case 'start_capture':
        isCapturing = true
        // 扫描已有的 performance entries（页面初始化时的请求）
        scanPerformanceEntries()
        sendLog(`[SecurityCapture] Capture started, isCapturing=${isCapturing}`)
        break
      case 'stop_capture':
        isCapturing = false
        restoreFetch()
        restoreXHR()
        sendLog('[SecurityCapture] Capture stopped')
        break
    }
  })

  // 脚本加载时立即覆盖 fetch 和 XHR（确保在任何 SPA 代码之前设置拦截）
  overrideFetch()
  overrideXHR()

  sendLog('[SecurityCapture] Main world script initialized, fetch/XHR overridden')
})
