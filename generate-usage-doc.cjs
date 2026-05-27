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
	PageBreak,
	LevelFormat,
	TabStopPosition,
	TabStopType,
	SectionType,
} = require('docx')

// ── Helpers ──
function img(filePath, width = 850) {
	const buf = fs.readFileSync(filePath)
	const h = Math.round(width * 0.42)
	return new ImageRun({ type: 'png', data: buf, transformation: { width, height: h } })
}

function para(children, opts = {}) {
	return new Paragraph({
		children,
		spacing: { after: opts.after || 120, before: opts.before || 0 },
		alignment: opts.align || AlignmentType.LEFT,
		heading: opts.heading || undefined,
		indent: opts.indent ? { left: opts.indent } : undefined,
		bullet: opts.bullet ? { level: opts.bullet } : undefined,
		keepNext: opts.keepNext || false,
	})
}

function txt(text, opts = {}) {
	return new TextRun({
		text,
		bold: opts.bold || false,
		italics: opts.italics || false,
		size: opts.size || 24,
		font: opts.font || 'Arial',
		color: opts.color || '333333',
		underline: opts.underline || false,
	})
}

function tc(children, opts = {}) {
	return new TableCell({
		children: [new Paragraph({ children, alignment: opts.align || AlignmentType.LEFT })],
		width: opts.width ? { size: opts.width, type: WidthType.DXA } : undefined,
		shading: opts.shading ? { fill: opts.shading } : undefined,
		margins: opts.margins || {},
	})
}

function hc(text, opts = {}) {
	return tc([txt(text, { bold: true, size: 22, color: 'FFFFFF' })], {
		shading: opts.shading || '4facfe',
		align: AlignmentType.CENTER,
	})
}

function sectionBreak() {
	return new Paragraph({
		children: [],
		pageBreakBefore: true,
	})
}

// ── Image paths ──
const imgDir = path.join(__dirname, 'docs', 'usage-images')
const images = [
	{ id: 'f01-task-execution.png', name: 'AI 任务执行', file: 'f01-task-execution' },
	{ id: 'f02-settings.png', name: '设置与配置', file: 'f02-settings' },
	{ id: 'f03-history.png', name: '任务历史', file: 'f03-history' },
	{ id: 'f04-security.png', name: '界面安全检查', file: 'f04-security' },
	{ id: 'f05-ui-inspect.png', name: '网页 UI 检查', file: 'f05-ui-inspect' },
	{ id: 'f06-test.png', name: '测试用例执行', file: 'f06-test' },
	{ id: 'f07-knowledge-base.png', name: '网页知识库', file: 'f07-knowledge-base' },
	{ id: 'f08-deep-search.png', name: '深度搜索 (DeepSearch)', file: 'f08-deep-search' },
	{ id: 'f09-data-reporting.png', name: '数据上报', file: 'f09-data-reporting' },
	{ id: 'f10-external-api.png', name: '外部 API 调用', file: 'f10-external-api' },
]

// ── Document sections ──
const children = []

// === COVER ===
children.push(
	new Paragraph({
		spacing: { before: 2400, after: 200 },
		alignment: AlignmentType.CENTER,
		children: [txt('AutoMeta', { bold: true, size: 56, color: '4facfe', font: 'Arial' })],
	})
)
children.push(
	new Paragraph({
		spacing: { after: 100 },
		alignment: AlignmentType.CENTER,
		children: [txt('用户使用说明文档', { bold: true, size: 40, color: '2c3e50', font: 'Arial' })],
	})
)
children.push(
	new Paragraph({
		spacing: { after: 600 },
		alignment: AlignmentType.CENTER,
		children: [txt('Version 1.0', { size: 24, color: '888888', font: 'Arial' })],
	})
)
children.push(
	new Paragraph({
		spacing: { after: 100 },
		alignment: AlignmentType.CENTER,
		children: [txt('智能浏览器自动化平台', { size: 28, color: '555555', font: 'Arial' })],
	})
)
children.push(
	new Paragraph({
		spacing: { after: 100 },
		alignment: AlignmentType.CENTER,
		children: [
			txt('使用自然语言驱动 Agent 完成网页操作', { size: 24, color: '777777', font: 'Arial' }),
		],
	})
)
children.push(
	new Paragraph({
		children: [],
		spacing: { after: 800 },
	})
)

