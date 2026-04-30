/**
 * React hook for using AgentController
 */
import type {
	AgentActivity,
	AgentStatus,
	HistoricalEvent,
	SupportedLanguage,
	ExecutionResult,
} from '@page-agent/core'
import type { LLMConfig } from '@page-agent/llms'
import { useCallback, useEffect, useRef, useState } from 'react'

import { MultiPageAgent } from './MultiPageAgent'
import { DEMO_CONFIG, migrateLegacyEndpoint } from './constants'

/** Language preference: undefined means follow system */
export type LanguagePreference = SupportedLanguage | undefined

export interface AdvancedConfig {
	maxSteps?: number
	systemInstruction?: string
	experimentalLlmsTxt?: boolean
}

export interface ExtConfig extends LLMConfig, AdvancedConfig {
	language?: LanguagePreference
	testCasePath?: string
}

export interface UseAgentResult {
	status: AgentStatus
	history: HistoricalEvent[]
	activity: AgentActivity | null
	currentTask: string
	config: ExtConfig | null
	execute: (task: string) => Promise<ExecutionResult>
	stop: () => void
	configure: (config: ExtConfig) => Promise<void>
	captureScreenshot: () => Promise<string>
	downloadFile: (dataUrl: string, filename: string) => Promise<number>
}

export function useAgent(): UseAgentResult {
	const agentRef = useRef<MultiPageAgent | null>(null)
	const [status, setStatus] = useState<AgentStatus>('idle')
	const [history, setHistory] = useState<HistoricalEvent[]>([])
	const [activity, setActivity] = useState<AgentActivity | null>(null)
	const [currentTask, setCurrentTask] = useState('')
	const [config, setConfig] = useState<ExtConfig | null>(null)

	useEffect(() => {
		chrome.storage.local.get(['llmConfig', 'language', 'advancedConfig', 'testCasePath']).then((result) => {
			let llmConfig = (result.llmConfig as LLMConfig) ?? DEMO_CONFIG
			const language = (result.language as SupportedLanguage) || undefined
			const advancedConfig = (result.advancedConfig as AdvancedConfig) ?? {}
			const testCasePath = (result.testCasePath as string) || undefined

			// Auto-migrate legacy testing endpoints
			const migrated = migrateLegacyEndpoint(llmConfig)
			if (migrated !== llmConfig) {
				llmConfig = migrated
				chrome.storage.local.set({ llmConfig: migrated })
			} else if (!result.llmConfig) {
				chrome.storage.local.set({ llmConfig: DEMO_CONFIG })
			}

			setConfig({ ...llmConfig, ...advancedConfig, language, testCasePath })
		})
	}, [])

	useEffect(() => {
		if (!config) return

		const { systemInstruction, ...agentConfig } = config
		const agent = new MultiPageAgent({
			...agentConfig,
			instructions: systemInstruction ? { system: systemInstruction } : undefined,
		})
		agentRef.current = agent

		const handleStatusChange = (e: Event) => {
			const newStatus = agent.status as AgentStatus
			setStatus(newStatus)
			if (newStatus === 'idle' || newStatus === 'completed' || newStatus === 'error') {
				setActivity(null)
			}
		}

		const handleHistoryChange = (e: Event) => {
			setHistory([...agent.history])
		}

		const handleActivity = (e: Event) => {
			const newActivity = (e as CustomEvent).detail as AgentActivity
			setActivity(newActivity)
		}

		agent.addEventListener('statuschange', handleStatusChange)
		agent.addEventListener('historychange', handleHistoryChange)
		agent.addEventListener('activity', handleActivity)

		return () => {
			agent.removeEventListener('statuschange', handleStatusChange)
			agent.removeEventListener('historychange', handleHistoryChange)
			agent.removeEventListener('activity', handleActivity)
			agent.dispose()
		}
	}, [config])

	const execute = useCallback(async (task: string): Promise<ExecutionResult> => {
		const agent = agentRef.current
		console.log('🚀 [useAgent] start executing task:', task)
		if (!agent) throw new Error('Agent not initialized')

		setCurrentTask(task)
		setHistory([])
		return await agent.execute(task)
	}, [])

	const captureScreenshot = useCallback(async (): Promise<string> => {
		const agent = agentRef.current
		console.log('🚀 [useAgent] captureScreenshot called, agent:', agent)
		if (!agent) throw new Error('Agent not initialized')
		// 尝试直接访问 tabsController 来截图，这样更可靠
		// @ts-ignore - Access private property for screenshot
		if (agent.tabsController) {
			console.log('🚀 [useAgent] Using tabsController directly')
			// @ts-ignore
			return await agent.tabsController.captureScreenshot()
		}
		// 备用方案：尝试调用 agent 的 captureScreenshot 方法
		// @ts-ignore - We added this method to MultiPageAgent
		if (typeof agent.captureScreenshot === 'function') {
			console.log('🚀 [useAgent] Using agent.captureScreenshot()')
			return await agent.captureScreenshot()
		}
		throw new Error('captureScreenshot method not available')
	}, [])

	const downloadFile = useCallback(async (dataUrl: string, filename: string): Promise<number> => {
		const agent = agentRef.current
		console.log('🚀 [useAgent] downloadFile called, filename:', filename)
		if (!agent) throw new Error('Agent not initialized')
		// 尝试直接访问 tabsController 来下载文件
		// @ts-ignore - Access private property for download
		if (agent.tabsController) {
			console.log('🚀 [useAgent] Using tabsController directly for download')
			// @ts-ignore
			return await agent.tabsController.downloadFile(dataUrl, filename)
		}
		// 备用方案：尝试调用 agent 的 downloadFile 方法
		// @ts-ignore - We added this method to MultiPageAgent
		if (typeof agent.downloadFile === 'function') {
			console.log('🚀 [useAgent] Using agent.downloadFile()')
			return await agent.downloadFile(dataUrl, filename)
		}
		throw new Error('downloadFile method not available')
	}, [])

	const stop = useCallback(() => {
		agentRef.current?.stop()
	}, [])

	const configure = useCallback(
		async ({
			language,
			maxSteps,
			systemInstruction,
			experimentalLlmsTxt,
			testCasePath,
			...llmConfig
		}: ExtConfig) => {
			await chrome.storage.local.set({ llmConfig })
			if (language) {
				await chrome.storage.local.set({ language })
			} else {
				await chrome.storage.local.remove('language')
			}
			if (testCasePath) {
				await chrome.storage.local.set({ testCasePath })
			} else {
				await chrome.storage.local.remove('testCasePath')
			}
			const advancedConfig: AdvancedConfig = { maxSteps, systemInstruction, experimentalLlmsTxt }
			await chrome.storage.local.set({ advancedConfig })
			setConfig({ ...llmConfig, ...advancedConfig, language, testCasePath })
		},
		[]
	)

	return {
		status,
		history,
		activity,
		currentTask,
		config,
		execute,
		stop,
		configure,
		captureScreenshot,
		downloadFile,
	}
}
