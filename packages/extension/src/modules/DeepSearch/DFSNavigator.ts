/**
 * 深度搜索导航模块 - 管理DFS搜索树
 */

import type { SearchNode, NodeStatus } from './types'
import { UI_CONSTANTS } from './constants'

export class DFSNavigator {
  private stack: SearchNode[] = []
  private nodeMap: Map<string, SearchNode> = new Map()
  private pageIdCounter: number = 0

  /**
   * 初始化搜索，添加起始页面
   */
  initializeSearch(startURL: string): SearchNode {
    this.reset()

    const rootNode: SearchNode = {
      pageId: this.generatePageId(),
      url: startURL,
      normalizedURL: startURL,
      parentPageId: 'root',
      action: '初始页面',
      depth: 0,
      status: 'pending',
      children: [],
      timestamp: Date.now(),
    }

    this.nodeMap.set(rootNode.pageId, rootNode)
    this.stack.push(rootNode)

    console.log(
      `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Initialized search with URL:`,
      startURL
    )
    return rootNode
  }

  /**
   * 获取下一个待处理的页面
   */
  getNextNode(): SearchNode | null {
    if (this.stack.length === 0) {
      return null
    }

    const node = this.stack.pop()
    if (node) {
      node.status = 'searching'
    }

    return node || null
  }

  /**
   * 生成唯一的页面编码ID
   * 格式: 001, 002, 003 ...
   */
  private generatePageId(): string {
    this.pageIdCounter++
    return String(this.pageIdCounter).padStart(3, '0')
  }

  /**
   * 添加子页面到搜索树
   */
  addChild(parentPageId: string, childURL: string, action: string, normalizedURL: string): SearchNode | null {
    const parentNode = this.nodeMap.get(parentPageId)
    if (!parentNode) {
      console.warn(
        `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Parent node not found:`,
        parentPageId
      )
      return null
    }

    // 检查是否已经存在相同的URL
    const existingNode = Array.from(this.nodeMap.values()).find(
      node => node.normalizedURL === normalizedURL
    )
    if (existingNode) {
      console.log(
        `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} URL already visited:`,
        childURL
      )
      return null
    }

    const childNode: SearchNode = {
      pageId: this.generatePageId(),
      url: childURL,
      normalizedURL: normalizedURL,
      parentPageId: parentPageId,
      action: action,
      depth: parentNode.depth + 1,
      status: 'pending',
      children: [],
      timestamp: Date.now(),
    }

    // 添加到父节点的子列表
    parentNode.children.push(childNode)

    // 添加到全局映射
    this.nodeMap.set(childNode.pageId, childNode)

    // 添加到搜索栈
    this.stack.push(childNode)

    console.log(
      `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Added child node:`,
      childNode.pageId,
      childURL
    )

    return childNode
  }

  /**
   * 为页面内交互（弹窗、模态框、展开菜单）创建子节点
   * 与 addChild 不同，不检查 URL 重复（因为 URL 与父页面相同）
   */
  addChildWithSameUrl(parentPageId: string, inPageId: string, action: string, url: string): SearchNode | null {
    const parentNode = this.nodeMap.get(parentPageId)
    if (!parentNode) {
      console.warn(
        `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Parent node not found:`,
        parentPageId
      )
      return null
    }

    const childNode: SearchNode = {
      pageId: this.generatePageId(),
      url: url,
      normalizedURL: url,
      parentPageId: parentPageId,
      action: action,
      depth: parentNode.depth + 1,
      status: 'completed', // 页面内交互立即标记为完成，不需要 DFS 遍历
      children: [],
      timestamp: Date.now(),
    }

    // 添加到父节点的子列表
    parentNode.children.push(childNode)

    // 添加到全局映射
    this.nodeMap.set(childNode.pageId, childNode)

    console.log(
      `${UI_CONSTANTS.CONSOLE_LOG_PREFIX} Added in-page child node:`,
      childNode.pageId,
      action
    )

    return childNode
  }

  /**
   * 标记节点为已完成
   */
  markNodeCompleted(pageId: string): void {
    const node = this.nodeMap.get(pageId)
    if (node) {
      node.status = 'completed'
      node.completedAt = Date.now()
    }
  }

  /**
   * 标记节点为跳过
   */
  markNodeSkipped(pageId: string): void {
    const node = this.nodeMap.get(pageId)
    if (node) {
      node.status = 'skipped'
      node.completedAt = Date.now()
    }
  }

  /**
   * 标记节点为错误
   */
  markNodeError(pageId: string): void {
    const node = this.nodeMap.get(pageId)
    if (node) {
      node.status = 'error'
      node.completedAt = Date.now()
    }
  }

  /**
   * 获取节点
   */
  getNode(pageId: string): SearchNode | undefined {
    return this.nodeMap.get(pageId)
  }

  /**
   * 获取下一个待处理的页面数
   */
  getPendingCount(): number {
    return this.stack.length
  }

  /**
   * 获取已完成的页面数
   */
  getCompletedCount(): number {
    return Array.from(this.nodeMap.values()).filter(
      node => node.status === 'completed'
    ).length
  }

  /**
   * 获取已跳过的页面数
   */
  getSkippedCount(): number {
    return Array.from(this.nodeMap.values()).filter(
      node => node.status === 'skipped'
    ).length
  }

  /**
   * 获取错误的页面数
   */
  getErrorCount(): number {
    return Array.from(this.nodeMap.values()).filter(
      node => node.status === 'error'
    ).length
  }

  /**
   * 获取搜索统计
   */
  getSearchStats(): {
    totalPages: number
    visitedPages: number
    pendingPages: number
    completedPages: number
    skippedPages: number
    errorPages: number
    maxDepth: number
  } {
    const allNodes = Array.from(this.nodeMap.values())
    const maxDepth = Math.max(
      0,
      ...allNodes.map(node => node.depth)
    )

    return {
      totalPages: allNodes.length,
      visitedPages: allNodes.length - this.stack.length,
      pendingPages: this.getPendingCount(),
      completedPages: this.getCompletedCount(),
      skippedPages: this.getSkippedCount(),
      errorPages: this.getErrorCount(),
      maxDepth: maxDepth,
    }
  }

  /**
   * 获取所有节点
   */
  getAllNodes(): SearchNode[] {
    return Array.from(this.nodeMap.values())
  }

  /**
   * 获取搜索树结构
   */
  getSearchTree(): SearchNode | null {
    // 查找根节点
    const rootNodes = Array.from(this.nodeMap.values()).filter(
      node => node.parentPageId === 'root'
    )

    return rootNodes.length > 0 ? rootNodes[0] : null
  }

  /**
   * 获取页面遍历路径
   */
  getPagePath(pageId: string): SearchNode[] {
    const path: SearchNode[] = []
    let currentNode = this.nodeMap.get(pageId)

    while (currentNode) {
      path.unshift(currentNode)

      if (currentNode.parentPageId === 'root') {
        break
      }

      currentNode = this.nodeMap.get(currentNode.parentPageId)
    }

    return path
  }

  /**
   * 重置导航器
   */
  reset(): void {
    this.stack = []
    this.nodeMap.clear()
    this.pageIdCounter = 0
  }
}

export default DFSNavigator
