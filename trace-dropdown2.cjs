const fs = require('fs')
const data = JSON.parse(
	fs.readFileSync('D:/user/01452862/Downloads/debug_snapshots-2026-05-27T03-13-23.json', 'utf-8')
)

for (const tc of data.data) {
	for (const snap of tc.snapshots) {
		if (snap.rawHtml && snap.rawHtml.includes('请选择车辆信息')) {
			const map = snap.flatTree.map

			// Find keys 203-215 to understand the vehicle info select structure
			console.log('=== Keys 200-220 (vehicle info select area) ===')
			for (let i = 200; i <= 220; i++) {
				const key = String(i)
				if (map[key]) {
					const node = map[key]
					console.log(`Key: ${key}`)
					console.log(`  tagName: ${node.tagName || 'TEXT_NODE'}`)
					console.log(`  text: ${(node.text || '').substring(0, 50)}`)
					console.log(`  className: ${node.className || node.attributes?.class || ''}`)
					console.log(`  id: ${node.id || node.attributes?.id || ''}`)
					console.log(`  isInteractive: ${node.isInteractive}`)
					console.log(`  highlightIndex: ${node.highlightIndex}`)
					console.log(`  isTopElement: ${node.isTopElement}`)
					console.log(`  isVisible: ${node.isVisible}`)
					console.log(`  parent: ${node.parent}`)
					console.log(`  children: ${JSON.stringify(node.children)}`)
					console.log()
				}
			}

			// Also check the simplified HTML to see what the LLM sees for indices 20-30
			console.log('=== simplifiedHtml snippet around index 20-30 ===')
			const html = snap.simplifiedHtml
			const lines = html.split('\n')
			for (let i = 0; i < lines.length; i++) {
				if (lines[i].includes('请选择车辆信息') || lines[i].includes('车辆信息')) {
					console.log(`Line ${i}: ${lines[i]}`)
				}
			}

			break
		}
	}
}
