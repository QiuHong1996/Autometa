const fs = require('fs')
const path = require('path')
const {
	Document,
	Packer,
	Paragraph,
	TextRun,
	ImageRun,
	HeadingLevel,
	Table,
	TableRow,
	TableCell,
	WidthType,
	AlignmentType,
	BorderStyle,
	Header,
	Footer,
	PageNumber,
	PageBreak,
} = require('docx')

// ── Helpers ───────────────────────────────────────────────────────────
function img(filePath, width = 900) {
	const buf = fs.readFileSync(filePath)
	const h = Math.round(width * 0.36)
	return new ImageRun({ type: 'png', data: buf, transformation: { width, height: h } })
}

function tr(text, opts = {}) {
	return new TextRun({ text, font: 'Microsoft YaHei', ...opts })
}

function mono(text, opts = {}) {
	return new TextRun({ text, font: 'Consolas', ...opts })
}

function para(children, opts = {}) {
	const o = { children: Array.isArray(children) ? children : [children] }
	if (opts.alignment) o.alignment = opts.alignment
	if (opts.spacing) o.spacing = opts.spacing
	if (opts.heading) o.heading = opts.heading
	return new Paragraph(o)
}

function tc(text, opts = {}) {
	const isBold = opts.bold || false
	const color = opts.color || '333333'
	const size = opts.size || 22
	const font = opts.font || 'Microsoft YaHei'
	const shading = opts.shading || {}
	const align = opts.alignment || AlignmentType.LEFT
	return new TableCell({
		children: [
			new Paragraph({
				children: [new TextRun({ text, bold: isBold, color, size, font })],
				alignment: align,
				spacing: { before: 30, after: 30 },
			}),
		],
		margins: { top: 40, bottom: 40, left: 80, right: 80 },
		shading: shading.type ? { type: shading.type, fill: shading.fill } : undefined,
		borders: {
			top: { style: BorderStyle.SINGLE, size: 1, color: 'DDDDDD' },
			bottom: { style: BorderStyle.SINGLE, size: 1, color: 'DDDDDD' },
			left: { style: BorderStyle.SINGLE, size: 1, color: 'DDDDDD' },
			right: { style: BorderStyle.SINGLE, size: 1, color: 'DDDDDD' },
		},
	})
}

function hc(text, color = '4A90D9') {
	return new TableCell({
		children: [
			new Paragraph({
				children: [tr(text, { bold: true, size: 22, color })],
				alignment: AlignmentType.CENTER,
				spacing: { before: 40, after: 40 },
			}),
		],
		shading: { type: 'clear', fill: 'E8F0FE' },
		margins: { top: 40, bottom: 40, left: 80, right: 80 },
		borders: {
			top: { style: BorderStyle.SINGLE, size: 1, color },
			bottom: { style: BorderStyle.SINGLE, size: 1, color },
			left: { style: BorderStyle.SINGLE, size: 1, color },
			right: { style: BorderStyle.SINGLE, size: 1, color },
		},
	})
}

function boldCell(text, color = '2c3e50') {
	return tc(text, { bold: true, color, alignment: AlignmentType.CENTER })
}

