/**
 * Content DOM Handler - 无状态 DOM 操作函数
 * 由 content.ts 消息处理器调用，执行实际的页面 DOM 操作
 */

import { INTERACTIVE_SELECTORS, DEFAULT_TEST_CONFIG, TIMING, UI_CONSTANTS } from './constants'
import type { InteractiveElement, InteractionType } from './types'

// ==================== ANALYZE ====================

/**
 * 分析页面上的可交互元素（异步版本，支持 hover 发现隐藏元素）
 */
export async function analyzePage(ignoreSelectors: string[] = DEFAULT_TEST_CONFIG.ignoreSelectors, isHoverPage: boolean = false): Promise<InteractiveElement[]> {
  const elements: InteractiveElement[] = []
  let elementIdCounter = 0

  function queryElements(selector: string, type: InteractionType): InteractiveElement[] {
    const result: InteractiveElement[] = []
    try {
      document.querySelectorAll(selector).forEach(node => {
        const elem = node as HTMLElement
        if (!isElementVisible(elem) || shouldIgnore(elem, ignoreSelectors)) return
        const interactive = elementToInteractive(elem, type)
        if (interactive) result.push(interactive)
      })
    } catch (e) {
      console.warn(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Error querying selector:`, selector, e)
    }
    return result
  }

  /**
   * 异步等待，让浏览器有机会执行 CSS 渲染
   */
  function sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  /**
   * 检查 ancestor 是否是 elem 的祖先元素
   */
  function isElementAncestorOf(ancestor: HTMLElement, elem: HTMLElement): boolean {
    let parent = elem.parentElement
    while (parent) {
      if (parent === ancestor) return true
      parent = parent.parentElement
    }
    return false
  }

  /**
   * 发现 hover 触发后才显示的隐藏可交互元素
   *
   * 关键发现：dispatchEvent() 无法触发 CSS :hover 伪类状态变化（W3C 规范限制）。
   * 大多数 SPA（Ant Design / Element UI / Vue）使用 CSS :hover 控制下拉菜单可见性，
   * 因此合成事件永远无法显示隐藏的子菜单。
   *
   * 新方法：直接扫描 DOM 中已存在但隐藏的容器元素（popup/dropdown/submenu），
   * 临时强制它们可见，收集内部的交互式子元素，然后恢复样式。
   */
  async function discoverHoverElements(): Promise<InteractiveElement[]> {
    const hoverElements: InteractiveElement[] = []

    // 记录当前已存在的可交互元素选择器集合（用于排除）
    const existingSelectors = new Set<string>()
    document.querySelectorAll(INTERACTIVE_SELECTORS.BUTTONS + ',' + INTERACTIVE_SELECTORS.LINKS + ',' + INTERACTIVE_SELECTORS.FORM_CONTROLS + ',' + INTERACTIVE_SELECTORS.CLICKABLE).forEach(node => {
      const elem = node as HTMLElement
      if (isElementVisible(elem)) {
        existingSelectors.add(getSelectorForElement(elem, true))
      }
    })

    console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} [discoverHoverElements] Found ${existingSelectors.size} existing visible elements`)

    // 常见的隐藏容器选择器（Ant Design / Element UI / 通用 popup 模式）
    // 范围更广：不仅找 display:none，也找 opacity:0、visibility:hidden 的元素
    const hiddenContainerSelectors = [
      // Ant Design
      '.ant-menu-submenu-popup', '.ant-dropdown-menu', '.ant-select-dropdown',
      '.ant-dropdown', '.ant-menu-submenu', '.ant-menu',
      '.ant-popover', '.ant-tooltip', '.ant-popconfirm', '.ant-picker-dropdown',
      '.ant-cascader-menu', '.ant-picker-panel-container',
      // Element UI
      '.el-menu--popup', '.el-dropdown-menu', '.el-select-dropdown',
      '.el-picker-panel', '.el-date-picker', '.el-time-picker',
      '.el-popover', '.el-tooltip', '.el-cascader__dropdown-menu',
      // 通用 popup/portal 模式
      '[class*="popup"]', '[class*="dropdown"]', '[class*="submenu"]',
      '[class*="menu-popup"]', '[class*="select-dropdown"]',
      '[class*="popover"]', '[class*="tooltip"]', '[class*="picker"]',
      '[class*="overlay"]', '[class*="portal"]', '[class*="modal"]',
      '[class*="floating"]', '[class*="drawer"]',
      // ARIA 角色
      '[role="menu"]', '[role="listbox"]', '[role="tooltip"]',
      '[role="dialog"]', '[role="alertdialog"]',
    ]

    // 可能的 hover 触发元素（更严格的 ARIA 属性和已知框架类名）
    const hoverTriggerSelectors = [
      '[aria-haspopup="true"]',
      '[aria-haspopup="menu"]',
      '[aria-haspopup="listbox"]',
      '[aria-haspopup="dialog"]',
      '.ant-dropdown-trigger',
      '.el-dropdown__caret-button',
      '.dropdown-toggle',
    ]

    // 查找匹配的隐藏/半透明容器
    const hiddenContainers: { el: HTMLElement; originalStyle: string; trigger: HTMLElement }[] = []
    const seenContainers = new Set<HTMLElement>()

    for (const selector of hiddenContainerSelectors) {
      try {
        document.querySelectorAll(selector).forEach(node => {
          const container = node as HTMLElement
          if (seenContainers.has(container)) return
          const style = getComputedStyle(container)

          // 判断是否为隐藏状态
          const isHidden = style.display === 'none'
            || style.visibility === 'hidden'
            || parseFloat(style.opacity) === 0
            || style.pointerEvents === 'none' && style.zIndex === 'auto'

          if (!isHidden) return

          // 检查是否包含交互式子元素
          if (!container.querySelector('a, button, [role="menuitem"], [role="option"], [role="tab"], input, select, textarea, [role="button"], .clickable')) return

          seenContainers.add(container)

          // 找到关联的 hover 触发元素
          let trigger: HTMLElement = container
          for (const triggerSel of hoverTriggerSelectors) {
            try {
              const triggers = document.querySelectorAll(triggerSel)
              for (let i = 0; i < triggers.length; i++) {
                const t = triggers[i] as HTMLElement
                if (isElementAncestorOf(container, t) || container.contains(t)) {
                  trigger = t
                  break
                }
              }
            } catch { /* ignore */ }
            if (trigger !== container) break
          }

          hiddenContainers.push({
            el: container,
            originalStyle: container.getAttribute('style') || '',
            trigger,
          })
        })
      } catch { /* ignore */ }
    }

    console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} [discoverHoverElements] Found ${hiddenContainers.length} hidden/semi-hidden interactive containers`)

    if (hiddenContainers.length === 0) {
      console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} [discoverHoverElements] No hidden containers found, falling back to synthetic hover`)
      return discoverHoverElementsFallback(existingSelectors, ignoreSelectors)
    }

    // 临时显示所有隐藏容器，收集交互式元素
    let discoveredCount = 0
    for (const { el: container, originalStyle, trigger } of hiddenContainers) {
      // 强制显示容器
      container.style.display = 'block'
      container.style.visibility = 'visible'
      container.style.opacity = '1'
      container.style.pointerEvents = 'auto'
      container.style.zIndex = '99999'

      console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} [discoverHoverElements] Revealed container, collecting interactive children...`)

      // 等待渲染
      await sleep(200)

      // 收集新出现的交互式元素
      try {
        let containerElementsFound = 0
        document.querySelectorAll(INTERACTIVE_SELECTORS.BUTTONS + ',' + INTERACTIVE_SELECTORS.LINKS + ',' + INTERACTIVE_SELECTORS.FORM_CONTROLS + ',' + INTERACTIVE_SELECTORS.CLICKABLE).forEach(node => {
          const elem = node as HTMLElement
          if (!isElementVisible(elem) || shouldIgnore(elem, ignoreSelectors)) return

          const sel = getSelectorForElement(elem, true)
          if (existingSelectors.has(sel)) return // 已存在的元素，跳过

          const interactive = elementToInteractive(elem, 'click', true)
          if (interactive) {
            interactive.expectedNavigation = true
            interactive.text = '[hover]' + interactive.text
            interactive.hoverTriggerSelector = getSelectorForElement(trigger, true, true)
            hoverElements.push(interactive)
            discoveredCount++
            containerElementsFound++
            console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} [discoverHoverElements] Found hidden element via container: ${interactive.text}, selector: ${sel}`)
          }
          existingSelectors.add(sel)
        })
        console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} [discoverHoverElements] Container yielded ${containerElementsFound} new elements`)
      } catch (e) {
        console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} [discoverHoverElements] Error collecting elements from container:`, e)
      }

      // 恢复容器原始样式
      if (originalStyle) {
        container.setAttribute('style', originalStyle)
      } else {
        container.removeAttribute('style')
      }

      await sleep(100)
    }

    console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} [discoverHoverElements] Discovered ${discoveredCount} new elements from hidden containers`)
    
    // Collect unique trigger selectors that found new elements
    const uniqueTriggerSelectors = new Set<string>()
    for (const elem of hoverElements) {
      if (elem.hoverTriggerSelector) {
        uniqueTriggerSelectors.add(elem.hoverTriggerSelector)
      }
    }
    
    return {
      elements: hoverElements,
      triggerSelectors: Array.from(uniqueTriggerSelectors),
    }
  }

  /**
   * 降级方案：使用合成事件模拟 hover（对某些 JS 驱动的 SPA 可能有效）
   */
  async function discoverHoverElementsFallback(
    existingSelectors: Set<string>,
    ignoreSelectors: string[]
  ): Promise<InteractiveElement[]> {
    const hoverElements: InteractiveElement[] = []
    let discoveredCount = 0

    const hoverTriggers = [
      'nav a', 'nav li', 'nav [role="menuitem"]', 'nav [role="tab"]',
      '.menu-item', '.nav-item', '.dropdown-toggle', '.submenu',
      '[class*="menu"]', '[class*="nav"]', '[class*="dropdown"]',
      '[aria-haspopup="true"]', '[aria-expanded]',
    ]

    const triggerSet = new Set<HTMLElement>()
    for (const selector of hoverTriggers) {
      try {
        document.querySelectorAll(selector).forEach(node => {
          const elem = node as HTMLElement
          if (isElementVisible(elem) && !shouldIgnore(elem, ignoreSelectors)) {
            triggerSet.add(elem)
          }
        })
      } catch { /* ignore */ }
    }

    console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} [discoverHoverElementsFallback] Testing ${triggerSet.size} triggers with synthetic events`)

    let hoverIndex = 0
    for (const trigger of triggerSet) {
      hoverIndex++
      const rect = trigger.getBoundingClientRect()
      const triggerInfo = `hover#${hoverIndex} <${trigger.tagName}.${(trigger.className || '').toString().split(/\s+/).slice(0, 3).join('.')}>`

      if (rect.width === 0 || rect.height === 0) continue
      if (rect.width > window.innerWidth || rect.height > window.innerHeight) continue

      trigger.scrollIntoView({ behavior: 'auto', block: 'center' })
      await sleep(100)

      const centerX = Math.floor(rect.left + rect.width / 2)
      const centerY = Math.floor(rect.top + rect.height / 2)
      const beforeCount = document.querySelectorAll(INTERACTIVE_SELECTORS.BUTTONS + ',' + INTERACTIVE_SELECTORS.LINKS + ',' + INTERACTIVE_SELECTORS.FORM_CONTROLS + ',' + INTERACTIVE_SELECTORS.CLICKABLE).length

      // 合成事件序列
      trigger.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true, view: window, clientX: centerX, clientY: centerY, pointerType: 'mouse' }))
      trigger.dispatchEvent(new FocusEvent('focus', { bubbles: true, view: window }))
      trigger.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true, view: window, clientX: centerX, clientY: centerY }))
      trigger.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, view: window, clientX: centerX, clientY: centerY }))
      document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, view: window, clientX: centerX, clientY: centerY }))

      await sleep(800)

      // 收集所有现在可见的元素，即使它们之前可能不在 existingSelectors 中（因为之前是隐藏的）
      // Reduced logging: uncomment to see trigger collection info
      // console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} [discoverHoverElementsFallback] ${triggerInfo}: Collecting all visible elements after synthetic hover`)

      let newElementsFound = 0
      document.querySelectorAll(INTERACTIVE_SELECTORS.BUTTONS + ',' + INTERACTIVE_SELECTORS.LINKS + ',' + INTERACTIVE_SELECTORS.FORM_CONTROLS + ',' + INTERACTIVE_SELECTORS.CLICKABLE).forEach(node => {
        const elem = node as HTMLElement
        if (!isElementVisible(elem) || shouldIgnore(elem, ignoreSelectors)) return

        const sel = getSelectorForElement(elem, true)
        
        // 检查元素的文本和选择器组合是否已经在 hoverElements 中（避免重复）
        const alreadyAdded = hoverElements.some(e => e.selector === sel && e.text === '[hover]' + getElementText(elem) && e.hoverTriggerSelector === getSelectorForElement(trigger, true, true))
        if (alreadyAdded) return

        const interactive = elementToInteractive(elem, 'click', true)
        if (interactive) {
          interactive.expectedNavigation = true
          interactive.text = '[hover]' + interactive.text
          interactive.hoverTriggerSelector = getSelectorForElement(trigger, true, true)
          hoverElements.push(interactive)
          discoveredCount++
          newElementsFound++
          // Reduced logging: uncomment to see individual new elements
          // console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} [discoverHoverElementsFallback] New element via fallback hover: ${interactive.text}`)
        }
      })

      if (newElementsFound > 0) {
        console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} [discoverHoverElementsFallback] ${triggerInfo}: Found ${newElementsFound} new elements`)
      } else {
        // Reduced logging: uncomment to see triggers with no new elements
        // console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} [discoverHoverElementsFallback] ${triggerInfo}: No new elements found`)
      }

      trigger.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true, view: window, clientX: centerX, clientY: centerY, pointerType: 'mouse' }))
      trigger.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true, view: window, clientX: centerX, clientY: centerY }))
      await sleep(150)
    }

    console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} [discoverHoverElementsFallback] Discovered ${discoveredCount} new elements from synthetic hover`)
    
    // Collect unique trigger selectors that found new elements
    const uniqueTriggerSelectors = new Set<string>()
    for (const elem of hoverElements) {
      if (elem.hoverTriggerSelector) {
        uniqueTriggerSelectors.add(elem.hoverTriggerSelector)
      }
    }
    
    return {
      elements: hoverElements,
      triggerSelectors: Array.from(uniqueTriggerSelectors),
    }
  }

  function elementToInteractive(elem: HTMLElement, type: InteractionType, ignoreDynamicClasses = false): InteractiveElement | null {
    try {
      const rect = elem.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return null

      const href = elem.getAttribute('href')
      const text = getElementText(elem)

      return {
        id: `elem_${elementIdCounter++}`,
        type,
        selector: getSelectorForElement(elem, ignoreDynamicClasses),
        text: text.substring(0, 100),
        position: {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          top: rect.top,
          left: rect.left,
        },
        href: href || undefined,
        expectedNavigation: type === 'navigate' || type === 'submit' || elem.getAttribute('target') === '_blank',
        ariaLabel: elem.getAttribute('aria-label') || undefined,
        tagName: elem.tagName.toLowerCase(),
      }
    } catch (e) {
      return null
    }
  }

  function getElementText(elem: HTMLElement): string {
    const ariaLabel = elem.getAttribute('aria-label')
    if (ariaLabel) return ariaLabel
    const title = elem.getAttribute('title')
    if (title) return title
    const text = elem.textContent || ''
    return text.trim().split(/\s+/).join(' ').substring(0, 200)
  }

  /**
   * Ant Design 等框架的动态状态类（hover 时会变化，导致选择器失效）
   */
  const DYNAMIC_STATE_CLASSES = [
    'active', 'selected', 'open', 'visible', 'hover', 'highlight',
    'ant-menu-item-active', 'ant-menu-item-selected', 'ant-menu-submenu-open',
    'ant-menu-submenu-active', 'ant-menu-submenu-selected', 'ant-menu-item-only-child',
    'ant-menu-overflowed', 'ant-menu-overflow-item', 'ant-dropdown-trigger',
    'ant-tooltip-open', 'ant-btn-primary', 'ant-btn-default',
    'router-link-active', 'router-link-exact-active',
  ]

  function getSelectorForElement(elem: HTMLElement, ignoreDynamicClasses = false, preferUnique = false): string {
    if (elem.id) return `#${elem.id}`
    
    // If we prefer a unique selector, build a path with parent elements to ensure uniqueness
    if (preferUnique) {
      const path: string[] = []
      let current: HTMLElement | null = elem
      let depth = 0
      const maxDepth = 3 // Go up 3 levels to build a unique path
      
      while (current && depth < maxDepth) {
        const tag = current.tagName.toLowerCase()
        const parent = current.parentElement
        if (parent) {
          const siblings = Array.from(parent.children)
          const index = siblings.indexOf(current)
          path.unshift(`${tag}:nth-child(${index + 1})`)
        } else {
          path.unshift(tag)
        }
        current = parent
        depth++
      }
      
      return path.join(' > ')
    }

    let classSelector: string | null = null
    if (elem.className) {
      let classList: string[]
      if (typeof elem.className === 'string') {
        classList = elem.className.split(/\s+/)
      } else {
        classList = Array.from(elem.className)
      }
      if (ignoreDynamicClasses) {
        classList = classList.filter(c => !DYNAMIC_STATE_CLASSES.includes(c.toLowerCase()))
      }
      if (classList.length > 0) {
        const classes = classList.map(c => `.${c}`).join('')
        classSelector = `${elem.tagName.toLowerCase()}${classes}`
      }
    }

    // If the class selector matches multiple elements, use nth-child
    if (classSelector && document.querySelectorAll(classSelector).length > 1) {
      const tag = elem.tagName.toLowerCase()
      const siblings = Array.from(elem.parentElement?.children || [])
      const index = siblings.indexOf(elem)
      return `${tag}:nth-child(${index + 1})`
    }

    // Otherwise, use the class selector if available
    if (classSelector) {
      return classSelector
    }

    // Fallback to nth-child
    const tag = elem.tagName.toLowerCase()
    const siblings = Array.from(elem.parentElement?.children || [])
    const index = siblings.indexOf(elem)
    return `${tag}:nth-child(${index + 1})`
  }

  function isElementVisible(elem: HTMLElement): boolean {
    const style = window.getComputedStyle(elem)
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false
    const rect = elem.getBoundingClientRect()
    return rect.width > 0 && rect.height > 0
  }

  function shouldIgnore(elem: HTMLElement, selectors: string[]): boolean {
    for (const selector of selectors) {
      try {
        if (elem.matches(selector)) return true
      } catch (e) {
        // ignore
      }
    }
    return false
  }

  function deduplicate(elements: InteractiveElement[]): InteractiveElement[] {
    const seen = new Set<string>()
    const unique: InteractiveElement[] = []
    for (const elem of elements) {
      const key = `${elem.selector}|${elem.text}`
      if (!seen.has(key)) {
        seen.add(key)
        unique.push(elem)
      }
    }
    return unique
  }

  function sortByPosition(elements: InteractiveElement[]): InteractiveElement[] {
    return elements.sort((a, b) => {
      // hover 发现的元素优先（它们通常更容易被页面导航"挤掉"）
      const aIsHover = a.text.startsWith('[hover]')
      const bIsHover = b.text.startsWith('[hover]')
      if (aIsHover && !bIsHover) return -1
      if (!aIsHover && bIsHover) return 1
      // 同类型内按位置排序
      if (Math.abs(a.position.top - b.position.top) > 10) return a.position.top - b.position.top
      return a.position.left - b.position.left
    })
  }

  function sortByPositionForHoverPage(elements: InteractiveElement[]): InteractiveElement[] {
    return elements.sort((a, b) => {
      // 非 hover 发现的元素优先（下拉框中的元素）
      const aIsHover = a.text.startsWith('[hover]')
      const bIsHover = b.text.startsWith('[hover]')
      if (!aIsHover && bIsHover) return -1
      if (aIsHover && !bIsHover) return 1
      // 同类型内按位置排序
      if (Math.abs(a.position.top - b.position.top) > 10) return a.position.top - b.position.top
      return a.position.left - b.position.left
    })
  }

  // 收集所有直接可见的可交互元素
  elements.push(...queryElements(INTERACTIVE_SELECTORS.BUTTONS, 'click'))
  elements.push(...queryElements(INTERACTIVE_SELECTORS.LINKS, 'navigate'))
  elements.push(...queryElements(INTERACTIVE_SELECTORS.FORM_CONTROLS, 'input'))
  elements.push(...queryElements(INTERACTIVE_SELECTORS.CLICKABLE, 'click'))

  // 额外发现 hover 后才显示的隐藏可交互元素（已禁用，测试站点无悬停元素）
  // TODO: 启用悬停逻辑时恢复
  let hoverElements: InteractiveElement[] = []
  let hoverTriggerSelectors: string[] = []
  // if (!isHoverPage) {
  //   const result = await discoverHoverElements()
  //   hoverElements = result.elements
  //   hoverTriggerSelectors = result.triggerSelectors
  // }

  // 将 hover 元素放在列表后面，先处理正常可见元素
  if (hoverElements.length > 0) {
    if (isHoverPage) {
      // Should not happen since we skip hoverElements on hover pages
      return {
        elements: sortByPosition(deduplicate(elements)),
        hoverTriggerSelectors: [],
      }
    } else {
      console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} [analyzePage] Putting ${hoverElements.length} hover elements at the end of the list`)
      elements.push(...hoverElements)
    }
  }

  const finalElements = isHoverPage 
    ? sortByPosition(deduplicate(elements))
    : sortByPosition(deduplicate(elements))

  return {
    elements: finalElements,
    hoverTriggerSelectors,
  }
}

// ==================== CLICK ====================

/**
 * 点击元素并等待 URL 变化
 * 对于 <a> 标签，直接设置 window.location.href 确保同标签页导航
 * 导航成功后会发送 CONTENT_NAVIGATED 通知给 background
 */
export async function clickElement(selector: string): Promise<{ success: boolean; newURL?: string; navigated: boolean; error?: string }> {
  try {
    const domElement = document.querySelector(selector) as HTMLElement
    if (!domElement) {
      return { success: false, navigated: false, error: `Element not found: ${selector}` }
    }

    const oldURL = window.location.href

    // 滚动到元素
    domElement.scrollIntoView({ behavior: 'smooth', block: 'center' })
    await sleep(200)

    // 对于 <a> 标签，直接设置 window.location.href（避免任何 JS 拦截或新标签打开）
    if (domElement.tagName.toLowerCase() === 'a') {
      const anchor = domElement as HTMLAnchorElement
      const href = anchor.href || anchor.getAttribute('href')
      if (href && href !== '#' && !href.startsWith('javascript:')) {
        // 直接导航，绕过所有 onclick 和 window.open 拦截
        window.location.href = href
        const urlChanged = await waitForURLChange(oldURL, TIMING.INTERACTION_TIMEOUT)
        if (urlChanged) {
          const newURL = window.location.href
          notifyNavigation(newURL)
          return { success: true, newURL, navigated: true }
        }
        return { success: true, newURL: undefined, navigated: false }
      }
    }

    // 临时拦截 window.open（防止点击非 <a> 元素时弹出新标签页）
    let interceptedURL: string | null = null
    const originalWindowOpen = window.open
    window.open = function(url: string, _target?: string, _features?: string) {
      interceptedURL = url
      // 不打开新标签，而是在当前页面导航
      window.location.href = url
      return null as unknown as WindowProxy | null
    }

    // 对于非 <a> 元素（div、button、li 等），URL 通常不会变化，缩短等待时间
    const isAnchor = domElement.tagName.toLowerCase() === 'a'
    const urlChangeTimeout = isAnchor ? TIMING.INTERACTION_TIMEOUT : TIMING.NON_NAVIGATION_TIMEOUT

    try {
      // 模拟点击
      if (domElement.click) {
        domElement.click()
      } else {
        domElement.dispatchEvent(new MouseEvent('click', { view: window, bubbles: true, cancelable: true }))
      }

      // 等待 URL 变化（使用轮询而非 popstate，兼容 SPA 和硬导航）
      const urlChanged = await waitForURLChange(oldURL, urlChangeTimeout)

      if (urlChanged) {
        const newURL = window.location.href
        // 通知 background 发生了导航（用于消息响应丢失时的回退）
        notifyNavigation(newURL)
        return { success: true, newURL, navigated: true }
      }

      // 如果 window.open 被拦截，也认为导航发生
      if (interceptedURL) {
        const newURL = window.location.href
        notifyNavigation(newURL)
        return { success: true, newURL, navigated: true }
      }
    } finally {
      // 恢复原始 window.open
      window.open = originalWindowOpen
    }

    // 有些页面的点击操作会异步触发 window.open 或 location 变化，
    // 再等待一轮（给异步事件处理留出时间）
    if (!interceptedURL && isAnchor) {
      await sleep(500)
      const urlChangedDelayed = await waitForURLChange(oldURL, 3000)
      if (urlChangedDelayed) {
        const newURL = window.location.href
        notifyNavigation(newURL)
        return { success: true, newURL, navigated: true }
      }
    }

    // 即使没有 URL 变化，也认为点击成功（可能是页面内交互）
    return { success: true, newURL: undefined, navigated: false }
  } catch (e) {
    return { success: false, navigated: false, error: String(e) }
  }
}

/**
 * 通知 background 发生了导航
 * 即使消息响应丢失，background 也能通过这个通知知道新 URL
 */
function notifyNavigation(newURL: string): void {
  try {
    chrome.runtime.sendMessage({
      type: 'CONTENT_NAVIGATED',
      url: newURL,
    }).catch(() => {
      // 忽略发送失败（可能 navigation 过程中 port 已关闭）
    })
  } catch (e) {
    // 忽略
  }
}

// ==================== SCREENSHOT ====================

/**
 * 截取页面截图，返回 base64 data URL
 */
export async function captureScreenshot(): Promise<{ success: boolean; dataUrl?: string; error?: string }> {
  try {
    // 优先使用 html2canvas
    if (typeof (window as any).html2canvas !== 'undefined') {
      try {
        const canvas = await (window as any).html2canvas(document.body, {
          allowTaint: true,
          useCORS: true,
          scrollY: -window.scrollY,
          scale: 1,
          backgroundColor: '#ffffff',
        })
        const dataUrl = canvas.toDataURL('image/png')
        return { success: true, dataUrl }
      } catch (e) {
        console.warn(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} html2canvas failed, falling back to simple capture`, e)
      }
    }

    // 备选：简单 canvas 方案
    return captureSimpleScreenshot()
  } catch (e) {
    return { success: false, error: String(e) }
  }
}

