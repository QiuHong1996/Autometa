/**
 * 动作执行器 - 执行可交互动作和等待页面加载
 */

import { TIMING, UI_CONSTANTS } from './constants'
import type { InteractiveElement } from './types'

export class InteractionExecutor {
  private lastURL: string = ''
  private isNavigating: boolean = false

  constructor() {
    this.lastURL = window.location.href
  }

  /**
   * 执行单个动作
   */
  async executeInteraction(element: InteractiveElement): Promise<{
    success: boolean
    newURL?: string
    error?: string
  }> {
    try {
      console.log(
        `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Executing interaction:`,
        element.id,
        element.text
      )

      // 1. 滚动到元素并高亮
      await this.scrollAndHighlight(element)

      // 2. 记录原始URL（用于检测导航）
      const oldURL = window.location.href

      // 3. 设置导航监听
      this.isNavigating = false
      const navigationPromise = this.waitForNavigation(oldURL)

      // 4. 执行动作
      await this.performInteraction(element)

      // 5. 等待可能的页面加载或导航
      const newURL = await Promise.race([
        navigationPromise,
        this.waitPageLoad(TIMING.PAGE_LOAD_TIMEOUT),
      ]).then(() => window.location.href)

      const hasNavigated = newURL !== oldURL

      console.log(
        `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Interaction executed, navigation:`,
        hasNavigated,
        newURL
      )

      return {
        success: true,
        newURL: hasNavigated ? newURL : undefined,
      }
    } catch (e) {
      console.error(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Error executing interaction:`, e)
      return {
        success: false,
        error: String(e),
      }
    }
  }

  /**
   * 执行实际的交互动作
   */
  private async performInteraction(element: InteractiveElement): Promise<void> {
    try {
      const domElement = document.querySelector(element.selector) as HTMLElement
      if (!domElement) {
        throw new Error(`Element not found: ${element.selector}`)
      }

      // 确保元素可见
      domElement.scrollIntoView({ behavior: 'smooth', block: 'center' })
      await this.sleep(TIMING.SCROLL_STEP_DELAY)

      // 根据元素类型执行不同的动作
      switch (element.type) {
        case 'click':
        case 'navigate':
          this.clickElement(domElement)
          break

        case 'submit':
          this.submitForm(domElement)
          break

        case 'input':
          await this.handleInputElement(domElement)
          break

        case 'hover':
          this.hoverElement(domElement)
          break

        default:
          this.clickElement(domElement)
      }

      await this.sleep(TIMING.SCREENSHOT_DELAY)
    } catch (e) {
      console.error(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Error performing interaction:`, e)
      throw e
    }
  }

  /**
   * 点击元素
   */
  private clickElement(element: HTMLElement): void {
    // 先尝试使用click方法
    if (element.click) {
      element.click()
    } else {
      // 备选：发送click事件
      const event = new MouseEvent('click', {
        view: window,
        bubbles: true,
        cancelable: true,
      })
      element.dispatchEvent(event)
    }
  }

  /**
   * 提交表单
   */
  private submitForm(element: HTMLElement): void {
    const form = element instanceof HTMLFormElement
      ? element
      : element.closest('form')

    if (form instanceof HTMLFormElement) {
      form.submit()
    } else {
      // 如果不是表单，就当作普通按钮点击
      this.clickElement(element)
    }
  }

  /**
   * 处理输入元素
   */
  private async handleInputElement(element: HTMLElement): Promise<void> {
    if (
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement
    ) {
      // 获取焦点
      element.focus()
      await this.sleep(100)

      // 清空现有内容
      element.value = ''

      // 输入测试内容
      const testInput = this.generateTestInput(element)
      element.value = testInput

      // 触发input事件
      element.dispatchEvent(new Event('input', { bubbles: true }))
      element.dispatchEvent(new Event('change', { bubbles: true }))

      await this.sleep(200)

      // 不自动提交表单，留给用户决定
    } else if (element.contentEditable === 'true') {
      element.focus()
      element.textContent = this.generateTestInput(element)
      element.dispatchEvent(new Event('input', { bubbles: true }))
    }
  }

  /**
   * 生成测试输入内容
   */
  private generateTestInput(element: HTMLElement): string {
    const placeholder =
      (element as HTMLInputElement | HTMLTextAreaElement).placeholder || ''
    const label = element.getAttribute('aria-label') || ''
    const name = (element as HTMLInputElement | HTMLTextAreaElement).name || ''

    if (
      placeholder.toLowerCase().includes('email') ||
      label.toLowerCase().includes('email') ||
      name.toLowerCase().includes('email')
    ) {
      return 'test@example.com'
    }

    if (
      placeholder.toLowerCase().includes('password') ||
      label.toLowerCase().includes('password') ||
      name.toLowerCase().includes('password')
    ) {
      return 'Test@123456'
    }

    if (
      placeholder.toLowerCase().includes('phone') ||
      label.toLowerCase().includes('phone') ||
      name.toLowerCase().includes('phone')
    ) {
      return '13800000000'
    }

    if (
      placeholder.toLowerCase().includes('name') ||
      label.toLowerCase().includes('name') ||
      name.toLowerCase().includes('name')
    ) {
      return 'Test User'
    }

    return 'Test Input'
  }