// ── Build Document ────────────────────────────────────────────────────
async function createDoc() {
	const imgs = 'docs/images/'

	const doc = new Document({
		creator: 'AutoMeta Team',
		title: 'AutoMeta 说明文档',
		description: 'AutoMeta - AI 驱动的智能网页代理综合技术文档',
		styles: {
			paragraphStyles: [
				{
					id: 'Normal',
					name: 'Normal',
					run: { size: 24, font: 'Microsoft YaHei', color: '333333' },
				},
			],
		},
		sections: [
			{
				headers: {
					default: new Header({
						children: [
							para(
								[
									tr('AutoMeta 技术文档    ', { bold: true, size: 18, color: '4A90D9' }),
									tr('© 2026 AutoMeta', { size: 18, color: 'CCCCCC' }),
								],
								{ alignment: AlignmentType.RIGHT }
							),
						],
					}),
				},
				footers: {
					default: new Footer({
						children: [
							para(
								[
									tr('AutoMeta 综合项目说明文档', { size: 16, color: '999999' }),
									tr('    Page ', { size: 16, color: '999999' }),
									new TextRun({
										children: [PageNumber.CURRENT],
										size: 16,
										color: '999999',
										font: 'Microsoft YaHei',
									}),
								],
								{ alignment: AlignmentType.CENTER }
							),
						],
					}),
				},
				children: [
					// ═══════════════════════════════════════
					// COVER PAGE
					// ═══════════════════════════════════════
					para([], { spacing: { after: 300 } }),
					para([tr('AutoMeta', { bold: true, size: 64, color: '4A90D9' })], {
						alignment: AlignmentType.CENTER,
						spacing: { before: 2000, after: 400 },
					}),
					para([tr('AI 驱动的智能网页代理', { bold: true, size: 32, color: '666666' })], {
						alignment: AlignmentType.CENTER,
						spacing: { after: 200 },
					}),
					para([tr('综合项目说明与技术架构文档', { size: 28, color: '888888' })], {
						alignment: AlignmentType.CENTER,
						spacing: { after: 100 },
					}),
					para([], { spacing: { after: 800 } }),
					para(
						[
							tr('版本  ', { size: 22, color: '999999' }),
							tr('8.0.5', { bold: true, size: 22, color: '4A90D9' }),
						],
						{
							alignment: AlignmentType.CENTER,
							spacing: { after: 80 },
						}
					),
					para(
						[
							tr('日期  ', { size: 22, color: '999999' }),
							tr('2026-05-11', { bold: true, size: 22, color: '4A90D9' }),
						],
						{
							alignment: AlignmentType.CENTER,
							spacing: { after: 80 },
						}
					),
					para(
						[
							tr('作者  ', { size: 22, color: '999999' }),
							tr('AutoMeta Team', { bold: true, size: 22, color: '4A90D9' }),
						],
						{
							alignment: AlignmentType.CENTER,
							spacing: { after: 80 },
						}
					),
					para(
						[
							tr('仓库  ', { size: 22, color: '999999' }),
							tr('github.com/alibaba/page-agent', { bold: true, size: 22, color: '4A90D9' }),
						],
						{
							alignment: AlignmentType.CENTER,
							spacing: { after: 80 },
						}
					),
					para([], { spacing: { after: 600 } }),
					para(
						[
							tr('基于 browser-use 项目构建  •  MIT License', {
								italic: true,
								size: 20,
								color: 'AAAAAA',
							}),
						],
						{
							alignment: AlignmentType.CENTER,
							spacing: { after: 200 },
						}
					),

					// Page break
					para([new PageBreak()]),

					// ═══════════════════════════════════════
					// TABLE OF CONTENTS
					// ═══════════════════════════════════════
					para([tr('目  录', { bold: true, size: 36, color: '4A90D9' })], {
						alignment: AlignmentType.CENTER,
						spacing: { after: 400 },
					}),
					para([tr('1. 项目概述', { size: 26, color: '333333' })], { spacing: { after: 200 } }),
					para([tr('2. 技术架构', { size: 26, color: '333333' })], { spacing: { after: 200 } }),
					para([tr('3. 模块架构', { size: 26, color: '333333' })], { spacing: { after: 200 } }),
					para([tr('4. 核心组件详解', { size: 26, color: '333333' })], { spacing: { after: 200 } }),
					para([tr('   4.1 Core - Agent 核心引擎', { size: 24, color: '555555' })], {
						spacing: { after: 200 },
					}),
					para([tr('   4.2 LLMs - 大语言模型客户端', { size: 24, color: '555555' })], {
						spacing: { after: 200 },
					}),
					para([tr('   4.3 PageController - DOM 控制器', { size: 24, color: '555555' })], {
						spacing: { after: 200 },
					}),
					para([tr('   4.4 UI - 用户界面面板', { size: 24, color: '555555' })], {
						spacing: { after: 200 },
					}),
					para([tr('   4.5 Extension - Chrome 扩展', { size: 24, color: '555555' })], {
						spacing: { after: 200 },
					}),
					para([tr('5. 数据流设计', { size: 26, color: '333333' })], { spacing: { after: 200 } }),
					para([tr('6. Agent 执行流程 (ReAct Loop)', { size: 26, color: '333333' })], {
						spacing: { after: 200 },
					}),
					para([tr('7. 设计模式', { size: 26, color: '333333' })], { spacing: { after: 200 } }),
					para([tr('8. 使用流程', { size: 26, color: '333333' })], { spacing: { after: 200 } }),
					para([tr('9. 配置与扩展', { size: 26, color: '333333' })], { spacing: { after: 200 } }),
					para([tr('10. 构建与开发', { size: 26, color: '333333' })], { spacing: { after: 200 } }),
					para([tr('11. 应用场景', { size: 26, color: '333333' })], { spacing: { after: 200 } }),
					para([tr('12. 技术栈总览', { size: 26, color: '333333' })], { spacing: { after: 200 } }),

					para([new PageBreak()]),

					// ═══════════════════════════════════════
					// 1. PROJECT OVERVIEW
					// ═══════════════════════════════════════
					para([tr('1. 项目概述', { bold: true, size: 36, color: '4A90D9' })], {
						heading: HeadingLevel.HEADING_1,
						spacing: { after: 300 },
					}),
					para(
						[
							tr(
								'AutoMeta 是一个 AI 驱动的 GUI 代理，它直接嵌入到网页中，使用自然语言控制 Web 界面，实现无需浏览器扩展、Python、无头浏览器或特殊权限的浏览器自动化。项目专为客户端 Web 增强设计，而非服务端自动化。',
								{ size: 24, color: '333333' }
							),
						],
						{
							spacing: { after: 200, line: 360 },
						}
					),
					para(
						[
							tr(
								'AutoMeta 基于优秀的 browser-use 项目构建，采用 Monorepo (npm workspaces) 架构，包含 7 个独立包，形成了层次清晰、可扩展的技术体系。',
								{ size: 24, color: '333333' }
							),
						],
						{
							spacing: { after: 200, line: 360 },
						}
					),

					para([], { spacing: { after: 200 } }),
					para([tr('核心特性', { bold: true, size: 28, color: '4A90D9' })], {
						spacing: { after: 200 },
					}),

					new Table({
						width: { size: 100, type: WidthType.PERCENTAGE },
						rows: [
							new TableRow({ children: [hc('特性'), hc('说明')] }),
							new TableRow({
								children: [
									boldCell('即插即用'),
									tc('单 Script 标签或 NPM 安装即可使用，无需复杂配置'),
								],
							}),
							new TableRow({
								children: [
									boldCell('文本化 DOM'),
									tc('不依赖截图和多模态模型，纯文本 DOM 描述，高效精确'),
								],
							}),
							new TableRow({
								children: [
									boldCell('自带 LLM'),
									tc('支持任何 OpenAI 兼容 API（GPT-4o / Claude / Qwen 等）'),
								],
							}),
							new TableRow({
								children: [
									boldCell('人在环中'),
									tc('精美的 UI 面板，实时可视化反馈，可随时暂停/询问用户'),
								],
							}),
							new TableRow({
								children: [
									boldCell('多页面支持'),
									tc('Chrome 扩展支持跨标签页操作、深度搜索 (DeepSearch)'),
								],
							}),
							new TableRow({
								children: [boldCell('隐私安全'), tc('纯客户端执行，数据不上传第三方服务器')],
							}),
							new TableRow({ children: [boldCell('国际化'), tc('完整的中英文 i18n 支持')] }),
						],
					}),

					para([new PageBreak()]),

					// ═══════════════════════════════════════
					// 2. TECHNOLOGY ARCHITECTURE
					// ═══════════════════════════════════════
					para([tr('2. 技术架构', { bold: true, size: 36, color: '4A90D9' })], {
						heading: HeadingLevel.HEADING_1,
						spacing: { after: 300 },
					}),
					para(
						[
							tr(
								'AutoMeta 采用分层架构设计，从上到下分为四层：应用层、核心层、基础设施层和工具层。这种架构确保了各模块职责明确、可独立测试和替换。',
								{ size: 24, color: '333333' }
							),
						],
						{
							spacing: { after: 200, line: 360 },
						}
					),

					para(
						[tr('图 2-1: 技术架构总览', { bold: true, size: 22, color: '666666', italic: true })],
						{
							alignment: AlignmentType.CENTER,
							spacing: { before: 200, after: 100 },
						}
					),
					para([img(path.join(imgs, 'architecture.png'), 900)], {
						alignment: AlignmentType.CENTER,
						spacing: { after: 300 },
					}),

					para([tr('架构分层说明', { bold: true, size: 28, color: '4A90D9' })], {
						spacing: { after: 200 },
					}),

					new Table({
						width: { size: 100, type: WidthType.PERCENTAGE },
						rows: [
							new TableRow({
								children: [hc('层级'), hc('AutoMeta 模块'), hc('底层 npm 包名'), hc('职责')],
							}),
							new TableRow({
								children: [
									boldCell('应用层'),
									tc('Chrome 扩展 (WXT + React)\n主入口 (IIFE/NPM)'),
									tc('@page-agent/extension\npage-agent'),
									tc('Chrome 扩展侧边栏、DeepSearch\n多标签管理、主入口集成'),
								],
							}),
							new TableRow({
								children: [
									boldCell('核心层'),
									tc('Agent 核心引擎\nLLM 客户端\nDOM 控制器'),
									tc('@page-agent/core\n@page-agent/llms\n@page-agent/page-controller'),
									tc(
										'ReAct Loop、工具集、事件系统\nOpenAI API 封装、自动重试\nDOM 操作、遮罩、动作执行'
									),
								],
							}),
							new TableRow({
								children: [
									boldCell('基础设施'),
									tc('Chrome APIs\nIndexedDB\nLLM API'),
									tc('—\n@page-agent/ui'),
									tc('标签管理、消息传递\n会话持久化\nAI 推理能力'),
								],
							}),
							new TableRow({
								children: [
									boldCell('工具层'),
									tc('内置 8+ 工具'),
									tc('—'),
									tc('点击、输入、滚动、JS 执行等'),
								],
							}),
						],
					}),

					para([new PageBreak()]),

					// ═══════════════════════════════════════
					// 3. MODULE ARCHITECTURE
					// ═══════════════════════════════════════
					para([tr('3. 模块架构', { bold: true, size: 36, color: '4A90D9' })], {
						heading: HeadingLevel.HEADING_1,
						spacing: { after: 300 },
					}),
					para(
						[
							tr(
								'AutoMeta 是一个 Monorepo 项目，使用 npm workspaces 管理 7 个包。各包之间的依赖关系遵循拓扑排序原则，确保构建顺序和模块解耦。',
								{ size: 24, color: '333333' }
							),
						],
						{
							spacing: { after: 200, line: 360 },
						}
					),

					para(
						[tr('图 3-1: 模块依赖关系图', { bold: true, size: 22, color: '666666', italic: true })],
						{
							alignment: AlignmentType.CENTER,
							spacing: { before: 200, after: 100 },
						}
					),
					para([img(path.join(imgs, 'module-architecture.png'), 900)], {
						alignment: AlignmentType.CENTER,
						spacing: { after: 300 },
					}),

					para([tr('AutoMeta 包清单', { bold: true, size: 28, color: '4A90D9' })], {
						spacing: { after: 200 },
					}),

					new Table({
						width: { size: 100, type: WidthType.PERCENTAGE },
						rows: [
							new TableRow({
								children: [hc('AutoMeta 模块'), hc('npm 包名'), hc('类型'), hc('核心功能')],
							}),
							new TableRow({
								children: [
									boldCell('Agent 核心'),
									tc('@page-agent/core'),
									tc('公共'),
									tc('PageAgentCore 类、ReAct 循环、\n工具集、提示词、类型定义'),
								],
							}),
							new TableRow({
								children: [
									boldCell('LLM 客户端'),
									tc('@page-agent/llms'),
									tc('公共'),
									tc('LLM 客户端封装、OpenAI 兼容\nAPI 调用、自动重试、Token 统计'),
								],
							}),
							new TableRow({
								children: [
									boldCell('DOM 控制器'),
									tc('@page-agent/page-controller'),
									tc('公共'),
									tc('DOM 操作、Flat DOM Tree、\nSimulatorMask、动作执行'),
								],
							}),
							new TableRow({
								children: [
									boldCell('UI 面板'),
									tc('@page-agent/ui'),
									tc('公共'),
									tc('Panel 组件、i18n 国际化、\nCSS Modules 样式'),
								],
							}),
							new TableRow({
								children: [
									boldCell('主入口'),
									tc('page-agent'),
									tc('公共'),
									tc('主入口包，组合 Core + UI，\n提供 IIFE Demo 构建'),
								],
							}),
							new TableRow({
								children: [
									boldCell('Chrome 扩展'),
									tc('@page-agent/ext'),
									tc('私有'),
									tc('Chrome 扩展、SidePanel、\nDeepSearch、多标签管理'),
								],
							}),
							new TableRow({
								children: [
									boldCell('文档站点'),
									tc('@page-agent/website'),
									tc('私有'),
									tc('文档站点、落地页'),
								],
							}),
						],
					}),

					para([new PageBreak()]),

					// ═══════════════════════════════════════
					// 4. CORE COMPONENTS
					// ═══════════════════════════════════════
					para([tr('4. 核心组件详解', { bold: true, size: 36, color: '4A90D9' })], {
						heading: HeadingLevel.HEADING_1,
						spacing: { after: 300 },
					}),

					// 4.1
					para([tr('4.1 Core - Agent 核心引擎', { bold: true, size: 28, color: '4A90D9' })], {
						spacing: { after: 200 },
					}),
					para(
						[
							tr(
								'@page-agent/core 是整个系统的核心，实现了 ReAct (Reasoning + Acting) Agent 模式。PageAgentCore 类继承自 EventTarget，提供了完整的事件驱动架构。',
								{ size: 24, color: '333333' }
							),
						],
						{
							spacing: { after: 200, line: 360 },
						}
					),

					para([tr('事件系统', { bold: true, size: 26, color: '666666' })], {
						spacing: { after: 100 },
					}),
					new Table({
						width: { size: 100, type: WidthType.PERCENTAGE },
						rows: [
							new TableRow({ children: [hc('事件名'), hc('类型'), hc('说明')] }),
							new TableRow({
								children: [
									boldCell('statuschange'),
									tc('持久'),
									tc('Agent 状态变迁: idle → running → completed/error'),
								],
							}),
							new TableRow({
								children: [
									boldCell('historychange'),
									tc('持久'),
									tc('历史更新，构成 Agent 记忆，会被包含在 LLM 上下文中'),
								],
							}),
							new TableRow({
								children: [
									boldCell('activity'),
									tc('瞬时'),
									tc('实时 UI 反馈 (thinking/executing/retrying)，不含入 LLM 上下文'),
								],
							}),
							new TableRow({ children: [boldCell('dispose'), tc('信号'), tc('清理触发器')] }),
						],
					}),

					para([], { spacing: { after: 200 } }),
					para([tr('内置工具集', { bold: true, size: 26, color: '666666' })], {
						spacing: { after: 100 },
					}),
					new Table({
						width: { size: 100, type: WidthType.PERCENTAGE },
						rows: [
							new TableRow({ children: [hc('工具名'), hc('功能'), hc('状态')] }),
							new TableRow({
								children: [boldCell('done'), tc('完成任务，返回最终响应'), tc('✅ 默认启用')],
							}),
							new TableRow({ children: [boldCell('wait'), tc('等待 N 秒'), tc('✅ 默认启用')] }),
							new TableRow({
								children: [boldCell('ask_user'), tc('向用户提问'), tc('✅ 需要回调')],
							}),
							new TableRow({
								children: [
									boldCell('click_element_by_index'),
									tc('按索引点击元素'),
									tc('✅ 默认启用'),
								],
							}),
							new TableRow({
								children: [boldCell('input_text'), tc('在输入框中输入文本'), tc('✅ 默认启用')],
							}),
							new TableRow({
								children: [
									boldCell('select_dropdown_option'),
									tc('选择下拉选项'),
									tc('✅ 默认启用'),
								],
							}),
							new TableRow({
								children: [
									boldCell('scroll / scroll_horizontally'),
									tc('垂直/水平滚动'),
									tc('✅ 默认启用'),
								],
							}),
							new TableRow({
								children: [boldCell('execute_javascript'), tc('执行 JS 代码'), tc('⚠️ 实验性')],
							}),
						],
					}),

					para([new PageBreak()]),

					// 4.2
					para([tr('4.2 LLMs - 大语言模型客户端', { bold: true, size: 28, color: '4A90D9' })], {
						spacing: { after: 200 },
					}),
					para(
						[
							tr(
								'@page-agent/llms 封装了与 LLM 的交互逻辑，采用 OpenAI 兼容的消息格式。LLM 类包装了 LLMClient（默认 OpenAIClient），提供自动重试、事件发射和 Token 统计等能力。',
								{ size: 24, color: '333333' }
							),
						],
						{
							spacing: { after: 200, line: 360 },
						}
					),
					new Table({
						width: { size: 100, type: WidthType.PERCENTAGE },
						rows: [
							new TableRow({ children: [hc('特性'), hc('说明')] }),
							new TableRow({
								children: [
									boldCell('OpenAI 兼容'),
									tc('支持 system/user/assistant/tool 标准消息格式'),
								],
							}),
							new TableRow({
								children: [boldCell('自动重试'), tc('指数退避重试策略，可配置最大重试次数')],
							}),
							new TableRow({
								children: [boldCell('Tool Calling'), tc('基于 Zod Schema 的工具调用验证')],
							}),
							new TableRow({
								children: [boldCell('Token 统计'), tc('跟踪 prompt/completion/total token 消耗')],
							}),
							new TableRow({
								children: [boldCell('自定义 Fetch'), tc('支持代理转发和自定义认证逻辑')],
							}),
						],
					}),

					// 4.3
					para([], { spacing: { after: 300 } }),
					para([tr('4.3 PageController - DOM 控制器', { bold: true, size: 28, color: '4A90D9' })], {
						spacing: { after: 200 },
					}),
					para(
						[
							tr(
								'@page-agent/page-controller 独立于 LLM，负责所有 DOM 操作。它实现了从 DOM 提取到动作执行的完整管道。',
								{ size: 24, color: '333333' }
							),
						],
						{
							spacing: { after: 200, line: 360 },
						}
					),
					new Table({
						width: { size: 100, type: WidthType.PERCENTAGE },
						rows: [
							new TableRow({ children: [hc('管道阶段'), hc('说明')] }),
							new TableRow({
								children: [boldCell('1. DOM 提取'), tc('实时 DOM → FlatDomTree (扁平索引结构)')],
							}),
							new TableRow({
								children: [
									boldCell('2. 脱水 (Dehydration)'),
									tc('DOM 树 → 简化文本表示，供 LLM 消费'),
								],
							}),
							new TableRow({
								children: [
									boldCell('3. 索引'),
									tc('交互元素获得数字索引 (highlightIndex)，供 LLM 精准定位'),
								],
							}),
							new TableRow({
								children: [boldCell('4. 动作执行'), tc('按索引执行点击、输入、滚动等操作')],
							}),
						],
					}),

					para([], { spacing: { after: 200 } }),
					para([tr('SimulatorMask 遮罩', { bold: true, size: 26, color: '666666' })], {
						spacing: { after: 100 },
					}),
					para(
						[
							tr(
								'SimulatorMask 是一个可视化遮罩层，在自动化操作期间阻止用户交互，防止用户输入与 Agent 操作冲突。在 DOM 提取时临时禁用 pointer-events，提取完成后重新启用，确保遮罩不影响 DOM 查询。',
								{ size: 24, color: '333333' }
							),
						],
						{
							spacing: { after: 200, line: 360 },
						}
					),

					para([new PageBreak()]),

					// 4.4
					para([tr('4.4 UI - 用户界面面板', { bold: true, size: 28, color: '4A90D9' })], {
						spacing: { after: 200 },
					}),
					para(
						[
							tr(
								'@page-agent/ui 提供了一个纯 DOM 实现的控制面板（不依赖 React/Vue 等框架），通过 PanelAgentAdapter 接口与 Agent 解耦。面板渲染状态指示器、历史事件卡片、任务输入框和设置面板。',
								{ size: 24, color: '333333' }
							),
						],
						{
							spacing: { after: 200, line: 360 },
						}
					),
					new Table({
						width: { size: 100, type: WidthType.PERCENTAGE },
						rows: [
							new TableRow({ children: [hc('组件'), hc('说明')] }),
							new TableRow({
								children: [boldCell('状态指示器'), tc('带动画的状态文字 + 加载指示器')],
							}),
							new TableRow({
								children: [
									boldCell('历史列表'),
									tc('Task / Reflection / Action / Output / Observation / Error 事件卡片'),
								],
							}),
							new TableRow({
								children: [boldCell('任务输入'), tc('Enter 键提交任务，自动触发 Agent 执行')],
							}),
							new TableRow({
								children: [boldCell('设置面板'), tc('设备 ID、遥测开关、数据同步等配置')],
							}),
							new TableRow({
								children: [boldCell('Ask-User 对话框'), tc('Agent ask_user 工具的可视化集成')],
							}),
						],
					}),

					// 4.5
					para([], { spacing: { after: 300 } }),
					para([tr('4.5 Extension - Chrome 扩展', { bold: true, size: 28, color: '4A90D9' })], {
						spacing: { after: 200 },
					}),
					para(
						[
							tr(
								'扩展是 AutoMeta 中最复杂的包，基于 WXT 框架和 React 19 构建。它实现了多页面 Agent、DeepSearch 深度搜索、安全分析等高级功能。',
								{ size: 24, color: '333333' }
							),
						],
						{
							spacing: { after: 200, line: 360 },
						}
					),
					new Table({
						width: { size: 100, type: WidthType.PERCENTAGE },
						rows: [
							new TableRow({ children: [hc('模块'), hc('说明')] }),
							new TableRow({
								children: [
									boldCell('MultiPageAgent'),
									tc('扩展 PageAgentCore，添加标签控制、自定义工具、心跳机制、语言自动检测'),
								],
							}),
							new TableRow({
								children: [
									boldCell('TabsController'),
									tc('通过消息传递管理浏览器标签：打开/关闭/切换/分组/截图/下载'),
								],
							}),
							new TableRow({
								children: [
									boldCell('RemotePageController'),
									tc('将 DOM 操作代理到 Content Script，解决 Content Script 隔离限制'),
								],
							}),
							new TableRow({
								children: [
									boldCell('SidePanel App (React)'),
									tc('聊天界面、配置面板、历史列表、DeepSearch、安全分析工具'),
								],
							}),
							new TableRow({
								children: [
									boldCell('DeepSearch'),
									tc('基于 DFS 算法的深度爬虫：URL 去重、安全检查、内容分析、Excel/ZIP 导出'),
								],
							}),
							new TableRow({
								children: [
									boldCell('Security Capture'),
									tc('Content Script 捕获 Web 请求，用于安全分析和知识库构建'),
								],
							}),
							new TableRow({
								children: [boldCell('useAgent Hook'), tc('React Hook 封装 Agent 状态和操作方法')],
							}),
						],
					}),

					para([new PageBreak()]),

					// ═══════════════════════════════════════
					// 5. DATA FLOW
					// ═══════════════════════════════════════
					para([tr('5. 数据流设计', { bold: true, size: 36, color: '4A90D9' })], {
						heading: HeadingLevel.HEADING_1,
						spacing: { after: 300 },
					}),
					para(
						[
							tr(
								'数据流图展示了从用户输入到最终结果的完整数据流转路径。系统采用事件驱动架构，各模块通过 EventTarget 和 Message Passing 进行通信。',
								{ size: 24, color: '333333' }
							),
						],
						{
							spacing: { after: 200, line: 360 },
						}
					),

					para([tr('图 5-1: 数据流图', { bold: true, size: 22, color: '666666', italic: true })], {
						alignment: AlignmentType.CENTER,
						spacing: { before: 200, after: 100 },
					}),
					para([img(path.join(imgs, 'data-flow.png'), 900)], {
						alignment: AlignmentType.CENTER,
						spacing: { after: 300 },
					}),

					para([tr('双数据流设计', { bold: true, size: 28, color: '4A90D9' })], {
						spacing: { after: 200 },
					}),
					new Table({
						width: { size: 100, type: WidthType.PERCENTAGE },
						rows: [
							new TableRow({ children: [hc('数据流'), hc('特性'), hc('用途')] }),
							new TableRow({
								children: [
									boldCell('History Events\n(持久)'),
									tc('持久化到 Agent 历史列表'),
									tc('构成 Agent 记忆，每步 LLM 调用时\n都会包含在 Prompt 中'),
								],
							}),
							new TableRow({
								children: [
									boldCell('Activity Events\n(瞬时)'),
									tc('不持久化，仅用于 UI 渲染'),
									tc('实时视觉反馈：思考中、执行中\n重试、错误提示等'),
								],
							}),
						],
					}),

					para([new PageBreak()]),

					// ═══════════════════════════════════════
					// 6. AGENT EXECUTION FLOW
					// ═══════════════════════════════════════
					para([tr('6. Agent 执行流程 (ReAct Loop)', { bold: true, size: 36, color: '4A90D9' })], {
						heading: HeadingLevel.HEADING_1,
						spacing: { after: 300 },
					}),
					para(
						[
							tr(
								'AutoMeta 的 Agent 核心采用 ReAct (Reasoning + Acting) 循环模式。在每个步骤中，Agent 依次执行感知 (OBSERVE) → 思考 (THINK) → 执行 (ACT) 三个阶段，并通过 Reflection-Before-Action 模式确保 LLM 在每次行动前都进行深思熟虑的推理。',
								{ size: 24, color: '333333' }
							),
						],
						{
							spacing: { after: 200, line: 360 },
						}
					),

					para(
						[
							tr('图 6-1: Agent 执行流程图', {
								bold: true,
								size: 22,
								color: '666666',
								italic: true,
							}),
						],
						{
							alignment: AlignmentType.CENTER,
							spacing: { before: 200, after: 100 },
						}
					),
					para([img(path.join(imgs, 'agent-flow.png'), 900)], {
						alignment: AlignmentType.CENTER,
						spacing: { after: 300 },
					}),

					para([tr('Reflection-Before-Action 模式', { bold: true, size: 28, color: '4A90D9' })], {
						spacing: { after: 200 },
					}),
					para(
						[
							tr('每次 LLM 输出都必须包含以下四个字段，强制实施 deliberate reasoning：', {
								size: 24,
								color: '333333',
							}),
						],
						{
							spacing: { after: 200, line: 360 },
						}
					),
					new Table({
						width: { size: 100, type: WidthType.PERCENTAGE },
						rows: [
							new TableRow({ children: [hc('字段'), hc('说明'), hc('示例')] }),
							new TableRow({
								children: [
									boldCell('evaluation_previous_goal'),
									tc('分析上一步行动的结果'),
									tc('"点击了提交按钮，页面显示成功提示"'),
								],
							}),
							new TableRow({
								children: [
									boldCell('memory'),
									tc('需要记住的关键信息'),
									tc('"表单已成功提交，订单号 #12345"'),
								],
							}),
							new TableRow({
								children: [boldCell('next_goal'), tc('下一步目标'), tc('"点击导出按钮下载数据"')],
							}),
							new TableRow({
								children: [
									boldCell('action'),
									tc('具体工具调用'),
									tc('{ "click_element_by_index": { "index": 42 } }'),
								],
							}),
						],
					}),

					para([new PageBreak()]),

					// ═══════════════════════════════════════
					// 7. DESIGN PATTERNS
					// ═══════════════════════════════════════
					para([tr('7. 设计模式', { bold: true, size: 36, color: '4A90D9' })], {
						heading: HeadingLevel.HEADING_1,
						spacing: { after: 300 },
					}),

					new Table({
						width: { size: 100, type: WidthType.PERCENTAGE },
						rows: [
							new TableRow({ children: [hc('模式'), hc('应用场景'), hc('优势')] }),
							new TableRow({
								children: [
									boldCell('组合优于继承'),
									tc('PageAgent 组合 PageController + Panel'),
									tc('灵活替换组件，降低耦合'),
								],
							}),
							new TableRow({
								children: [
									boldCell('适配器模式'),
									tc('PanelAgentAdapter 接口、LLMClient 接口'),
									tc('UI 和 LLM 可独立替换'),
								],
							}),
							new TableRow({
								children: [
									boldCell('Macro Tool 模式'),
									tc('所有工具合并为单一 MacroTool'),
									tc('强制每步仅执行一个工具调用'),
								],
							}),
							new TableRow({
								children: [
									boldCell('事件驱动'),
									tc('EventTarget 原生事件系统'),
									tc('Agent 逻辑与 UI 展示完全解耦'),
								],
							}),
							new TableRow({
								children: [
									boldCell('Flat DOM Tree'),
									tc('扁平 Map 索引而非嵌套 DOM 树'),
									tc('O(1) 查找，序列化高效'),
								],
							}),
							new TableRow({
								children: [
									boldCell('遮罩旁路'),
									tc('SimulatorMask 临时禁用 pointer-events'),
									tc('遮罩不影响 DOM 查询'),
								],
							}),
							new TableRow({
								children: [
									boldCell('远程控制器'),
									tc('扩展中 Agent 与 Content Script 分离'),
									tc('绕过 Content Script 隔离限制'),
								],
							}),
							new TableRow({
								children: [
									boldCell('心跳检测'),
									tc('chrome.storage.local 心跳检测面板存活'),
									tc('解决 unload 事件不可靠问题'),
								],
							}),
						],
					}),

					para([new PageBreak()]),

					// ═══════════════════════════════════════
					// 8. USAGE FLOW
					// ═══════════════════════════════════════
					para([tr('8. 使用流程', { bold: true, size: 36, color: '4A90D9' })], {
						heading: HeadingLevel.HEADING_1,
						spacing: { after: 300 },
					}),
					para(
						[
							tr(
								'AutoMeta 的使用流程简单直观，从安装到完成任务只需七个步骤。支持 Chrome 扩展和 Script 集成两种模式。',
								{ size: 24, color: '333333' }
							),
						],
						{
							spacing: { after: 200, line: 360 },
						}
					),

					para(
						[tr('图 8-1: 使用流程图', { bold: true, size: 22, color: '666666', italic: true })],
						{
							alignment: AlignmentType.CENTER,
							spacing: { before: 200, after: 100 },
						}
					),
					para([img(path.join(imgs, 'usage-flow.png'), 900)], {
						alignment: AlignmentType.CENTER,
						spacing: { after: 300 },
					}),

					para([tr('两种集成模式对比', { bold: true, size: 28, color: '4A90D9' })], {
						spacing: { after: 200 },
					}),

					new Table({
						width: { size: 100, type: WidthType.PERCENTAGE },
						rows: [
							new TableRow({ children: [hc('对比项'), hc('Chrome 扩展'), hc('Script 集成')] }),
							new TableRow({
								children: [
									boldCell('安装方式'),
									tc('加载 dist-extension 到 Chrome'),
									tc('npm install 或 <script> 标签'),
								],
							}),
							new TableRow({
								children: [
									boldCell('适用场景'),
									tc('跨页面任务、深度搜索、多标签'),
									tc('SaaS 集成、单页自动化'),
								],
							}),
							new TableRow({
								children: [
									boldCell('UI 界面'),
									tc('React SidePanel (完整功能)'),
									tc('Panel 组件 (轻量)'),
								],
							}),
							new TableRow({
								children: [
									boldCell('高级功能'),
									tc('DeepSearch、Tabs Controller、\n安全分析、Excel 导出'),
									tc('单页面 Agent 自动化'),
								],
							}),
						],
					}),

					para([new PageBreak()]),

					// ═══════════════════════════════════════
					// 9. CONFIGURATION
					// ═══════════════════════════════════════
					para([tr('9. 配置与扩展', { bold: true, size: 36, color: '4A90D9' })], {
						heading: HeadingLevel.HEADING_1,
						spacing: { after: 300 },
					}),
					para([tr('Agent 配置选项', { bold: true, size: 28, color: '4A90D9' })], {
						spacing: { after: 200 },
					}),

					new Table({
						width: { size: 100, type: WidthType.PERCENTAGE },
						rows: [
							new TableRow({ children: [hc('配置项'), hc('类型'), hc('默认值'), hc('说明')] }),
							new TableRow({
								children: [
									boldCell('language'),
									tc('string'),
									tc('"en-US"'),
									tc('语言: en-US / zh-CN'),
								],
							}),
							new TableRow({
								children: [boldCell('maxSteps'), tc('number'), tc('40'), tc('最大执行步数')],
							}),
							new TableRow({
								children: [
									boldCell('customTools'),
									tc('array'),
									tc('[]'),
									tc('添加/覆盖/移除工具'),
								],
							}),
							new TableRow({
								children: [
									boldCell('instructions'),
									tc('object'),
									tc('{}'),
									tc('系统级和页面级指令'),
								],
							}),
							new TableRow({
								children: [
									boldCell('experimentalScriptExecution'),
									tc('boolean'),
									tc('false'),
									tc('启用 JS 执行工具'),
								],
							}),
							new TableRow({
								children: [
									boldCell('customSystemPrompt'),
									tc('function'),
									tc('undefined'),
									tc('覆盖整个系统提示词'),
								],
							}),
							new TableRow({
								children: [
									boldCell('onBeforeStep / onAfterStep'),
									tc('function'),
									tc('undefined'),
									tc('步骤生命周期钩子'),
								],
							}),
							new TableRow({
								children: [
									boldCell('onDispose'),
									tc('function'),
									tc('undefined'),
									tc('清理生命周期钩子'),
								],
							}),
						],
					}),

					para([], { spacing: { after: 300 } }),
					para([tr('LLM 配置', { bold: true, size: 28, color: '4A90D9' })], {
						spacing: { after: 200 },
					}),
					new Table({
						width: { size: 100, type: WidthType.PERCENTAGE },
						rows: [
							new TableRow({ children: [hc('配置项'), hc('类型'), hc('说明')] }),
							new TableRow({
								children: [boldCell('baseURL'), tc('string'), tc('OpenAI 兼容 API 地址')],
							}),
							new TableRow({ children: [boldCell('apiKey'), tc('string'), tc('API 认证密钥')] }),
							new TableRow({
								children: [boldCell('model'), tc('string'), tc('模型名称 (如 gpt-4o)')],
							}),
							new TableRow({ children: [boldCell('temperature'), tc('number'), tc('采样温度')] }),
							new TableRow({
								children: [boldCell('maxRetries'), tc('number'), tc('最大重试次数')],
							}),
							new TableRow({
								children: [boldCell('customFetch'), tc('function'), tc('自定义 fetch 函数')],
							}),
						],
					}),

					para([new PageBreak()]),

					// ═══════════════════════════════════════
					// 10. BUILD & DEV
					// ═══════════════════════════════════════
					para([tr('10. 构建与开发', { bold: true, size: 36, color: '4A90D9' })], {
						heading: HeadingLevel.HEADING_1,
						spacing: { after: 300 },
					}),
					new Table({
						width: { size: 100, type: WidthType.PERCENTAGE },
						rows: [
							new TableRow({ children: [hc('命令'), hc('功能')] }),
							new TableRow({ children: [boldCell('npm start'), tc('启动 Website 开发服务器')] }),
							new TableRow({ children: [boldCell('npm run dev:ext'), tc('启动扩展开发模式')] }),
							new TableRow({
								children: [boldCell('npm run dev:demo'), tc('启动 IIFE Demo (自动热重载)')],
							}),
							new TableRow({ children: [boldCell('npm run build'), tc('构建所有包 + 网站')] }),
							new TableRow({ children: [boldCell('npm run build:libs'), tc('构建所有库')] }),
							new TableRow({ children: [boldCell('npm run lint'), tc('ESLint 代码检查')] }),
							new TableRow({
								children: [boldCell('npm run zip -w @page-agent/ext'), tc('打包扩展为 ZIP')],
							}),
						],
					}),

					para([], { spacing: { after: 300 } }),
					para([tr('技术栈详情', { bold: true, size: 28, color: '4A90D9' })], {
						spacing: { after: 200 },
					}),
					new Table({
						width: { size: 100, type: WidthType.PERCENTAGE },
						rows: [
							new TableRow({ children: [hc('分类'), hc('技术'), hc('版本')] }),
							new TableRow({ children: [boldCell('语言'), tc('TypeScript'), tc('5.9.3')] }),
							new TableRow({ children: [boldCell('构建'), tc('Vite'), tc('7.3.1')] }),
							new TableRow({ children: [boldCell('包管理'), tc('npm workspaces'), tc('—')] }),
							new TableRow({ children: [boldCell('前端 (扩展)'), tc('React'), tc('19')] }),
							new TableRow({
								children: [boldCell('样式'), tc('TailwindCSS v4 / CSS Modules'), tc('—')],
							}),
							new TableRow({
								children: [boldCell('UI 组件'), tc('Radix UI + Lucide React + Motion'), tc('—')],
							}),
							new TableRow({ children: [boldCell('扩展框架'), tc('WXT'), tc('0.20.18')] }),
							new TableRow({
								children: [boldCell('浏览器 API'), tc('Chrome Extension MV3'), tc('—')],
							}),
							new TableRow({ children: [boldCell('Schema 验证'), tc('Zod'), tc('v3/v4')] }),
							new TableRow({ children: [boldCell('数据导出'), tc('JSZip + xlsx'), tc('—')] }),
							new TableRow({ children: [boldCell('本地存储'), tc('idb (IndexedDB)'), tc('—')] }),
						],
					}),

					para([new PageBreak()]),

					// ═══════════════════════════════════════
					// 11. USE CASES
					// ═══════════════════════════════════════
					para([tr('11. 应用场景', { bold: true, size: 36, color: '4A90D9' })], {
						heading: HeadingLevel.HEADING_1,
						spacing: { after: 300 },
					}),

					new Table({
						width: { size: 100, type: WidthType.PERCENTAGE },
						rows: [
							new TableRow({ children: [hc('场景'), hc('说明'), hc('模式')] }),
							new TableRow({
								children: [
									boldCell('SaaS AI Copilot'),
									tc('在 SaaS 产品中嵌入 AI 助手，用户可用自然语言操作界面'),
									tc('Script 集成'),
								],
							}),
							new TableRow({
								children: [
									boldCell('智能表单填写'),
									tc('ERP、CRM、管理系统的自动表单填充'),
									tc('Script / 扩展'),
								],
							}),
							new TableRow({
								children: [
									boldCell('无障碍访问'),
									tc('通过自然语言实现 Web 无障碍，帮助行动不便用户'),
									tc('Script 集成'),
								],
							}),
							new TableRow({
								children: [
									boldCell('多页面工作流'),
									tc('跨标签页的复杂自动化流程（如比价、数据收集）'),
									tc('Chrome 扩展'),
								],
							}),
							new TableRow({
								children: [
									boldCell('深度搜索 & 知识库'),
									tc('DFS 算法深度爬取，导出 Excel/ZIP 知识库'),
									tc('Chrome 扩展'),
								],
							}),
							new TableRow({
								children: [
									boldCell('安全分析'),
									tc('Web 请求捕获与分析，API 安全审计'),
									tc('Chrome 扩展'),
								],
							}),
						],
					}),

					para([new PageBreak()]),

					// ═══════════════════════════════════════
					// 12. TECH STACK SUMMARY
					// ═══════════════════════════════════════
					para([tr('12. 技术栈总览', { bold: true, size: 36, color: '4A90D9' })], {
						heading: HeadingLevel.HEADING_1,
						spacing: { after: 300 },
					}),
					para(
						[
							tr(
								'AutoMeta 技术栈的选择遵循简洁、高效、可维护的原则。整个项目以 TypeScript 为核心，Vite 为构建工具，Chrome MV3 为扩展平台，OpenAI 兼容 API 为 AI 引擎。',
								{ size: 24, color: '333333' }
							),
						],
						{
							spacing: { after: 200, line: 360 },
						}
					),

					para([tr('依赖拓扑', { bold: true, size: 28, color: '4A90D9' })], {
						spacing: { after: 200 },
					}),
					para([mono('llms ─────────────────────┐', { size: 20, color: '888888' })], {
						spacing: { after: 60 },
					}),
					para([mono('page-controller ─────────┤', { size: 20, color: '888888' })], {
						spacing: { after: 60 },
					}),
					para(
						[
							mono('                         ├──> core ──> ui ──> page-agent', {
								size: 20,
								color: '888888',
							}),
						],
						{ spacing: { after: 60 } }
					),
					para([mono('                         │', { size: 20, color: '888888' })], {
						spacing: { after: 60 },
					}),
					para(
						[
							mono('                         └──────────> extension', {
								size: 20,
								color: '888888',
							}),
						],
						{ spacing: { after: 300 } }
					),

					para([tr('项目文件结构', { bold: true, size: 28, color: '4A90D9' })], {
						spacing: { after: 200 },
					}),
					para(
						[
							mono(
								`autometa-20260506/
├── package.json              # 根工作区配置
├── tsconfig.base.json        # 共享 TypeScript 配置
├── eslint.config.js          # ESLint + Prettier
├── packages/
│   ├── core/                 # Agent 核心引擎
│   ├── llms/                 # LLM 客户端
│   ├── page-controller/      # DOM 控制器
│   ├── ui/                   # UI 面板
│   ├── page-agent/           # 主入口
│   ├── extension/            # Chrome 扩展
│   └── website/              # 文档站点
├── docs/                     # 文档
├── scripts/                  # 构建脚本
└── dist-extension/           # 扩展构建输出`,
								{ size: 18, color: '666666' }
							),
						],
						{ spacing: { after: 200, line: 300 } }
					),

					para([new PageBreak()]),

					// ═══════════════════════════════════════
					// SUMMARY
					// ═══════════════════════════════════════
					para([tr('总结', { bold: true, size: 36, color: '4A90D9' })], {
						heading: HeadingLevel.HEADING_1,
						spacing: { after: 300 },
					}),
					para(
						[
							tr(
								'AutoMeta 是一个架构精良、功能完整的 AI 驱动网页代理项目。它通过 Monorepo 架构实现了清晰的模块分离，ReAct Agent 模式提供了强大的自动化能力，Reflection-Before-Action 机制确保了智能决策的质量，事件驱动架构实现了 UI 与逻辑的完全解耦。',
								{ size: 24, color: '333333' }
							),
						],
						{
							spacing: { after: 200, line: 360 },
						}
					),
					para(
						[
							tr(
								'项目支持两种使用模式：轻量级 Script 集成（适合 SaaS 嵌入和单页自动化）和功能丰富的 Chrome 扩展（适合跨页面工作流、深度搜索和安全分析）。无论是开发者还是最终用户，都能在其中找到适合的自动化解决方案。',
								{ size: 24, color: '333333' }
							),
						],
						{
							spacing: { after: 200, line: 360 },
						}
					),

					para([], { spacing: { after: 600 } }),
					para([tr('— 文档结束 —', { bold: true, size: 28, color: 'AAAAAA' })], {
						alignment: AlignmentType.CENTER,
						spacing: { after: 100 },
					}),
					para([tr('AutoMeta Team  •  2026', { size: 20, color: 'CCCCCC' })], {
						alignment: AlignmentType.CENTER,
						spacing: { after: 100 },
					}),
				],
			},
		],
	})

	const buffer = await Packer.toBuffer(doc)
	fs.writeFileSync('AutoMeta说明文档_v2.docx', buffer)
	console.log('Document created: AutoMeta说明文档_v2.docx')
	console.log('File size: ' + (buffer.length / 1024).toFixed(1) + ' KB')
}

createDoc().catch((e) => {
	console.error(e)
	process.exit(1)
})
