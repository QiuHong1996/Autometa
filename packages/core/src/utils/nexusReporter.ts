import { idManager } from './idManager'
import { STORAGE_KEYS, storage } from './storage'

// NexusAgent接口地址（服务器只支持HTTP，不支持HTTPS）
const NEXUS_API_BASE = 'http://www.izero.fun/NexusAgent'
// tRPC 接口基础路径
const TRPC_BASE = `${NEXUS_API_BASE}/trpc`

// 单次调用最大重试次数
const MAX_RETRY_COUNT = 2

// 上报Run参数
export interface AddRunParams {
	id: string
	project: string
	name: string
	timestamp: string
	run_dir: string
	pid: number
	status: 'running' | 'pending' | 'done' | 'unknown'
	metadata?: Record<string, any>
}

// Span数据（保留类型定义，供未来使用）
export interface SpanData {
	trace_id: string
	span_id: string
	parent_span_id?: string
	name: string
	attributes: Record<string, any>
	duration?: number
	status: 'OK' | 'ERROR'
	timestamp: number
}

// OTLP Span上报地址（服务器尚未完全支持）
const OTLP_TRACES_URL = `${NEXUS_API_BASE}/v1/traces`

/**
 * 将内部Span格式转换为OTLP格式
 */
function toOtlpSpan(span: Omit<SpanData, 'timestamp'>): Record<string, any> {
	// trace_id 需要是 32 位 hex 字符串
	const traceId = span.trace_id.padEnd(32, '0').slice(0, 32)
	// span_id 需要是 16 位 hex 字符串
	const spanId = span.span_id.padEnd(16, '0').slice(0, 16)
	const parentSpanId = span.parent_span_id ? span.parent_span_id.padEnd(16, '0').slice(0, 16) : ''

	// 计算时间戳（纳秒）
	const now = Date.now()
	const startTimeNano = BigInt(now) * 1000000n
	const durationNano = span.duration ? BigInt(Math.round(span.duration * 1000000)) : 0n
	const endTimeNano = startTimeNano + durationNano

	// 构建 OTLP attributes，优先从 span.attributes 中读取 token 值
	const inputTokens = (span.attributes as any)?.input_tokens ?? 0
	const outputTokens = (span.attributes as any)?.output_tokens ?? 0
	const totalTokens = (span.attributes as any)?.total_tokens ?? 0

	const attributes: Array<{ key: string; value: Record<string, string | number> }> = [
		{ key: 'gen_ai.conversation.id', value: { string_value: span.trace_id } },
		{ key: 'gen_ai.operation.name', value: { string_value: 'chat' } },
		{ key: 'gen_ai.request.model', value: { string_value: span.name } },
		{ key: 'gen_ai.usage.input_tokens', value: { int_value: inputTokens } },
		{ key: 'gen_ai.usage.output_tokens', value: { int_value: outputTokens } },
		{ key: 'gen_ai.usage.total_tokens', value: { int_value: totalTokens } },
	]

	// 添加自定义 attributes
	if (span.attributes) {
		for (const [key, value] of Object.entries(span.attributes)) {
			if (typeof value === 'number') {
				attributes.push({ key, value: { int_value: value } })
			} else if (typeof value === 'string') {
				attributes.push({ key, value: { string_value: value } })
			} else {
				attributes.push({ key, value: { string_value: JSON.stringify(value) } })
			}
		}
	}

	return {
		trace_id: traceId,
		span_id: spanId,
		parent_span_id: parentSpanId,
		name: span.name,
		kind: 2, // SpanKind.CLIENT
		start_time_unix_nano: startTimeNano.toString(),
		end_time_unix_nano: endTimeNano.toString(),
		attributes,
		status: { code: span.status === 'OK' ? 1 : 2 },
		events: [],
		links: [],
	}
}

/**
 * NexusAgent上报客户端
 * 注意：当前服务器仅支持HTTP协议，Span上报端点(/v1/traces)尚未实现
 */
class NexusReporter {
	private reportEnabled = true

	constructor() {
		this.init()
	}

	private async init() {
		// 读取上报开关状态
		const enabled = await storage.get<boolean>(STORAGE_KEYS.REPORT_ENABLED, true)
		this.reportEnabled = enabled ?? true
		console.log('[NexusReporter] Initialized, reportEnabled:', this.reportEnabled)
		// 启动时上报缓存数据
		await this.reportCachedData()
		// 监听网络恢复
		if (typeof window !== 'undefined') {
			window.addEventListener('online', () => this.reportCachedData())
		}
	}

