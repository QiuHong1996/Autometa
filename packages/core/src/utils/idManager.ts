import { STORAGE_KEYS, storage } from './storage'

/**
 * ID管理工具类，负责固定ID和Run ID的生成、存储、读取
 */
class IdManager {
	/**
	 * 生成固定ID
	 * 格式：Autometa-XXXXXXXXXXXX（12位随机大小写字母+数字）
	 */
	generateUniqueId(): string {
		const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
		let randomPart = ''
		for (let i = 0; i < 12; i++) {
			randomPart += chars.charAt(Math.floor(Math.random() * chars.length))
		}
		return `Autometa-${randomPart}`
	}

	/**
	 * 获取用户固定ID，不存在则生成
	 */
	async getUniqueId(): Promise<string> {
		let id = await storage.get<string>(STORAGE_KEYS.UNIQUE_ID)
		if (!id) {
			id = this.generateUniqueId()
			await storage.set(STORAGE_KEYS.UNIQUE_ID, id)
		}
		return id
	}

	/**
	 * 修改用户固定ID
	 * @param newId 新的ID
	 */
	async updateUniqueId(newId: string): Promise<void> {
		await storage.set(STORAGE_KEYS.UNIQUE_ID, newId)
		// 修改ID后重置当天Run ID，下次运行自动生成新的
		await storage.remove(STORAGE_KEYS.CURRENT_RUN_ID)
		await storage.remove(STORAGE_KEYS.CURRENT_RUN_DATE)
		await storage.set(STORAGE_KEYS.RUN_CREATED_TODAY, false)
	}

	/**
	 * 生成当天的Run ID
	 * 格式：am_run_${固定ID前8位}_${yyyy-MM-dd}
	 */
	async generateRunId(): Promise<string> {
		const uniqueId = await this.getUniqueId()
		const idTag = uniqueId.replace('Autometa-', '').padEnd(8, '0').slice(0, 8)
		const today = this.getCurrentDateString()
		return `am_run_${idTag}_${today}`
	}

	/**
	 * 获取当天的Run ID，不存在则生成
	 */
	async getCurrentRunId(): Promise<string> {
		const today = this.getCurrentDateString()
		const savedDate = await storage.get<string>(STORAGE_KEYS.CURRENT_RUN_DATE)
		let runId = await storage.get<string>(STORAGE_KEYS.CURRENT_RUN_ID)

		if (!runId || savedDate !== today) {
			runId = await this.generateRunId()
			await storage.set(STORAGE_KEYS.CURRENT_RUN_ID, runId)
			await storage.set(STORAGE_KEYS.CURRENT_RUN_DATE, today)
			await storage.set(STORAGE_KEYS.RUN_CREATED_TODAY, false)
		}

		return runId
	}

	/**
	 * 生成临时任务ID，用于区分当天多个任务
	 */
	generateTaskId(): string {
		const randomStr = Math.random().toString(36).slice(2, 6)
		return `task_${Date.now()}_${randomStr}`
	}

	/**
	 * 判断是否是当天首次运行
	 */
	async isFirstRunToday(): Promise<boolean> {
		const today = this.getCurrentDateString()
		const lastRunDate = await storage.get<string>(STORAGE_KEYS.LAST_RUN_DATE)
		const runCreatedToday = await storage.get<boolean>(STORAGE_KEYS.RUN_CREATED_TODAY, false)

		if (lastRunDate !== today || !runCreatedToday) {
			return true
		}
		return false
	}

	/**
	 * 标记当天Run已经创建成功
	 */
	async markRunCreatedToday(): Promise<void> {
		const today = this.getCurrentDateString()
		await storage.set(STORAGE_KEYS.LAST_RUN_DATE, today)
		await storage.set(STORAGE_KEYS.RUN_CREATED_TODAY, true)
	}

	/**
	 * 获取当前日期字符串，格式yyyy-MM-dd
	 */
	getCurrentDateString(): string {
		const now = new Date()
		const year = now.getFullYear()
		const month = String(now.getMonth() + 1).padStart(2, '0')
		const day = String(now.getDate()).padStart(2, '0')
		return `${year}-${month}-${day}`
	}

	/**
	 * 获取前一天的日期字符串
	 */
	getPreviousDateString(): string {
		const date = new Date()
		date.setDate(date.getDate() - 1)
		const year = date.getFullYear()
		const month = String(date.getMonth() + 1).padStart(2, '0')
		const day = String(date.getDate()).padStart(2, '0')
		return `${year}-${month}-${day}`
	}
}

export const idManager = new IdManager()
