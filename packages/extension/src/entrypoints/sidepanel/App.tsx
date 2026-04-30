import type { ExecutionResult } from '@page-agent/core'
import JSZip from 'jszip'
import * as XLSX from 'xlsx'
import { History, Send, Settings, Square } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupTextarea,
} from '@/components/ui/input-group'
import { saveSession } from '@/lib/db'

import { useAgent } from '../../agent/useAgent'
import { ConfigPanel } from './components/ConfigPanel'
import { HistoryDetail } from './components/HistoryDetail'
import { HistoryList } from './components/HistoryList'
import { ActivityCard, EventCard } from './components/cards'
import { EmptyState, Logo, MotionOverlay, StatusDot } from './components/misc'
import DeepSearchAdapter from './adapters/DeepSearchAdapter'

type View =
	| { name: 'chat' }
	| { name: 'config' }
	| { name: 'history' }
	| { name: 'history-detail'; sessionId: string }

// 接口安全检查相关类型
interface SecurityCheckRequest {
  id: string
  url: string
  method: string
  requestHeaders: Record<string, string>
  requestBody: any
  responseStatus: number
  responseHeaders: Record<string, string>
  responseBody: any
  timestamp: number
  isSecure: boolean
  issues: string[]
  checkpoints: Record<string, { passed: boolean; issues: string[] }>
}

// 网页知识库相关类型
interface WebKnowledgeBasePage {
  pageId: string
  screenshotPath: string
  url: string
  previousPageId: string
  action: string
  requestUrls: string
  requestResponses: string
  securityTestResult: string
  interfaceTestResult: string
  timestamp: number
}

interface WebKnowledgeBaseState {
  isRunning: boolean
  startTime: Date | null
  pages: WebKnowledgeBasePage[]
  visitedUrls: Set<string>
  capturedRequests: any[]
  currentPageId: number
  screenshotData?: Record<string, string>
}

// 安全检查点接口
interface SecurityCheckpoint {
  id: string
  name: string
  check: (request: any) => { passed: boolean; issues: string[] }
}

// 安全检查点列表（移到组件外部）
const securityCheckpoints: SecurityCheckpoint[] = [
  {
    id: 'https_usage',
    name: 'HTTPS 协议使用',
    check: (request: any) => {
      const passed = request.url.startsWith('https://')
      return {
        passed,
        issues: passed ? [] : ['未使用 HTTPS 协议']
      }
    }
  },
  {
    id: 'sensitive_data_encryption',
    name: '敏感数据加密',
    check: (request: any) => {
      const issues: string[] = []
      const sensitiveFields = ['password', 'passwd', 'pwd', 'secret', 'token', 'auth', 'authorization', 'key', 'api_key', 'apikey', 'credit_card', 'ssn', 'phone', 'mobile', 'telephone', 'email', 'address', 'addr', 'location', 'ip', 'idcard', 'id_card', 'identification']
      
      // 敏感值的正则表达式
      const sensitiveValuePatterns = {
        // 中国手机号
        phone: /^1[3-9]\d{9}$/,
        // 邮箱地址
        email: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
        // 中国身份证号
        idCard: /^\d{17}[\dXx]$/,
        // IPv4 地址
        ipv4: /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,
        // 中国地址关键词
        chineseAddress: /(省|市|区|县|街道|路|号|村|镇|乡)/
      }
      
      // 检查值是否是敏感值
      const isSensitiveValue = (value: any): { isSensitive: boolean; type?: string } => {
        if (!value) return { isSensitive: false }
        const strValue = String(value).trim()
        
        if (sensitiveValuePatterns.phone.test(strValue)) {
          return { isSensitive: true, type: '手机号' }
        }
        if (sensitiveValuePatterns.email.test(strValue)) {
          return { isSensitive: true, type: '邮箱地址' }
        }
        if (sensitiveValuePatterns.idCard.test(strValue)) {
          return { isSensitive: true, type: '身份证号' }
        }
        if (sensitiveValuePatterns.ipv4.test(strValue)) {
          return { isSensitive: true, type: 'IP地址' }
        }
        if (sensitiveValuePatterns.chineseAddress.test(strValue)) {
          return { isSensitive: true, type: '地址信息' }
        }
        
        return { isSensitive: false }
      }
      
      // 检查值是否加密
      const isValueEncrypted = (value: any): boolean => {
        if (!value) return true
        const strValue = String(value).trim()
        
        // 检查是否是 JWT
        if (strValue.split('.').length === 3) return true
        // 检查是否是 base64 编码
        if (strValue.length > 20 && /^[A-Za-z0-9+/]+=*$/.test(strValue)) return true
        // 检查是否是 hex 编码
        if (strValue.length > 20 && /^[0-9a-fA-F]+$/.test(strValue)) return true
        // 检查是否是 UUID
        if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(strValue)) return true
        
        return false
      }
      
      const checkObjectForSensitiveFields = (obj: any, path: string = '') => {
        if (!obj || typeof obj !== 'object') return
        
        for (const [key, value] of Object.entries(obj)) {
          const currentPath = path ? `${path}.${key}` : key
          const lowerKey = key.toLowerCase()
          const isSensitiveFieldByName = sensitiveFields.some(field => lowerKey.includes(field))
          const sensitiveValueCheck = isSensitiveValue(value)
          
          // 只要字段名是敏感的 或者 值是敏感的，就进行加密检查
          if ((isSensitiveFieldByName || sensitiveValueCheck.isSensitive) && value) {
            const strValue = String(value)
            const encrypted = isValueEncrypted(value)
            
            if (!encrypted) {
              const issueType = isSensitiveFieldByName 
                ? `敏感字段 ${currentPath}` 
                : `敏感${sensitiveValueCheck.type} ${currentPath}`
              issues.push(`${issueType} 未加密`)
            }
          }
          
          if (typeof value === 'object') {
            checkObjectForSensitiveFields(value, currentPath)
          }
        }
      }
      
      // 检查请求头
      checkObjectForSensitiveFields(request.requestHeaders, 'headers')
      // 检查请求体
      try {
        let requestBody = request.requestBody
        if (typeof requestBody === 'string') {
          try { requestBody = JSON.parse(requestBody) } catch (e) {}
        }
        checkObjectForSensitiveFields(requestBody, 'body')
      } catch (e) { console.warn('[SidePanel] 检查请求体失败:', e) }
      // 检查响应体
      try {
        let responseBody = request.responseBody
        if (typeof responseBody === 'string') {
          try { responseBody = JSON.parse(responseBody) } catch (e) {}
        }
        checkObjectForSensitiveFields(responseBody, 'response')
      } catch (e) { console.warn('[SidePanel] 检查响应体失败:', e) }
      
      return {
        passed: issues.length === 0,
        issues
      }
    }
  },
  {
    id: 'x_content_type_options',
    name: 'X-Content-Type-Options 响应头',
    check: (request: any) => {
      const xContentTypeOptions = request.responseHeaders?.['x-content-type-options']?.toLowerCase()
      const passed = xContentTypeOptions === 'nosniff'
      return {
        passed,
        issues: passed ? [] : ['缺少 X-Content-Type-Options: nosniff 响应头']
      }
    }
  },
  {
    id: 'x_frame_options',
    name: 'X-Frame-Options 响应头',
    check: (request: any) => {
      const xFrameOptions = request.responseHeaders?.['x-frame-options']
      const passed = !!xFrameOptions && (xFrameOptions.toLowerCase().includes('deny') || xFrameOptions.toLowerCase().includes('sameorigin'))
      return {
        passed,
        issues: passed ? [] : ['缺少或不当的 X-Frame-Options 响应头（建议使用 DENY 或 SAMEORIGIN）']
      }
    }
  },
  {
    id: 'x_xss_protection',
    name: 'X-XSS-Protection 响应头',
    check: (request: any) => {
      const xXssProtection = request.responseHeaders?.['x-xss-protection']
      const passed = !!xXssProtection && xXssProtection.includes('1; mode=block')
      return {
        passed,
        issues: passed ? [] : ['缺少或不当的 X-XSS-Protection 响应头（建议使用 1; mode=block）']
      }
    }
  },
  {
    id: 'cache_control',
    name: 'Cache-Control 响应头（敏感接口）',
    check: (request: any) => {
      const cacheControl = request.responseHeaders?.['cache-control']?.toLowerCase()
      // 简单判断：如果 URL 包含敏感关键词（如 login, auth, password, token, user, account），则检查 Cache-Control
      const isSensitiveUrl = ['login', 'auth', 'password', 'token', 'user', 'account', 'private', 'secure'].some(
        keyword => request.url.toLowerCase().includes(keyword)
      )
      
      if (!isSensitiveUrl) {
        return { passed: true, issues: [] }
      }
      
      const hasNoStore = cacheControl?.includes('no-store')
      const hasNoCache = cacheControl?.includes('no-cache')
      const passed = hasNoStore || hasNoCache
      
      return {
        passed,
        issues: passed ? [] : ['敏感接口缺少 Cache-Control: no-store 或 no-cache 响应头']
      }
    }
  },
  {
    id: 'error_handling',
    name: '错误信息泄露',
    check: (request: any) => {
      const issues: string[] = []
      const status = request.responseStatus
      const responseBody = typeof request.responseBody === 'string' ? request.responseBody : JSON.stringify(request.responseBody)
      
      // 检查是否是错误状态码
      if (status >= 400) {
        // 检查是否泄露敏感信息
        const sensitivePatterns = [
          /stack trace/i,
          /exception/i,
          /sql syntax/i,
          /mysql/i,
          /postgres/i,
          /oracle/i,
          /mongodb/i,
          /database/i,
          /root:/i,
          /home:/i,
          /\/var\/www/i,
          /xampp/i,
          /wamp/i
        ]
        
        for (const pattern of sensitivePatterns) {
          if (pattern.test(responseBody)) {
            issues.push(`错误响应可能泄露敏感信息（匹配模式: ${pattern.source}）`)
            break
          }
        }
      }
      
      return {
        passed: issues.length === 0,
        issues
      }
    }
  }
]

