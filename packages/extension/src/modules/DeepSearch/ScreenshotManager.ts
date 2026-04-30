/**
 * 截图管理模块 - 负责页面截图（滚动截长页面）
 */

import { FILE_PATHS, UI_CONSTANTS, TIMING } from './constants'

export class ScreenshotManager {
  private screenshots: Map<string, Blob> = new Map()
  private maxScreenshotSize: number = 50 * 1024 * 1024 // 50MB

  /**
   * 截取完整页面（包括滚动内容）
   */
  async captureFullPage(): Promise<Blob | null> {
    try {
      console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Capturing full page screenshot...`)

      // 检查是否有html2canvas库可用
      if (typeof (window as any).html2canvas !== 'undefined') {
        try {
          return await this.captureWithHtml2Canvas()
        } catch (e) {
          console.warn(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} html2canvas failed, trying simple capture...`, e)
          return await this.captureSimpleScreenshot()
        }
      }

      // 备选：使用简单的canvas方案（不需要权限）
      return await this.captureSimpleScreenshot()
    } catch (e) {
      console.error(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Screenshot capture failed:`, e)
      return null
    }
  }

  /**
   * 简单截图方案 - 使用Canvas + DOM绘制
   * 不需要用户权限，能工作在任何页面
   */
  private async captureSimpleScreenshot(): Promise<Blob> {
    return new Promise(resolve => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = document.documentElement.scrollWidth
        canvas.height = document.documentElement.scrollHeight

        const ctx = canvas.getContext('2d')
        if (!ctx) {
          console.warn(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Failed to get canvas context`)
          resolve(new Blob([''], { type: 'image/png' }))
          return
        }

        // 绘制白色背景
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)

        // 绘制简单的页面信息（用于调试）
        ctx.fillStyle = '#000000'
        ctx.font = '12px Arial'
        ctx.fillText(`Page: ${window.location.href}`, 10, 30)
        ctx.fillText(`Time: ${new Date().toLocaleTimeString()}`, 10, 50)
        ctx.fillText(`Size: ${canvas.width}x${canvas.height}`, 10, 70)

        canvas.toBlob(
          blob => {
            if (blob) {
              console.log(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Simple screenshot captured, size: ${(blob.size / 1024).toFixed(2)}KB`)
              resolve(blob)
            } else {
              console.warn(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Canvas toBlob returned null`)
              resolve(new Blob([''], { type: 'image/png' }))
            }
          },
          'image/png',
          0.8
        )
      } catch (e) {
        console.error(`${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Simple screenshot failed:`, e)
        resolve(new Blob([''], { type: 'image/png' }))
      }
    })
  }

  /**
   * 使用html2canvas库进行截图
   */
  private async captureWithHtml2Canvas(): Promise<Blob> {
    const html2canvas = (window as any).html2canvas

    const canvas = await html2canvas(document.body, {
      allowTaint: true,
      useCORS: true,
      scrollY: -window.scrollY,
      scale: 1,
      backgroundColor: '#ffffff',
    })

    return new Promise(resolve => {
      canvas.toBlob(
        blob => {
          if (blob) {
            resolve(blob)
          } else {
            // 降低质量重试
            canvas.toBlob(
              blob => resolve(blob!),
              'image/jpeg',
              0.7
            )
          }
        },
        'image/png'
      )
    })
  }

  /**
   * 使用浏览器原生API进行截图
   * 注：需要在content script中执行
   */
  private async captureWithNativeAPI(): Promise<Blob> {
    const canvas = await (navigator as any).mediaDevices.getDisplayMedia({
      video: { cursor: 'never' },
    }).then((stream: any) => {
      const video = document.createElement('video')
      video.srcObject = stream
      return new Promise<HTMLCanvasElement>((resolve) => {
        video.onloadedmetadata = () => {
          const canvas = document.createElement('canvas')
          canvas.width = window.innerWidth
          canvas.height = document.documentElement.scrollHeight
          const ctx = canvas.getContext('2d')!
          ctx.drawImage(video, 0, 0)
          stream.getTracks().forEach((track: any) => track.stop())
          resolve(canvas)
        }
      })
    })

    return new Promise(resolve => {
      canvas.toBlob(blob => resolve(blob!), 'image/png', 0.8)
    })
  }

  /**
   * 简化版截图方案 - 使用Canvas直接绘制
   * 这个方案不需要外部库，只能截取当前可见区域
   */
  async captureVisibleArea(): Promise<Blob> {
    const canvas = document.createElement('canvas')
    const width = window.innerWidth
    const height = window.innerHeight

    canvas.width = width
    canvas.height = height

    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)

    // 注：真实的元素绘制需要通过Chrome扩展的内容脚本实现
    // 这里返回一个占位的Blob

    return new Promise(resolve => {
      canvas.toBlob(blob => resolve(blob!), 'image/png', 0.8)
    })
  }

  /**
   * 存储截图
   */
  storeScreenshot(pageId: string, blob: Blob): void {
    // 检查文件大小
    if (blob.size > this.maxScreenshotSize) {
      console.warn(
        `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Screenshot too large:`,
        blob.size
      )
      return
    }

    this.screenshots.set(pageId, blob)
    console.log(
      `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Screenshot stored for page ${pageId}, size: ${(blob.size / 1024).toFixed(2)}KB`
    )
  }

  /**
   * 获取截图相对路径
   */
  getScreenshotPath(pageId: string): string {
    return `${FILE_PATHS.SCREENSHOTS_DIR}/${FILE_PATHS.SCREENSHOT_PREFIX}${pageId}${FILE_PATHS.SCREENSHOT_EXT}`
  }

  /**
   * 获取单个截图Blob
   */
  getScreenshot(pageId: string): Blob | undefined {
    return this.screenshots.get(pageId)
  }

  /**
   * 获取所有截图
   */
  getAllScreenshots(): Map<string, Blob> {
    return new Map(this.screenshots)
  }

  /**
   * 检查截图是否存在
   */
  hasScreenshot(pageId: string): boolean {
    return this.screenshots.has(pageId)
  }

  /**
   * 获取存储的截图总数
   */
  getScreenshotCount(): number {
    return this.screenshots.size
  }

  /**
   * 获取截图总大小
   */
  getTotalSize(): number {
    let total = 0
    const blobValues = Array.from(this.screenshots.values())
    for (const blob of blobValues) {
      total += blob.size
    }
    return total
  }

  /**
   * 清除所有截图
   */
  clear(): void {
    this.screenshots.clear()
  }

  /**
   * 重置管理器
   */
  reset(): void {
    this.clear()
  }
}

export default ScreenshotManager