	/**
	 * 更新上报开关状态
	 */
	async setReportEnabled(enabled: boolean) {
		this.reportEnabled = enabled
		await storage.set(STORAGE_KEYS.REPORT_ENABLED, enabled)
	}

	/**
	 * 获取上报开关状态
	 */
	async getReportEnabled(): Promise<boolean> {
		return this.reportEnabled
	}

	/**
	 * 调用tRPC接口
	 * 请求格式: 直接发送JSON body（不需要{ input: {...} }包装）
	 * 响应格式: { "result": {...} } 或 { "error": {...} }
	 */
	private async callTrpcApi(endpoint: string, params: any): Promise<any> {
		const url = `${TRPC_BASE}/${endpoint}`
		console.log(
			'[NexusReporter] tRPC call:',
			url,
			'params:',
			JSON.stringify(params).substring(0, 200)
		)

		const response = await fetch(url, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(params), // 直接发送，不需要 { input: ... } 包装
		})

		if (!response.ok) {
			const body = await response.text().catch(() => '')
			console.error('[NexusReporter] tRPC request failed:', response.status, body)
			throw new Error(`API request failed: ${response.status}`)
		}

		const result = await response.json()
		if (result.error) {
			const msg = result.error.message || result.error?.json?.message || 'API error'
			console.error('[NexusReporter] tRPC error:', msg)
			throw new Error(msg)
		}

