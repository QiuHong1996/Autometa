import { initPageController } from '@/agent/RemotePageController.content'
import { analyzePage, clickElement, captureScreenshot, goBack, getCurrentURL } from '@/modules/DeepSearch/ContentDOMHandler'
import { DEFAULT_TEST_CONFIG } from '@/modules/DeepSearch/constants'

const DEBUG_PREFIX = '[Content]'

// 拦截 console.log 和 console.error，转发到 background.ts 保存日志
const originalLog = console.log
const originalError = console.error

function forwardLogToBackground(type: 'log' | 'error', args: any[]) {
	try {
		chrome.runtime.sendMessage({
			type: 'DEEP_SEARCH_LOG',
			logType: type,
			message: args.map(arg => String(arg)).join(' '),
			timestamp: new Date().toLocaleTimeString()
		}).catch(() => {
			// 忽略发送失败
		})
	} catch (e) {
		// 忽略任何错误
	}
}

// 覆盖 console.log
console.log = function(...args: any[]) {
	const message = args.map(arg => String(arg)).join(' ')
	if (message.includes('[DeepSearch]') || message.includes('[Content]')) {
		forwardLogToBackground('log', args)
	}
	return originalLog.apply(console, args)
}

// 覆盖 console.error
console.error = function(...args: any[]) {
	const message = args.map(arg => String(arg)).join(' ')
	if (message.includes('[DeepSearch]') || message.includes('[Content]')) {
		forwardLogToBackground('error', args)
	}
	return originalError.apply(console, args)
}

// 网络捕获状态
let isCapturingNetwork = false
let isCapturingWebKB = false
let mainWorldScriptInjected = false

// 悬停保持状态
let isHoldingHover = false
let heldHoverElement: HTMLElement | null = null
let hoverStyleElement: HTMLStyleElement | null = null

// v7.5: DOM 引用 baseline，用于对比 hover 前后的元素变化
let baselineElements = new Set<HTMLElement>()
let baselineElementIds = new Set<number>() // 用于日志输出的 ID

// v7.6: hover trigger DOM 引用缓存，用于 Stage 1/1.5
// ANALYZE 阶段直接持有 DOM 引用，Stage 1/1.5 通过 ID 查找，避免选择器匹配到错误元素
let hoverTriggerCache = new Map<number, HTMLElement>()
let hoverTriggerIdCounter = 0

// 追踪最后点击的元素信息
let lastClickedElement: {
	text: string
	type: string
	timestamp: number
} | null = null

// 监听用户在页面上的点击
document.addEventListener('click', (event) => {
	const target = event.target as HTMLElement
	if (!target) return

	let text = ''
	let type = target.tagName.toLowerCase()

	if (target.textContent) {
		text = target.textContent.trim().substring(0, 50)
	}

	if (target instanceof HTMLInputElement || target instanceof HTMLButtonElement) {
		text = target.value || target.placeholder || text
	}

	if (target instanceof HTMLAnchorElement) {
		text = target.textContent?.trim() || target.title || ''
	}

	lastClickedElement = {
		text,
		type,
		timestamp: Date.now()
	}

	console.log(`${DEBUG_PREFIX} [click] User clicked on ${type} element:`, lastClickedElement)
}, true)

console.log(`${DEBUG_PREFIX} Content script loaded, initializing...`)

// 发送捕获的请求信息到后台（接口安全检查）
function sendCapturedRequest(data: any) {
  console.log(`${DEBUG_PREFIX} [sendCapturedRequest] Sending captured request:`, data)
  chrome.runtime.sendMessage({
    type: 'SECURITY_CHECK',
    action: 'captured_request',
    payload: data
  }).then((response) => {
    console.log(`${DEBUG_PREFIX} [sendCapturedRequest] Message sent successfully, response:`, response)
  }).catch(err => {
    console.error(`${DEBUG_PREFIX} [sendCapturedRequest] Failed to send captured request:`, err)
  })
}

// 发送捕获的请求信息到后台（网页知识库）
function sendWebKBCapturedRequest(data: any) {
  console.log(`${DEBUG_PREFIX} [sendWebKBCapturedRequest] Sending WEB_KB captured request:`, data)
  chrome.runtime.sendMessage({
    type: 'WEB_KNOWLEDGE_BASE',
    action: 'captured_request',
    payload: data
  }).then((response) => {
    console.log(`${DEBUG_PREFIX} [sendWebKBCapturedRequest] Message sent successfully, response:`, response)
  }).catch(err => {
    console.error(`${DEBUG_PREFIX} [sendWebKBCapturedRequest] Failed to send captured request:`, err)
  })
}

// 注入主世界脚本
function injectMainWorldScript() {
  if (mainWorldScriptInjected) {
    console.log(`${DEBUG_PREFIX} [injectMainWorldScript] Main world script already injected, skipping`)
    return
  }
  console.log(`${DEBUG_PREFIX} [injectMainWorldScript] Injecting main world script...`)

  const script = document.createElement('script')
  script.src = chrome.runtime.getURL('security-capture-main-world.js')
  script.onload = () => {
    mainWorldScriptInjected = true
    console.log(`${DEBUG_PREFIX} [injectMainWorldScript] Main world script injected successfully`)
  }
  script.onerror = (err) => {
    console.error(`${DEBUG_PREFIX} [injectMainWorldScript] Failed to inject main world script:`, err)
  }
  (document.head || document.documentElement).appendChild(script)
}

/**
 * 注入主世界脚本并等待加载完成后发送 start_capture
 * 用于导航后的安全捕获重建
 */
function injectMainWorldScriptAndWait(callback: () => void) {
  console.log(`${DEBUG_PREFIX} [injectMainWorldScriptAndWait] Injecting and waiting for script load...`)

  // 移除可能残留的旧脚本实例
  const existing = document.querySelector('script[src*="security-capture-main-world"]')
  if (existing) {
    existing.remove()
    console.log(`${DEBUG_PREFIX} [injectMainWorldScriptAndWait] Removed existing script`)
  }

  const script = document.createElement('script')
  script.src = chrome.runtime.getURL('security-capture-main-world.js')
  script.onload = () => {
    mainWorldScriptInjected = true
    console.log(`${DEBUG_PREFIX} [injectMainWorldScriptAndWait] Script loaded, calling callback`)
    callback()
  }
  script.onerror = (err) => {
    console.error(`${DEBUG_PREFIX} [injectMainWorldScriptAndWait] Failed to load script:`, err)
  }
  (document.head || document.documentElement).appendChild(script)
}