// Table: document info
children.push(
	new Table({
		width: { size: 6000, type: WidthType.DXA },
		alignment: AlignmentType.CENTER,
		rows: [
			new TableRow({
				children: [hc('项目', { shading: '4facfe' }), hc('详情', { shading: '4facfe' })],
			}),
			new TableRow({ children: [tc([txt('产品名称', { bold: true })]), tc([txt('AutoMeta')])] }),
			new TableRow({
				children: [tc([txt('文档类型', { bold: true })]), tc([txt('用户使用说明')])],
			}),
			new TableRow({
				children: [tc([txt('功能数量', { bold: true })]), tc([txt('10 个核心功能')])],
			}),
			new TableRow({
				children: [
					tc([txt('部署方式', { bold: true })]),
					tc([txt('Chrome 扩展 / npm 包 / IIFE 脚本')]),
				],
			}),
		],
	})
)
children.push(new Paragraph({ children: [], spacing: { after: 200 } }))

// === 1. PROJECT OVERVIEW ===
children.push(sectionBreak())
children.push(
	para([txt('1. 产品概述', { bold: true, size: 36, color: '2c3e50' })], {
		heading: HeadingLevel.HEADING_1,
		after: 200,
	})
)

children.push(
	para(
		[
			txt(
				'AutoMeta 是一个智能浏览器自动化平台，通过自然语言指令驱动 AI Agent 完成网页操作。用户只需用日常语言描述任务，AutoMeta 就会自动理解、规划并执行操作。',
				{ size: 24 }
			),
		],
		{ after: 200 }
	)
)

children.push(
	para([txt('1.1 核心特点', { bold: true, size: 28, color: '4facfe' })], {
		heading: HeadingLevel.HEADING_2,
		after: 150,
	})
)
children.push(para([txt('• 自然语言驱动 — 用中文或英文描述任务即可')], { bullet: 0, after: 80 }))
children.push(para([txt('• AI 智能决策 — LLM 自动反思并选择最佳操作')], { bullet: 0, after: 80 }))
children.push(para([txt('• 可视化反馈 — 实时显示思考过程和执行结果')], { bullet: 0, after: 80 }))
children.push(para([txt('• 安全可靠 — 操作过程透明，可随时暂停/取消')], { bullet: 0, after: 80 }))
children.push(
	para([txt('• 多种部署 — Chrome 扩展、npm 集成、Script 标签')], { bullet: 0, after: 80 })
)

children.push(
	para([txt('1.2 使用流程总览', { bold: true, size: 28, color: '4facfe' })], {
		heading: HeadingLevel.HEADING_2,
		after: 150,
	})
)
children.push(para([txt('步骤 1：安装 / 集成', { bold: true, size: 24 })], { after: 60 }))
children.push(para([txt('  安装 Chrome 扩展或 npm 集成到项目中')], { after: 100 }))
children.push(para([txt('步骤 2：配置 LLM', { bold: true, size: 24 })], { after: 60 }))
children.push(para([txt('  设置 OpenAI 兼容的 API 地址、Key 和模型')], { after: 100 }))
children.push(para([txt('步骤 3：打开目标网页', { bold: true, size: 24 })], { after: 60 }))
children.push(para([txt('  在需要操作的页面打开 AutoMeta 侧边栏')], { after: 100 }))
children.push(para([txt('步骤 4：输入任务', { bold: true, size: 24 })], { after: 60 }))
children.push(para([txt('  用自然语言描述要执行的操作')], { after: 100 }))
children.push(para([txt('步骤 5：Agent 自动执行', { bold: true, size: 24 })], { after: 60 }))
children.push(para([txt('  AI Agent 自动操作页面，实时展示执行过程')], { after: 100 }))
children.push(para([txt('步骤 6：查看结果', { bold: true, size: 24 })], { after: 60 }))
children.push(para([txt('  查看完整执行历史和最终结果')], { after: 100 }))

// === 2. FEATURE DETAILS ===
children.push(sectionBreak())
children.push(
	para([txt('2. 功能详解', { bold: true, size: 36, color: '2c3e50' })], {
		heading: HeadingLevel.HEADING_1,
		after: 200,
	})
)