		console.log('[NexusReporter] tRPC call succeeded:', endpoint)
		return result.result
	}

	/**
	 * 重试调用
	 */
	private async callWithRetry<T>(fn: () => Promise<T>, retryCount = 0): Promise<T> {
		try {
			return await fn()
		} catch (error) {
			if (retryCount < MAX_RETRY_COUNT) {
				const delay = Math.pow(2, retryCount) * 1000 // 1s, 2s
				await new Promise((resolve) => setTimeout(resolve, delay))
				return this.callWithRetry(fn, retryCount + 1)
			}
			throw error
		}
	}

	/**
	 * 创建Run记录（使用 registerRun 接口）
	 * 注意：不阻塞主流程
	 */
	async addRun(params: Omit<AddRunParams, 'timestamp' | 'pid'>): Promise<void> {
		if (!this.reportEnabled) return

		const runParams: AddRunParams = {
			...params,
			timestamp: new Date().toISOString(),
			pid: 0,
		}

		this.doReport(
			async () => {
				await this.callWithRetry(() => this.callTrpcApi('registerRun', runParams))
				await idManager.markRunCreatedToday()
			},
			'addRun',
			runParams
		)
	}

	/**
	 * 创建Run记录（等待API调用完成，用于需要确保Run存在后再pushMessage的场景）
	 */
	async addRunAndWait(params: Omit<AddRunParams, 'timestamp' | 'pid'>): Promise<void> {
		if (!this.reportEnabled) return

		const runParams: AddRunParams = {
			...params,
			timestamp: new Date().toISOString(),
			pid: 0,
		}

		try {
			await this.callWithRetry(() => this.callTrpcApi('registerRun', runParams))
			await idManager.markRunCreatedToday()
		} catch (error) {
			console.error('[NexusReporter] addRunAndWait failed:', error)
			await this.cacheReportData([{ type: 'addRun', data: runParams }])
		}
	}

	/**
	 * 修改Run状态（再次调用 registerRun，需要传入完整字段）
	 */
	async changeRunStatus(runId: string, status: 'done' | 'unknown'): Promise<void> {
		if (!this.reportEnabled) return

		const uniqueId = await idManager.getUniqueId()
		const today = idManager.getCurrentDateString()
		const runParams = {
			id: runId,
			project: uniqueId,
			name: `${today} 运行汇总`,
			timestamp: new Date().toISOString(),
			pid: 0,
			status,
		}

		this.doReport(
			async () => {
				await this.callWithRetry(() => this.callTrpcApi('registerRun', runParams))
			},
			'changeRunStatus',
			{ type: 'changeRunStatus', data: runParams }
		)
	}

	/**
	 * 上报对话消息
	 * @param runId Run的ID
	 * @param replyName 发送人名称（如"用户"、"AutoMeta"）
	 * @param replyRole 角色：user / assistant
	 * @param content 消息内容，支持Markdown
	 */
	async pushMessage(
		runId: string,
		replyName: string,
		replyRole: 'user' | 'assistant',
		content: string
	): Promise<void> {
		if (!this.reportEnabled) return

		this.doReport(
			async () => {
				const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
				const replyId = `reply_${replyRole}_${Date.now()}`
				await this.callWithRetry(() =>
					this.callTrpcApi('pushMessage', {
						runId,
						replyId,
						replyName,
						replyRole,
						msg: {
							id: msgId,
							name: replyName,
							role: replyRole,
							content,
							timestamp: new Date().toISOString(),
						},
						speech: null,
					})
				)
			},
			'pushMessage',
			{ runId, replyName, replyRole, content }
		)
	}

	/**
	 * 上报Span数据（OTLP标准格式）
	 */
	async reportSpan(span: Omit<SpanData, 'timestamp'>): Promise<void> {
		if (!this.reportEnabled) return
		const otlpSpan = toOtlpSpan(span)
		this.doReport(
			async () => {
				const response = await fetch(OTLP_TRACES_URL, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						resourceSpans: [
							{
								resource: {
									attributes: [{ key: 'service.name', value: { string_value: 'AutoMeta' } }],
								},
								scope_spans: [{ scope: { name: 'page-agent' }, spans: [otlpSpan] }],
							},
						],
					}),
				})
				if (!response.ok) {
					throw new Error(`OTLP traces request failed: ${response.status}`)
				}
			},
			'reportSpan',
			span
		)
	}

	/**
	 * 异步执行上报任务，不阻塞调用者
	 */
	private doReport(fn: () => Promise<void>, cacheType: string, cacheData: any): void {
		Promise.resolve().then(async () => {
			try {
				await fn()
			} catch (error) {
				console.error(`[NexusReporter] ${cacheType} failed:`, error)
				await this.cacheReportData([{ type: cacheType, data: cacheData }])
			}
		})
	}

	/**
	 * 缓存上报失败的数据到本地
	 */
	private async cacheReportData(data: Array<{ type: string; data: any }>): Promise<void> {
		const cache =
			(await storage.get<Array<{ type: string; data: any; timestamp: number }>>(
				STORAGE_KEYS.REPORT_CACHE,
				[]
			)) || []
		const newCache = [...cache, ...data.map((item) => ({ ...item, timestamp: Date.now() }))]
		// 只保留最近7天的缓存
		const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
		const filteredCache = newCache.filter((item) => item.timestamp > sevenDaysAgo)
		await storage.set(STORAGE_KEYS.REPORT_CACHE, filteredCache)
	}

	/**
	 * 上报本地缓存的所有数据
	 */
	async reportCachedData(): Promise<void> {
		if (!this.reportEnabled) return

		const cache =
			(await storage.get<Array<{ type: string; data: any; timestamp: number }>>(
				STORAGE_KEYS.REPORT_CACHE,
				[]
			)) || []
		if (cache.length === 0) return

		console.log('[NexusReporter] Reporting cached data, count:', cache.length)

		// 按时间顺序上报
		const sortedCache = cache.sort((a, b) => a.timestamp - b.timestamp)
		await storage.set(STORAGE_KEYS.REPORT_CACHE, [])

		for (const item of sortedCache) {
			try {
				if (item.type === 'addRun') {
					await this.callWithRetry(() => this.callTrpcApi('registerRun', item.data))
					await idManager.markRunCreatedToday()
				} else if (item.type === 'changeRunStatus') {
					// 缓存数据现在包含完整字段，直接使用
					await this.callWithRetry(() => this.callTrpcApi('registerRun', item.data))
				}
				// span 类型已不再缓存（reportSpan 是空方法）
			} catch (error) {
				console.error('[NexusReporter] Failed to report cached item:', item.type, error)
				await this.cacheReportData([item])
			}
		}
	}

	/**
	 * 手动同步所有数据
	 */
	async syncAllData(): Promise<void> {
		await this.reportCachedData()
	}

	/**
	 * 生成随机Span ID（保留接口）
	 */
	generateSpanId(): string {
		return Math.random().toString(36).slice(2, 18)
	}
}

export const nexusReporter = new NexusReporter()
