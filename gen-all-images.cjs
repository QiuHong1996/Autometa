const fs = require('fs')
const path = require('path')
const sharp = require('sharp')

const outDir = path.join(__dirname, 'docs', 'usage-images')

// ── SVG generator ──
const svg1 = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1100" viewBox="0 0 800 1100">
<rect width="800" height="1100" rx="8" fill="#eef2f7"/>
<text x="400" y="42" font-family="Arial" font-size="22" font-weight="bold" fill="#1a237e" text-anchor="middle">功能1: AI 任务执行 - 操作流程</text>
<rect x="275" y="68" width="250" height="40" rx="20" fill="#1565c0"/>
<text x="400" y="94" font-family="Arial" font-size="14" font-weight="bold" fill="white" text-anchor="middle">开始: 打开 AutoMeta 侧边栏</text>
<line x1="400" y1="108" x2="400" y2="130" stroke="#555" stroke-width="2"/>
<polygon points="394,128 400,136 406,128" fill="#555"/>
<rect x="175" y="130" width="450" height="48" rx="6" fill="#bbdefb" stroke="#1565c0" stroke-width="1.5"/>
<text x="400" y="150" font-family="Arial" font-size="13" fill="#0d47a1" text-anchor="middle" font-weight="bold">输入任务描述(自然语言)</text>
<text x="400" y="168" font-family="Arial" font-size="11" fill="#555" text-anchor="middle">例如: &quot;帮我填写表单:姓名张三,邮箱zhang@test.com&quot;</text>
<line x1="400" y1="178" x2="400" y2="200" stroke="#555" stroke-width="2"/>
<polygon points="394,198 400,206 406,198" fill="#555"/>
<rect x="250" y="200" width="300" height="40" rx="6" fill="#c8e6c9" stroke="#2e7d32" stroke-width="1.5"/>
<text x="400" y="226" font-family="Arial" font-size="13" fill="#1b5e20" text-anchor="middle" font-weight="bold">按 Enter 或点击发送按钮</text>
<line x1="400" y1="240" x2="400" y2="262" stroke="#555" stroke-width="2"/>
<polygon points="394,260 400,268 406,260" fill="#555"/>
<rect x="175" y="262" width="450" height="40" rx="6" fill="#ffe0b2" stroke="#e65100" stroke-width="1.5"/>
<text x="400" y="288" font-family="Arial" font-size="13" fill="#bf360c" text-anchor="middle" font-weight="bold">Agent 创建(MultiAgent + Controller)</text>
<line x1="400" y1="302" x2="400" y2="324" stroke="#555" stroke-width="2"/>
<polygon points="394,322 400,330 406,322" fill="#555"/>
<rect x="310" y="324" width="180" height="36" rx="6" fill="#ef6c00"/>
<text x="400" y="348" font-family="Arial" font-size="13" font-weight="bold" fill="white" text-anchor="middle">ReAct 循环开始</text>
<line x1="400" y1="360" x2="400" y2="382" stroke="#555" stroke-width="2"/>
<polygon points="394,380 400,388 406,380" fill="#555"/>
<rect x="175" y="382" width="450" height="50" rx="6" fill="#e1bee7" stroke="#7b1fa2" stroke-width="1.5"/>
<text x="400" y="404" font-family="Arial" font-size="13" fill="#4a148c" text-anchor="middle" font-weight="bold">OBSERVE: 捕获浏览器状态</text>
<text x="400" y="422" font-family="Arial" font-size="11" fill="#555" text-anchor="middle">DOM -&gt; FlatDomTree -&gt; 获取页面 URL/尺寸/滚动</text>
<line x1="400" y1="432" x2="400" y2="454" stroke="#555" stroke-width="2"/>
<polygon points="394,452 400,460 406,452" fill="#555"/>
<rect x="175" y="454" width="450" height="50" rx="6" fill="#c5cae9" stroke="#283593" stroke-width="1.5"/>
<text x="400" y="476" font-family="Arial" font-size="13" fill="#1a237e" text-anchor="middle" font-weight="bold">THINK: 调用 LLM 推理</text>
<text x="400" y="494" font-family="Arial" font-size="11" fill="#555" text-anchor="middle">Reflection -&gt; 分析上一步 -&gt; 确定下一步目标 -&gt; 选择工具</text>
<line x1="400" y1="504" x2="400" y2="526" stroke="#555" stroke-width="2"/>
<polygon points="394,524 400,532 406,524" fill="#555"/>
<rect x="175" y="526" width="450" height="50" rx="6" fill="#f8bbd0" stroke="#c62828" stroke-width="1.5"/>
<text x="400" y="548" font-family="Arial" font-size="13" fill="#b71c1c" text-anchor="middle" font-weight="bold">ACT: 执行工具操作</text>
<text x="400" y="566" font-family="Arial" font-size="11" fill="#555" text-anchor="middle">点击 / 输入 / 滚动 / 下拉选择 / JS 执行 / 等待</text>
<line x1="400" y1="576" x2="400" y2="598" stroke="#555" stroke-width="2"/>
<polygon points="394,596 400,604 406,596" fill="#555"/>
<rect x="175" y="598" width="450" height="40" rx="6" fill="#b2dfdb" stroke="#00695c" stroke-width="1.5"/>
<text x="400" y="624" font-family="Arial" font-size="13" fill="#004d40" text-anchor="middle" font-weight="bold">侧边栏实时显示(思考 -&gt; 执行 -&gt; 结果)</text>
<line x1="400" y1="638" x2="400" y2="660" stroke="#555" stroke-width="2"/>
<polygon points="394,658 400,666 406,658" fill="#555"/>
<polygon points="325,660 475,698 325,736 250,698" fill="#fff9c4" stroke="#f9a825" stroke-width="2"/>
<text x="400" y="693" font-family="Arial" font-size="12" fill="#f57f17" text-anchor="middle" font-weight="bold">是否完成?</text>
<text x="520" y="680" font-family="Arial" font-size="12" fill="#ef6c00" font-weight="bold">否 -&gt;</text>
<path d="M 475,698 L 600,698 L 600,340 L 490,340" stroke="#ef6c00" stroke-width="2" stroke-dasharray="6,3"/>
<polygon points="488,334 490,342 496,338" fill="#ef6c00"/>
<text x="605" y="520" font-family="Arial" font-size="10" fill="#ef6c00" text-anchor="middle">循环继续</text>
<text x="400" y="756" font-family="Arial" font-size="12" fill="#2e7d32" font-weight="bold">是</text>
<line x1="400" y1="736" x2="400" y2="770" stroke="#555" stroke-width="2"/>
<polygon points="394,768 400,776 406,768" fill="#555"/>
<rect x="175" y="770" width="450" height="40" rx="6" fill="#c8e6c9" stroke="#2e7d32" stroke-width="1.5"/>
<text x="400" y="796" font-family="Arial" font-size="13" fill="#1b5e20" text-anchor="middle" font-weight="bold">显示结果卡片(成功/失败 + 最终回答)</text>
<line x1="400" y1="810" x2="400" y2="832" stroke="#555" stroke-width="2"/>
<polygon points="394,830 400,838 406,830" fill="#555"/>
<rect x="175" y="832" width="450" height="40" rx="6" fill="#e1bee7" stroke="#7b1fa2" stroke-width="1.5"/>
<text x="400" y="858" font-family="Arial" font-size="13" fill="#4a148c" text-anchor="middle" font-weight="bold">会话自动保存到 IndexedDB</text>
<line x1="400" y1="872" x2="400" y2="894" stroke="#555" stroke-width="2"/>
<polygon points="394,892 400,900 406,892" fill="#555"/>
<rect x="275" y="894" width="250" height="40" rx="20" fill="#43a047"/>
<text x="400" y="920" font-family="Arial" font-size="14" font-weight="bold" fill="white" text-anchor="middle">结束: 可输入新任务</text>
<rect x="20" y="382" width="130" height="250" rx="6" fill="white" stroke="#ccc" stroke-width="1"/>
<text x="28" y="402" font-family="Arial" font-size="11" font-weight="bold" fill="#555">可用工具:</text>
<text x="28" y="422" font-family="Arial" font-size="10" fill="#333">  点击元素</text>
<text x="28" y="440" font-family="Arial" font-size="10" fill="#333">  输入文本</text>
<text x="28" y="458" font-family="Arial" font-size="10" fill="#333">  下拉选择</text>
<text x="28" y="476" font-family="Arial" font-size="10" fill="#333">  滚动页面</text>
<text x="28" y="494" font-family="Arial" font-size="10" fill="#333">  执行 JS</text>
<text x="28" y="512" font-family="Arial" font-size="10" fill="#333">  等待</text>
<text x="28" y="530" font-family="Arial" font-size="10" fill="#333">  询问用户</text>
<text x="28" y="548" font-family="Arial" font-size="10" fill="#333">  完成任务</text>
<text x="28" y="566" font-family="Arial" font-size="10" fill="#333">  自定义工具</text>
<text x="28" y="594" font-family="Arial" font-size="10" fill="#333">  (见右侧流程)</text>
</svg>`

// F02: Settings
const svg2 = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="900" viewBox="0 0 800 900">
<rect width="800" height="900" rx="8" fill="#eef2f7"/>
<text x="400" y="42" font-family="Arial" font-size="22" font-weight="bold" fill="#1a237e" text-anchor="middle">功能2: 设置与配置 - 操作流程</text>
<rect x="275" y="68" width="250" height="40" rx="20" fill="#1565c0"/>
<text x="400" y="94" font-family="Arial" font-size="14" font-weight="bold" fill="white" text-anchor="middle">开始: 打开 AutoMeta 侧边栏</text>
<line x1="400" y1="108" x2="400" y2="130" stroke="#555" stroke-width="2"/>
<polygon points="394,128 400,136 406,128" fill="#555"/>
<rect x="250" y="130" width="300" height="40" rx="6" fill="#bbdefb" stroke="#1565c0" stroke-width="1.5"/>
<text x="400" y="156" font-family="Arial" font-size="13" fill="#0d47a1" text-anchor="middle" font-weight="bold">点击「设置」图标(齿轮)</text>
<line x1="400" y1="170" x2="400" y2="192" stroke="#555" stroke-width="2"/>
<polygon points="394,190 400,198 406,190" fill="#555"/>
<rect x="150" y="192" width="500" height="72" rx="6" fill="#ffe0b2" stroke="#e65100" stroke-width="1.5"/>
<text x="400" y="218" font-family="Arial" font-size="13" fill="#bf360c" text-anchor="middle" font-weight="bold">配置 LLM 参数</text>
<text x="400" y="238" font-family="Arial" font-size="11" fill="#555" text-anchor="middle">API 地址(OpenAI 兼容) | API Key | 模型选择</text>
<text x="400" y="254" font-family="Arial" font-size="11" fill="#555" text-anchor="middle">支持模型: GPT-4o / Claude / Qwen 等</text>
<line x1="400" y1="264" x2="400" y2="286" stroke="#555" stroke-width="2"/>
<polygon points="394,284 400,292 406,284" fill="#555"/>
<rect x="200" y="286" width="400" height="40" rx="6" fill="#c8e6c9" stroke="#2e7d32" stroke-width="1.5"/>
<text x="400" y="312" font-family="Arial" font-size="13" fill="#1b5e20" text-anchor="middle" font-weight="bold">选择语言: 中文 / 英文</text>
<line x1="400" y1="326" x2="400" y2="348" stroke="#555" stroke-width="2"/>
<polygon points="394,346 400,354 406,346" fill="#555"/>
<rect x="150" y="348" width="500" height="58" rx="6" fill="#e1bee7" stroke="#7b1fa2" stroke-width="1.5"/>
<text x="400" y="374" font-family="Arial" font-size="13" fill="#4a148c" text-anchor="middle" font-weight="bold">高级设置(可选)</text>
<text x="400" y="394" font-family="Arial" font-size="11" fill="#555" text-anchor="middle">自定义 fetch(代理/认证) | 超时时间 | 最大步数</text>
<line x1="400" y1="406" x2="400" y2="428" stroke="#555" stroke-width="2"/>
<polygon points="394,426 400,434 406,426" fill="#555"/>
<rect x="250" y="428" width="300" height="40" rx="6" fill="#b2dfdb" stroke="#00695c" stroke-width="1.5"/>
<text x="400" y="454" font-family="Arial" font-size="13" fill="#004d40" text-anchor="middle" font-weight="bold">点击「保存」</text>
<line x1="400" y1="468" x2="400" y2="490" stroke="#555" stroke-width="2"/>
<polygon points="394,488 400,496 406,488" fill="#555"/>
<polygon points="325,490 475,525 325,560 250,525" fill="#fff9c4" stroke="#f9a825" stroke-width="2"/>
<text x="400" y="520" font-family="Arial" font-size="12" fill="#f57f17" text-anchor="middle" font-weight="bold">连接测试?</text>
<text x="510" y="510" font-family="Arial" font-size="12" fill="#2e7d32" font-weight="bold">是 -&gt;</text>
<line x1="475" y1="525" x2="600" y2="525" stroke="#43a047" stroke-width="2"/>
<polygon points="598,519 606,525 598,531" fill="#43a047"/>
<rect x="600" y="505" width="150" height="40" rx="6" fill="#c8e6c9" stroke="#2e7d32" stroke-width="1.5"/>
<text x="675" y="531" font-family="Arial" font-size="12" fill="#1b5e20" text-anchor="middle" font-weight="bold">配置成功</text>
<text x="400" y="580" font-family="Arial" font-size="12" fill="#c62828" font-weight="bold">否</text>
<line x1="400" y1="560" x2="400" y2="595" stroke="#555" stroke-width="2"/>
<polygon points="394,593 400,601 406,593" fill="#555"/>
<rect x="250" y="595" width="300" height="40" rx="6" fill="#f8bbd0" stroke="#c62828" stroke-width="1.5"/>
<text x="400" y="621" font-family="Arial" font-size="12" fill="#b71c1c" text-anchor="middle" font-weight="bold">检查 API 地址和 Key 是否正确</text>
<line x1="675" y1="545" x2="675" y2="730" stroke="#555" stroke-width="2"/>
<line x1="675" y1="730" x2="400" y2="730" stroke="#555" stroke-width="2"/>
<polygon points="398,724 400,732 406,726" fill="#555"/>
<rect x="275" y="730" width="250" height="40" rx="20" fill="#43a047"/>
<text x="400" y="756" font-family="Arial" font-size="14" font-weight="bold" fill="white" text-anchor="middle">完成: 配置保存到本地</text>
<rect x="20" y="192" width="110" height="200" rx="6" fill="white" stroke="#ccc" stroke-width="1"/>
<text x="28" y="212" font-family="Arial" font-size="11" font-weight="bold" fill="#555">配置项:</text>
<text x="28" y="232" font-family="Arial" font-size="10" fill="#333">  API 地址</text>
<text x="28" y="250" font-family="Arial" font-size="10" fill="#333">  API Key</text>
<text x="28" y="268" font-family="Arial" font-size="10" fill="#333">  模型名称</text>
<text x="28" y="286" font-family="Arial" font-size="10" fill="#333">  语言选择</text>
<text x="28" y="304" font-family="Arial" font-size="10" fill="#333">  超时设置</text>
<text x="28" y="322" font-family="Arial" font-size="10" fill="#333">  最大步数</text>
<text x="28" y="340" font-family="Arial" font-size="10" fill="#333">  自定义 fetch</text>
<text x="28" y="358" font-family="Arial" font-size="10" fill="#333">  温度参数</text>
</svg>`

