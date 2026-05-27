const fs = require('fs')
const path = require('path')

const outDir = path.join(__dirname, 'docs', 'usage-images')

// ── SVG generator helper ──
function write(name, content) {
	fs.writeFileSync(path.join(outDir, name), content)
}

// ── Common style notes ──
// NO feDropShadow filter (causes black rendering in sharp)
// Clean flat design with gradients and borders

// ─── F01: AI Task Execution ───
write(
	'f01-task-execution.svg',
	`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1100" viewBox="0 0 800 1100">
  <rect width="800" height="1100" rx="8" fill="#f0f4ff"/>
  <rect x="10" y="10" width="780" height="1080" rx="8" fill="none" stroke="#d0d8e8" stroke-width="1"/>
  <text x="400" y="42" font-family="Arial" font-size="22" font-weight="bold" fill="#1a237e" text-anchor="middle">功能1: AI 任务执行 - 操作流程</text>
  <rect x="275" y="65" width="250" height="40" rx="20" fill="#1e88e5"/>
  <text x="400" y="92" font-family="Arial" font-size="14" font-weight="bold" fill="white" text-anchor="middle">开始: 打开 AutoMeta 侧边栏</text>
  <line x1="400" y1="105" x2="400" y2="130" stroke="#666" stroke-width="2" marker-end="url(#ar)"/>
  <defs><marker id="ar" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="#666"/></marker></defs>
  <rect x="175" y="130" width="450" height="48" rx="6" fill="#e3f2fd" stroke="#1e88e5" stroke-width="2"/>
  <text x="400" y="150" font-family="Arial" font-size="13" fill="#1565c0" text-anchor="middle" font-weight="bold">输入任务描述(自然语言)</text>
  <text x="400" y="168" font-family="Arial" font-size="11" fill="#555" text-anchor="middle">例如:"帮我填写表单:姓名张三,邮箱zhang@test.com"</text>
  <line x1="400" y1="178" x2="400" y2="203" stroke="#666" stroke-width="2" marker-end="url(#ar)"/>
  <rect x="250" y="203" width="300" height="40" rx="6" fill="#e8f5e9" stroke="#43a047" stroke-width="2"/>
  <text x="400" y="229" font-family="Arial" font-size="13" fill="#2e7d32" text-anchor="middle" font-weight="bold">按 Enter 或点击发送按钮</text>
  <line x1="400" y1="243" x2="400" y2="268" stroke="#666" stroke-width="2" marker-end="url(#ar)"/>
  <rect x="175" y="268" width="450" height="40" rx="6" fill="#fff3e0" stroke="#fb8c00" stroke-width="2"/>
  <text x="400" y="294" font-family="Arial" font-size="13" fill="#e65100" text-anchor="middle" font-weight="bold">Agent 创建(MultiAgent + Controller)</text>
  <line x1="400" y1="308" x2="400" y2="333" stroke="#666" stroke-width="2" marker-end="url(#ar)"/>
  <rect x="310" y="333" width="180" height="36" rx="6" fill="#ef6c00"/>
  <text x="400" y="357" font-family="Arial" font-size="13" font-weight="bold" fill="white" text-anchor="middle">ReAct 循环开始</text>
  <line x1="400" y1="369" x2="400" y2="394" stroke="#666" stroke-width="2" marker-end="url(#ar)"/>
  <rect x="175" y="394" width="450" height="50" rx="6" fill="#f3e5f5" stroke="#8e24aa" stroke-width="2"/>
  <text x="400" y="416" font-family="Arial" font-size="13" fill="#7b1fa2" text-anchor="middle" font-weight="bold">OBSERVE: 捕获浏览器状态</text>
  <text x="400" y="434" font-family="Arial" font-size="11" fill="#555" text-anchor="middle">DOM -> FlatDomTree -> 获取页面 URL/尺寸/滚动</text>
  <line x1="400" y1="444" x2="400" y2="469" stroke="#666" stroke-width="2" marker-end="url(#ar)"/>
  <rect x="175" y="469" width="450" height="50" rx="6" fill="#e8eaf6" stroke="#3949ab" stroke-width="2"/>
  <text x="400" y="491" font-family="Arial" font-size="13" fill="#283593" text-anchor="middle" font-weight="bold">THINK: 调用 LLM 推理</text>
  <text x="400" y="509" font-family="Arial" font-size="11" fill="#555" text-anchor="middle">Reflection -> 分析上一步 -> 确定下一步目标 -> 选择工具</text>
  <line x1="400" y1="519" x2="400" y2="544" stroke="#666" stroke-width="2" marker-end="url(#ar)"/>
  <rect x="175" y="544" width="450" height="50" rx="6" fill="#fce4ec" stroke="#c62828" stroke-width="2"/>
  <text x="400" y="566" font-family="Arial" font-size="13" fill="#c62828" text-anchor="middle" font-weight="bold">ACT: 执行工具操作</text>
  <text x="400" y="584" font-family="Arial" font-size="11" fill="#555" text-anchor="middle">点击 / 输入 / 滚动 / 下拉选择 / JS 执行 / 等待</text>
  <line x1="400" y1="594" x2="400" y2="619" stroke="#666" stroke-width="2" marker-end="url(#ar)"/>
  <rect x="175" y="619" width="450" height="40" rx="6" fill="#e0f2f1" stroke="#00897b" stroke-width="2"/>
  <text x="400" y="645" font-family="Arial" font-size="13" fill="#00695c" text-anchor="middle" font-weight="bold">侧边栏实时显示(思考 -> 执行 -> 结果)</text>
  <line x1="400" y1="659" x2="400" y2="684" stroke="#666" stroke-width="2" marker-end="url(#ar)"/>
  <polygon points="325,684 475,720 325,756 250,720" fill="#fff9c4" stroke="#f9a825" stroke-width="2"/>
  <text x="400" y="715" font-family="Arial" font-size="12" fill="#f57f17" text-anchor="middle" font-weight="bold">是否完成?</text>
  <text x="520" y="700" font-family="Arial" font-size="12" fill="#ef6c00" font-weight="bold">否 -></text>
  <path d="M 475,720 L 610,720 L 610,350 L 490,350" stroke="#ef6c00" stroke-width="2" stroke-dasharray="6,3" marker-end="url(#ar)"/>
  <text x="615" y="540" font-family="Arial" font-size="10" fill="#ef6c00" text-anchor="middle">循环继续</text>
  <text x="400" y="776" font-family="Arial" font-size="12" fill="#2e7d32" font-weight="bold">是</text>
  <line x1="400" y1="756" x2="400" y2="790" stroke="#666" stroke-width="2" marker-end="url(#ar)"/>
  <rect x="175" y="790" width="450" height="40" rx="6" fill="#e8f5e9" stroke="#43a047" stroke-width="2"/>
  <text x="400" y="816" font-family="Arial" font-size="13" fill="#2e7d32" text-anchor="middle" font-weight="bold">显示结果卡片(成功/失败 + 最终回答)</text>
  <line x1="400" y1="830" x2="400" y2="855" stroke="#666" stroke-width="2" marker-end="url(#ar)"/>
  <rect x="175" y="855" width="450" height="40" rx="6" fill="#f3e5f5" stroke="#8e24aa" stroke-width="2"/>
  <text x="400" y="881" font-family="Arial" font-size="13" fill="#7b1fa2" text-anchor="middle" font-weight="bold">会话自动保存到 IndexedDB</text>
  <line x1="400" y1="895" x2="400" y2="920" stroke="#666" stroke-width="2" marker-end="url(#ar)"/>
  <rect x="275" y="920" width="250" height="40" rx="20" fill="#43a047"/>
  <text x="400" y="946" font-family="Arial" font-size="14" font-weight="bold" fill="white" text-anchor="middle">结束: 可输入新任务</text>
  <rect x="20" y="394" width="135" height="260" rx="6" fill="white" stroke="#d0d8e8" stroke-width="1"/>
  <text x="30" y="414" font-family="Arial" font-size="11" font-weight="bold" fill="#555">可用工具:</text>
  <text x="30" y="434" font-family="Arial" font-size="10" fill="#333">  点击元素</text>
  <text x="30" y="452" font-family="Arial" font-size="10" fill="#333">  输入文本</text>
  <text x="30" y="470" font-family="Arial" font-size="10" fill="#333">  下拉选择</text>
  <text x="30" y="488" font-family="Arial" font-size="10" fill="#333">  滚动页面</text>
  <text x="30" y="506" font-family="Arial" font-size="10" fill="#333">  执行 JS</text>
  <text x="30" y="524" font-family="Arial" font-size="10" fill="#333">  等待</text>
  <text x="30" y="542" font-family="Arial" font-size="10" fill="#333">  询问用户</text>
  <text x="30" y="560" font-family="Arial" font-size="10" fill="#333">  完成任务</text>
  <text x="30" y="578" font-family="Arial" font-size="10" fill="#333">  自定义工具</text>
  <rect x="20" y="684" width="135" height="60" rx="6" fill="#fce4ec" stroke="#c62828" stroke-width="1"/>
  <text x="30" y="704" font-family="Arial" font-size="11" font-weight="bold" fill="#c62828">随时可停止</text>
  <text x="30" y="722" font-family="Arial" font-size="10" fill="#555">点击红色按钮</text>
  <text x="30" y="736" font-family="Arial" font-size="10" fill="#555">即可中止任务</text>
</svg>`
)

console.log('f01 done')
