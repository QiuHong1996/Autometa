const fs = require('fs')
const data = JSON.parse(
	fs.readFileSync('D:/user/01452862/Downloads/debug_snapshots-2026-05-27T03-13-23.json', 'utf-8')
)

for (const tc of data.data) {
	for (const snap of tc.snapshots) {
		if (snap.rawHtml && snap.rawHtml.includes('请选择车辆信息')) {
			console.log('=== STEP', snap.stepIndex, '===')
			console.log('URL:', snap.url)
			console.log()

			const map = snap.flatTree.map

			// Find TEXT_NODE 205 and trace its parent chain
			const targetKey = '205'
			if (map[targetKey]) {
				console.log('=== TEXT_NODE 205 (请选择车辆信息) ===')
				console.log('Key:', targetKey)
				console.log('  text:', (map[targetKey].text || '').substring(0, 100))
				console.log('  tagName:', map[targetKey].tagName)
				console.log('  isInteractive:', map[targetKey].isInteractive)
				console.log('  highlightIndex:', map[targetKey].highlightIndex)
				console.log('  isVisible:', map[targetKey].isVisible)
				console.log('  parent:', map[targetKey].parent)
				console.log()

				// Trace parent chain
				let currentKey = map[targetKey].parent
				let chain = []
				while (currentKey && map[currentKey]) {
					const node = map[currentKey]
					chain.push({
						key: currentKey,
						tagName: node.tagName,
						className: node.className || node.attributes?.class || '',
						id: node.id || node.attributes?.id || '',
						isInteractive: node.isInteractive,
						highlightIndex: node.highlightIndex,
						isTopElement: node.isTopElement,
						isVisible: node.isVisible,
						role: node.role,
						attributes: node.attributes,
					})
					currentKey = node.parent
				}

				console.log('=== PARENT CHAIN from TEXT_NODE 205 ===')
				chain.forEach((node, idx) => {
					console.log(`[${idx}] Key: ${node.key}`)
					console.log(`    tagName: ${node.tagName}`)
					console.log(`    className: ${node.className}`)
					console.log(`    id: ${node.id}`)
					console.log(`    isInteractive: ${node.isInteractive}`)
					console.log(`    highlightIndex: ${node.highlightIndex}`)
					console.log(`    isTopElement: ${node.isTopElement}`)
					console.log(`    isVisible: ${node.isVisible}`)
					console.log(`    role: ${node.role}`)
					console.log(`    attributes: ${JSON.stringify(node.attributes || {})}`)
					console.log()
				})
			}

			// Also find all elements with "请选择" or "车辆" in their text
			console.log('=== All elements containing "请选择" or "车辆" ===')
			for (const [key, val] of Object.entries(map)) {
				const jsonStr = JSON.stringify(val)
				if (jsonStr.includes('请选择') || jsonStr.includes('车辆')) {
					console.log(`Key: ${key}`)
					console.log(`  tagName: ${val.tagName || 'TEXT_NODE'}`)
					console.log(`  text: ${(val.text || '').substring(0, 50)}`)
					console.log(`  isInteractive: ${val.isInteractive}`)
					console.log(`  highlightIndex: ${val.highlightIndex}`)
					console.log(`  isTopElement: ${val.isTopElement}`)
					console.log()
				}
			}

			// Find all el-select related elements
			console.log('=== All el-select related elements ===')
			for (const [key, val] of Object.entries(map)) {
				const classStr = val.className || val.attributes?.class || ''
				if (classStr.includes('el-select') || (val.id && val.id.includes('el-select'))) {
					console.log(`Key: ${key}`)
					console.log(`  tagName: ${val.tagName}`)
					console.log(`  className: ${classStr}`)
					console.log(`  isInteractive: ${val.isInteractive}`)
					console.log(`  highlightIndex: ${val.highlightIndex}`)
					console.log(`  isTopElement: ${val.isTopElement}`)
					console.log(`  isVisible: ${val.isVisible}`)
					console.log(`  children: ${JSON.stringify(val.children)}`)
					console.log()
				}
			}

			console.log('Max highlightIndex in this snapshot:')
			let maxIdx = 0
			for (const [key, val] of Object.entries(map)) {
				if (val.highlightIndex !== undefined && val.highlightIndex > maxIdx)
					maxIdx = val.highlightIndex
			}
			console.log('Max:', maxIdx)

			break
		}
	}
}