// F03: History
const svg3 = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="850" viewBox="0 0 800 850">
<rect width="800" height="850" rx="8" fill="#eef2f7"/>
<text x="400" y="42" font-family="Arial" font-size="22" font-weight="bold" fill="#1a237e" text-anchor="middle">功能3: 任务历史 - 操作流程</text>
<rect x="275" y="68" width="250" height="40" rx="20" fill="#1565c0"/>
<text x="400" y="94" font-family="Arial" font-size="14" font-weight="bold" fill="white" text-anchor="middle">开始: 点击「历史」标签</text>
<line x1="400" y1="108" x2="400" y2="130" stroke="#555" stroke-width="2"/>
<polygon points="394,128 400,136 406,128" fill="#555"/>
<rect x="175" y="130" width="450" height="40" rx="6" fill="#bbdefb" stroke="#1565c0" stroke-width="1.5"/>
<text x="400" y="156" font-family="Arial" font-size="13" fill="#0d47a1" text-anchor="middle" font-weight="bold">从 IndexedDB 加载历史列表</text>
<line x1="400" y1="170" x2="400" y2="192" stroke="#555" stroke-width="2"/>
<polygon points="394,190 400,198 406,190" fill="#555"/>
<rect x="150" y="192" width="500" height="58" rx="6" fill="#c8e6c9" stroke="#2e7d32" stroke-width="1.5"/>
<text x="400" y="218" font-family="Arial" font-size="13" fill="#1b5e20" text-anchor="middle" font-weight="bold">显示任务列表(按时间倒序)</text>
<text x="400" y="238" font-family="Arial" font-size="11" fill="#555" text-anchor="middle">每条显示: 任务描述 | 状态(成功/失败) | 时间戳 | 步数</text>
<line x1="400" y1="250" x2="400" y2="272" stroke="#555" stroke-width="2"/>
<polygon points="394,270 400,278 406,270" fill="#555"/>
<rect x="200" y="272" width="400" height="40" rx="6" fill="#ffe0b2" stroke="#e65100" stroke-width="1.5"/>
<text x="400" y="298" font-family="Arial" font-size="13" fill="#bf360c" text-anchor="middle" font-weight="bold">搜索/筛选任务(可选)</text>
<line x1="400" y1="312" x2="400" y2="334" stroke="#555" stroke-width="2"/>
<polygon points="394,332 400,340 406,332" fill="#555"/>
<rect x="250" y="334" width="300" height="40" rx="6" fill="#e1bee7" stroke="#7b1fa2" stroke-width="1.5"/>
<text x="400" y="360" font-family="Arial" font-size="13" fill="#4a148c" text-anchor="middle" font-weight="bold">点击某条历史记录</text>
<line x1="400" y1="374" x2="400" y2="396" stroke="#555" stroke-width="2"/>
<polygon points="394,394 400,402 406,394" fill="#555"/>
<rect x="125" y="396" width="550" height="80" rx="6" fill="#f8bbd0" stroke="#c62828" stroke-width="1.5"/>
<text x="400" y="422" font-family="Arial" font-size="13" fill="#b71c1c" text-anchor="middle" font-weight="bold">查看详情</text>
<text x="400" y="442" font-family="Arial" font-size="11" fill="#555" text-anchor="middle">完整执行历史: Reflection + Action + Observation</text>
<text x="400" y="460" font-family="Arial" font-size="11" fill="#555" text-anchor="middle">每一步的输入/输出 | 最终结果 | 页面截图</text>
<line x1="400" y1="476" x2="400" y2="498" stroke="#555" stroke-width="2"/>
<polygon points="394,496 400,504 406,496" fill="#555"/>
<rect x="175" y="498" width="450" height="58" rx="6" fill="#b2dfdb" stroke="#00695c" stroke-width="1.5"/>
<text x="400" y="524" font-family="Arial" font-size="13" fill="#004d40" text-anchor="middle" font-weight="bold">操作选项</text>
<text x="400" y="544" font-family="Arial" font-size="11" fill="#555" text-anchor="middle">重新执行该任务 | 删除记录 | 导出结果</text>
<line x1="400" y1="556" x2="400" y2="578" stroke="#555" stroke-width="2"/>
<polygon points="394,576 400,584 406,576" fill="#555"/>
<polygon points="325,578 475,615 325,652 250,615" fill="#fff9c4" stroke="#f9a825" stroke-width="2"/>
<text x="400" y="610" font-family="Arial" font-size="12" fill="#f57f17" text-anchor="middle" font-weight="bold">删除记录?</text>
<text x="260" y="600" font-family="Arial" font-size="12" fill="#c62828" font-weight="bold">&lt;- 是</text>
<line x1="325" y1="615" x2="180" y2="615" stroke="#c62828" stroke-width="2"/>
<polygon points="178,609 172,615 178,621" fill="#c62828"/>
<rect x="20" y="595" width="160" height="40" rx="6" fill="#f8bbd0" stroke="#c62828" stroke-width="1.5"/>
<text x="100" y="621" font-family="Arial" font-size="12" fill="#b71c1c" text-anchor="middle" font-weight="bold">从 IndexedDB 删除</text>
<text x="510" y="600" font-family="Arial" font-size="12" fill="#2e7d32" font-weight="bold">否 -&gt;</text>
<line x1="475" y1="615" x2="600" y2="615" stroke="#43a047" stroke-width="2"/>
<polygon points="598,609 606,615 598,621" fill="#43a047"/>
<rect x="600" y="595" width="160" height="40" rx="6" fill="#c8e6c9" stroke="#2e7d32" stroke-width="1.5"/>
<text x="680" y="621" font-family="Arial" font-size="12" fill="#1b5e20" text-anchor="middle" font-weight="bold">保持查看状态</text>
<line x1="400" y1="652" x2="400" y2="700" stroke="#555" stroke-width="2"/>
<polygon points="394,698 400,706 406,698" fill="#555"/>
<rect x="275" y="700" width="250" height="40" rx="20" fill="#43a047"/>
<text x="400" y="726" font-family="Arial" font-size="14" font-weight="bold" fill="white" text-anchor="middle">结束: 返回历史列表</text>
<rect x="20" y="130" width="110" height="180" rx="6" fill="white" stroke="#ccc" stroke-width="1"/>
<text x="28" y="150" font-family="Arial" font-size="11" font-weight="bold" fill="#555">存储信息:</text>
<text x="28" y="170" font-family="Arial" font-size="10" fill="#333">  IndexedDB</text>
<text x="28" y="188" font-family="Arial" font-size="10" fill="#333">  本地持久化</text>
<text x="28" y="206" font-family="Arial" font-size="10" fill="#333">  按时间排序</text>
<text x="28" y="224" font-family="Arial" font-size="10" fill="#333">  完整步骤记录</text>
<text x="28" y="242" font-family="Arial" font-size="10" fill="#333">  可搜索筛选</text>
<text x="28" y="260" font-family="Arial" font-size="10" fill="#333">  支持导出</text>
</svg>`

console.log('f01-f03 SVGs generated')
