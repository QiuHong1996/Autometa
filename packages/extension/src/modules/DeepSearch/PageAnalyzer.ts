/**
 * 页面分析模块 - 识别页面上的可交互元素
 */

import {
  INTERACTIVE_SELECTORS,
  DEFAULT_TEST_CONFIG,
  UI_CONSTANTS,
} from './constants'
import type { InteractiveElement, InteractionType } from './types'

export class PageAnalyzer {
  private ignoreSelectors: string[] = DEFAULT_TEST_CONFIG.ignoreSelectors
  private elementIdCounter: number = 0

  constructor(ignoreSelectors?: string[]) {
    if (ignoreSelectors) {
      this.ignoreSelectors = ignoreSelectors
    }
  }

  /**
   * 分析当前页面的所有可交互元素
   */
  analyzeInteractions(): InteractiveElement[] {
    try {
      const elements: InteractiveElement[] = []

      // 1. 收集所有可交互元素
      elements.push(...this.findButtons())
      elements.push(...this.findLinks())
      elements.push(...this.findFormControls())
      elements.push(...this.findClickableElements())

      // 2. 去重（同一个DOM元素可能被多个选择器匹配到）
      const uniqueElements = this.deduplicateElements(elements)

      // 3. 排序（从上到下，左到右）
      const sorted = this.sortByPosition(uniqueElements)

      console.log(
        `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Found ${sorted.length} interactive elements`
      )
      return sorted
    } catch (e) {
      console.error(
        `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Error analyzing interactions:`,
        e
      )
      return []
    }
  }

  /**
   * 查找按钮元素
   */
  private findButtons(): InteractiveElement[] {
    return this.queryElements(INTERACTIVE_SELECTORS.BUTTONS, 'click')
  }

  /**
   * 查找链接元素
   */
  private findLinks(): InteractiveElement[] {
    return this.queryElements(INTERACTIVE_SELECTORS.LINKS, 'navigate')
  }

  /**
   * 查找表单控件
   */
  private findFormControls(): InteractiveElement[] {
    return this.queryElements(INTERACTIVE_SELECTORS.FORM_CONTROLS, 'input')
  }

  /**
   * 查找其他可点击元素
   */
  private findClickableElements(): InteractiveElement[] {
    return this.queryElements(INTERACTIVE_SELECTORS.CLICKABLE, 'click')
  }

  /**
   * 通用查询元素方法
   */
  private queryElements(selector: string, type: InteractionType): InteractiveElement[] {
    const elements: InteractiveElement[] = []

    try {
      const nodeList = document.querySelectorAll(selector)
      nodeList.forEach(node => {
        const elem = node as HTMLElement
        const interactive = this.elementToInteractive(elem, type)
        if (interactive && this.isElementVisible(elem) && !this.shouldIgnore(elem)) {
          elements.push(interactive)
        }
      })
    } catch (e) {
      console.warn(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Error querying selector:`, selector, e)
    }

    return elements
  }

  /**
   * 将DOM元素转换为InteractiveElement
   */
  private elementToInteractive(elem: HTMLElement, type: InteractionType): InteractiveElement | null {
    try {
      const rect = elem.getBoundingClientRect()

      // 跳过隐藏元素
      if (rect.width === 0 || rect.height === 0) {
        return null
      }

      const href = elem.getAttribute('href')
      const text = this.getElementText(elem)

      return {
        id: `elem_${this.elementIdCounter++}`,
        type,
        selector: this.getSelectorForElement(elem),
        text: text.substring(0, 100), // 限制文本长度
        position: {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          top: rect.top,
          left: rect.left,
        },
        href: href || undefined,
        expectedNavigation:
          type === 'navigate' ||
          type === 'submit' ||
          elem.getAttribute('target') === '_blank',
        ariaLabel: elem.getAttribute('aria-label') || undefined,
        tagName: elem.tagName.toLowerCase(),
      }
    } catch (e) {
      console.warn(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Error converting element:`, e)
      return null
    }
  }