  /**
   * 悬停元素
   */
  private hoverElement(element: HTMLElement): void {
    const event = new MouseEvent('mouseover', {
      view: window,
      bubbles: true,
      cancelable: true,
    })
    element.dispatchEvent(event)
  }

  /**
   * 滚动到元素并高亮显示
   */
  async scrollAndHighlight(element: InteractiveElement): Promise<void> {
    try {
      const domElement = document.querySelector(element.selector) as HTMLElement
      if (!domElement) return

      // 平滑滚动到元素
      domElement.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'nearest',
      })

      await this.sleep(TIMING.SCROLL_STEP_DELAY)

      // 高亮显示元素（可选）
      const originalBorder = domElement.style.border
      domElement.style.border = '2px solid red'
      domElement.style.boxShadow = '0 0 10px rgba(255, 0, 0, 0.5)'

      await this.sleep(200)

      // 恢复原样
      domElement.style.border = originalBorder
      domElement.style.boxShadow = ''
    } catch (e) {
      console.warn(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Error scrolling/highlighting:`, e)
    }
  }

  /**
   * 等待页面加载完成
   * 策略：事件监听为主，时间阈值兜底
   */
  private async waitPageLoad(timeout: number): Promise<boolean> {
    return Promise.race([
      // 策略1：监听load事件
      new Promise<boolean>(resolve => {
        if (document.readyState === 'complete') {
          resolve(true)
          return
        }

        const onLoad = () => {
          window.removeEventListener('load', onLoad)
          resolve(true)
        }

        window.addEventListener('load', onLoad, { once: true })

        // 超时后移除监听
        setTimeout(() => {
          window.removeEventListener('load', onLoad)
          resolve(false)
        }, timeout)
      }),

      // 策略2：监听网络空闲
      new Promise<boolean>(resolve => {
        this.waitForNetworkIdle(timeout).then(() => resolve(true))
      }),

      // 策略3：硬超时兜底
      new Promise<boolean>(resolve => {
        setTimeout(() => resolve(false), timeout)
      }),
    ])
  }

  /**
   * 等待网络空闲
   */
  private async waitForNetworkIdle(timeout: number): Promise<void> {
    const startTime = Date.now()
    let lastActiveTime = startTime

    // 监听网络活动
    const onBeforeFetch = () => {
      lastActiveTime = Date.now()
    }

    const originalFetch = window.fetch
    window.fetch = (async function(...args: any[]) {
      onBeforeFetch()
      return originalFetch.apply(window, args)
    }) as any

    // 检查是否有未完成的请求
    const checkInterval = setInterval(() => {
      const now = Date.now()
      if (now - lastActiveTime > TIMING.NETWORK_IDLE_TIMEOUT) {
        clearInterval(checkInterval)
      }
      if (now - startTime > timeout) {
        clearInterval(checkInterval)
      }
    }, 100)

    return new Promise(resolve => {
      setTimeout(() => {
        window.fetch = originalFetch
        clearInterval(checkInterval)
        resolve()
      }, Math.min(timeout, TIMING.NETWORK_IDLE_TIMEOUT * 3))
    })
  }

  /**
   * 等待页面导航
   */
  private waitForNavigation(oldURL: string): Promise<void> {
    return new Promise(resolve => {
      const checkNavigation = () => {
        if (window.location.href !== oldURL) {
          window.removeEventListener('popstate', checkNavigation)
          resolve()
        }
      }

      window.addEventListener('popstate', checkNavigation)

      // 超时后自动resolve
      setTimeout(() => {
        window.removeEventListener('popstate', checkNavigation)
        resolve()
      }, TIMING.INTERACTION_TIMEOUT)
    })
  }

  /**
   * 检查是否发生了导航
   */
  hasNavigated(oldURL: string, currentURL: string): boolean {
    return oldURL !== currentURL
  }

  /**
   * 睡眠函数
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  /**
   * 获取当前页面URL
   */
  getCurrentURL(): string {
    return window.location.href
  }

  /**
   * 后退页面
   */
  goBack(): Promise<void> {
    return new Promise(resolve => {
      window.history.back()
      setTimeout(resolve, TIMING.PAGE_LOAD_TIMEOUT)
    })
  }
}

export default InteractionExecutor