// 向主世界发送控制消息
function sendControlMessageToMainWorld(action: string) {
  console.log(`${DEBUG_PREFIX} [sendControlMessageToMainWorld] Sending control message:`, action)
  window.postMessage({
    type: 'SECURITY_CAPTURE_CONTROL',
    action
  }, '*')
}

// 监听来自主世界的消息
window.addEventListener('message', (event) => {
  if (event.source !== window) return
  if (!event.data || typeof event.data.type !== 'string') return

  // 处理安全捕获日志（用于调试）
  if (event.data.type === 'SECURITY_CAPTURE_LOG') {
    console.log(`${DEBUG_PREFIX} [SecurityCaptureLog] ${event.data.payload?.message || 'no message'}`)
    return
  }

  // 处理捕获就绪通知
  if (event.data.type === 'CAPTURE_READY') {
    console.log(`${DEBUG_PREFIX} [window.onMessage] Main world capture ready`)
    return
  }

  // 处理安全捕获的请求数据
  if (event.data.type !== 'SECURITY_CAPTURE') return

  const payload = event.data.payload
  // 忽略非请求数据（如 CAPTURE_READY 通知）
  if (!payload || typeof payload !== 'object' || !payload.url) return

  console.log(`${DEBUG_PREFIX} [window.onMessage] Forwarding captured request to background:`, payload.url)

  // 转发到 background（无条件转发，不再依赖 isCapturingNetwork 状态）
  sendCapturedRequest(payload)

  // 额外发送到网页知识库（保持双通道）
  sendWebKBCapturedRequest(payload)
})

// 开始捕获网络请求
function startNetworkCapture() {
  console.log(`${DEBUG_PREFIX} [startNetworkCapture] Starting network capture, current state:`, { isCapturingNetwork })
  if (isCapturingNetwork) {
    console.log(`${DEBUG_PREFIX} [startNetworkCapture] Already capturing, skipping`)
    return
  }

  // 直接注入脚本，等待 onload 后再发送 start_capture
  injectMainWorldScriptAndWait(() => {
    isCapturingNetwork = true
    sendControlMessageToMainWorld('start_capture')
    console.log(`${DEBUG_PREFIX} [startNetworkCapture] Network capture started successfully (after script load)`)
  })
}

// 停止捕获网络请求
function stopNetworkCapture() {
  console.log(`${DEBUG_PREFIX} [stopNetworkCapture] Stopping network capture, current state:`, { isCapturingNetwork })
  if (!isCapturingNetwork) {
    console.log(`${DEBUG_PREFIX} [stopNetworkCapture] Not capturing, skipping`)
    return
  }
  isCapturingNetwork = false
  if (!isCapturingWebKB) {
    sendControlMessageToMainWorld('stop_capture')
  }
  console.log(`${DEBUG_PREFIX} [stopNetworkCapture] Network capture stopped successfully`)
}

// 开始捕获网络请求（网页知识库）
function startWebKBCapture() {
  console.log(`${DEBUG_PREFIX} [startWebKBCapture] Starting WEB_KB capture, current state:`, { isCapturingWebKB })
  if (isCapturingWebKB) {
    console.log(`${DEBUG_PREFIX} [startWebKBCapture] Already capturing WEB_KB, skipping`)
    return
  }

  injectMainWorldScript()

  setTimeout(() => {
    isCapturingWebKB = true
    if (!isCapturingNetwork) {
      sendControlMessageToMainWorld('start_capture')
    }
    console.log(`${DEBUG_PREFIX} [startWebKBCapture] WEB_KB capture started successfully`)
  }, 200)
}

// 停止捕获网络请求（网页知识库）
function stopWebKBCapture() {
  console.log(`${DEBUG_PREFIX} [stopWebKBCapture] Stopping WEB_KB capture, current state:`, { isCapturingWebKB })
  if (!isCapturingWebKB) {
    console.log(`${DEBUG_PREFIX} [stopWebKBCapture] Not capturing WEB_KB, skipping`)
    return
  }
  isCapturingWebKB = false
  if (!isCapturingNetwork) {
    sendControlMessageToMainWorld('stop_capture')
  }
  console.log(`${DEBUG_PREFIX} [stopWebKBCapture] WEB_KB capture stopped successfully`)
}

export default defineContentScript({
	matches: ['<all_urls>'],
	runAt: 'document_end',

	main() {
		console.debug(`${DEBUG_PREFIX} Loaded on ${window.location.href}`)
		console.log(`${DEBUG_PREFIX} [main] Initializing content script...`)

		// 通知 background content script 已就绪（用于 DFS 重试机制）
		try {
			chrome.runtime.sendMessage({ type: 'CONTENT_SCRIPT_READY' }).catch(() => {})
		} catch (e) {
			// ignore
		}

		initPageController()

		// 监听来自后台的消息
		console.log(`${DEBUG_PREFIX} [main] Adding message listener...`)
		chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
			console.log(`${DEBUG_PREFIX} [onMessage] Received message:`, { message, sender })

			// 处理获取最后点击元素的请求
			if (message.type === 'GET_LAST_CLICKED_ELEMENT') {
				console.log(`${DEBUG_PREFIX} [onMessage] Handling GET_LAST_CLICKED_ELEMENT request`)
				sendResponse({ element: lastClickedElement })
				return true
			}

			// 处理接口安全检查消息
			if (message.type === 'SECURITY_CHECK') {
				console.log(`${DEBUG_PREFIX} [onMessage] Handling SECURITY_CHECK action:`, message.action)
				switch (message.action) {
					case 'start_capture':
						console.log(`${DEBUG_PREFIX} [onMessage] Calling startNetworkCapture()`)
						startNetworkCapture()
						sendResponse({ success: true })
						break
					case 'stop_capture':
						console.log(`${DEBUG_PREFIX} [onMessage] Calling stopNetworkCapture()`)
						stopNetworkCapture()
						sendResponse({ success: true })
						break
					default:
						console.log(`${DEBUG_PREFIX} [onMessage] Unknown action:`, message.action)
						sendResponse({ success: false, error: 'Unknown action' })
				}
				return true
			}

			// 处理网页知识库消息
			if (message.type === 'WEB_KNOWLEDGE_BASE') {
				console.log(`${DEBUG_PREFIX} [onMessage] Handling WEB_KNOWLEDGE_BASE action:`, message.action)
				switch (message.action) {
					case 'start_capture':
						console.log(`${DEBUG_PREFIX} [onMessage] Calling startWebKBCapture()`)
						startWebKBCapture()
						sendResponse({ success: true })
						break
					case 'stop_capture':
						console.log(`${DEBUG_PREFIX} [onMessage] Calling stopWebKBCapture()`)
						stopWebKBCapture()
						sendResponse({ success: true })
						break
					default:
						console.log(`${DEBUG_PREFIX} [onMessage] Unknown WEB_KB action:`, message.action)
						sendResponse({ success: false, error: 'Unknown action' })
				}
				return true
			}

			// 处理 DFS 无状态操作请求（来自 BackgroundDFS）
			if (message.type === 'DFS_ACTION') {
				console.log(`${DEBUG_PREFIX} [onMessage] Handling DFS_ACTION:`, message.action)
				handleDFSAction(message).then(sendResponse).catch(err => {
					console.error(`${DEBUG_PREFIX} [onMessage] DFS_ACTION error:`, err)
					sendResponse({ success: false, error: String(err) })
				})
				return true // 异步响应
			}

			console.log(`${DEBUG_PREFIX} [onMessage] Ignoring message, unknown type:`, message.type)
			return
		})
		console.log(`${DEBUG_PREFIX} [main] Message listener added successfully`)

		// if auth token matches, expose agent to page
		chrome.storage.local.get('PageAgentExtUserAuthToken').then((result) => {
			const extToken = result.PageAgentExtUserAuthToken
			if (!extToken) return

			const pageToken = localStorage.getItem('PageAgentExtUserAuthToken')
			if (!pageToken) return

			if (pageToken !== extToken) return

			console.log('[PageAgentExt]: Auth tokens match. Exposing agent to page.')

			exposeAgentToPage().then(
				() => injectScript('/main-world.js')
			)
		})
	},
})

