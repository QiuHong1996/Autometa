const fs = require('fs')
const data = JSON.parse(
	fs.readFileSync('D:/user/01452862/Downloads/debug_snapshots-2026-05-27T03-13-23.json', 'utf-8')
)

for (const tc of data.data) {
	for (const snap of tc.snapshots) {
		if (
			snap.rawHtml &&
			(snap.rawHtml.includes('请选择车辆信息') ||
				(snap.simplifiedHtml && snap.simplifiedHtml.includes('请选择车辆信息')))
		) {
			console.log('=== STEP', snap.stepIndex, '===')
			console.log('URL:', snap.url)
			console.log()

			const simplified = snap.simplifiedHtml
			console.log('=== SIMPLIFIED HTML ===')
			console.log(simplified)
			console.log()

			const map = snap.flatTree.map

			// Find elements containing "请选择车辆信息" text
			console.log('=== Elements containing "请选择车辆信息" ===')
			for (const [key, val] of Object.entries(map)) {
				const jsonStr = JSON.stringify(val)
				if (jsonStr.includes('请选择车辆信息')) {
					console.log(`Key: ${key}`)
					console.log(`  tagName: ${val.tagName || 'TEXT_NODE'}`)
					console.log(`  text: ${(val.text || '').substring(0, 50)}`)
					console.log(`  isInteractive: ${val.isInteractive}`)
					console.log(`  highlightIndex: ${val.highlightIndex}`)
					console.log(`  isTopElement: ${val.isTopElement}`)
					console.log(`  isVisible: ${val.isVisible}`)
					console.log(`  attributes: ${JSON.stringify(val.attributes)}`)
					console.log(`  children: ${JSON.stringify(val.children)}`)
					console.log()
				}
			}

			// Find all elements with highlightIndex
			let maxIdx = 0
			for (const [key, val] of Object.entries(map)) {
				if (val.highlightIndex !== undefined && val.highlightIndex > maxIdx)
					maxIdx = val.highlightIndex
			}
			console.log('Max highlightIndex:', maxIdx)
			break
		}
	}
}
