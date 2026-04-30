/**
 * 深度搜索进度组件
 * 显示DFS搜索的实时进度和状态
 */

import { useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, Loader, Pause, Play, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { SearchProgress, SearchEvent, SearchState } from '../../../modules/DeepSearch/types'

interface DeepSearchProgressProps {
  isRunning: boolean
  progress: SearchProgress | null
  currentEvent: SearchEvent | null
  onStart?: () => void
  onStop?: () => void
}

export function DeepSearchProgress({
  isRunning,
  progress,
  currentEvent,
  onStart,
  onStop,
}: DeepSearchProgressProps) {
  const [totalSize, setTotalSize] = useState(0)
  const [eventHistory, setEventHistory] = useState<SearchEvent[]>([])

  useEffect(() => {
    if (currentEvent) {
      setEventHistory(prev => [...prev.slice(-9), currentEvent])
    }
  }, [currentEvent])

  const getStatusIcon = () => {
    if (!isRunning && progress?.visitedPages === 0) {
      return <Square className="w-5 h-5 text-gray-400" />
    }
    if (isRunning) {
      return <Loader className="w-5 h-5 text-blue-500 animate-spin" />
    }
    if (currentEvent?.type === 'search-stop') {
      return <CheckCircle2 className="w-5 h-5 text-green-500" />
    }
    if (currentEvent?.type === 'error') {
      return <AlertCircle className="w-5 h-5 text-red-500" />
    }
    return <CheckCircle2 className="w-5 h-5 text-green-500" />
  }

  const getStatusText = () => {
    if (!isRunning && progress?.visitedPages === 0) {
      return '未启动'
    }
    if (isRunning) {
      return '搜索中...'
    }
    if (currentEvent?.type === 'search-stop') {
      return '已完成'
    }
    if (currentEvent?.type === 'error') {
      return '错误'
    }
    return '已完成'
  }

  const getEventTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      'search-start': '🚀 搜索开始',
      'page-start': '📄 页面开始',
      'action-execute': '⚡ 执行动作',
      'action-complete': '✅ 动作完成',
      'screenshot-taken': '📸 截图保存',
      'safety-check': '🔒 安全检查',
      'data-recorded': '💾 数据记录',
      'progress': '📊 进度更新',
      'search-stop': '🏁 搜索完成',
      'error': '❌ 错误',
    }
    return labels[type] || type
  }

  return (
    <div className="border rounded-lg p-4 bg-gray-50 space-y-4">
      {/* 标题和状态 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {getStatusIcon()}
          <div>
            <h3 className="font-semibold text-sm">深度搜索网页知识库</h3>
            <p className="text-xs text-gray-500">{getStatusText()}</p>
          </div>
        </div>
        <div className="flex gap-2">
          {!isRunning && (
            <Button
              size="sm"
              variant="default"
              onClick={onStart}
              className="flex items-center gap-2"
            >
              <Play className="w-3 h-3" />
              开始
            </Button>
          )}
          {isRunning && (
            <Button
              size="sm"
              variant="destructive"
              onClick={onStop}
              className="flex items-center gap-2"
            >
              <Square className="w-3 h-3" />
              停止
            </Button>
          )}
        </div>
      </div>

      {/* 进度统计 */}
      {progress && (
        <div className="space-y-3">
          {/* 进度条 */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs font-semibold text-gray-700">总体进度</span>
              <span className="text-xs font-mono bg-white px-2 py-1 rounded border">
                {progress.percentage.toFixed(1)}%
              </span>
            </div>
            <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-500 transition-all duration-300"
                style={{ width: `${Math.min(progress.percentage, 100)}%` }}
              />
            </div>
          </div>

          {/* 统计信息 */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="border rounded p-2 bg-white">
              <div className="text-gray-600">已处理</div>
              <div className="text-lg font-bold text-blue-600">
                {progress.visitedPages}/{progress.totalPages}
              </div>
            </div>
            <div className="border rounded p-2 bg-white">
              <div className="text-gray-600">待处理</div>
              <div className="text-lg font-bold text-orange-600">
                {progress.pendingPages}
              </div>
            </div>
            <div className="border rounded p-2 bg-white">
              <div className="text-gray-600">错误</div>
              <div className="text-lg font-bold text-red-600">
                {progress.errorPages}
              </div>
            </div>
            <div className="border rounded p-2 bg-white">
              <div className="text-gray-600">当前页面</div>
              <div className="text-sm font-mono truncate">
                {progress.currentPageId || '-'}
              </div>
            </div>
          </div>

          {/* 当前URL */}
          {progress.currentURL && (
            <div className="border rounded p-2 bg-white">
              <div className="text-xs text-gray-600 mb-1">当前URL</div>
              <div className="text-xs font-mono text-blue-600 truncate hover:text-clip overflow-hidden">
                <a
                  href={progress.currentURL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline"
                >
                  {progress.currentURL}
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 事件历史 */}
      {eventHistory.length > 0 && (
        <div className="border-t pt-3">
          <h4 className="text-xs font-semibold text-gray-700 mb-2">最近事件</h4>
          <div className="space-y-1 max-h-40 overflow-y-auto bg-white border rounded p-2">
            {eventHistory.map((event, idx) => (
              <div key={idx} className="text-xs text-gray-600 border-b pb-1 last:border-b-0">
                <span className="font-semibold">
                  {getEventTypeLabel(event.type)}
                </span>
                {event.message && (
                  <>
                    <br />
                    <span className="text-gray-500">{event.message}</span>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 错误提示 */}
      {currentEvent?.type === 'error' && currentEvent?.error && (
        <div className="border border-red-300 rounded p-2 bg-red-50">
          <div className="text-xs font-semibold text-red-700 mb-1">错误信息</div>
          <div className="text-xs text-red-600 font-mono overflow-auto max-h-20">
            {currentEvent.error}
          </div>
        </div>
      )}
    </div>
  )
}

export default DeepSearchProgress