// ==================== DFS Action Handler ====================

async function handleDFSAction(message: any): Promise<any> {
	switch (message.action) {
		case 'ANALYZE': {
			const result = await analyzePage(message.ignoreSelectors || DEFAULT_TEST_CONFIG.ignoreSelectors, message.isHoverPage || false)
			return { elements: result.elements, hoverTriggerSelectors: result.hoverTriggerSelectors }
		}

		case 'CLICK': {
			return await clickElement(message.selector)
		}

		case 'SCREENSHOT': {
			return await captureScreenshot()
		}

		case 'GO_BACK': {
			return await goBack()
		}

		case 'GET_URL': {
			return { url: getCurrentURL() }
		}

		case 'PING': {
			return { alive: true }
		}

		case 'INJECT_SECURITY_CAPTURE': {
			// 通过 <script> 标签注入主世界脚本
			// 比 chrome.scripting.executeScript (world: MAIN) 的 document_idle 更早执行
			// 等待脚本加载完成后再发送 start_capture，确保消息监听器已就绪
			injectMainWorldScriptAndWait(() => {
				// 脚本已加载完成，消息监听器已就绪
				window.postMessage({ type: 'SECURITY_CAPTURE_CONTROL', action: 'start_capture' }, '*')
				console.log(`${DEBUG_PREFIX} [INJECT_SECURITY_CAPTURE] start_capture sent after script load`)
			})
			return { success: true }
		}

		case 'REPLAY_HOVER': {
			const trigger = document.querySelector(message.selector)
			if (!trigger) {
				return { success: false, error: 'Hover trigger not found: ' + message.selector }
			}
			// 先将元素滚动到视口中心
			trigger.scrollIntoView({ behavior: 'auto', block: 'center' })
			await new Promise(r => setTimeout(r, 100))
			const rect = trigger.getBoundingClientRect()
			const centerX = Math.floor(rect.left + rect.width / 2)
			const centerY = Math.floor(rect.top + rect.height / 2)
			trigger.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true, view: window, clientX: centerX, clientY: centerY, pointerType: 'mouse' }))
			trigger.dispatchEvent(new FocusEvent('focus', { bubbles: true, view: window }))
			trigger.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true, view: window, clientX: centerX, clientY: centerY }))
			trigger.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, view: window, clientX: centerX, clientY: centerY }))
			document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, view: window, clientX: centerX, clientY: centerY }))
			await new Promise(r => setTimeout(r, 800)) // 等待 CSS 过渡动画完成
			return { success: true }
		}

		case 'HOLD_HOVER': {
			// 先释放之前的悬停（如果有）
			if (isHoldingHover) {
				releaseHover()
			}

			const trigger = document.querySelector(message.selector) as HTMLElement
			if (!trigger) {
				return { success: false, error: 'Hover trigger not found: ' + message.selector }
			}

			heldHoverElement = trigger
			isHoldingHover = true

			// 1. 先将元素滚动到视口中心（与 discoverHoverElementsFallback 一致）
			trigger.scrollIntoView({ behavior: 'auto', block: 'center' })
			await new Promise(r => setTimeout(r, 100))

			// 2. 发送悬停事件（与 discoverHoverElementsFallback 完全一致的事件序列，包含 view: window）
			const rect = trigger.getBoundingClientRect()
			const centerX = Math.floor(rect.left + rect.width / 2)
			const centerY = Math.floor(rect.top + rect.height / 2)
			trigger.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true, view: window, clientX: centerX, clientY: centerY, pointerType: 'mouse' }))
			trigger.dispatchEvent(new FocusEvent('focus', { bubbles: true, view: window }))
			trigger.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true, view: window, clientX: centerX, clientY: centerY }))
			trigger.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, view: window, clientX: centerX, clientY: centerY }))
			document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, view: window, clientX: centerX, clientY: centerY }))

			// 3. 创建 CSS 强制保持 hover 状态
			// 这会覆盖页面的 :hover 伪类，防止鼠标离开时下拉框消失
			hoverStyleElement = document.createElement('style')
			hoverStyleElement.id = 'page-agent-hold-hover'
			
			// 获取元素的选择器，用于 CSS 规则
			const elementSelector = getElementSelector(trigger)
			
			// 强制设置 :hover 样式，并防止下拉框消失
			hoverStyleElement.textContent = `
				/* 强制触发元素保持 hover 状态 */
				${elementSelector} {
					pointer-events: auto !important;
				}
				
				/* 防止下拉框消失：强制保持 visibility/display/opacity */
				*[style*="display: none"], 
				*[style*="visibility: hidden"], 
				*[style*="opacity: 0"] {
					display: block !important;
					visibility: visible !important;
					opacity: 1 !important;
					pointer-events: auto !important;
				}
				
				/* 常见的下拉框类名，强制保持显示 */
				.ant-dropdown-menu, .ant-dropdown, .ant-menu-submenu-popup,
				.el-dropdown-menu, .el-select-dropdown,
				[class*="dropdown"], [class*="popup"], [class*="popover"] {
					display: block !important;
					visibility: visible !important;
					opacity: 1 !important;
					pointer-events: auto !important;
				}
			`
			document.head.appendChild(hoverStyleElement)

			console.log(`${DEBUG_PREFIX} [HOLD_HOVER] Holding hover on:`, elementSelector)
			await new Promise(r => setTimeout(r, 1200)) // 等待更长时间，确保下拉框完全渲染
			return { success: true }
		}

		case 'GET_ELEMENT_RECT': {
			// v7.6: 优先使用缓存的 DOM 引用，避免选择器匹配错误
			let elem: HTMLElement | null = null
			const triggerId = message.triggerId as number | undefined
			if (triggerId !== undefined) {
				elem = hoverTriggerCache.get(triggerId) || null
			}
			if (!elem) {
				elem = document.querySelector(message.selector) as HTMLElement
			}
			if (!elem) {
				return { success: false, error: 'Element not found: ' + message.selector }
			}
			const rect = elem.getBoundingClientRect()
			return {
				success: true,
				rect: {
					left: Math.floor(rect.left),
					top: Math.floor(rect.top),
					width: Math.floor(rect.width),
					height: Math.floor(rect.height),
					centerX: Math.floor(rect.left + rect.width / 2),
					centerY: Math.floor(rect.top + rect.height / 2),
				},
			}
		}

		case 'DETECT_POPUP': {
			// 检测页面上是否存在弹窗/模态框对话框
			const popupSelectors = [
				'[role="dialog"]', '[role="alertdialog"]', '[role="alert"]',
				'.ant-modal', '.ant-modal-wrap', '.el-dialog', '.el-message-box',
				'.modal', '.modal-dialog', '.v-modal',
			]
			const popupButtons: Array<{ selector: string; text: string }> = []
			let popupPresent = false

			for (const sel of popupSelectors) {
				const popup = document.querySelector(sel) as HTMLElement
				if (!popup) continue
				const style = getComputedStyle(popup)
				if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue

				// 弹窗存在，提取其中的按钮
				popupPresent = true
				const btns = popup.querySelectorAll('button, [role="button"], .ant-modal-close, .el-dialog__close, .el-message-box__close, [class*="close"], [class*="cancel"], [class*="confirm"], [class*="ok"], a.ant-btn, button')
				let btnCounter = 0
				btns.forEach(btn => {
					const el = btn as HTMLElement
					if (!el.offsetParent) return // 隐藏元素跳过
					const text = (el.textContent || el.getAttribute('aria-label') || '').trim().substring(0, 50)
					const btnSel = getElementSelector(el)
					popupButtons.push({ selector: btnSel, text })
					btnCounter++
				})
				break // 找到第一个可见弹窗就停止
			}

			if (popupPresent) {
				console.log(`${DEBUG_PREFIX} [DETECT_POPUP] Popup detected with ${popupButtons.length} buttons`)
			}
			return { present: popupPresent, buttons: popupButtons }
		}

		case 'CLEAR_HOVER_TRIGGER_CACHE': {
			// v7.6: 清除 ANALYZE 阶段缓存，防止跨 DFS 运行使用过期引用
			hoverTriggerCache.clear()
			hoverTriggerIdCounter = 0
			console.log(`${DEBUG_PREFIX} [CLEAR_HOVER_TRIGGER_CACHE] Cache cleared`)
			return { success: true }
		}

		case 'GET_HOVER_TRIGGER_ID': {
			// v7.6: 在 ANALYZE 阶段获取 hover trigger 的 DOM 引用 ID
			// Stage 1/1.5 通过这个 ID 查找正确的 DOM 引用，而不是重新用选择器查找
			const elem = document.querySelector(message.selector) as HTMLElement
			if (!elem) {
				return { success: false, error: 'Element not found: ' + message.selector }
			}
			const triggerId = ++hoverTriggerIdCounter
			hoverTriggerCache.set(triggerId, elem)
			console.log(`${DEBUG_PREFIX} [GET_HOVER_TRIGGER_ID] Cached hover trigger #${triggerId} for "${message.selector}"`)
			return { success: true, triggerId }
		}

		case 'DISPATCH_HOVER_EVENTS': {
			// v7.6: 优先使用缓存的 DOM 引用（来自 ANALYZE 阶段），避免选择器匹配到错误元素
			let elem: HTMLElement | null = null
			const triggerId = message.triggerId as number | undefined
			if (triggerId !== undefined) {
				elem = hoverTriggerCache.get(triggerId) || null
				if (!elem) {
					console.error(`${DEBUG_PREFIX} [DISPATCH_HOVER_EVENTS] Cached trigger #${triggerId} not found`)
					return { success: false, error: 'Cached trigger not found' }
				}
			} else {
				// 降级：用选择器查找
				elem = document.querySelector(message.selector) as HTMLElement
				if (!elem) {
					console.error(`${DEBUG_PREFIX} [DISPATCH_HOVER_EVENTS] Element not found: ${message.selector}`)
					return { success: false, error: 'Element not found: ' + message.selector }
				}
			}

			const rect = elem.getBoundingClientRect()
			if (rect.width === 0 || rect.height === 0) {
				console.error(`${DEBUG_PREFIX} [DISPATCH_HOVER_EVENTS] Element has zero size`, rect)
				return { success: false, error: 'Element has zero size' }
			}

			// v7.5 关键修复：先将元素滚动到视口中心，与 discoverHoverElementsFallback 一致
			// 不在视口内的元素，下拉框可能不会打开（Element UI 的视口检测）
			elem.scrollIntoView({ behavior: 'auto', block: 'center' })
			await new Promise(r => setTimeout(r, 100))

			// 重新获取坐标（滚动后坐标可能变化）
			const newRect = elem.getBoundingClientRect()
			const cx = Math.floor(newRect.left + newRect.width / 2)
			const cy = Math.floor(newRect.top + newRect.height / 2)

			// 记录 dispatch 前的状态（HTML、CSS、可见元素）
			console.log(`${DEBUG_PREFIX} [DISPATCH_HOVER_EVENTS] Capturing before state...`);
			const beforeHTML = document.body.innerHTML.substring(0, 50000); // 截取前50KB
			const beforeStyles = Array.from(document.querySelectorAll('style')).map(s => s.innerHTML).join('\n').substring(0, 50000); // 截取前50KB
			const beforeVisibleElements = getVisibleInteractiveElements();
			
			console.log(`${DEBUG_PREFIX} [DISPATCH_HOVER_EVENTS] Before state captured: ${beforeVisibleElements.length} visible elements`);

			// 按真实鼠标事件顺序发送（与 discoverHoverElementsFallback 完全一致）
			elem.dispatchEvent(new PointerEvent('pointerenter', { bubbles: true, view: window, clientX: cx, clientY: cy, pointerType: 'mouse' }))
			elem.dispatchEvent(new FocusEvent('focus', { bubbles: true, view: window }))
			elem.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true, view: window, clientX: cx, clientY: cy }))
			elem.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, view: window, clientX: cx, clientY: cy }))
			document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, view: window, clientX: cx, clientY: cy }))

			// 等待后检查效果（增加等待时间到1500ms）
			await new Promise(r => setTimeout(r, 1500));
			
			// 记录 dispatch 后的状态
			console.log(`${DEBUG_PREFIX} [DISPATCH_HOVER_EVENTS] Capturing after state...`);
			const afterHTML = document.body.innerHTML.substring(0, 50000);
			const afterStyles = Array.from(document.querySelectorAll('style')).map(s => s.innerHTML).join('\n').substring(0, 50000);
			const afterVisibleElements = getVisibleInteractiveElements();
			
			// 计算变化
			const newVisibleElements = afterVisibleElements.filter(el => !beforeVisibleElements.some(before => 
				before.selector === el.selector && before.text === el.text
			));
			
			const logPrefix = triggerId !== undefined ? `trigger#${triggerId}` : `"${message.selector}"`;
			console.log(`${DEBUG_PREFIX} [DISPATCH_HOVER_EVENTS] Dispatched on ${logPrefix}`);
			console.log(`${DEBUG_PREFIX} [DISPATCH_HOVER_EVENTS] Before visible elements: ${beforeVisibleElements.length}`);
			console.log(`${DEBUG_PREFIX} [DISPATCH_HOVER_EVENTS] After visible elements: ${afterVisibleElements.length}`);
			console.log(`${DEBUG_PREFIX} [DISPATCH_HOVER_EVENTS] New visible elements: ${newVisibleElements.length}`);
			
			// 日志输出新增可见元素
			if (newVisibleElements.length > 0) {
				console.log(`${DEBUG_PREFIX} [DISPATCH_HOVER_EVENTS] New visible elements:`);
				newVisibleElements.forEach((el, i) => {
					console.log(`${DEBUG_PREFIX}   [${i}] <${el.tag}> "${el.text}" selector=${el.selector}`);
				});
			}

			return { 
				success: true, 
				beforeHTML, 
				beforeStyles, 
				afterHTML, 
				afterStyles, 
				newVisibleElements 
			}
		}

		case 'GET_FULL_VISIBLE_BASELINE': {
			// v7.5: 捕获所有可见元素的 DOM 引用（不是选择器字符串）
			// 用对象引用对比，避免 nth-child 选择器碰撞问题
			const allSelector = 'a, button, input, select, textarea, div, span, li, ul, ol, p, h1, h2, h3, h4, h5, h6, img, [role="menuitem"], [role="option"], [role="menu"], [role="listbox"]'
			baselineElements.clear()
			baselineElementIds.clear()
			const baselineTags: string[] = []
			const baselineTexts: { tag: string; text: string; id: number }[] = []

			try {
				document.querySelectorAll(allSelector).forEach(node => {
					try {
						const elem = node as HTMLElement
						if (elem.offsetWidth > 0 && elem.offsetHeight > 0) {
							baselineElements.add(elem)
							const elemId = (elem as any).__pageAgentId || ((elem as any).__pageAgentId = ++(window as any).__pageAgentIdCounter || 0)
							if (!(window as any).__pageAgentIdCounter) (window as any).__pageAgentIdCounter = 0
							baselineElementIds.add(elemId)
							baselineTags.push(elem.tagName.toLowerCase())
							const text = (elem.textContent || '').trim().substring(0, 50)
							if (text) baselineTexts.push({ tag: elem.tagName.toLowerCase(), text, id: elemId })
						}
					} catch { /* 跳过单个无效元素 */ }
				})
			} catch (e) {
				console.error(`${DEBUG_PREFIX} [GET_FULL_VISIBLE_BASELINE] querySelectorAll failed:`, e)
			}
			console.log(`${DEBUG_PREFIX} [GET_FULL_VISIBLE_BASELINE] Captured ${baselineElements.size} baseline elements, tags: ${JSON.stringify(Object.entries(baselineTags.reduce((acc, t) => ({ ...acc, [t]: (acc[t] || 0) + 1 }), {})))}`)
			console.log(`${DEBUG_PREFIX} [GET_FULL_VISIBLE_BASELINE] Sample elements: ${baselineTexts.slice(0, 10).map(t => `[${t.tag}] "${t.text}"`).join(', ')}`)
			return { success: true, count: baselineElements.size }
		}

		case 'GET_DROPDOWN_CONTAINER': {
			// v7.6: 优先使用缓存的 DOM 引用查找 trigger
			let trigger: HTMLElement | null = null
			const triggerId = message.triggerId as number | undefined
			if (triggerId !== undefined) {
				trigger = hoverTriggerCache.get(triggerId) || null
			}
			if (!trigger) {
				trigger = document.querySelector(message.selector) as HTMLElement
			}
			if (!trigger) {
				return { success: false, error: 'Trigger not found: ' + message.selector }
			}

			const triggerRect = trigger.getBoundingClientRect()

			// 查询页面上所有元素（不管是否可见）
			const allSelector = 'a[href]:not([href="#"]), button, [role="menuitem"], [role="option"], [role="menu"], [role="listbox"], [role="tooltip"], [role="dialog"], input, select, textarea, a, div, span, li, ul, ol'
			const allElems = document.querySelectorAll(allSelector)
			console.log(`${DEBUG_PREFIX} [GET_DROPDOWN_CONTAINER] Total DOM elements matching query: ${allElems.length}`)

			// 找出不在 baseline 中的新增元素（DOM 引用对比）
			const newElements: HTMLElement[] = []
			let inBaselineCount = 0
			let hiddenCount = 0
			let emptyTextCount = 0
			let smallSizeCount = 0

			for (let i = 0; i < allElems.length; i++) {
				const elem = allElems[i] as HTMLElement

				// 检查是否在 baseline 中（DOM 引用对比）
				if (baselineElements.has(elem)) {
					inBaselineCount++
					continue
				}

				// 新增元素：检查是否可见
				if (!isElementVisibleForDropdown(elem)) {
					hiddenCount++
					continue
				}

				const text = (elem.textContent || '').trim().split(/\s+/).join(' ').substring(0, 200)
				if (!text || text.length < 1) {
					emptyTextCount++
					continue
				}

				const rect = elem.getBoundingClientRect()
				if (rect.width < 3 || rect.height < 3) {
					smallSizeCount++
					continue
				}

				// 这是一个新增的可见元素
				newElements.push(elem)
			}

			console.log(`${DEBUG_PREFIX} [GET_DROPDOWN_CONTAINER] Stats: total=${allElems.length}, inBaseline=${inBaselineCount}, hidden=${hiddenCount}, emptyText=${emptyTextCount}, smallSize=${smallSizeCount}, new=${newElements.length}`)

			if (newElements.length === 0) {
				console.log(`${DEBUG_PREFIX} [GET_DROPDOWN_CONTAINER] No new visible elements near trigger: ${message.selector}`)
				return { success: false, containerSelector: null }
			}

			// 日志：打印所有新增元素的详细信息
			console.log(`${DEBUG_PREFIX} [GET_DROPDOWN_CONTAINER] New elements found (${newElements.length}):`)
			newElements.forEach((el, i) => {
				const elRect = el.getBoundingClientRect()
				const sel = getSelectorForElement(el, true)
				const text = (el.textContent || '').trim().substring(0, 100)
				console.log(`${DEBUG_PREFIX}   [${i}] <${el.tagName.toLowerCase()}> "${text}" selector=${sel} rect=[${Math.floor(elRect.left)},${Math.floor(elRect.top)},${Math.floor(elRect.width)}x${Math.floor(elRect.height)}]`)
			})

			// 按祖先容器分组，找出包含最多新元素的容器
			const containerCounts = new Map<HTMLElement, { count: number; elements: HTMLElement[] }>()
			for (const elem of newElements) {
				// 向上找到第一个"有意义"的容器（有 class 或 id 的祖先，或者是 element 本身）
				let container: HTMLElement = elem
				let cur: HTMLElement | null = elem
				while (cur && cur !== document.body && cur !== document.documentElement) {
					if (cur.id || (cur.className && typeof cur.className === 'string' && cur.className.trim())) {
						container = cur
						break
					}
					cur = cur.parentElement
				}
				if (!containerCounts.has(container)) {
					containerCounts.set(container, { count: 0, elements: [] })
				}
				const info = containerCounts.get(container)!
				info.count++
				info.elements.push(elem)
			}

			// 找到包含最多新元素的容器
			let bestContainer: HTMLElement | null = null
			let bestCount = 0
			for (const [container, info] of containerCounts) {
				if (info.count > bestCount) {
					bestCount = info.count
					bestContainer = container
				}
			}

			const containerSelector = bestContainer ? getSelectorForElement(bestContainer, true) : 'unknown'
			console.log(`${DEBUG_PREFIX} [GET_DROPDOWN_CONTAINER] Best container: ${containerSelector} (${bestCount}/${newElements.length} elements)`)

			// 返回最佳容器中的所有新元素
			const resultElements = bestContainer
				? containerCounts.get(bestContainer)!.elements.map(elem => {
					const rect = elem.getBoundingClientRect()
					return {
						selector: getSelectorForElement(elem, true),
						text: (elem.textContent || '').trim().substring(0, 200),
						tag: elem.tagName.toLowerCase(),
						centerX: Math.floor(rect.left + rect.width / 2),
						centerY: Math.floor(rect.top + rect.height / 2),
						containerSelector,
					}
				})
				: []

			return { success: true, containerSelector, newElements: resultElements }
		}

		case 'DISCOVER_DROPDOWN_IN_CONTAINER': {
			// v6.8: 只在下拉框容器内部查找可见的交互元素
			const container = document.querySelector(message.containerSelector) as HTMLElement
			if (!container) {
				return { success: false, error: 'Container not found: ' + message.containerSelector }
			}

			await new Promise(r => setTimeout(r, 300))

			// 只在容器内查询，不使用全页面选择器
			const interactiveSelector = 'a[href]:not([href="#"]), button, [role="menuitem"], [role="option"], [role="tab"], [role="link"], [onclick], input, select, textarea, a, div, span, li'
			const allElems = container.querySelectorAll(interactiveSelector)

			const results: { selector: string; text: string; tag: string }[] = []
			const seenTexts = new Set<string>()

			allElems.forEach(node => {
				const elem = node as HTMLElement
				if (!isElementVisibleForDropdown(elem)) return

				const text = (elem.textContent || '').trim().split(/\s+/).join(' ').substring(0, 200)
				if (!text || text.length < 1) return

				// 去重：相同文本只保留最内层元素
				if (seenTexts.has(text)) return
				seenTexts.add(text)

				const tag = elem.tagName.toLowerCase()
				const sel = getSelectorForElement(elem, true)
				results.push({ selector: sel, text: text.substring(0, 200), tag })
				console.log(`${DEBUG_PREFIX} [DISCOVER_DROPDOWN_IN_CONTAINER] Element: [${tag}] '${text}' selector='${sel}'`)
			})

			console.log(`${DEBUG_PREFIX} [DISCOVER_DROPDOWN_IN_CONTAINER] Total elements found: ${results.length}`)
			return { success: true, elements: results }
		}

		case 'DISCOVER_DROPDOWN': {
			// 背景：Chrome Debugger 已经将真实鼠标指针移到 trigger 上，下拉框已打开
			// 任务：查询当前所有可见交互元素，与 baselineSelectors 对比，只返回新增元素
			const trigger = document.querySelector(message.selector) as HTMLElement
			if (!trigger) {
				return { success: false, error: 'Trigger not found: ' + message.selector }
			}
			const baselineSelectors = message.baselineSelectors || []
			const baselineSet = new Set(baselineSelectors)
			console.log(`${DEBUG_PREFIX} [DISCOVER_DROPDOWN] === Begin ===`)
			console.log(`${DEBUG_PREFIX} [DISCOVER_DROPDOWN] Trigger: ${message.selector}, baseline elements: ${baselineSet.size}`)

			// 等待确保下拉框渲染完成
			await new Promise(r => setTimeout(r, 500))

			// 查询当前所有可见的交互元素
			const interactiveSelector = 'button, a[href]:not([href="#"]), input, select, textarea, [role="button"], [role="link"], [role="menuitem"], [role="tab"], [onclick], [contenteditable="true"], a, div[class*="item"], div[class*="menu"], span[class*="menu"], span[class*="item"]'
			const allVisibleElems: HTMLElement[] = []
			document.querySelectorAll(interactiveSelector).forEach(node => {
				const elem = node as HTMLElement
				if (isElementVisibleForDropdown(elem)) {
					allVisibleElems.push(elem)
				}
			})
			console.log(`${DEBUG_PREFIX} [DISCOVER_DROPDOWN] All visible interactive elements: ${allVisibleElems.length}`)

			// 与 baseline 对比，只保留不在 baseline 中的新增元素
			const newElements: HTMLElement[] = []
			for (const elem of allVisibleElems) {
				const sel = getSelectorForElement(elem, true)
				if (!baselineSet.has(sel)) {
					newElements.push(elem)
				}
			}
			console.log(`${DEBUG_PREFIX} [DISCOVER_DROPDOWN] New elements (not in baseline): ${newElements.length}`)

			// 过滤掉 trigger 自身和它的祖先节点
			const triggerAndAncestors = new Set<HTMLElement>()
			let n: HTMLElement | null = trigger
			while (n) {
				triggerAndAncestors.add(n)
				n = n.parentElement
			}
			const filteredElements = newElements.filter(elem => !triggerAndAncestors.has(elem))
			console.log(`${DEBUG_PREFIX} [DISCOVER_DROPDOWN] After filter trigger+ancestors: ${filteredElements.length} (removed ${newElements.length - filteredElements.length})`)

			// 三类型分类
			const linkElements: { selector: string; text: string; tag: string }[] = []
			const clickableContainers: { selector: string; text: string; tag: string }[] = []

			const textMap = new Map<string, HTMLElement[]>()
			for (const elem of filteredElements) {
				const text = (elem.textContent || '').trim()
				if (text.length > 0) {
					if (!textMap.has(text)) textMap.set(text, [])
					textMap.get(text)!.push(elem)
				}
			}

			const processedElems = new Set<HTMLElement>()

			// 类型 A: <a href> 链接（导航元素）
			for (const elem of filteredElements) {
				const tag = elem.tagName.toLowerCase()
				const text = (elem.textContent || '').trim()
				if (tag === 'a' && elem.getAttribute('href') && elem.getAttribute('href') !== '#') {
					const sel = getSelectorForElement(elem, true)
					linkElements.push({ selector: sel, text: text.substring(0, 200), tag })
					processedElems.add(elem)
				}
			}

			// 类型 B: 有 onclick 属性
			for (const elem of filteredElements) {
				if (processedElems.has(elem)) continue
				if (elem.hasAttribute('onclick')) {
					const text = (elem.textContent || '').trim()
					const sel = getSelectorForElement(elem, true)
					clickableContainers.push({ selector: sel, text: text.substring(0, 200), tag: elem.tagName.toLowerCase() })
					processedElems.add(elem)
				}
			}

			// 类型 C: 中间层容器（包含子元素文本的父容器）
			for (const elem of filteredElements) {
				if (processedElems.has(elem)) continue
				const text = (elem.textContent || '').trim()
				if (text.length === 0) continue
				const tag = elem.tagName.toLowerCase()

				// 跳过纯叶子元素
				const childTexts: string[] = []
				for (const child of elem.children) {
					const ct = (child.textContent || '').trim()
					if (ct.length > 0) childTexts.push(ct)
				}
				if (childTexts.length === 0) continue

				// 检查是否有更大的父容器也在 filteredElements 中
				let isContainer = true
				for (const parent of filteredElements) {
					if (parent === elem) continue
					if (!parent.contains(elem)) continue
					const parentText = (parent.textContent || '').trim()
					if (parentText.includes(text) && parentText.length > text.length) {
						isContainer = false
						break
					}
				}

				if (isContainer) {
					const sel = getSelectorForElement(elem, true)
					clickableContainers.push({ selector: sel, text: text.substring(0, 200), tag })
					processedElems.add(elem)
				}
			}

			// 去重合并
			const mergedMap = new Map<string, { selector: string; text: string; tag: string }>()
			for (const el of [...linkElements, ...clickableContainers]) {
				const key = `${el.text}|${el.tag}`
				if (!mergedMap.has(key)) {
					mergedMap.set(key, el)
				}
			}

			const finalElements = Array.from(mergedMap.values())
			console.log(`${DEBUG_PREFIX} [DISCOVER_DROPDOWN] Links: ${linkElements.length}, Containers: ${clickableContainers.length}, Merged: ${finalElements.length}`)
			for (const el of finalElements) {
				console.log(`${DEBUG_PREFIX} [DISCOVER_DROPDOWN] Element: [${el.tag}] '${el.text}' selector='${el.selector}'`)
			}

			console.log(`${DEBUG_PREFIX} [DISCOVER_DROPDOWN] === End ===`)
			return { success: true, elements: finalElements }
		}

		case 'RELEASE_HOVER': {
			releaseHover()
			return { success: true }
		}

		case 'ANALYZE_WHILE_HOLDING_HOVER': {
			// 在保持悬停的状态下分析页面
			if (!isHoldingHover) {
				console.log(`${DEBUG_PREFIX} [ANALYZE_WHILE_HOLDING_HOVER] Not holding hover, just analyzing normally`)
			} else {
				console.log(`${DEBUG_PREFIX} [ANALYZE_WHILE_HOLDING_HOVER] Analyzing while holding hover`)
			}
			const result = await analyzePage(message.ignoreSelectors || DEFAULT_TEST_CONFIG.ignoreSelectors, message.isHoverPage || false)
			return { elements: result.elements, hoverTriggerSelectors: result.hoverTriggerSelectors }
		}

		default:
			return { success: false, error: `Unknown DFS_ACTION: ${message.action}` }
	}
}

