/**
 * 跨环境持久化存储工具，兼容网页版和Chrome扩展版
 */
class StorageManager {
	private isExtensionEnv(): boolean {
		return typeof chrome !== 'undefined' && !!chrome.storage?.local
	}

	/**
	 * 存储数据
	 * @param key 存储key
	 * @param value 存储值
	 */
	async set(key: string, value: any): Promise<void> {
		if (this.isExtensionEnv()) {
			await chrome.storage.local.set({ [key]: value })
		} else {
			localStorage.setItem(key, JSON.stringify(value))
		}
	}

	/**
	 * 读取数据
	 * @param key 存储key
	 * @param defaultValue 默认值
	 */
	async get<T = any>(key: string, defaultValue?: T): Promise<T | undefined> {
		if (this.isExtensionEnv()) {
			const result = await chrome.storage.local.get(key)
			return (result[key] ?? defaultValue) as T | undefined
		} else {
			const value = localStorage.getItem(key)
			if (value === null) return defaultValue
			try {
				return JSON.parse(value) as T
			} catch {
				return value as unknown as T
			}
		}
	}

	/**
	 * 删除数据
	 * @param key 存储key
	 */
	async remove(key: string): Promise<void> {
		if (this.isExtensionEnv()) {
			await chrome.storage.local.remove(key)
		} else {
			localStorage.removeItem(key)
		}
	}
}

export const storage = new StorageManager()

// 存储key常量
export const STORAGE_KEYS = {
	UNIQUE_ID: '__autometa_unique_id__',
	CURRENT_RUN_ID: '__autometa_current_run_id__',
	CURRENT_RUN_DATE: '__autometa_current_run_date__',
	LAST_RUN_DATE: '__autometa_last_run_date__',
	RUN_CREATED_TODAY: '__autometa_run_created_today__',
	REPORT_CACHE: '__autometa_report_cache__',
	REPORT_ENABLED: '__autometa_report_enabled__',
} as const