// 安全检查函数（移到组件外部）
function checkRequestSecurity(request: any): { isSecure: boolean; issues: string[]; checkpoints: Record<string, { passed: boolean; issues: string[] }> } {
  const checkpointResults: Record<string, { passed: boolean; issues: string[] }> = {}
  const allIssues: string[] = []
  
  for (const checkpoint of securityCheckpoints) {
    const result = checkpoint.check(request)
    checkpointResults[checkpoint.id] = result
    allIssues.push(...result.issues)
  }
  
  return {
    isSecure: allIssues.length === 0,
    issues: allIssues,
    checkpoints: checkpointResults
  }
}

export default function App() {
	console.log('[SidePanel] App component initializing...')
	
	const [view, setView] = useState<View>({ name: 'chat' })
	const [inputValue, setInputValue] = useState('')
	const historyRef = useRef<HTMLDivElement>(null)
	const textareaRef = useRef<HTMLTextAreaElement>(null)
	
	// 接口安全检查状态
	const [isSecurityCheckRunning, setIsSecurityCheckRunning] = useState(false)
	const [securityCheckStartTime, setSecurityCheckStartTime] = useState<Date | null>(null)
	const [securityCheckRequests, setSecurityCheckRequests] = useState<SecurityCheckRequest[]>([])
	
	// 网页知识库状态
	const [webKBState, setWebKBState] = useState<WebKnowledgeBaseState>({
		isRunning: false,
		startTime: null,
		pages: [],
		visitedUrls: new Set(),
		capturedRequests: [],
		currentPageId: 1,
		screenshotData: {}
	})
	
	console.log('[SidePanel] Initial state:', { isSecurityCheckRunning, securityCheckRequests: securityCheckRequests.length, webKBState: webKBState.isRunning })

	const { status, history, activity, currentTask, config, execute, stop, configure, captureScreenshot, downloadFile } = useAgent()

	// Persist session when task finishes
	const prevStatusRef = useRef(status)
	useEffect(() => {
		const prev = prevStatusRef.current
		prevStatusRef.current = status

		if (
			prev === 'running' &&
			(status === 'completed' || status === 'error') &&
			history.length > 0 &&
			currentTask
		) {
			saveSession({ task: currentTask, history, status }).catch((err) =>
				console.error('[SidePanel] Failed to save session:', err)
			)
		}
	}, [status, history, currentTask])

	// Auto-scroll to bottom on new events
	useEffect(() => {
		if (historyRef.current) {
			historyRef.current.scrollTop = historyRef.current.scrollHeight
		}
	}, [history, activity])

	// 记录当前页面
	const recordCurrentPage = useCallback(async (previousPageId: string, action: string) => {
		try {
			console.log('[SidePanel] [recordCurrentPage] 记录当前页面...', { previousPageId, action })

			// 获取当前活动标签页
			const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
			if (!tab?.id || !tab?.url) {
				console.warn('[SidePanel] [recordCurrentPage] 没有找到活动标签页')
				return
			}

			const currentUrl = tab.url

			// 检查是否已经访问过
			if (webKBState.visitedUrls.has(currentUrl)) {
				console.log('[SidePanel] [recordCurrentPage] URL已访问过，跳过:', currentUrl)
				return
			}

			// 截图
			let screenshotPath = ''
			let screenshotDataUrl = ''
			try {
				screenshotDataUrl = await captureScreenshot()
				const pageId = `PAGE-${webKBState.currentPageId.toString().padStart(6, '0')}`
				screenshotPath = `screenshots/${pageId}.png`
			} catch (screenshotErr) {
				console.error('[SidePanel] [recordCurrentPage] 截图失败:', screenshotErr)
			}

			// 处理捕获的请求
			const capturedRequests = webKBState.capturedRequests
			const requestUrls = capturedRequests.map(r => r.url).join('|')
			const requestResponses = capturedRequests.map(r => JSON.stringify(r.responseBody || '')).join('|')

			// 进行安全检查
			let securityTestResult = '全部通过'
			let interfaceTestResult = ''

			if (capturedRequests.length > 0) {
				const issues: string[] = []
				const statusCodes: string[] = []

				for (const req of capturedRequests) {
					statusCodes.push(req.responseStatus?.toString() || '')
					const securityCheck = checkRequestSecurity(req)
					if (!securityCheck.isSecure) {
						issues.push(...securityCheck.issues)
					}
				}

				interfaceTestResult = statusCodes.join('|')
				if (issues.length > 0) {
					securityTestResult = issues.join(', ')
				}
			}

			// 创建页面记录
			const pageId = `PAGE-${webKBState.currentPageId.toString().padStart(6, '0')}`
			const newPage: WebKnowledgeBasePage = {
				pageId,
				screenshotPath,
				url: currentUrl,
				previousPageId,
				action,
				requestUrls,
				requestResponses,
				securityTestResult,
				interfaceTestResult,
				timestamp: Date.now()
			}

			// 更新状态
			setWebKBState(prev => {
				const newScreenshotData = { ...prev.screenshotData }
				if (screenshotPath && screenshotDataUrl) {
					newScreenshotData[screenshotPath] = screenshotDataUrl
				}

				return {
					...prev,
					pages: [...prev.pages, newPage],
					visitedUrls: new Set([...prev.visitedUrls, currentUrl]),
					capturedRequests: [],
					currentPageId: prev.currentPageId + 1,
					screenshotData: newScreenshotData
				}
			})

			console.log('[SidePanel] [recordCurrentPage] 页面记录完成:', newPage)
			alert(`页面已记录！\n\n页面ID: ${pageId}\nURL: ${currentUrl}`)

		} catch (error) {
			console.error('[SidePanel] [recordCurrentPage] 记录页面失败:', error)
			alert(`记录页面失败: ${error}`)
		}
	}, [webKBState.currentPageId, webKBState.capturedRequests, webKBState.visitedUrls, captureScreenshot])

	const handleSubmit = useCallback(
		(e?: React.SyntheticEvent) => {
			e?.preventDefault()
			if (!inputValue.trim() || status === 'running') return

			const taskToExecute = inputValue.trim()
			setInputValue('')

			// 检查是否是 "执行接口安全检查" 命令
			if (taskToExecute === '执行接口安全检查') {
				handleStartSecurityCheck()
			}
			// 检查是否是 "结束接口安全检查" 命令
			else if (taskToExecute === '结束接口安全检查') {
				handleStopSecurityCheck()
			}
			// 检查是否是 "检查网页UI" 命令
			else if (taskToExecute === '检查网页UI') {
				handleCheckPageUI()
			}
			// 检查是否是 "执行测试用例" 命令
			else if (taskToExecute === '执行测试用例') {
				handleExecuteTestCases()
			}
			// 检查是否是 "执行网页知识库" 命令
			else if (taskToExecute === '执行网页知识库') {
				handleStartWebKnowledgeBase()
			}
			// 检查是否是 "记录当前页面" 命令
			else if (taskToExecute === '记录当前页面') {
				// 处理记录当前页面逻辑
				if (!webKBState.isRunning) {
					alert('网页知识库功能还未启动，请先输入"执行网页知识库"')
					return
				}

				const previousPageId = prompt('请输入上一个网页编码ID（如果是第一个页面，输入"无"）：', '无')
				if (previousPageId === null) return

				const action = prompt('请输入动作描述（如：点击按钮、手动操作等）：', '手动操作')
				if (action === null) return

				recordCurrentPage(previousPageId || '无', action || '手动操作').catch((error) => {
					console.error('[SidePanel] 手动记录页面失败:', error)
					alert(`手动记录页面失败: ${error}`)
				})
			}
			// 检查是否是 "结束网页知识库" 命令
			else if (taskToExecute === '结束网页知识库') {
				handleStopWebKnowledgeBase()
			}
			// 检查是否是 "执行深度搜索网页知识库" 命令
			else if (taskToExecute === '执行深度搜索网页知识库') {
				handleStartDeepSearch()
			}
			// 检查是否是 "结束深度搜索网页知识库" 命令
			else if (taskToExecute === '结束深度搜索网页知识库') {
				handleStopDeepSearch()
			} else {
				execute(taskToExecute).catch((error) => {
					console.error('[SidePanel] Failed to execute task:', error)
				})
			}
		},
		[inputValue, status, execute, webKBState.isRunning, recordCurrentPage]
	)

	// 处理 "执行测试用例" 命令
	const handleExecuteTestCases = useCallback(async () => {
		try {
			// 检查是否设置了测试用例路径
			if (!config?.testCasePath) {
				alert('未设置测试用例路径')
				return
			}

			console.log('[SidePanel] 开始执行测试用例，路径:', config.testCasePath)
			
			// 使用文件选择器让用户选择文件
			const fileInput = document.createElement('input')
			fileInput.type = 'file'
			fileInput.accept = '.txt,.text'
			
			fileInput.onchange = async (e) => {
				const file = (e.target as HTMLInputElement).files?.[0]
				if (!file) return
				
				console.log('[SidePanel] 选择的文件:', file.name)
				
				// 读取文件内容
				let content = await file.text()
				console.log('[SidePanel] 文件内容长度:', content.length)
				
				// 解析测试用例（每行是一个测试用例，跳过已标记的）
				const lines = content.split('\n')
				const testCases: Array<{ index: number; originalLine: string; command: string }> = []
				
				lines.forEach((line, index) => {
					const trimmedLine = line.trim()
					if (!trimmedLine) return
					
					// 跳过已经标记过的用例
					if (trimmedLine.startsWith('【已通过】') || 
						trimmedLine.startsWith('【失败次数超过三次】') || 
						trimmedLine.startsWith('【超时5分钟】')) {
						return
					}
					
					testCases.push({
						index,
						originalLine: line,
						command: trimmedLine
					})
				})
				
				console.log('[SidePanel] 待执行的测试用例数量:', testCases.length)
				
				if (testCases.length === 0) {
					alert('没有待执行的测试用例（所有用例都已标记）')
					return
				}
				
				// 确认是否执行
				const confirmed = confirm(`找到 ${testCases.length} 条待执行的测试用例，是否开始执行？\n\n执行过程中会自动处理失败重试和超时。`)
				if (!confirmed) return
				
				// 开始执行测试用例
				const results: Array<{ index: number; status: 'passed' | 'failed_too_many' | 'timeout'; originalLine: string }> = []
				const screenshots: Array<{ index: number; dataUrl: string }> = [] // 保存所有截图
				
				for (let i = 0; i < testCases.length; i++) {
					const testCase = testCases[i]
					console.log(`[SidePanel] 执行用例 ${i + 1}/${testCases.length}:`, testCase.command)
					
					let failureCount = 0
					let success = false
					let timedOut = false
					
					// 最多重试3次
					while (failureCount < 3 && !success && !timedOut) {
						try {
							// 创建一个 Promise 来处理超时
							const executeWithTimeout = new Promise<ExecutionResult>((resolve, reject) => {
								// 设置5分钟超时
								const timeoutId = setTimeout(() => {
									reject(new Error('TIMEOUT'))
								}, 5 * 60 * 1000)
								
								// 执行测试用例
								execute(testCase.command)
									.then((result) => {
										clearTimeout(timeoutId)
										resolve(result)
									})
									.catch((error) => {
										clearTimeout(timeoutId)
										reject(error)
									})
							})
							
							const result = await executeWithTimeout
							// 只有当 result.success 为 true 时才认为成功
							success = result.success
							if (success) {
								console.log(`[SidePanel] 用例 ${i + 1} 执行成功`)
							} else {
								console.log(`[SidePanel] 用例 ${i + 1} 执行失败 (大模型判定为失败):`, result.data)
								failureCount++
							}
							
						} catch (error) {
							if (error instanceof Error && error.message === 'TIMEOUT') {
								timedOut = true
								console.log(`[SidePanel] 用例 ${i + 1} 超时`)
							} else {
								failureCount++
								console.log(`[SidePanel] 用例 ${i + 1} 执行失败 (${failureCount}/3):`, error)
							}
						}
					}
					
					// 记录结果
					let status: 'passed' | 'failed_too_many' | 'timeout'
					if (success) {
						status = 'passed'
					} else if (timedOut) {
						status = 'timeout'
					} else {
						status = 'failed_too_many'
					}
					
					results.push({
						index: testCase.index,
						status,
						originalLine: testCase.originalLine
					})
					
					// 截图并保存到数组中（不立即下载）
					try {
						console.log(`[SidePanel] 正在为用例 ${i + 1} 截图...`)
						const dataUrl = await captureScreenshot()
						screenshots.push({ index: i + 1, dataUrl })
						console.log(`[SidePanel] 用例 ${i + 1} 截图已保存到内存中`)
					} catch (screenshotError) {
						console.error(`[SidePanel] 用例 ${i + 1} 截图失败:`, screenshotError)
					}
					
					// 每次执行后等待一下，避免过快执行
					if (i < testCases.length - 1) {
						await new Promise(resolve => setTimeout(resolve, 1000))
					}
				}
				
				// 更新文件内容
				console.log('[SidePanel] 更新文件内容...')
				const newLines = [...lines]
				
				results.forEach(result => {
					let prefix = ''
					switch (result.status) {
						case 'passed':
							prefix = '【已通过】'
							break
						case 'failed_too_many':
							prefix = '【失败次数超过三次】'
							break
						case 'timeout':
							prefix = '【超时5分钟】'
							break
					}
					
					newLines[result.index] = prefix + result.originalLine
				})
				
				const newContent = newLines.join('\n')
				
				// 创建下载链接让用户保存更新后的文件
				const blob = new Blob([newContent], { type: 'text/plain;charset=utf-8' })
				const url = URL.createObjectURL(blob)
				const a = document.createElement('a')
				a.href = url
				a.download = file.name.replace('.txt', '_result.txt').replace('.text', '_result.text')
				document.body.appendChild(a)
				a.click()
				document.body.removeChild(a)
				URL.revokeObjectURL(url)
				
				// 统计结果
				const passedCount = results.filter(r => r.status === 'passed').length
				const failedCount = results.filter(r => r.status === 'failed_too_many').length
				const timeoutCount = results.filter(r => r.status === 'timeout').length
				
				// 打包所有截图并下载
				if (screenshots.length > 0) {
					try {
						console.log(`[SidePanel] 正在打包 ${screenshots.length} 张截图...`)
						const zip = new JSZip()
						
						// 将所有截图添加到 zip 文件中
						for (const screenshot of screenshots) {
							// 将 dataURL 转换为 blob
							const response = await fetch(screenshot.dataUrl)
							const blob = await response.blob()
							// 添加到 zip 文件中
							zip.file(`${screenshot.index}.png`, blob)
						}
						
						// 生成 zip 文件
						console.log('[SidePanel] 正在生成 zip 文件...')
						const zipBlob = await zip.generateAsync({ type: 'blob' })
						
						// 下载 zip 文件
						const zipFilename = 'test_case_screenshots.zip'
						console.log(`[SidePanel] 正在下载 zip 文件: ${zipFilename}`)
						const zipUrl = URL.createObjectURL(zipBlob)
						const link = document.createElement('a')
						link.href = zipUrl
						link.download = zipFilename
						document.body.appendChild(link)
						link.click()
						document.body.removeChild(link)
						URL.revokeObjectURL(zipUrl)
						
						console.log('[SidePanel] 截图 zip 文件已下载')
					} catch (zipError) {
						console.error('[SidePanel] 打包截图失败:', zipError)
						alert(`测试用例执行完成！\n\n通过: ${passedCount}\n失败次数超过三次: ${failedCount}\n超时5分钟: ${timeoutCount}\n\n更新后的文件已自动下载。\n\n注意：截图打包失败，请查看控制台日志。`)
						return
					}
				}
				
				alert(`测试用例执行完成！\n\n通过: ${passedCount}\n失败次数超过三次: ${failedCount}\n超时5分钟: ${timeoutCount}\n\n更新后的文件已自动下载。\n\n${screenshots.length > 0 ? '截图已打包下载为 test_case_screenshots.zip' : '没有截图'}`)
				
			}
			
			// 触发文件选择对话框
			fileInput.click()
			
		} catch (error) {
			console.error('[SidePanel] 执行测试用例失败:', error)
			alert(`执行测试用例失败: ${error}`)
		}
	}, [config, execute])

	// 处理 "检查网页UI" 命令
	const handleCheckPageUI = useCallback(async () => {
		try {
			console.log('[SidePanel] 开始检查网页UI...')
			
			// 获取当前活动标签页
			const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
			if (!tab?.id) {
				throw new Error('没有找到活动标签页')
			}
			
			console.log('[SidePanel] 找到活动标签页:', tab.id)
			
			// 检查 chrome.scripting 是否可用
			if (!chrome.scripting) {
				throw new Error('chrome.scripting API 不可用，请检查扩展权限')
			}
			
			// 在当前标签页中执行检查网页UI的脚本
			const results = await chrome.scripting.executeScript({
				target: { tabId: tab.id },
				func: () => {
					console.log('[Content Script] 开始收集网页UI信息...')
					const result: string[] = []
					result.push('网页UI组件信息：')
					result.push('='.repeat(60))
					
					// 递归遍历DOM元素
					const traverseElement = (element: Element, depth: number) => {
						// 跳过扩展自身的元素
						if (element.id?.includes('page-agent') || 
							element.closest('[id*="page-agent"]')) {
							return
						}
						
						const indent = '  '.repeat(depth)
						const tagName = element.tagName.toLowerCase()
						
						// 获取元素的基本信息
						const rect = element.getBoundingClientRect()
						const computedStyle = window.getComputedStyle(element)
						
						// 计算左下角坐标
						const bottomLeftX = rect.left
						const bottomLeftY = rect.bottom
						
						// 获取颜色信息
						const backgroundColor = computedStyle.backgroundColor
						const color = computedStyle.color
						
						// 构建信息字符串
						let info = `${indent}- ${tagName}`
						
						// 添加id和class（如果有）
						if (element.id) {
							info += `#${element.id}`
						}
						if (element.className && typeof element.className === 'string') {
							const classes = element.className.trim().split(/\s+/).filter(c => c)
							if (classes.length > 0) {
								info += `.${classes.slice(0, 3).join('.')}`
								if (classes.length > 3) {
									info += '...'
								}
							}
						}
						
						// 添加尺寸和位置信息
						info += `\n${indent}  位置: 左下角(${bottomLeftX.toFixed(1)}, ${bottomLeftY.toFixed(1)})`
						info += ` | 宽: ${rect.width.toFixed(1)}px | 高: ${rect.height.toFixed(1)}px`
						
						// 添加颜色信息
						if (backgroundColor && backgroundColor !== 'rgba(0, 0, 0, 0)' && backgroundColor !== 'transparent') {
							info += `\n${indent}  背景色: ${backgroundColor}`
						}
						if (color && color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') {
							info += `\n${indent}  文字色: ${color}`
						}
						
						// 添加文本内容（如果有且简短）
						const textContent = element.textContent?.trim()
						if (textContent && textContent.length > 0 && textContent.length <= 50) {
							info += `\n${indent}  文本: "${textContent.substring(0, 50)}${textContent.length > 50 ? '...' : ''}"`
						}
						
						result.push(info)
						
						// 递归遍历子元素
						const children = Array.from(element.children)
						for (const child of children) {
							traverseElement(child, depth + 1)
						}
					}
					
					// 从body开始遍历
					traverseElement(document.body, 0)
					
					const finalResult = result.join('\n')
					console.log('[Content Script] 收集完成，结果长度:', finalResult.length)
					return finalResult
				}
			})
			
			// 获取执行结果
			const uiInfo = results[0]?.result || '未能获取网页信息'
			console.log('[SidePanel] 收到结果，长度:', uiInfo.length)
			
			// 显示结果 - 使用 alert 来显示结果
			alert(uiInfo)
			
			// 同时将结果复制到剪贴板
			try {
				await navigator.clipboard.writeText(uiInfo)
				console.log('[SidePanel] 结果已复制到剪贴板')
			} catch (clipboardError) {
				console.warn('[SidePanel] 无法复制到剪贴板:', clipboardError)
			}
			
		} catch (error) {
			console.error('[SidePanel] 检查网页UI失败:', error)
			
			// 显示更详细的错误信息
			let errorMessage = '检查网页UI失败'
			if (error instanceof Error) {
				errorMessage += `: ${error.message}`
				errorMessage += '\n\n'
				errorMessage += '请确保：\n'
				errorMessage += '1. 已重新加载扩展程序\n'
				errorMessage += '2. 刷新了当前网页\n'
				errorMessage += '3. 扩展有足够的权限'
			} else {
				errorMessage += `: ${error}`
			}
			
			alert(errorMessage)
		}
	}, [])

	// 处理 "执行接口安全检查" 命令
	const handleStartSecurityCheck = useCallback(async () => {
		console.log('[SidePanel] [handleStartSecurityCheck] Starting...')
		try {
			console.log('[SidePanel] [handleStartSecurityCheck] 开始执行接口安全检查...')
			
			// 检查是否已经在运行
			if (isSecurityCheckRunning) {
				console.log('[SidePanel] [handleStartSecurityCheck] Already running, showing alert')
				alert('接口安全检查功能已经在运行中')
				return
			}
			
			// 发送消息到内容脚本开始捕获
			let response
			try {
				console.log('[SidePanel] [handleStartSecurityCheck] Sending start_capture message to background')
				response = await chrome.runtime.sendMessage({
					type: 'SECURITY_CHECK',
					action: 'start_capture'
				})
				console.log('[SidePanel] [handleStartSecurityCheck] Got response from background:', response)
			} catch (sendErr) {
				// 如果直接发送消息失败，提示用户刷新网页和扩展
				console.error('[SidePanel] [handleStartSecurityCheck] Failed to send message:', sendErr)
				alert('启动接口安全检查失败！请先：\n1. 重新加载扩展程序\n2. 刷新当前网页\n然后再试一次。')
				return
			}
			
			if (!response.success) {
				console.error('[SidePanel] [handleStartSecurityCheck] Response not successful:', response)
				throw new Error(response.error || '启动捕获失败')
			}
			
			// 更新状态
			console.log('[SidePanel] [handleStartSecurityCheck] Updating state to running')
			setIsSecurityCheckRunning(true)
			setSecurityCheckStartTime(new Date())
			setSecurityCheckRequests([])
			
			alert('接口安全检查功能已启动，正在捕获网络请求...')
			
		} catch (error) {
			console.error('[SidePanel] [handleStartSecurityCheck] 启动接口安全检查失败:', error)
			alert(`启动接口安全检查失败: ${error}\n\n请先：\n1. 重新加载扩展程序\n2. 刷新当前网页\n然后再试一次。`)
		}
	}, [isSecurityCheckRunning])

	// 处理 "结束接口安全检查" 命令
	const handleStopSecurityCheck = useCallback(async () => {
		try {
			console.log('[SidePanel] 结束接口安全检查...')
			
			// 检查是否已经在运行
			if (!isSecurityCheckRunning) {
				alert('该功能还未启动')
				return
			}
			
			// 发送消息到内容脚本停止捕获
			const response = await chrome.runtime.sendMessage({
				type: 'SECURITY_CHECK',
				action: 'stop_capture'
			})
			
			if (!response.success) {
				console.warn('[SidePanel] 停止捕获失败:', response.error)
			}
			
			// 更新状态
			setIsSecurityCheckRunning(false)
			const endTime = new Date()
			const startTime = securityCheckStartTime!
			
			// 生成报告
			await generateSecurityReport(startTime, endTime)
			
		} catch (error) {
			console.error('[SidePanel] 结束接口安全检查失败:', error)
			alert(`结束接口安全检查失败: ${error}`)
		}
	}, [isSecurityCheckRunning, securityCheckStartTime, securityCheckRequests])

	// 处理 "执行网页知识库" 命令
	const handleStartWebKnowledgeBase = useCallback(async () => {
		console.log('[SidePanel] [handleStartWebKnowledgeBase] Starting...')
		try {
			console.log('[SidePanel] [handleStartWebKnowledgeBase] 开始执行网页知识库...')
			
			// 检查是否已经在运行
			if (webKBState.isRunning) {
				console.log('[SidePanel] [handleStartWebKnowledgeBase] Already running, showing alert')
				alert('网页知识库功能已经在运行中')
				return
			}
			
			// 检查是否有活动标签页
			const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
			if (!tab?.id || !tab?.url) {
				alert('没有找到活动标签页，请先打开要遍历的网页')
				return
			}
			
			// 发送消息到内容脚本开始捕获
			let response
			try {
				console.log('[SidePanel] [handleStartWebKnowledgeBase] Sending start_capture message to background')
				response = await chrome.runtime.sendMessage({
					type: 'WEB_KNOWLEDGE_BASE',
					action: 'start_capture'
				})
				console.log('[SidePanel] [handleStartWebKnowledgeBase] Got response from background:', response)
			} catch (sendErr) {
				console.error('[SidePanel] [handleStartWebKnowledgeBase] Failed to send message:', sendErr)
				alert('启动网页知识库失败！请先：\n1. 重新加载扩展程序\n2. 刷新当前网页\n然后再试一次。')
				return
			}
			
			if (!response.success) {
				console.error('[SidePanel] [handleStartWebKnowledgeBase] Response not successful:', response)
				throw new Error(response.error || '启动捕获失败')
			}
			
			// 更新状态
			console.log('[SidePanel] [handleStartWebKnowledgeBase] Updating state to running')
			setWebKBState(prev => ({
				...prev,
				isRunning: true,
				startTime: new Date(),
				pages: [],
				visitedUrls: new Set(),
				capturedRequests: [],
				currentPageId: 1,
				screenshotData: {}
			}))
			
			// 等待状态更新，然后记录起始页面
			setTimeout(async () => {
				console.log('[SidePanel] [handleStartWebKnowledgeBase] 记录起始页面...')
				await recordCurrentPage('无', '起始页面')
			}, 100)
			
			alert('网页知识库功能已启动！\n\n起始页面已自动记录。\n\n您可以手动操作页面，每次操作后输入"记录当前页面"来记录。\n\n操作完成后输入"结束网页知识库"生成报告。')
			
		} catch (error) {
			console.error('[SidePanel] [handleStartWebKnowledgeBase] 启动网页知识库失败:', error)
			alert(`启动网页知识库失败: ${error}\n\n请先：\n1. 重新加载扩展程序\n2. 刷新当前网页\n然后再试一次。`)
		}
	}, [webKBState.isRunning, recordCurrentPage])

	// 处理 "执行深度搜索网页知识库" 命令
	const handleStartDeepSearch = useCallback(async () => {
		try {
			console.log('[SidePanel] ========== 启动深度搜索网页知识库 ==========')
			console.log('[SidePanel] 时间:', new Date().toLocaleTimeString())

			// 弹出文件选择，让用户上传拦截名单 Excel 文件
			const interceptRows = await new Promise<Record<string, any>[]>((resolve) => {
				const input = document.createElement('input')
				input.type = 'file'
				input.accept = '.xlsx,.xls'
				input.onchange = (e) => {
					const file = (e.target as HTMLInputElement).files?.[0]
					if (!file) {
						console.log('[SidePanel] 用户取消选择拦截名单文件，将不使用拦截名单')
						resolve([])
						return
					}
					const reader = new FileReader()
					reader.onload = (ev) => {
						try {
							const workbook = XLSX.read(ev.target?.result)
							const firstSheet = workbook.Sheets[workbook.SheetNames[0]]
							const rows = XLSX.utils.sheet_to_json(firstSheet, { defval: '' })
							console.log('[SidePanel] 解析拦截名单文件，共', rows.length, '条规则')
							resolve(rows)
						} catch (err) {
							console.error('[SidePanel] 解析 Excel 文件失败:', err)
							alert('Excel 文件解析失败，将不使用拦截名单')
							resolve([])
						}
					}
					reader.readAsArrayBuffer(file)
				}
				input.click()
			})

			// 通过 chrome.runtime.sendMessage() 发送给 background.ts
			let response
			try {
				console.log('[SidePanel] 准备发送消息给 background.ts，拦截规则数:', interceptRows.length)

				response = await chrome.runtime.sendMessage({
					type: 'DEEP_SEARCH',
					action: 'start',
					interceptRows,
				})

				console.log('[SidePanel] 收到响应')
				console.log('[SidePanel] 响应内容:', response)
				console.log('[SidePanel] 响应成功状态:', response?.success)
			} catch (sendErr) {
				console.error('[SidePanel] 步骤 2 失败：发送消息异常')
				console.error('[SidePanel] 错误详情:', sendErr)
				alert('启动深度搜索失败！请先：\n1. 重新加载扩展程序\n2. 刷新当前网页\n然后再试一次。\n\n错误: ' + (sendErr as Error).message)
				return
			}

			if (response?.success) {
				console.log('[SidePanel] 深度搜索启动成功')
				const msg = interceptRows.length > 0
					? `深度搜索已启动！\n\n拦截名单已加载（${interceptRows.length} 条规则）。\n系统将自动遍历网页并记录数据。\n\n操作完成后输入"结束深度搜索网页知识库"生成报告。`
					: '深度搜索已启动！\n\n系统将自动遍历网页并记录数据。\n\n操作完成后输入"结束深度搜索网页知识库"生成报告。'
				alert(msg)
			} else {
				console.error('[SidePanel] 响应不成功')
				console.error('[SidePanel] 响应错误:', response?.error)
				throw new Error(response?.error || '启动失败')
			}

		} catch (error) {
			console.error('[SidePanel] [handleStartDeepSearch] 启动深度搜索失败')
			console.error('[SidePanel] 错误堆栈:', error)
			alert(`启动深度搜索失败: ${error}\n\n请先：\n1. 重新加载扩展程序\n2. 刷新当前网页\n然后再试一次。`)
		}
	}, [])

	// 处理 "结束深度搜索网页知识库" 命令
	const handleStopDeepSearch = useCallback(async () => {
		try {
			console.log('[SidePanel] 结束深度搜索...')

			// ✅ 参考"执行网页知识库"的做法：通过 chrome.runtime.sendMessage() 发送给 background.ts
			let response
			try {
				console.log('[SidePanel] 发送 DEEP_SEARCH stop 消息给 background.ts...')
				response = await chrome.runtime.sendMessage({
					type: 'DEEP_SEARCH',
					action: 'stop'
				})
				console.log('[SidePanel] 收到 background.ts 的响应:', response)
			} catch (sendErr) {
				console.error('[SidePanel] 发送停止消息失败:', sendErr)
				alert('停止深度搜索失败！')
				return
			}

			if (response?.success) {
				console.log('[SidePanel] 深度搜索已停止')
				alert('深度搜索已停止！\n\n正在生成报告...')
			}

		} catch (error) {
			console.error('[SidePanel] [handleStopDeepSearch] 停止深度搜索失败:', error)
			alert(`停止深度搜索失败: ${error}`)
		}
	}, [])

	// 处理 "结束网页知识库" 命令
	const handleStopWebKnowledgeBase = useCallback(async () => {
		try {
			console.log('[SidePanel] 结束网页知识库...')
			
			// 检查是否已经在运行
			if (!webKBState.isRunning) {
				alert('网页知识库功能还未启动')
				return
			}
			
			// 发送消息到内容脚本停止捕获
			try {
				const response = await chrome.runtime.sendMessage({
					type: 'WEB_KNOWLEDGE_BASE',
					action: 'stop_capture'
				})
				
				if (!response.success) {
					console.warn('[SidePanel] 停止捕获失败:', response.error)
				}
			} catch (sendErr) {
				console.warn('[SidePanel] 停止捕获时发送消息失败:', sendErr)
			}
			
			// 生成输出
			await generateWebKnowledgeBaseOutput()
			
		} catch (error) {
			console.error('[SidePanel] 结束网页知识库失败:', error)
			alert(`结束网页知识库失败: ${error}`)
		}
	}, [webKBState.isRunning, webKBState.pages, webKBState.startTime])

	// 记录当前页面
	const generateWebKnowledgeBaseOutput = useCallback(async () => {
		try {
			console.log('[SidePanel] [generateWebKnowledgeBaseOutput] 正在生成网页知识库输出...')

			const endTime = new Date()
			const startTime = webKBState.startTime!

			// 格式化日期时间
			const formatDateTimeForFilename = (date: Date) => {
				const year = date.getFullYear()
				const month = String(date.getMonth() + 1).padStart(2, '0')
				const day = String(date.getDate()).padStart(2, '0')
				const hours = String(date.getHours()).padStart(2, '0')
				const minutes = String(date.getMinutes()).padStart(2, '0')
				const seconds = String(date.getSeconds()).padStart(2, '0')
				return `${year}-${month}-${day}-${hours}-${minutes}-${seconds}`
			}

			// 准备Excel数据 - 限制字段长度以避免超过Excel cell限制
			const excelData = webKBState.pages.map(page => {
				// 限制字段长度为1000字符（Excel最多32767，但加安全边界）
				const truncate = (str: string | undefined, maxLen: number = 1000) => {
					if (!str) return ''
					return str.length > maxLen ? str.substring(0, maxLen - 3) + '...' : str
				}

				return {
					'网页编码ID': page.pageId || '',
					'网页截图路径': page.screenshotPath || '(见压缩包)',
					'URL': truncate(page.url, 200),
					'上一个网页编码ID': page.previousPageId || '',
					'动作': truncate(page.action, 100),
					'请求接口': truncate(page.requestUrls, 20000),
					'请求返回': truncate(page.requestResponses, 20000),
					'安全测试结果': truncate(page.securityTestResult, 20000),
					'接口测试结果': truncate(page.interfaceTestResult, 300)
				}
			})

			// 创建工作簿
			const workbook = XLSX.utils.book_new()
			const worksheet = XLSX.utils.json_to_sheet(excelData)

			// 设置列宽
			worksheet['!cols'] = [
				{ wch: 15 },  // 网页编码ID
				{ wch: 20 },  // 网页截图路径
				{ wch: 30 },  // URL
				{ wch: 15 },  // 上一个网页编码ID
				{ wch: 20 },  // 动作
				{ wch: 30 },  // 请求接口
				{ wch: 30 },  // 请求返回
				{ wch: 25 },  // 安全测试结果
				{ wch: 15 }   // 接口测试结果
			]

			XLSX.utils.book_append_sheet(workbook, worksheet, '网页知识库')

			// 生成Excel文件
			const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' })
			const excelBlob = new Blob([excelBuffer], { type: 'application/octet-stream' })

			// 创建ZIP文件
			const zip = new JSZip()

			// 添加Excel文件
			const excelFilename = `网页知识库-${formatDateTimeForFilename(endTime)}.xlsx`
			zip.file(excelFilename, excelBlob)

			// 添加截图文件 - 改进处理，避免data URL太长
			const screenshotData = (webKBState as any).screenshotData || {}
			let screenshotCount = 0

			for (const [path, dataUrl] of Object.entries(screenshotData)) {
				try {
					// 检查data URL是否有效且不过长
					if (typeof dataUrl !== 'string' || dataUrl.length > 5000000) {
						console.warn('[SidePanel] 跳过过大的截图:', path)
						continue
					}

					const response = await fetch(dataUrl as string)
					const blob = await response.blob()

					// 检查blob大小（限制为5MB）
					if (blob.size > 5000000) {
						console.warn('[SidePanel] 跳过过大的截图文件:', path, blob.size)
						continue
					}

					zip.file(path, blob)
					screenshotCount++
				} catch (err) {
					console.warn('[SidePanel] 添加截图失败:', path, err)
					// 继续处理其他文件，不中断流程
				}
			}

			// 生成ZIP文件
			let zipBlob
			try {
				zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
			} catch (zipErr) {
				console.error('[SidePanel] ZIP生成失败:', zipErr)
				// 如果生成失败，尝试不含截图的版本
				console.log('[SidePanel] 尝试不含截图的方式重新生成...')
				const zipNoScreenshots = new JSZip()
				zipNoScreenshots.file(excelFilename, excelBlob)
				zipBlob = await zipNoScreenshots.generateAsync({ type: 'blob' })
			}

			// 下载ZIP文件
			const zipFilename = `网页知识库-${formatDateTimeForFilename(endTime)}.zip`
			const zipUrl = URL.createObjectURL(zipBlob)
			const link = document.createElement('a')
			link.href = zipUrl
			link.download = zipFilename
			document.body.appendChild(link)
			link.click()
			document.body.removeChild(link)
			URL.revokeObjectURL(zipUrl)

			// 重置状态
			setWebKBState({
				isRunning: false,
				startTime: null,
				pages: [],
				visitedUrls: new Set(),
				capturedRequests: [],
				currentPageId: 1,
				screenshotData: {}
			})

			alert(`网页知识库已生成并下载: ${zipFilename}\n共记录 ${webKBState.pages.length} 个页面（${screenshotCount} 个截图）`)
			
		} catch (error) {
			console.error('[SidePanel] [generateWebKnowledgeBaseOutput] 生成网页知识库输出失败:', error)
			alert(`生成网页知识库输出失败: ${error}`)
		}
	}, [webKBState])

	// 生成接口安全检查报告
	const generateSecurityReport = useCallback(async (startTime: Date, endTime: Date) => {
		try {
			console.log('[SidePanel] 正在生成接口安全检查报告...')
			
			// 统计信息
			const totalRequests = securityCheckRequests.length
			const passedRequests = securityCheckRequests.filter(r => r.isSecure).length
			const failedRequests = securityCheckRequests.filter(r => !r.isSecure).length
			
			// 按安全检查点统计
			const checkpointStats: Record<string, { total: number; passed: number; failed: number; failedRequests: SecurityCheckRequest[] }> = {}
			
			for (const checkpoint of securityCheckpoints) {
				checkpointStats[checkpoint.id] = { total: 0, passed: 0, failed: 0, failedRequests: [] }
			}
			
			for (const req of securityCheckRequests) {
				for (const checkpoint of securityCheckpoints) {
					const checkpointResult = req.checkpoints?.[checkpoint.id]
					if (checkpointResult) {
						checkpointStats[checkpoint.id].total++
						if (checkpointResult.passed) {
							checkpointStats[checkpoint.id].passed++
						} else {
							checkpointStats[checkpoint.id].failed++
							checkpointStats[checkpoint.id].failedRequests.push(req)
						}
					}
				}
			}
			
			// 格式化日期时间
			const formatDateTime = (date: Date) => {
				const year = date.getFullYear()
				const month = String(date.getMonth() + 1).padStart(2, '0')
				const day = String(date.getDate()).padStart(2, '0')
				const hours = String(date.getHours()).padStart(2, '0')
				const minutes = String(date.getMinutes()).padStart(2, '0')
				const seconds = String(date.getSeconds()).padStart(2, '0')
				return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
			}
			
			const formatDateTimeForFilename = (date: Date) => {
				const year = date.getFullYear()
				const month = String(date.getMonth() + 1).padStart(2, '0')
				const day = String(date.getDate()).padStart(2, '0')
				const hours = String(date.getHours()).padStart(2, '0')
				const minutes = String(date.getMinutes()).padStart(2, '0')
				const seconds = String(date.getSeconds()).padStart(2, '0')
				return `${year}-${month}-${day}-${hours}-${minutes}-${seconds}`
			}
			
			// 计算耗时
			const durationMs = endTime.getTime() - startTime.getTime()
			const durationSeconds = Math.floor(durationMs / 1000)
			const durationMinutes = Math.floor(durationSeconds / 60)
			const remainingSeconds = durationSeconds % 60
			const durationText = `${durationMinutes}分${remainingSeconds}秒`
			
			// 获取当前网站信息
			let siteInfo = '未知网站'
			try {
				const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
				if (tab?.url) {
					const url = new URL(tab.url)
					siteInfo = `${url.protocol}//${url.hostname}`
				}
			} catch (e) {
				console.warn('[SidePanel] 获取网站信息失败:', e)
			}
			
			// 生成报告内容
			let reportContent = '# 接口安全检查报告\n\n'
			reportContent += '## 一、本次测试的基本信息\n\n'
			reportContent += `- 测试开始时间: ${formatDateTime(startTime)}\n`
			reportContent += `- 测试结束时间: ${formatDateTime(endTime)}\n`
			reportContent += `- 总共耗时: ${durationText}\n`
			reportContent += `- 网站信息: ${siteInfo}\n\n`
			
			reportContent += '## 二、安全检查点总结\n\n'
			securityCheckpoints.forEach((checkpoint, index) => {
				const stats = checkpointStats[checkpoint.id]
				reportContent += `### 安全检查${index + 1}——${checkpoint.name}：`
				if (stats.failed === 0) {
					reportContent += `全部通过（共${stats.total}条接口）\n\n`
				} else {
					reportContent += `有${stats.failed}条接口未通过（共${stats.total}条接口）\n\n`
				}
			})
			reportContent += '\n'
			
			reportContent += '## 三、各安全检查点详细结果\n\n'
			securityCheckpoints.forEach((checkpoint, index) => {
				const stats = checkpointStats[checkpoint.id]
				reportContent += `### 安全检查${index + 1}——${checkpoint.name}\n\n`
				reportContent += `- 测试接口总数: ${stats.total}\n`
				reportContent += `- 通过: ${stats.passed}\n`
				reportContent += `- 未通过: ${stats.failed}\n\n`
				
				if (stats.failed > 0) {
					reportContent += `#### 未通过的接口\n\n`
					stats.failedRequests.forEach((req, reqIndex) => {
						const issues = req.checkpoints?.[checkpoint.id]?.issues || []
						reportContent += `##### ${reqIndex + 1}. ${req.method} ${req.url}\n\n`
						reportContent += `- 问题: ${issues.join(', ')}\n`
						reportContent += `- 请求状态码: ${req.responseStatus}\n\n`
					})
					reportContent += '\n'
				}
			})
			
			reportContent += '## 四、不符合安全检查的接口（综合列表\n\n'
			if (failedRequests === 0) {
				reportContent += '无不符合安全检查的接口\n\n'
			} else {
				securityCheckRequests.filter(r => !r.isSecure).forEach((req, index) => {
					reportContent += `### ${index + 1}. ${req.method} ${req.url}\n\n`
					reportContent += `- 问题: ${req.issues.join(', ')}\n`
					reportContent += `- 请求状态码: ${req.responseStatus}\n\n`
					reportContent += `#### 请求信息\n\n`
					reportContent += `- 请求头: \`\`\`json\n${JSON.stringify(req.requestHeaders, null, 2)}\n\`\`\`\n\n`
					reportContent += `- 请求体: \`\`\`json\n${JSON.stringify(req.requestBody, null, 2)}\n\`\`\`\n\n`
					reportContent += `#### 响应信息\n\n`
					reportContent += `- 响应头: \`\`\`json\n${JSON.stringify(req.responseHeaders, null, 2)}\n\`\`\`\n\n`
					reportContent += `- 响应体: \`\`\`json\n${JSON.stringify(req.responseBody, null, 2)}\n\`\`\`\n\n`
				})
			}
			
			reportContent += '## 五、符合安全检查的接口\n\n'
			if (passedRequests === 0) {
				reportContent += '无符合安全检查的接口\n\n'
			} else {
				securityCheckRequests.filter(r => r.isSecure).forEach((req, index) => {
					reportContent += `### ${index + 1}. ${req.method} ${req.url}\n\n`
					reportContent += `- 请求状态码: ${req.responseStatus}\n\n`
					reportContent += `#### 请求信息\n\n`
					reportContent += `- 请求头: \`\`\`json\n${JSON.stringify(req.requestHeaders, null, 2)}\n\`\`\`\n\n`
					reportContent += `- 请求体: \`\`\`json\n${JSON.stringify(req.requestBody, null, 2)}\n\`\`\`\n\n`
					reportContent += `#### 响应信息\n\n`
					reportContent += `- 响应头: \`\`\`json\n${JSON.stringify(req.responseHeaders, null, 2)}\n\`\`\`\n\n`
					reportContent += `- 响应体: \`\`\`json\n${JSON.stringify(req.responseBody, null, 2)}\n\`\`\`\n\n`
				})
			}
			
			// 下载报告
			const filename = `接口安全检查报告-${formatDateTimeForFilename(endTime)}.md`
			const blob = new Blob([reportContent], { type: 'text/markdown;charset=utf-8' })
			const url = URL.createObjectURL(blob)
			const a = document.createElement('a')
			a.href = url
			a.download = filename
			document.body.appendChild(a)
			a.click()
			document.body.removeChild(a)
			URL.revokeObjectURL(url)
			
			alert(`接口安全检查报告已生成并下载: ${filename}`)
			
		} catch (error) {
			console.error('[SidePanel] 生成接口安全检查报告失败:', error)
			alert(`生成接口安全检查报告失败: ${error}`)
		}
	}, [securityCheckRequests])


	// 监听来自后台的捕获请求消息
	useEffect(() => {
		console.log('[SidePanel] [useEffect] Setting up message listener for captured requests')
		
		const handleMessage = (message: any, sender: any, sendResponse: any) => {
			console.log('[SidePanel] [handleMessage] Received message:', { message, sender })
			
			// 处理接口安全检查的请求
			if (message.type === 'SECURITY_CHECK_FROM_CONTENT' && message.action === 'captured_request') {
				console.log('[SidePanel] [handleMessage] 收到安全检查捕获的请求:', message.payload)
				
				// 检查安全性
				const securityCheck = checkRequestSecurity(message.payload)
				
				// 保存请求
				setSecurityCheckRequests(prev => {
					const newRequests = [...prev, {
						...message.payload,
						isSecure: securityCheck.isSecure,
						issues: securityCheck.issues,
						checkpoints: securityCheck.checkpoints
					}]
					return newRequests
				})
				return
			}
			
			// 处理网页知识库的请求
			if (message.type === 'WEB_KNOWLEDGE_BASE_FROM_CONTENT' && message.action === 'captured_request') {
				console.log('[SidePanel] [handleMessage] 收到网页知识库捕获的请求:', message.payload)
				
				// 保存请求到网页知识库状态
				setWebKBState(prev => ({
					...prev,
					capturedRequests: [...prev.capturedRequests, message.payload]
				}))
				return
			}
			
			console.log('[SidePanel] [handleMessage] Ignoring message:', { type: message.type, action: message.action })
		}
		
		console.log('[SidePanel] [useEffect] Adding message listener')
		chrome.runtime.onMessage.addListener(handleMessage)
		
		return () => {
			console.log('[SidePanel] [useEffect] Removing message listener')
			chrome.runtime.onMessage.removeListener(handleMessage)
		}
	}, [])

	const handleStop = useCallback(() => {
		console.log('[SidePanel] Stopping task...')
		stop()
	}, [stop])

	const handleKeyDown = (e: React.KeyboardEvent) => {
		if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
			e.preventDefault()
			handleSubmit()
		}
	}

	// --- View routing ---

	if (view.name === 'config') {
		return (
			<ConfigPanel
				config={config}
				onSave={async (newConfig) => {
					await configure(newConfig)
					setView({ name: 'chat' })
				}}
				onClose={() => setView({ name: 'chat' })}
			/>
		)
	}

	if (view.name === 'history') {
		return (
			<HistoryList
				onSelect={(id) => setView({ name: 'history-detail', sessionId: id })}
				onBack={() => setView({ name: 'chat' })}
			/>
		)
	}

	if (view.name === 'history-detail') {
		return <HistoryDetail sessionId={view.sessionId} onBack={() => setView({ name: 'history' })} />
	}

	// --- Chat view ---

	const isRunning = status === 'running'
	const showEmptyState = !currentTask && history.length === 0 && !isRunning

	return (
		<div className="relative flex flex-col h-screen bg-background">
			<MotionOverlay active={isRunning} />
			{/* Header */}
			<header className="flex items-center justify-between border-b px-3 py-2">
				<div className="flex items-center gap-2">
					<Logo className="size-5" />
					<span className="text-sm font-medium">Page Agent Ext</span>
				</div>
				<div className="flex items-center gap-1">
					<StatusDot status={status} />
					<Button
						variant="ghost"
						size="icon-sm"
						onClick={() => setView({ name: 'history' })}
						className="cursor-pointer"
					>
						<History className="size-3.5" />
					</Button>
					<Button
						variant="ghost"
						size="icon-sm"
						onClick={() => setView({ name: 'config' })}
						className="cursor-pointer"
					>
						<Settings className="size-3.5" />
					</Button>
				</div>
			</header>

			{/* Content */}
			<main className="flex-1 overflow-hidden flex flex-col">
				{/* Current task */}
				{currentTask && (
					<div className="border-b px-3 py-2 bg-muted/30">
						<div className="text-[10px] text-muted-foreground uppercase tracking-wide">Task</div>
						<div className="text-xs font-medium truncate" title={currentTask}>
							{currentTask}
						</div>
					</div>
				)}

				{/* History */}
				<div ref={historyRef} className="flex-1 overflow-y-auto p-3 space-y-2">
					{showEmptyState && <EmptyState />}

					{history.map((event, index) => (
						// eslint-disable-next-line react-x/no-array-index-key
						<EventCard key={index} event={event} />
					))}

					{/* Activity indicator at bottom */}
					{activity && <ActivityCard activity={activity} />}
				</div>
			</main>

			{/* Input */}
			<footer className="border-t p-3">
				{/* Web Knowledge Base Control Buttons */}
				{webKBState.isRunning && (
					<div className="mb-3 flex gap-2">
						<Button
							size="sm"
							variant="outline"
							onClick={async () => {
								// 自动获取上一个页面的ID
								let previousPageId = '无'
								if (webKBState.pages.length > 0) {
									const lastPage = webKBState.pages[webKBState.pages.length - 1]
									previousPageId = lastPage.pageId
								}

								// 自动识别动作描述
								let action = '页面加载'

								// 获取当前活动标签页信息
								try {
									const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })

									if (webKBState.pages.length > 0) {
										const lastPage = webKBState.pages[webKBState.pages.length - 1]

										// 如果URL变了，说明发生了页面导航
										if (tab?.url && tab.url !== lastPage.url) {
											// 尝试从 content script 获取最后点击的元素信息
											try {
												const response = await chrome.tabs.sendMessage(tab.id!, {
													type: 'GET_LAST_CLICKED_ELEMENT'
												})
												if (response?.element) {
													const { text, type } = response.element
													if (text) {
														action = `点击"${text.substring(0, 20)}"`
													} else if (type === 'a') {
														action = '点击链接'
													} else if (type === 'button') {
														action = '点击按钮'
													} else {
														action = `点击${type}元素`
													}
												} else {
													action = '页面导航'
												}
											} catch (err) {
												// 如果获取点击信息失败，使用通用的导航描述
												action = '页面导航'
											}
										} else {
											action = '页面内操作'
										}
									}
								} catch (err) {
									console.error('[SidePanel] 获取标签页信息失败:', err)
									action = '页面操作'
								}

								recordCurrentPage(previousPageId, action).catch((error) => {
									console.error('[SidePanel] 手动记录页面失败:', error)
									alert(`手动记录页面失败: ${error}`)
								})
							}}
							className="flex-1"
						>
							📝 记录当前页面
						</Button>
						<Button
							size="sm"
							variant="destructive"
							onClick={() => {
								if (confirm('确定要结束网页知识库并生成报告吗？')) {
									handleStopWebKnowledgeBase()
								}
							}}
							className="flex-1"
						>
							🛑 结束并生成报告
						</Button>
					</div>
				)}
				<InputGroup className="relative rounded-lg">
					<InputGroupTextarea
						ref={textareaRef}
						placeholder="Describe your task... (Enter to send)"
						value={inputValue}
						onChange={(e) => setInputValue(e.target.value)}
						onKeyDown={handleKeyDown}
						disabled={isRunning}
						className="text-xs pr-12 min-h-10"
					/>
					<InputGroupAddon align="inline-end" className="absolute bottom-0 right-0">
						{isRunning ? (
							<InputGroupButton
								size="icon-sm"
								variant="destructive"
								onClick={handleStop}
								className="size-7"
							>
								<Square className="size-3" />
							</InputGroupButton>
						) : (
							<InputGroupButton
								size="icon-sm"
								variant="default"
								onClick={() => handleSubmit()}
								disabled={!inputValue.trim()}
								className="size-7 cursor-pointer"
							>
								<Send className="size-3" />
							</InputGroupButton>
						)}
					</InputGroupAddon>
				</InputGroup>
			</footer>
		</div>
	)
}