// ==================== Hover Helper Functions ====================

/**
 * 检查元素是否可见（用于下拉框元素发现，不依赖 ignoreSelectors）
 */
function isElementVisibleForDropdown(elem: HTMLElement): boolean {
	const style = window.getComputedStyle(elem)
	if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false
	const rect = elem.getBoundingClientRect()
	return rect.width > 0 && rect.height > 0
}

/**
 * 获取当前所有可见的交互元素（用于对比悬停前后的变化）
 */
function getVisibleInteractiveElements(): Array<{selector: string; text: string; tag: string}> {
	const interactiveSelector = 'button, a[href]:not([href="#"]), input, select, textarea, [role="button"], [role="link"], [role="menuitem"], [role="option"], [role="tab"], div[class*="item"], span[class*="item"], li[class*="item"]';
	const elements: Array<{selector: string; text: string; tag: string}> = [];
	document.querySelectorAll(interactiveSelector).forEach(node => {
		const elem = node as HTMLElement;
		if (isElementVisibleForDropdown(elem)) {
			const text = (elem.textContent || '').trim().split(/\s+/).join(' ').substring(0, 200);
			if (text) {
				elements.push({
					selector: getSelectorForElement(elem, true),
					text,
					tag: elem.tagName.toLowerCase()
				});
			}
		}
	});
	return elements;
}