  /**
   * 获取元素的文本内容
   */
  private getElementText(elem: HTMLElement): string {
    // 优先使用aria-label
    const ariaLabel = elem.getAttribute('aria-label')
    if (ariaLabel) {
      return ariaLabel
    }

    // 然后使用title属性
    const title = elem.getAttribute('title')
    if (title) {
      return title
    }

    // 最后使用textContent（去除多余空格）
    const text = elem.textContent || ''
    return text
      .trim()
      .split(/\s+/)
      .join(' ')
      .substring(0, 200)
  }

  /**
   * 获取元素的CSS选择器
   */
  private getSelectorForElement(elem: HTMLElement): string {
    // 尝试获取ID或class
    if (elem.id) {
      return `#${elem.id}`
    }

    if (elem.className) {
      const classes = (elem.className as string)
        .split(/\s+/)
        .map(c => `.${c}`)
        .join('')
      return `${elem.tagName.toLowerCase()}${classes}`
    }

    // 回退到标签名 + 位置索引
    const tag = elem.tagName.toLowerCase()
    const siblings = Array.from(elem.parentElement?.children || [])
    const index = siblings.indexOf(elem)
    return `${tag}:nth-child(${index + 1})`
  }

  /**
   * 检查元素是否可见
   */
  private isElementVisible(elem: HTMLElement): boolean {
    const style = window.getComputedStyle(elem)

    // 检查display、visibility、opacity
    if (
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      style.opacity === '0'
    ) {
      return false
    }

    // 检查是否在视口内或可滚动到
    const rect = elem.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) {
      return false
    }

    return true
  }

  /**
   * 检查是否应该忽略该元素
   */
  private shouldIgnore(elem: HTMLElement): boolean {
    // 检查元素或其父元素是否匹配忽略选择器
    for (const selector of this.ignoreSelectors) {
      try {
        if (elem.matches(selector) || elem.closest(selector)) {
          return true
        }
      } catch (e) {
        // 选择器可能无效，跳过
      }
    }
    return false
  }

  /**
   * 去重 - 移除重复的元素（同一个DOM节点）
   */
  private deduplicateElements(elements: InteractiveElement[]): InteractiveElement[] {
    const selectorSet = new Set<string>()
    const unique: InteractiveElement[] = []

    for (const elem of elements) {
      // 使用selector + text作为唯一键
      const key = `${elem.selector}|${elem.text}`
      if (!selectorSet.has(key)) {
        selectorSet.add(key)
        unique.push(elem)
      }
    }

    return unique
  }

  /**
   * 按位置排序（从上到下，然后左到右）
   */
  private sortByPosition(elements: InteractiveElement[]): InteractiveElement[] {
    return elements.sort((a, b) => {
      // 先按top排序（从上到下）
      if (Math.abs(a.position.top - b.position.top) > 10) {
        return a.position.top - b.position.top
      }
      // 如果top相近，按left排序（从左到右）
      return a.position.left - b.position.left
    })
  }

  /**
   * 生成动作描述
   */
  generateActionDescription(element: InteractiveElement): string {
    const text = element.text || element.ariaLabel || element.tagName
    const actionVerb = this.getActionVerb(element.type)

    if (text) {
      return `${actionVerb}"${text}"`
    }

    return `${actionVerb}${element.tagName}元素`
  }

  /**
   * 获取动作动词
   */
  private getActionVerb(type: InteractionType): string {
    const verbs: Record<InteractionType, string> = {
      click: '点击',
      navigate: '跳转到',
      submit: '提交',
      input: '输入到',
      hover: '悬停在',
    }
    return verbs[type] || '操作'
  }

  /**
   * 设置忽略选择器
   */
  setIgnoreSelectors(selectors: string[]): void {
    this.ignoreSelectors = selectors
  }

  /**
   * 重置分析器
   */
  reset(): void {
    this.elementIdCounter = 0
  }
}

export default PageAnalyzer
