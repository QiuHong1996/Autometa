const fs = require('fs')
const path = require('path')

const d = path.join(__dirname, 'docs', 'usage-images')
if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true })

const W = 'width="800"'
const BG = 'fill="#f0f4f8"'
const H1 = 'font-family="Arial" font-size="22" font-weight="bold" fill="#1a237e"'
const AR = 'stroke="#555" stroke-width="2"'
function arr(x, y) {
	return `<polygon points="${x},${y - 4} ${x + 6},${y} ${x},${y + 4}" fill="#555"/>`
}
function rect(x, y, w, h, bg, sc, text1, text2) {
	let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${bg}" stroke="${sc}" stroke-width="1.5"/>`
	const ty = text2 ? y + h / 2 - 6 : y + h / 2 + 4
	s += `<text x="${x + w / 2}" y="${ty}" font-family="Arial" font-size="13" text-anchor="middle" font-weight="bold">${text1}</text>`
	if (text2)
		s += `<text x="${x + w / 2}" y="${ty + 18}" font-family="Arial" font-size="11" fill="#555" text-anchor="middle">${text2}</text>`
	return s
}
function line(x1, y1, x2, y2) {
	return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${AR}/>`
}
function cap(x, y) {
	return `<polygon points="${x - 3},${y} ${x + 3},${y} ${x},${y + 6}" fill="#555"/>`
}
function flow(x, y, w, h, text) {
	return rect(x, y, w, h, '#bbdefb', '#1565c0', text)
}
function doneBtn(x, y, w, h, text) {
	return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20" fill="#43a047"/><text x="${x + w / 2}" y="${y + h / 2 + 4}" font-family="Arial" font-size="14" font-weight="bold" fill="white" text-anchor="middle">${text}</text>`
}
function startBtn(x, y, w, h, text) {
	return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20" fill="#1565c0"/><text x="${x + w / 2}" y="${y + h / 2 + 4}" font-family="Arial" font-size="14" font-weight="bold" fill="white" text-anchor="middle">${text}</text>`
}
function decision(cx, cy, text) {
	return `<polygon points="${cx},${cy - 18} ${cx + 75},${cy} ${cx},${cy + 18} ${cx - 75},${cy}" fill="#fff9c4" stroke="#f9a825" stroke-width="2"/><text x="${cx}" y="${cy + 5}" font-family="Arial" font-size="12" fill="#f57f17" text-anchor="middle" font-weight="bold">${text}</text>`
}
function sideBox(x, y, w, h, title, items) {
	let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="white" stroke="#ccc" stroke-width="1"/>`
	s += `<text x="${x + 8}" y="${y + 18}" font-family="Arial" font-size="10" font-weight="bold" fill="#555">${title}</text>`
	items.forEach((item, i) => {
		s += `<text x="${x + 8}" y="${y + 36 + i * 17}" font-family="Arial" font-size="9" fill="#333">  ${item}</text>`
	})
	return s
}

const svgs = {}

// ===== F01: AI Task Execution =====
svgs['f01-task-execution.svg'] = `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1050" viewBox="0 0 800 1050">
<rect width="800" height="1050" ${BG}/>
<text x="400" y="36" ${H1} text-anchor="middle">功能1: AI 任务执行 - 操作流程</text>
${startBtn(275, 58, 250, 38, '开始: 打开 AutoMeta 侧边栏')}
${line(400, 96, 400, 118)}${cap(400, 118)}
${rect(175, 118, 450, 48, '#bbdefb', '#1565c0', '输入任务描述(自然语言)', '例如:"帮我填写表单:姓名张三,邮箱zhang@test.com"')}
${line(400, 166, 400, 188)}${cap(400, 188)}
${rect(250, 188, 300, 38, '#c8e6c9', '#2e7d32', '按 Enter 或点击发送按钮')}
${line(400, 226, 400, 248)}${cap(400, 248)}
${rect(175, 248, 450, 38, '#ffe0b2', '#e65100', 'Agent 创建(MultiAgent + Controller)')}
${line(400, 286, 400, 308)}${cap(400, 308)}
<rect x="310" y="308" width="180" height="34" rx="6" fill="#ef6c00"/>
<text x="400" y="330" font-family="Arial" font-size="13" font-weight="bold" fill="white" text-anchor="middle">ReAct 循环开始</text>
${line(400, 342, 400, 364)}${cap(400, 364)}
${rect(175, 364, 450, 50, '#e1bee7', '#7b1fa2', 'OBSERVE: 捕获浏览器状态', 'DOM -> FlatDomTree -> 获取页面 URL/尺寸/滚动')}
${line(400, 414, 400, 436)}${cap(400, 436)}
${rect(175, 436, 450, 50, '#c5cae9', '#283593', 'THINK: 调用 LLM 推理', 'Reflection -> 分析上一步 -> 确定下一步 -> 选择工具')}
${line(400, 486, 400, 508)}${cap(400, 508)}
${rect(175, 508, 450, 50, '#f8bbd0', '#c62828', 'ACT: 执行工具操作', '点击 / 输入 / 滚动 / 下拉选择 / JS 执行 / 等待')}
${line(400, 558, 400, 580)}${cap(400, 580)}
${rect(175, 580, 450, 38, '#b2dfdb', '#00695c', '侧边栏实时显示(思考 -> 执行 -> 结果)')}
${line(400, 618, 400, 640)}${cap(400, 640)}
${decision(400, 658, '是否完成?')}
<text x="520" y="644" font-family="Arial" font-size="12" fill="#ef6c00" font-weight="bold">否 -></text>
<path d="M 475,658 L 600,658 L 600,324 L 490,324" stroke="#ef6c00" stroke-width="2" stroke-dasharray="6,3"/>
<polygon points="488,318 490,326 496,322" fill="#ef6c00"/>
<text x="605" y="500" font-family="Arial" font-size="10" fill="#ef6c00" text-anchor="middle">循环继续</text>
<text x="400" y="696" font-family="Arial" font-size="12" fill="#2e7d32" font-weight="bold">是</text>
${line(400, 676, 400, 710)}${cap(400, 710)}
${rect(175, 710, 450, 38, '#c8e6c9', '#2e7d32', '显示结果卡片(成功/失败 + 最终回答)')}
${line(400, 748, 400, 770)}${cap(400, 770)}
${rect(175, 770, 450, 38, '#e1bee7', '#7b1fa2', '会话自动保存到 IndexedDB')}
${line(400, 808, 400, 830)}${cap(400, 830)}
${doneBtn(275, 830, 250, 38, '结束: 可输入新任务')}
${sideBox(20, 364, 130, 220, '可用工具:', ['点击元素', '输入文本', '下拉选择', '滚动页面', '执行 JS', '等待', '询问用户', '完成任务', '自定义工具'])}
<rect x="20" y="638" width="130" height="56" rx="6" fill="#fce4ec" stroke="#c62828" stroke-width="1"/>
<text x="28" y="656" font-family="Arial" font-size="10" font-weight="bold" fill="#c62828">随时可停止</text>
<text x="28" y="672" font-family="Arial" font-size="9" fill="#555">点击红色按钮</text>
<text x="28" y="686" font-family="Arial" font-size="9" fill="#555">即可中止任务</text>
</svg>`

// ===== F02: Settings =====
svgs['f02-settings.svg'] = `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="850" viewBox="0 0 800 850">
<rect width="800" height="850" ${BG}/>
<text x="400" y="36" ${H1} text-anchor="middle">功能2: 设置与配置 - 操作流程</text>
${startBtn(275, 58, 250, 38, '开始: 打开 AutoMeta 侧边栏')}
${line(400, 96, 400, 118)}${cap(400, 118)}
${rect(250, 118, 300, 38, '#bbdefb', '#1565c0', '点击「设置」图标(齿轮)')}
${line(400, 156, 400, 178)}${cap(400, 178)}
${rect(150, 178, 500, 68, '#ffe0b2', '#e65100', '配置 LLM 参数', 'API 地址(OpenAI 兼容) | API Key | 模型选择')}
${line(400, 246, 400, 268)}${cap(400, 268)}
${rect(200, 268, 400, 38, '#c8e6c9', '#2e7d32', '选择语言: 中文 / 英文')}
${line(400, 306, 400, 328)}${cap(400, 328)}
${rect(150, 328, 500, 54, '#e1bee7', '#7b1fa2', '高级设置(可选)', '自定义 fetch(代理/认证) | 超时时间 | 最大步数')}
${line(400, 382, 400, 404)}${cap(400, 404)}
${rect(250, 404, 300, 38, '#b2dfdb', '#00695c', '点击「保存」')}
${line(400, 442, 400, 464)}${cap(400, 464)}
${decision(400, 482, '连接测试?')}
<text x="520" y="468" font-family="Arial" font-size="12" fill="#2e7d32" font-weight="bold">是 -></text>
<line x1="475" y1="482" x2="600" y2="482" stroke="#43a047" stroke-width="2"/>
<polygon points="598,476 606,482 598,488" fill="#43a047"/>
<rect x="600" y="462" width="150" height="38" rx="6" fill="#c8e6c9" stroke="#2e7d32" stroke-width="1.5"/>
<text x="675" y="486" font-family="Arial" font-size="12" fill="#1b5e20" text-anchor="middle" font-weight="bold">配置成功</text>
<text x="400" y="520" font-family="Arial" font-size="12" fill="#c62828" font-weight="bold">否</text>
${line(400, 500, 400, 535)}${cap(400, 535)}
${rect(250, 535, 300, 38, '#f8bbd0', '#c62828', '检查 API 地址和 Key 是否正确')}
<line x1="675" y1="500" x2="675" y2="690" stroke="#555" stroke-width="2"/>
<line x1="675" y1="690" x2="400" y2="690" stroke="#555" stroke-width="2"/>
${cap(400, 690)}
${doneBtn(275, 690, 250, 38, '完成: 配置保存到本地')}
${sideBox(20, 178, 110, 190, '配置项:', ['API 地址', 'API Key', '模型名称', '语言选择', '超时设置', '最大步数', '自定义 fetch', '温度参数'])}
</svg>`

// ===== F03: History =====
svgs['f03-history.svg'] = `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
<rect width="800" height="800" ${BG}/>
<text x="400" y="36" ${H1} text-anchor="middle">功能3: 任务历史 - 操作流程</text>
${startBtn(275, 58, 250, 38, '开始: 点击「历史」标签')}
${line(400, 96, 400, 118)}${cap(400, 118)}
${rect(175, 118, 450, 38, '#bbdefb', '#1565c0', '从 IndexedDB 加载历史列表')}
${line(400, 156, 400, 178)}${cap(400, 178)}
${rect(150, 178, 500, 54, '#c8e6c9', '#2e7d32', '显示任务列表(按时间倒序)', '每条显示: 任务描述 | 状态 | 时间戳 | 步数')}
${line(400, 232, 400, 254)}${cap(400, 254)}
${rect(200, 254, 400, 38, '#ffe0b2', '#e65100', '搜索/筛选任务(可选)')}
${line(400, 292, 400, 314)}${cap(400, 314)}
${rect(250, 314, 300, 38, '#e1bee7', '#7b1fa2', '点击某条历史记录')}
${line(400, 352, 400, 374)}${cap(400, 374)}
${rect(125, 374, 550, 72, '#f8bbd0', '#c62828', '查看详情', '完整执行历史: Reflection + Action + Observation')}
${line(400, 446, 400, 468)}${cap(400, 468)}
${rect(175, 468, 450, 54, '#b2dfdb', '#00695c', '操作选项', '重新执行该任务 | 删除记录 | 导出结果')}
${line(400, 522, 400, 544)}${cap(400, 544)}
${decision(400, 562, '删除记录?')}
<text x="260" y="548" font-family="Arial" font-size="12" fill="#c62828" font-weight="bold">是</text>
<line x1="325" y1="562" x2="180" y2="562" stroke="#c62828" stroke-width="2"/>
<polygon points="178,556 172,562 178,568" fill="#c62828"/>
<rect x="20" y="542" width="160" height="38" rx="6" fill="#f8bbd0" stroke="#c62828" stroke-width="1.5"/>
<text x="100" y="566" font-family="Arial" font-size="12" fill="#b71c1c" text-anchor="middle" font-weight="bold">从 IndexedDB 删除</text>
<text x="510" y="548" font-family="Arial" font-size="12" fill="#2e7d32" font-weight="bold">否 -></text>
<line x1="475" y1="562" x2="600" y2="562" stroke="#43a047" stroke-width="2"/>
<polygon points="598,556 606,562 598,568" fill="#43a047"/>
<rect x="600" y="542" width="160" height="38" rx="6" fill="#c8e6c9" stroke="#2e7d32" stroke-width="1.5"/>
<text x="680" y="566" font-family="Arial" font-size="12" fill="#1b5e20" text-anchor="middle" font-weight="bold">保持查看状态</text>
${line(400, 580, 400, 640)}${cap(400, 640)}
${doneBtn(275, 640, 250, 38, '结束: 返回历史列表')}
${sideBox(20, 118, 110, 160, '存储信息:', ['IndexedDB', '本地持久化', '按时间排序', '完整步骤记录', '可搜索筛选', '支持导出'])}
</svg>`

// ===== F04: Security Check =====
svgs['f04-security.svg'] = `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="950" viewBox="0 0 800 950">
<rect width="800" height="950" ${BG}/>
<text x="400" y="36" ${H1} text-anchor="middle">功能4: 界面安全检查 - 操作流程</text>
${startBtn(275, 58, 250, 38, '开始: 点击「安全检查」')}
${line(400, 96, 400, 118)}${cap(400, 118)}
${rect(150, 118, 500, 50, '#bbdefb', '#1565c0', 'Agent 扫描当前页面 DOM 结构', '检测表单元素、链接、脚本、敏感字段')}
${line(400, 168, 400, 190)}${cap(400, 190)}
${rect(150, 190, 500, 50, '#ffe0b2', '#e65100', '安全分析引擎', 'XSS 风险 | CSRF 隐患 | 敏感数据暴露 | 权限越权')}
${line(400, 240, 400, 262)}${cap(400, 262)}
${rect(125, 262, 550, 72, '#e1bee7', '#7b1fa2', '生成安全报告', '高风险(红):SQL注入/XSS | 中风险(橙):不安全表单 | 低风险(黄):信息泄露')}
${line(400, 334, 400, 356)}${cap(400, 356)}
${rect(150, 356, 500, 50, '#c8e6c9', '#2e7d32', '侧边栏展示报告', '风险分类统计 | 详细漏洞说明 | 修复建议')}
${line(400, 406, 400, 428)}${cap(400, 428)}
${rect(150, 428, 500, 50, '#f8bbd0', '#c62828', '页面高亮标记风险元素', '红色边框=高风险 | 橙色边框=中风险')}
${line(400, 478, 400, 500)}${cap(400, 500)}
${rect(150, 500, 500, 54, '#b2dfdb', '#00695c', '交互式查看', '点击报告条目 -> 自动定位到页面风险元素')}
${line(400, 554, 400, 576)}${cap(400, 576)}
${decision(400, 594, '导出报告?')}
<text x="520" y="580" font-family="Arial" font-size="12" fill="#2e7d32" font-weight="bold">是 -></text>
<line x1="475" y1="594" x2="620" y2="594" stroke="#43a047" stroke-width="2"/>
<polygon points="618,588 626,594 618,600" fill="#43a047"/>
<rect x="620" y="574" width="150" height="38" rx="6" fill="#c8e6c9" stroke="#2e7d32" stroke-width="1.5"/>
<text x="695" y="598" font-family="Arial" font-size="12" fill="#1b5e20" text-anchor="middle" font-weight="bold">导出 JSON/PDF</text>
<text x="400" y="632" font-family="Arial" font-size="12" fill="#555" font-weight="bold">否</text>
${line(400, 612, 400, 650)}${cap(400, 650)}
${doneBtn(275, 650, 250, 38, '完成: 报告已保存')}
${sideBox(20, 118, 110, 200, '检测项目:', ['XSS 漏洞', 'CSRF 风险', 'SQL 注入', '敏感字段', '权限越权', '不安全表单', '脚本风险', '信息泄露'])}
</svg>`

// ===== F05: UI Inspection =====
svgs['f05-ui-inspect.svg'] = `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
<rect width="800" height="800" ${BG}/>
<text x="400" y="36" ${H1} text-anchor="middle">功能5: 网页 UI 检查 - 操作流程</text>
${startBtn(275, 58, 250, 38, '开始: 进入「UI 检查」模式')}
${line(400, 96, 400, 118)}${cap(400, 118)}
${rect(175, 118, 450, 38, '#bbdefb', '#1565c0', '捕获当前页面 DOM 结构')}
${line(400, 156, 400, 178)}${cap(400, 178)}
${rect(175, 178, 450, 50, '#c8e6c9', '#2e7d32', '解析为 Flat DOM Tree', '每个可交互元素分配唯一 index + 坐标')}
${line(400, 228, 400, 250)}${cap(400, 250)}
${rect(175, 250, 450, 50, '#ffe0b2', '#e65100', '生成 SimulatorMask 遮罩层', '覆盖页面,拦截用户直接操作,保护操作环境')}
${line(400, 300, 400, 322)}${cap(400, 322)}
${rect(175, 322, 450, 50, '#e1bee7', '#7b1fa2', '元素高亮 + 编号标注', '鼠标悬停显示元素信息(index, tag, attributes)')}
${line(400, 372, 400, 394)}${cap(400, 394)}
${rect(150, 394, 500, 54, '#f8bbd0', '#c62828', '检查 UI 元素', '点击元素查看详细属性 | 定位 DOM 位置')}
${line(400, 448, 400, 470)}${cap(400, 470)}
${rect(150, 470, 500, 54, '#b2dfdb', '#00695c', '可用操作', '验证元素可访问性 | 检查表单字段 | 查看样式布局')}
${line(400, 524, 400, 546)}${cap(400, 546)}
${decision(400, 564, '完成检查?')}
<text x="520" y="550" font-family="Arial" font-size="12" fill="#2e7d32" font-weight="bold">是 -></text>
<line x1="475" y1="564" x2="620" y2="564" stroke="#43a047" stroke-width="2"/>
<polygon points="618,558 626,564 618,570" fill="#43a047"/>
<rect x="620" y="544" width="150" height="38" rx="6" fill="#c8e6c9" stroke="#2e7d32" stroke-width="1.5"/>
<text x="695" y="568" font-family="Arial" font-size="12" fill="#1b5e20" text-anchor="middle" font-weight="bold">移除遮罩层</text>
<text x="400" y="602" font-family="Arial" font-size="12" fill="#555" font-weight="bold">否</text>
${line(400, 582, 400, 620)}${cap(400, 620)}
${doneBtn(275, 620, 250, 38, '完成: 恢复正常浏览')}
${sideBox(20, 118, 110, 170, '检查内容:', ['DOM 结构', '元素属性', '表单字段', '样式布局', '可访问性', '交互元素'])}
</svg>`

// ===== F06: Test Case =====
svgs['f06-test.svg'] = `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="950" viewBox="0 0 800 950">
<rect width="800" height="950" ${BG}/>
<text x="400" y="36" ${H1} text-anchor="middle">功能6: 测试用例执行 - 操作流程</text>
${startBtn(275, 58, 250, 38, '开始: 选择「测试用例」')}
${line(400, 96, 400, 118)}${cap(400, 118)}
${rect(175, 118, 450, 50, '#bbdefb', '#1565c0', '加载测试用例', '从列表选择或用自然语言描述测试步骤')}
${line(400, 168, 400, 190)}${cap(400, 190)}
${rect(175, 190, 450, 50, '#c8e6c9', '#2e7d32', 'Agent 解析测试步骤', '将自然语言测试描述转化为可执行操作序列')}
${line(400, 240, 400, 262)}${cap(400, 262)}
${rect(150, 262, 500, 54, '#ffe0b2', '#e65100', '自动执行测试', '逐步操作 -> 观察结果 -> 断言验证 -> 记录状态')}
${line(400, 316, 400, 338)}${cap(400, 338)}
${rect(150, 338, 500, 54, '#e1bee7', '#7b1fa2', '实时显示执行进度', '当前步骤高亮 | Pass/Fail 状态 | 截图记录')}
${line(400, 392, 400, 414)}${cap(400, 414)}
${decision(400, 432, '断言通过?')}
<text x="520" y="418" font-family="Arial" font-size="12" fill="#2e7d32" font-weight="bold">是 -></text>
<line x1="475" y1="432" x2="620" y2="432" stroke="#43a047" stroke-width="2"/>
<polygon points="618,426 626,432 618,438" fill="#43a047"/>
<rect x="620" y="412" width="150" height="38" rx="6" fill="#c8e6c9" stroke="#2e7d32" stroke-width="1.5"/>
<text x="695" y="436" font-family="Arial" font-size="12" fill="#1b5e20" text-anchor="middle" font-weight="bold">标记 PASS</text>
<text x="400" y="470" font-family="Arial" font-size="12" fill="#c62828" font-weight="bold">否</text>
${line(400, 450, 400, 485)}${cap(400, 485)}
${rect(250, 485, 300, 38, '#f8bbd0', '#c62828', '标记 FAIL + 记录失败原因')}
${line(400, 523, 400, 545)}${cap(400, 545)}
${decision(400, 563, '还有步骤?')}
<text x="250" y="548" font-family="Arial" font-size="12" fill="#ef6c00" font-weight="bold">是</text>
<path d="M 325,563 L 180,563 L 180,280 L 270,280" stroke="#ef6c00" stroke-width="2" stroke-dasharray="6,3"/>
<polygon points="268,274 272,282 276,278" fill="#ef6c00"/>
<text x="520" y="548" font-family="Arial" font-size="12" fill="#2e7d32" font-weight="bold">否 -></text>
<line x1="475" y1="563" x2="620" y2="563" stroke="#43a047" stroke-width="2"/>
<polygon points="618,557 626,563 618,569" fill="#43a047"/>
<rect x="620" y="543" width="150" height="38" rx="6" fill="#b2dfdb" stroke="#00695c" stroke-width="1.5"/>
<text x="695" y="567" font-family="Arial" font-size="12" fill="#004d40" text-anchor="middle" font-weight="bold">生成测试报告</text>
<line x1="695" y1="581" x2="695" y2="770" stroke="#555" stroke-width="2"/>
<line x1="695" y1="770" x2="400" y2="770" stroke="#555" stroke-width="2"/>
${cap(400, 770)}
${doneBtn(275, 770, 250, 38, '完成: 输出测试报告')}
${sideBox(20, 118, 110, 200, '测试支持:', ['自然语言', '自动断言', '截图记录', '步骤回放', '失败定位', '报告导出', '批量执行', '重试机制'])}
</svg>`

// ===== F07: Knowledge Base =====
svgs['f07-knowledge-base.svg'] = `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="850" viewBox="0 0 800 850">
<rect width="800" height="850" ${BG}/>
<text x="400" y="36" ${H1} text-anchor="middle">功能7: 网页知识库 - 操作流程</text>
${startBtn(275, 58, 250, 38, '开始: 进入「知识库」')}
${line(400, 96, 400, 118)}${cap(400, 118)}
${rect(175, 118, 450, 38, '#bbdefb', '#1565c0', '输入目标网站 URL')}
${line(400, 156, 400, 178)}${cap(400, 178)}
${rect(150, 178, 500, 50, '#c8e6c9', '#2e7d32', 'Agent 自动爬取页面内容', '遍历页面 -> 提取文本/图片/链接 -> 结构化数据')}
${line(400, 228, 400, 250)}${cap(400, 250)}
${rect(150, 250, 500, 54, '#ffe0b2', '#e65100', '知识库整理', '分类标签 | 关键词提取 | 内容摘要 | 关联关系')}
${line(400, 304, 400, 326)}${cap(400, 326)}
${rect(200, 326, 400, 38, '#e1bee7', '#7b1fa2', '存储到本地数据库')}
${line(400, 364, 400, 386)}${cap(400, 386)}
${rect(175, 386, 450, 50, '#f8bbd0', '#c62828', '搜索知识库', '输入关键词 -> 快速检索匹配内容 -> 显示结果')}
${line(400, 436, 400, 458)}${cap(400, 458)}
${rect(175, 458, 450, 50, '#b2dfdb', '#00695c', '浏览知识分类', '按标签/类别浏览 | 查看完整内容 | 溯源链接')}
${line(400, 508, 400, 530)}${cap(400, 530)}
${rect(175, 530, 450, 50, '#c5cae9', '#283593', '在任务中使用知识库', 'Agent 自动引用知识辅助决策')}
${line(400, 580, 400, 602)}${cap(400, 602)}
${decision(400, 620, '更新知识?')}
<text x="520" y="606" font-family="Arial" font-size="12" fill="#2e7d32" font-weight="bold">是 -></text>
<line x1="475" y1="620" x2="620" y2="620" stroke="#43a047" stroke-width="2"/>
<polygon points="618,614 626,620 618,626" fill="#43a047"/>
<rect x="620" y="600" width="150" height="38" rx="6" fill="#c8e6c9" stroke="#2e7d32" stroke-width="1.5"/>
<text x="695" y="624" font-family="Arial" font-size="12" fill="#1b5e20" text-anchor="middle" font-weight="bold">重新爬取更新</text>
<text x="400" y="658" font-family="Arial" font-size="12" fill="#555" font-weight="bold">否</text>
${line(400, 638, 400, 670)}${cap(400, 670)}
${doneBtn(275, 670, 250, 38, '完成: 知识库就绪')}
${sideBox(20, 118, 110, 200, '知识库功能:', ['自动爬取', '内容提取', '分类标签', '关键词搜索', '内容摘要', '关联溯源', '任务引用', '增量更新'])}
</svg>`

// ===== F08: Deep Search =====
svgs['f08-deep-search.svg'] = `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000">
<rect width="800" height="1000" ${BG}/>
<text x="400" y="36" ${H1} text-anchor="middle">功能8: 深度搜索(DeepSearch) - 操作流程</text>
${startBtn(275, 58, 250, 38, '开始: 点击「深度搜索」')}
${line(400, 96, 400, 118)}${cap(400, 118)}
${rect(175, 118, 450, 50, '#bbdefb', '#1565c0', '输入搜索主题/关键词', '例如:"收集某电商平台所有手机产品价格"')}
${line(400, 168, 400, 190)}${cap(400, 190)}
${rect(200, 190, 400, 38, '#c8e6c9', '#2e7d32', '设置起始 URL')}
${line(400, 228, 400, 250)}${cap(400, 250)}
${rect(175, 250, 450, 50, '#ffe0b2', '#e65100', '配置搜索参数', '最大深度 | 最大页面数 | 提取规则 | 过滤条件')}
${line(400, 300, 400, 322)}${cap(400, 322)}
<rect x="310" y="322" width="180" height="34" rx="6" fill="#ef6c00"/>
<text x="400" y="344" font-family="Arial" font-size="13" font-weight="bold" fill="white" text-anchor="middle">DFS 遍历开始</text>
${line(400, 356, 400, 378)}${cap(400, 378)}
${rect(200, 378, 400, 38, '#e1bee7', '#7b1fa2', '访问当前页面')}
${line(400, 416, 400, 438)}${cap(400, 438)}
${rect(200, 438, 400, 50, '#f8bbd0', '#c62828', '提取目标数据', '按规则提取文本/链接/图片/表格')}
${line(400, 488, 400, 510)}${cap(400, 510)}
${rect(200, 510, 400, 38, '#b2dfdb', '#00695c', '发现新链接 -> 加入队列')}
${line(400, 548, 400, 570)}${cap(400, 570)}
${decision(400, 588, '还有页面?')}
<text x="520" y="574" font-family="Arial" font-size="12" fill="#ef6c00" font-weight="bold">是 -></text>
<path d="M 475,588 L 600,588 L 600,395 L 490,395" stroke="#ef6c00" stroke-width="2" stroke-dasharray="6,3"/>
<polygon points="488,389 490,397 496,393" fill="#ef6c00"/>
<text x="605" y="490" font-family="Arial" font-size="10" fill="#ef6c00" text-anchor="middle">循环继续</text>
<text x="400" y="626" font-family="Arial" font-size="12" fill="#2e7d32" font-weight="bold">否</text>
${line(400, 606, 400, 640)}${cap(400, 640)}
${rect(175, 640, 450, 50, '#c8e6c9', '#2e7d32', '汇总所有采集数据', '去重 + 整理格式 + 生成摘要')}
${line(400, 690, 400, 712)}${cap(400, 712)}
${rect(250, 712, 300, 38, '#c5cae9', '#283593', '导出为 Excel / ZIP')}
${line(400, 750, 400, 772)}${cap(400, 772)}
${doneBtn(275, 772, 250, 38, '完成: 搜索结果已导出')}
${sideBox(20, 378, 110, 180, 'DFS 特性:', ['深度优先', '自动去重', '同域限制', '深度控制', '速率限制', '断点续传', '进度显示', '错误重试'])}
</svg>`

// ===== F09: Data Reporting =====
svgs['f09-data-reporting.svg'] = `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="900" viewBox="0 0 800 900">
<rect width="800" height="900" ${BG}/>
<text x="400" y="36" ${H1} text-anchor="middle">功能9: 数据上报 - 操作流程</text>
${startBtn(275, 58, 250, 38, '开始: 选择「数据上报」')}
${line(400, 96, 400, 118)}${cap(400, 118)}
${rect(175, 118, 450, 50, '#bbdefb', '#1565c0', '选择要上报的数据', '从采集结果/任务历史/知识库中选择')}
${line(400, 168, 400, 190)}${cap(400, 190)}
${rect(175, 190, 450, 50, '#c8e6c9', '#2e7d32', '配置上报格式', 'JSON / CSV / XML / 自定义模板')}
${line(400, 240, 400, 262)}${cap(400, 262)}
${rect(175, 262, 450, 50, '#ffe0b2', '#e65100', '设置上报目标', 'API 端点 URL | 认证 Token | 请求头')}
${line(400, 312, 400, 334)}${cap(400, 334)}
${rect(175, 334, 450, 50, '#e1bee7', '#7b1fa2', '预览上报数据', '检查数据格式 | 字段映射 | 数据验证')}
${line(400, 384, 400, 406)}${cap(400, 406)}
${decision(400, 424, '验证通过?')}
<text x="260" y="410" font-family="Arial" font-size="12" fill="#c62828" font-weight="bold">是</text>
<text x="510" y="410" font-family="Arial" font-size="12" fill="#c62828" font-weight="bold">否 -></text>
<line x1="475" y1="424" x2="620" y2="424" stroke="#43a047" stroke-width="2"/>
<polygon points="618,418 626,424 618,430" fill="#43a047"/>
<rect x="620" y="404" width="150" height="38" rx="6" fill="#c8e6c9" stroke="#2e7d32" stroke-width="1.5"/>
<text x="695" y="428" font-family="Arial" font-size="12" fill="#1b5e20" text-anchor="middle" font-weight="bold">发送 HTTP 请求</text>
${line(400, 442, 400, 477)}${cap(400, 477)}
${rect(175, 477, 450, 50, '#f8bbd0', '#c62828', '接收响应', '状态码 | 响应体 | 错误处理')}
${line(400, 527, 400, 549)}${cap(400, 549)}
${rect(175, 549, 450, 50, '#b2dfdb', '#00695c', '显示上报结果', '成功/失败状态 | 响应详情 | 重试选项')}
${line(400, 599, 400, 621)}${cap(400, 621)}
${rect(250, 621, 300, 38, '#c5cae9', '#283593', '记录上报日志')}
${line(400, 659, 400, 681)}${cap(400, 681)}
${doneBtn(275, 681, 250, 38, '完成: 数据已上报')}
${sideBox(20, 118, 110, 200, '上报支持:', ['JSON 格式', 'CSV 导出', 'XML 模板', '自定义 API', '认证配置', '批量上报', '失败重试', '日志记录'])}
</svg>`

// ===== F10: External API =====
svgs['f10-external-api.svg'] = `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="900" viewBox="0 0 800 900">
<rect width="800" height="900" ${BG}/>
<text x="400" y="36" ${H1} text-anchor="middle">功能10: 外部 API 调用 - 操作流程</text>
${startBtn(275, 58, 250, 38, '开始: 配置外部 API')}
${line(400, 96, 400, 118)}${cap(400, 118)}
${rect(175, 118, 450, 50, '#bbdefb', '#1565c0', '添加外部 API 配置', 'API 名称 | URL | 请求方法 | 认证方式')}
${line(400, 168, 400, 190)}${cap(400, 190)}
${rect(175, 190, 450, 50, '#c8e6c9', '#2e7d32', '配置认证信息', 'API Key / Bearer Token / Basic Auth / OAuth')}
${line(400, 240, 400, 262)}${cap(400, 262)}
${rect(250, 262, 300, 38, '#ffe0b2', '#e65100', '测试 API 连通性')}
${line(400, 300, 400, 322)}${cap(400, 322)}
${decision(400, 340, '连接成功?')}
<text x="520" y="326" font-family="Arial" font-size="12" fill="#2e7d32" font-weight="bold">是 -></text>
<line x1="475" y1="340" x2="620" y2="340" stroke="#43a047" stroke-width="2"/>
<polygon points="618,334 626,340 618,346" fill="#43a047"/>
<rect x="620" y="320" width="150" height="38" rx="6" fill="#c8e6c9" stroke="#2e7d32" stroke-width="1.5"/>
<text x="695" y="344" font-family="Arial" font-size="12" fill="#1b5e20" text-anchor="middle" font-weight="bold">保存 API 配置</text>
<text x="260" y="326" font-family="Arial" font-size="12" fill="#c62828" font-weight="bold">否</text>
<line x1="325" y1="340" x2="180" y2="340" stroke="#c62828" stroke-width="2"/>
<polygon points="178,334 172,340 178,346" fill="#c62828"/>
<rect x="20" y="320" width="160" height="38" rx="6" fill="#f8bbd0" stroke="#c62828" stroke-width="1.5"/>
<text x="100" y="344" font-family="Arial" font-size="12" fill="#b71c1c" text-anchor="middle" font-weight="bold">检查配置重试</text>
<text x="400" y="378" font-family="Arial" font-size="12" fill="#555" font-weight="bold">继续</text>
${line(400, 358, 400, 395)}${cap(400, 395)}
${rect(175, 395, 450, 50, '#e1bee7', '#7b1fa2', '在任务中使用 API', 'Agent 自动调用 API 获取/发送数据')}
${line(400, 445, 400, 467)}${cap(400, 467)}
${rect(175, 467, 450, 50, '#f8bbd0', '#c62828', '执行 API 调用', '请求发送 -> 等待响应 -> 解析结果')}
${line(400, 517, 400, 539)}${cap(400, 539)}
${rect(175, 539, 450, 50, '#b2dfdb', '#00695c', '处理响应数据', '数据提取 / 格式转换 / 与页面数据合并')}
${line(400, 589, 400, 611)}${cap(400, 611)}
${rect(250, 611, 300, 38, '#c5cae9', '#283593', '记录调用日志')}
${line(400, 649, 400, 671)}${cap(400, 671)}
${doneBtn(275, 671, 250, 38, '完成: API 集成就绪')}
${sideBox(20, 118, 110, 220, 'API 支持:', ['REST API', 'GraphQL', 'Webhook', 'Bearer Token', 'API Key', 'Basic Auth', '请求超时', '错误重试', '限流控制', '调用日志'])}
</svg>`

// Write all SVGs
for (const [name, content] of Object.entries(svgs)) {
	fs.writeFileSync(path.join(d, name), content)
	console.log('Written: ' + name)
}
console.log('\nAll ' + Object.keys(svgs).length + ' SVGs generated.')