/**
 * 获取元素的 CSS 选择器（用于下拉框元素发现）
 */
function getSelectorForElement(elem: HTMLElement, ignoreDynamicClasses = false): string {
	if (elem.id) return `#${elem.id}`

	const DYNAMIC_STATE_CLASSES = [
		'active', 'selected', 'open', 'visible', 'hover', 'highlight',
		'ant-menu-item-active', 'ant-menu-item-selected', 'ant-menu-submenu-open',
		'ant-menu-submenu-active', 'ant-menu-submenu-selected', 'ant-menu-item-only-child',
		'ant-menu-overflowed', 'ant-menu-overflow-item', 'ant-dropdown-trigger',
		'ant-tooltip-open', 'ant-btn-primary', 'ant-btn-default',
		'router-link-active', 'router-link-exact-active',
	]

	if (elem.className && typeof elem.className === 'string') {
		let classList = elem.className.split(/\s+/)
		// 过滤掉空字符串（可能来自多余空格）和动态状态类
		if (ignoreDynamicClasses) {
			classList = classList.filter(c => c && !DYNAMIC_STATE_CLASSES.includes(c.toLowerCase()))
		} else {
			classList = classList.filter(c => c)
		}
		if (classList.length > 0) {
			const classes = classList.map(c => `.${c}`).join('')
			const classSelector = `${elem.tagName.toLowerCase()}${classes}`
			try {
				if (document.querySelectorAll(classSelector).length === 1) {
					return classSelector
				}
			} catch { /* 选择器无效，跳过 class 选择，继续用 nth-child */ }
			// Not unique, use nth-child
			const tag = elem.tagName.toLowerCase()
			const siblings = Array.from(elem.parentElement?.children || [])
			const index = siblings.indexOf(elem)
			return `${tag}:nth-child(${index + 1})`
		}
	}

	const tag = elem.tagName.toLowerCase()
	const siblings = Array.from(elem.parentElement?.children || [])
	const index = siblings.indexOf(elem)
	return `${tag}:nth-child(${index + 1})`
}

