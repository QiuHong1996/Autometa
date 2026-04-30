import { handlePageControlMessage } from '@/agent/RemotePageController.background'
import { handleTabControlMessage, setupTabChangeEvents } from '@/agent/TabsController.background'
import { BackgroundDFS } from '@/modules/DeepSearch/BackgroundDFS'
import type { SearchEvent } from '@/modules/DeepSearch/types'

// BackgroundDFS 单例
const dfsEngine = new BackgroundDFS()

// 存储日志
let deepSearchLogs: Array<{ type: string; message: string; timestamp: string }> = []

export default defineBackground(() => {
	console.log('[Background] Service Worker started')

	// tab change events
	setupTabChangeEvents()

	// generate user auth token
	chrome.storage.local.get('PageAgentExtUserAuthToken').then((result) => {
		if (result.PageAgentExtUserAuthToken) return
		const userAuthToken = crypto.randomUUID()
		chrome.storage.local.set({ PageAgentExtUserAuthToken: userAuthToken })
	})

	// 订阅 DFS 事件，转发到 sidepanel
	dfsEngine.subscribe((event: SearchEvent) => {
		chrome.runtime.sendMessage({ type: 'DEEP_SEARCH_EVENT', event }).catch(() => {})
	})

	// message proxy
	chrome.runtime.onMessage.addListener((message, sender, sendResponse): true | undefined => {
		console.log('[Background] Received message:', { message, sender })

		// 处理日志转发消息
		if (message.type === 'DEEP_SEARCH_LOG') {
			deepSearchLogs.push({
				type: message.logType,
				message: message.message,
				timestamp: message.timestamp
			})
			// 只保留最后 1000 条日志
			if (deepSearchLogs.length > 1000) {
				deepSearchLogs.shift()
			}
			console.log('[Background] [LOG FORWARDED]', message.logType, message.message)
			// 转发到 DFS 引擎以包含在导出日志中
			dfsEngine.addContentScriptLog(message.logType, message.message, message.timestamp)
			return // 不需要响应
		}

		// 处理内容脚本就绪通知
		if (message.type === 'CONTENT_SCRIPT_READY') {
			const tabId = sender.tab?.id
			if (tabId) {
				console.log('[Background] Content script ready on tab', tabId)
				dfsEngine.onContentScriptReady(tabId)
			}
			sendResponse({ success: true })
			return
		}

		// 处理内容脚本导航通知
		if (message.type === 'CONTENT_NAVIGATED') {
			if (message.url) {
				dfsEngine.onContentNavigated(message.url)
			}
			sendResponse({ success: true })
			return
		}

		// 处理深度搜索消息
		if (message.type === 'DEEP_SEARCH') {
			console.log('[Background] ========== 收到 DEEP_SEARCH 消息 ==========')
			console.log('[Background] 时间:', new Date().toLocaleTimeString())
			console.log('[Background] 消息类型:', message.type)
			console.log('[Background] 操作:', message.action)

			if (message.action === 'start' || message.action === 'stop') {
				// 注意：消息来自 sidepanel（扩展页面），sender.tab 为 undefined
				// 需要主动查询当前活动 tab
				chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
					const tabId = tabs[0]?.id
					console.log('[Background] 活动 tab ID:', tabId, 'URL:', tabs[0]?.url)

					if (!tabId) {
						sendResponse({ success: false, error: 'No active tab found' })
						return
					}

					if (message.action === 'start') {
						console.log('[Background] 启动 DFS 搜索')
						const interceptRows = message.interceptRows as Record<string, any>[] | undefined
						dfsEngine.start(tabId, { interceptRows }).then(() => {
							console.log('[Background] DFS 搜索启动成功')
							sendResponse({ success: true })
						}).catch(err => {
							console.error('[Background] DFS 启动错误:', err)
							sendResponse({ success: false, error: String(err) })
						})
				 }

					if (message.action === 'stop') {
						console.log('[Background] 停止 DFS 搜索')
						dfsEngine.stop()
						// 打印日志
						if (deepSearchLogs.length > 0) {
							console.log('[Background] ========== 收集的 DeepSearch 日志 ==========')
							deepSearchLogs.forEach((log, index) => {
								console.log(`[Background] [${index + 1}] [${log.timestamp}] [${log.type}] ${log.message}`)
							})
							console.log('[Background] ========== 日志结束 ==========')
							deepSearchLogs = []
						}
						sendResponse({ success: true })
					}
				})
				return true // 保持消息通道开放
			}

			console.log('[Background] ❌ 未知的 DEEP_SEARCH 操作:', message.action)
			return true
		}

		if (message.type === 'TAB_CONTROL') {
			console.log('[Background] Handling TAB_CONTROL message')
			return handleTabControlMessage(message, sender, sendResponse)
		} else if (message.type === 'PAGE_CONTROL') {
			console.log('[Background] Handling PAGE_CONTROL message')
			return handlePageControlMessage(message, sender, sendResponse)
		} else if (message.type === 'SECURITY_CHECK') {
			console.log('[Background] Handling SECURITY_CHECK message, action:', message.action)
			// 处理安全检查相关消息
			if (message.action === 'captured_request') {
				console.log('[Background] ========== SECURITY_CHECK captured_request ==========')
				console.log('[Background] URL:', message.payload?.url)
				console.log('[Background] Method:', message.payload?.method)
				console.log('[Background] sender.tab:', sender.tab?.id)

				// 路由到 DFS 引擎，关联到当前处理的页面
				dfsEngine.recordCapturedRequest(message.payload)

				if (sender.tab) {
					console.log('[Background] Relaying captured request to sidebar:', message.payload)
					chrome.runtime.sendMessage({
						type: 'SECURITY_CHECK_FROM_CONTENT',
						action: 'captured_request',
						payload: message.payload
					}).then((response) => {
						console.log('[Background] Relayed message to sidebar successfully, response:', response)
					}).catch(err => {
						console.error('[Background] Failed to relay message to sidebar:', err)
					})
				} else {
					console.log('[Background] Not relaying, sender.tab not present')
				}
				console.log('[Background] Sending success response for captured_request')
				sendResponse({ success: true })
				return true
			} else if (message.action === 'start_capture' || message.action === 'stop_capture') {
				console.log('[Background] Handling start_capture/stop_capture message')
				chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
					console.log('[Background] Found tabs:', tabs)
					if (tabs[0]?.id) {
						console.log('[Background] Sending message to tab:', tabs[0].id)
						chrome.tabs.sendMessage(tabs[0].id, message)
							.then((response) => {
								console.log('[Background] Got response from content script:', response)
								sendResponse(response)
							})
							.catch((err) => {
								console.error('[Background] Failed to send message to content script:', err)
								sendResponse({
									success: false,
									error: '请先刷新当前网页，确保扩展的内容脚本已加载'
								})
							})
					} else {
						console.log('[Background] No active tab found')
						sendResponse({ success: false, error: 'No active tab found' })
					}
				})
				return true // 保持消息通道开放
			}
			console.log('[Background] Unknown SECURITY_CHECK action:', message.action)
			return true
		} else if (message.type === 'WEB_KNOWLEDGE_BASE') {
			console.log('[Background] Handling WEB_KNOWLEDGE_BASE message, action:', message.action)
			// 处理网页知识库相关消息
			if (message.action === 'captured_request') {
				console.log('[Background] Got WEB_KB captured_request, sender.tab:', sender.tab)

				// 路由到 DFS 引擎，关联到当前处理的页面
				dfsEngine.recordCapturedRequest(message.payload)

				if (sender.tab) {
					console.log('[Background] Relaying WEB_KB captured request to sidebar:', message.payload)
					chrome.runtime.sendMessage({
						type: 'WEB_KNOWLEDGE_BASE_FROM_CONTENT',
						action: 'captured_request',
						payload: message.payload
					}).then((response) => {
						console.log('[Background] Relayed WEB_KB message to sidebar successfully, response:', response)
					}).catch(err => {
						console.error('[Background] Failed to relay WEB_KB message to sidebar:', err)
					})
				} else {
					console.log('[Background] Not relaying WEB_KB, sender.tab not present')
				}
				console.log('[Background] Sending success response for WEB_KB captured_request')
				sendResponse({ success: true })
				return true
			} else if (message.action === 'start_capture' || message.action === 'stop_capture') {
				console.log('[Background] Handling WEB_KB start_capture/stop_capture message')
				chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
					console.log('[Background] Found tabs for WEB_KB:', tabs)
					if (tabs[0]?.id) {
						console.log('[Background] Sending WEB_KB message to tab:', tabs[0].id)
						chrome.tabs.sendMessage(tabs[0].id, message)
							.then((response) => {
								console.log('[Background] Got WEB_KB response from content script:', response)
								sendResponse(response)
							})
							.catch((err) => {
								console.error('[Background] Failed to send WEB_KB message to content script:', err)
								sendResponse({
									success: false,
									error: '请先刷新当前网页，确保扩展的内容脚本已加载'
								})
							})
					} else {
						console.log('[Background] No active tab found for WEB_KB')
						sendResponse({ success: false, error: 'No active tab found' })
					}
				})
				return true // 保持消息通道开放
			}
			console.log('[Background] Unknown WEB_KNOWLEDGE_BASE action:', message.action)
			return true
		} else {
			console.log('[Background] Unknown message type:', message.type)
			sendResponse({ error: 'Unknown message type' })
			return
		}
	})

	// setup
	chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {})
})