function captureSimpleScreenshot(): Promise<{ success: boolean; dataUrl?: string; error?: string }> {
  return new Promise(resolve => {
    try {
      const canvas = document.createElement('canvas')
      canvas.width = document.documentElement.scrollWidth
      canvas.height = document.documentElement.scrollHeight

      const ctx = canvas.getContext('2d')
      if (!ctx) {
        return resolve({ success: false, error: 'Failed to get canvas context' })
      }

      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      ctx.fillStyle = '#000000'
      ctx.font = '12px Arial'
      ctx.fillText(`Page: ${window.location.href}`, 10, 30)
      ctx.fillText(`Time: ${new Date().toLocaleTimeString()}`, 10, 50)
      ctx.fillText(`Size: ${canvas.width}x${canvas.height}`, 10, 70)

      canvas.toBlob(blob => {
        if (blob) {
          const reader = new FileReader()
          reader.onloadend = () => resolve({ success: true, dataUrl: reader.result as string })
          reader.readAsDataURL(blob)
        } else {
          resolve({ success: false, error: 'Canvas toBlob returned null' })
        }
      }, 'image/png', 0.8)
    } catch (e) {
      resolve({ success: false, error: String(e) })
    }
  })
}

// ==================== GO_BACK ====================

/**
 * 执行 history.back()
 */
export async function goBack(): Promise<{ success: boolean; newURL: string }> {
  const oldURL = window.location.href
  window.history.back()
  await sleep(TIMING.PAGE_LOAD_TIMEOUT)
  await waitForURLChange(oldURL, 3000)
  const newURL = window.location.href
  // 通知 background URL 变化
  if (newURL !== oldURL) {
    notifyNavigation(newURL)
  }
  return { success: true, newURL }
}

// ==================== UTILITY ====================

/**
 * 获取当前 URL
 */
export function getCurrentURL(): string {
  return window.location.href
}

/**
 * 等待 URL 变化（轮询 location.href）
 * 兼容硬导航和 SPA pushState
 */
export function waitForURLChange(oldURL: string, timeoutMs: number = TIMING.INTERACTION_TIMEOUT): Promise<boolean> {
  return new Promise(resolve => {
    const startTime = Date.now()
    const interval = setInterval(() => {
      if (window.location.href !== oldURL) {
        clearInterval(interval)
        resolve(true)
      } else if (Date.now() - startTime >= timeoutMs) {
        clearInterval(interval)
        resolve(false)
      }
    }, 100)
  })
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}