/**
 * 释放悬停状态
 */
function releaseHover() {
	console.log(`${DEBUG_PREFIX} [releaseHover] Releasing hover state`)
	
	// 移除 CSS 样式
	if (hoverStyleElement && hoverStyleElement.parentNode) {
		hoverStyleElement.parentNode.removeChild(hoverStyleElement)
		hoverStyleElement = null
	}
	
	// 发送离开事件
	if (heldHoverElement) {
		const rect = heldHoverElement.getBoundingClientRect()
		const centerX = Math.floor(rect.left + rect.width / 2)
		const centerY = Math.floor(rect.top + rect.height / 2)
		heldHoverElement.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true, clientX: centerX, clientY: centerY, pointerType: 'mouse' }))
		heldHoverElement.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true, clientX: centerX, clientY: centerY }))
		heldHoverElement = null
	}
	
	isHoldingHover = false
}

/**
 * 获取元素的 CSS 选择器
 */
function getElementSelector(element: HTMLElement): string {
	if (element.id) {
		return `#${element.id}`
	}
	
	// 尝试使用类选择器
	if (element.className && typeof element.className === 'string') {
		const classes = element.className.trim().split(/\s+/).filter(c => c).slice(0, 3)
		if (classes.length > 0) {
			return `${element.tagName.toLowerCase()}.${classes.join('.')}`
		}
	}
	
	// 使用 nth-child
	const parent = element.parentElement
	if (parent) {
		const siblings = Array.from(parent.children)
		const index = siblings.indexOf(element)
		return `${element.tagName.toLowerCase()}:nth-child(${index + 1})`
	}
	
	return element.tagName.toLowerCase()
}