// Feature detail data
const featureDetails = [
	{
		num: '2.1',
		title: 'AI 任务执行',
		file: 'f01-task-execution',
		desc: '核心功能：通过自然语言描述任务，AI Agent 自动操作浏览器完成目标。Agent 采用 ReAct 循环（Observe → Think → Act），每一步都先观察页面状态，由 LLM 推理决策，再执行具体操作。',
		steps: [
			'打开 AutoMeta 侧边栏',
			'输入任务描述（自然语言）',
			'按 Enter 或点击发送按钮',
			'Agent 自动执行（实时显示过程）',
			'查看结果卡片',
			'会话自动保存',
		],
		tools: [
			'点击元素',
			'输入文本',
			'下拉选择',
			'滚动页面',
			'执行 JS',
			'等待',
			'询问用户',
			'完成任务',
		],
	},
	{
		num: '2.2',
		title: '设置与配置',
		file: 'f02-settings',
		desc: '配置 LLM 连接参数、语言偏好和高级选项。支持所有 OpenAI 兼容的 API 服务，包括 GPT-4o、Claude、Qwen 等主流模型。',
		steps: [
			'点击「设置」图标',
			'配置 LLM 参数（API 地址、Key、模型）',
			'选择语言（中文/英文）',
			'可选：配置高级设置',
			'点击「保存」',
			'测试 API 连通性',
		],
		tools: [
			'API 地址',
			'API Key',
			'模型名称',
			'语言选择',
			'超时设置',
			'最大步数',
			'自定义 fetch',
			'温度参数',
		],
	},
	{
		num: '2.3',
		title: '任务历史',
		file: 'f03-history',
		desc: '查看和管理所有已执行的任务记录。所有任务自动保存到本地 IndexedDB，支持搜索、筛选和查看详情。',
		steps: [
			'点击「历史」标签',
			'查看任务列表（按时间倒序）',
			'可选：搜索/筛选任务',
			'点击某条记录查看详情',
			'可选择：重新执行/删除/导出',
		],
		tools: ['IndexedDB 存储', '本地持久化', '按时间排序', '完整步骤记录', '可搜索筛选', '支持导出'],
	},
	{
		num: '2.4',
		title: '界面安全检查',
		file: 'f04-security',
		desc: '自动扫描当前页面的安全风险，包括 XSS 漏洞、CSRF 隐患、敏感数据暴露等问题，并生成详细的安全报告。',
		steps: [
			'点击「安全检查」',
			'Agent 扫描页面 DOM 结构',
			'安全分析引擎检测风险',
			'生成安全报告（高/中/低风险）',
			'侧边栏展示报告',
			'页面高亮标记风险元素',
		],
		tools: [
			'XSS 漏洞检测',
			'CSRF 风险检测',
			'SQL 注入检测',
			'敏感字段识别',
			'权限越权检测',
			'不安全表单检测',
		],
	},
	{
		num: '2.5',
		title: '网页 UI 检查',
		file: 'f05-ui-inspect',
		desc: '检查网页 UI 元素的结构、属性和状态。将 DOM 解析为 Flat Tree，为每个可交互元素分配唯一标识，便于定位和分析。',
		steps: [
			'进入「UI 检查」模式',
			'捕获当前页面 DOM 结构',
			'解析为 Flat DOM Tree',
			'生成 SimulatorMask 遮罩层',
			'元素高亮 + 编号标注',
			'检查元素详细属性',
		],
		tools: [
			'DOM 结构分析',
			'元素属性查看',
			'表单字段检查',
			'样式布局查看',
			'可访问性验证',
			'交互元素检测',
		],
	},
	{
		num: '2.6',
		title: '测试用例执行',
		file: 'f06-test',
		desc: '用自然语言描述测试用例，Agent 自动执行测试步骤并验证结果。支持自动断言、截图记录和失败定位。',
		steps: [
			'选择「测试用例」',
			'加载测试用例或用自然语言描述',
			'Agent 解析测试步骤',
			'自动执行测试',
			'实时显示执行进度',
			'查看测试报告',
		],
		tools: [
			'自然语言描述',
			'自动断言',
			'截图记录',
			'步骤回放',
			'失败定位',
			'报告导出',
			'批量执行',
			'重试机制',
		],
	},
	{
		num: '2.7',
		title: '网页知识库',
		file: 'f07-knowledge-base',
		desc: '自动爬取网站内容并构建结构化知识库，支持搜索、分类浏览和在任务中引用。',
		steps: [
			'进入「知识库」',
			'输入目标网站 URL',
			'Agent 自动爬取页面内容',
			'知识库整理（分类/关键词/摘要）',
			'存储到本地数据库',
			'搜索/浏览知识库',
		],
		tools: [
			'自动爬取',
			'内容提取',
			'分类标签',
			'关键词搜索',
			'内容摘要',
			'关联溯源',
			'任务引用',
			'增量更新',
		],
	},
	{
		num: '2.8',
		title: '深度搜索 (DeepSearch)',
		file: 'f08-deep-search',
		desc: '使用 DFS 算法深度优先遍历网站，自动采集目标数据。支持设置深度、页面数和提取规则。',
		steps: [
			'点击「深度搜索」',
			'输入搜索主题/关键词',
			'设置起始 URL',
			'配置搜索参数',
			'DFS 自动遍历采集',
			'导出结果为 Excel/ZIP',
		],
		tools: [
			'深度优先遍历',
			'自动去重',
			'同域限制',
			'深度控制',
			'速率限制',
			'断点续传',
			'进度显示',
			'错误重试',
		],
	},
	{
		num: '2.9',
		title: '数据上报',
		file: 'f09-data-reporting',
		desc: '将采集的数据按照指定格式上报到外部系统。支持多种数据格式和认证方式。',
		steps: [
			'选择「数据上报」',
			'选择要上报的数据',
			'配置上报格式',
			'设置上报目标（API 端点）',
			'预览上报数据',
			'发送并查看响应',
		],
		tools: [
			'JSON 格式',
			'CSV 导出',
			'XML 模板',
			'自定义 API',
			'认证配置',
			'批量上报',
			'失败重试',
			'日志记录',
		],
	},
	{
		num: '2.10',
		title: '外部 API 调用',
		file: 'f10-external-api',
		desc: '配置和调用外部 API，在自动化任务中集成第三方服务。支持 REST API、GraphQL 和 Webhook。',
		steps: [
			'配置外部 API',
			'添加 API 配置（URL/方法/认证）',
			'配置认证信息',
			'测试 API 连通性',
			'在任务中使用 API',
			'查看调用日志',
		],
		tools: [
			'REST API',
			'GraphQL',
			'Webhook',
			'Bearer Token',
			'API Key',
			'Basic Auth',
			'请求超时',
			'错误重试',
		],
	},
]

