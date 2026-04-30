/**
 * useDeepSearch Hook - 用于在React中集成DeepSearch功能
 */

import { useEffect, useRef, useState } from 'react'
import DeepSearchAdapter, { type DeepSearchAdapterState } from '../adapters/DeepSearchAdapter'

export function useDeepSearch() {
  const adapterRef = useRef<DeepSearchAdapter | null>(null)
  const [state, setState] = useState<DeepSearchAdapterState>({
    isRunning: false,
    progress: null,
    currentEvent: null,
    records: [],
    error: null,
  })

  // 初始化adapter
  useEffect(() => {
    // 创建adapter实例
    const adapter = new DeepSearchAdapter()
    adapterRef.current = adapter

    // 初始化
    adapter.initialize()

    // 订阅状态更新
    const unsubscribe = adapter.subscribe((newState) => {
      setState(newState)
    })

    // 清理
    return () => {
      unsubscribe()
      adapter.destroy()
    }
  }, [])

  const startSearch = async () => {
    if (adapterRef.current) {
      await adapterRef.current.startSearch()
    }
  }

  const stopSearch = async () => {
    if (adapterRef.current) {
      await adapterRef.current.stopSearch()
    }
  }

  return {
    // 状态
    isRunning: state.isRunning,
    progress: state.progress,
    currentEvent: state.currentEvent,
    records: state.records,
    error: state.error,

    // 操作
    startSearch,
    stopSearch,

    // 高级操作
    getAdapter: () => adapterRef.current,
  }
}

export default useDeepSearch