async function exposeAgentToPage() {
	const { MultiPageAgent } = await import('@/agent/MultiPageAgent')
	console.log('[PageAgentExt]: MultiPageAgent loaded')

	/**
	 * singleton MultiPageAgent to handle requests from the page
	 */
	let multiPageAgent: InstanceType<typeof MultiPageAgent> | null = null

	window.addEventListener('message', async (e) => {
		const data = e.data
		if (typeof data !== 'object' || data === null) return
		if (data.channel !== 'PAGE_AGENT_EXT_REQUEST') return

		const { action, payload, id } = data

		switch (action) {
			case 'execute': {
				if (multiPageAgent && multiPageAgent.status === 'running') {
					window.postMessage(
						{
							channel: 'PAGE_AGENT_EXT_RESPONSE',
							id,
							action: 'execute_result',
							error: 'Agent is already running a task. Please wait until it finishes.',
						},
						'*'
					)
					return
				}

				try {
					const { task, config } = payload

					multiPageAgent?.dispose()

					multiPageAgent = new MultiPageAgent(config)

					multiPageAgent.addEventListener('statuschange', (event) => {
						if (!multiPageAgent) return
						window.postMessage(
							{
								channel: 'PAGE_AGENT_EXT_RESPONSE',
								id,
								action: 'status_change_event',
								payload: multiPageAgent.status,
							},
							'*'
						)
					})

					multiPageAgent.addEventListener('activity', (event) => {
						if (!multiPageAgent) return
						window.postMessage(
							{
								channel: 'PAGE_AGENT_EXT_RESPONSE',
								id,
								action: 'activity_event',
								payload: (event as CustomEvent).detail,
							},
							'*'
						)
					})

					multiPageAgent.addEventListener('historychange', (event) => {
						if (!multiPageAgent) return
						window.postMessage(
							{
								channel: 'PAGE_AGENT_EXT_RESPONSE',
								id,
								action: 'history_change_event',
								payload: multiPageAgent.history,
							},
							'*'
						)
					})

					const result = await multiPageAgent.execute(task)

					window.postMessage(
						{
							channel: 'PAGE_AGENT_EXT_RESPONSE',
							id,
							action: 'execute_result',
							payload: result,
						},
						'*'
					)
				} catch (error) {
					window.postMessage(
						{
							channel: 'PAGE_AGENT_EXT_RESPONSE',
							id,
							action: 'execute_result',
							error: (error as Error).message,
						},
						'*'
					)
				}

				break
			}

			case 'stop': {
				multiPageAgent?.stop()
				break
			}

			default:
				console.warn(`${DEBUG_PREFIX} Unknown action from page:`, action)
				break
		}
	})
}