for (const f of featureDetails) {
	children.push(sectionBreak())
	children.push(
		para([txt(`${f.num} ${f.title}`, { bold: true, size: 32, color: '2c3e50' })], {
			heading: HeadingLevel.HEADING_1,
			after: 150,
		})
	)

	// Description
	children.push(para([txt('功能说明：', { bold: true, size: 24 })], { after: 80 }))
	children.push(para([txt(f.desc, { size: 24 })], { after: 150 }))

	// Flowchart image
	children.push(para([txt('操作流程图：', { bold: true, size: 24 })], { after: 100 }))
	const pngPath = path.join(imgDir, f.file + '.png')
	if (fs.existsSync(pngPath)) {
		console.log('Embedding image:', f.file)
		children.push(
			new Paragraph({
				children: [img(pngPath, 800)],
				alignment: AlignmentType.CENTER,
				spacing: { after: 200 },
			})
		)
	}

	// Steps
	children.push(para([txt('操作步骤：', { bold: true, size: 24 })], { after: 80 }))
	f.steps.forEach((s, i) => {
		children.push(para([txt(`${i + 1}. ${s}`, { size: 24 })], { indent: 400, after: 60 }))
	})

	// Key items
	children.push(para([txt('关键要素：', { bold: true, size: 24 })], { after: 80, before: 100 }))
	f.tools.forEach((t) => {
		children.push(para([txt('• ' + t, { size: 24 })], { indent: 400, after: 50 }))
	})
}

// === 3. QUICK REFERENCE ===
children.push(sectionBreak())
children.push(
	para([txt('3. 快速参考', { bold: true, size: 36, color: '2c3e50' })], {
		heading: HeadingLevel.HEADING_1,
		after: 200,
	})
)

// Feature summary table
const headerRow = new TableRow({
	children: [
		hc('序号', { shading: '4facfe' }),
		hc('功能名称', { shading: '4facfe' }),
		hc('核心能力', { shading: '4facfe' }),
	],
})

const summaryData = [
	['1', 'AI 任务执行', '自然语言驱动，ReAct 循环自动执行'],
	['2', '设置与配置', 'LLM 参数配置，支持多模型多语言'],
	['3', '任务历史', 'IndexedDB 存储，搜索筛选导出'],
	['4', '界面安全检查', 'XSS/CSRF/SQL 注入等风险自动检测'],
	['5', '网页 UI 检查', 'DOM Flat Tree 分析，元素属性查看'],
	['6', '测试用例执行', '自然语言测试用例，自动断言验证'],
	['7', '网页知识库', '自动爬取构建，搜索分类浏览'],
	['8', '深度搜索', 'DFS 遍历采集，支持导出 Excel/ZIP'],
	['9', '数据上报', '多格式上报，支持认证和批量'],
	['10', '外部 API 调用', 'REST/GraphQL/Webhook 集成'],
]

const rows = [headerRow]
for (const [num, name, desc] of summaryData) {
	rows.push(
		new TableRow({
			children: [
				tc([txt(num, { size: 20 })], { align: AlignmentType.CENTER }),
				tc([txt(name, { bold: true, size: 20 })]),
				tc([txt(desc, { size: 20 })]),
			],
		})
	)
}

children.push(
	new Table({
		width: { size: 8500, type: WidthType.DXA },
		alignment: AlignmentType.CENTER,
		rows,
	})
)

children.push(new Paragraph({ children: [], spacing: { after: 300 } }))

// === 4. KEYBOARD SHORTCUTS ===
children.push(
	para([txt('4. 操作提示', { bold: true, size: 36, color: '2c3e50' })], {
		heading: HeadingLevel.HEADING_1,
		after: 200,
	})
)

children.push(para([txt('• 发送任务：按 Enter 键或点击发送按钮', { size: 24 })], { after: 80 }))
children.push(para([txt('• 中止任务：点击红色停止按钮', { size: 24 })], { after: 80 }))
children.push(para([txt('• 暂停任务：点击暂停按钮', { size: 24 })], { after: 80 }))
children.push(para([txt('• 切换功能：点击侧边栏顶部标签', { size: 24 })], { after: 80 }))
children.push(para([txt('• 查看历史：点击「历史」标签浏览任务记录', { size: 24 })], { after: 80 }))
children.push(para([txt('• 修改配置：点击「设置」图标进入配置页面', { size: 24 })], { after: 80 }))

// === 5. NOTES ===
children.push(
	para([txt('5. 注意事项', { bold: true, size: 36, color: '2c3e50' })], {
		heading: HeadingLevel.HEADING_1,
		after: 200,
	})
)

children.push(para([txt('• LLM API 需要支持 OpenAI 兼容的接口格式', { size: 24 })], { after: 80 }))
children.push(para([txt('• 任务执行过程中请保持页面不被关闭', { size: 24 })], { after: 80 }))
children.push(
	para([txt('• 复杂任务可能需要更多步骤数，请在设置中调整最大值', { size: 24 })], { after: 80 })
)
children.push(
	para([txt('• 所有数据均保存在本地浏览器中，不会上传到外部服务器', { size: 24 })], { after: 80 })
)
children.push(
	para([txt('• 使用深度搜索功能时请遵守目标网站的 robots.txt 规则', { size: 24 })], { after: 80 })
)
children.push(
	para([txt('• 安全检查功能仅用于辅助发现潜在风险，不能替代专业安全审计', { size: 24 })], {
		after: 80,
	})
)

// ── Create document ──
const doc = new Document({
	creator: 'AutoMeta',
	title: 'AutoMeta 用户使用说明文档',
	description: 'AutoMeta 平台 10 个核心功能的详细使用说明和操作流程',
	styles: {
		paragraphStyles: [{ id: 'Normal', name: 'Normal', run: { font: 'Arial', size: 24 } }],
	},
	sections: [
		{
			properties: {},
			children,
		},
	],
})

// ── Write ──
const outPath = path.join(__dirname, 'AutoMeta使用说明文档.docx')
Packer.toBuffer(doc)
	.then((buf) => {
		fs.writeFileSync(outPath, buf)
		console.log('Written: ' + outPath)
		console.log('Size: ' + (buf.length / 1024).toFixed(1) + ' KB')
	})
	.catch((err) => {
		console.error('ERROR:', err)
	})
