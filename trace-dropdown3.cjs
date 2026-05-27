const fs = require('fs')
const data = JSON.parse(
	fs.readFileSync('D:/user/01452862/Downloads/debug_snapshots-2026-05-27T03-13-23.json', 'utf-8')
)

for (const tc of data.data) {
	for (const snap of tc.snapshots) {
		if (snap.rawHtml && snap.rawHtml.includes('请选择车辆信息')) {
			const map = snap.flatTree.map

			// Check if the el-select__wrapper (key 211) or el-select (key 212) would pass isElementDistinctInteraction
			// Based on the code logic, we need to check what tags they are

			console.log('=== Checking dropdown elements for isElementDistinctInteraction ===\n')

			const keysToCheck = ['212', '211', '207', '206', '208', '213', '214']
			for (const key of keysToCheck) {
				if (map[key]) {
					const node = map[key]
					const tagName = (node.tagName || '').toLowerCase()
					const classStr = node.className || node.attributes?.class || ''
					const role = node.role

					console.log(`Key: ${key}`)
					console.log(`  tagName: ${tagName || 'TEXT_NODE'}`)
					console.log(`  className: ${classStr}`)
					console.log(`  role: ${role}`)
					console.log(`  isInteractive: ${node.isInteractive}`)
					console.log(`  highlightIndex: ${node.highlightIndex}`)

					// Check if it would pass isElementDistinctInteraction:
					// 1. DISTINCT_INTERACTIVE_TAGS includes: a, button, input, select, textarea, option, role
					const inDistinctTags = ['a', 'button', 'input', 'select', 'textarea', 'option'].includes(
						tagName
					)
					console.log(`  In DISTINCT_INTERACTIVE_TAGS: ${inDistinctTags}`)

					// 2. Has valid role
					const hasValidRole = role && role !== 'none' && role !== 'presentation'
					console.log(`  Has valid role: ${hasValidRole}`)

					// 3. Is an INPUT element
					const isInput = tagName === 'input'
					console.log(`  Is INPUT element: ${isInput}`)

					// 4. Custom button-like elements (div/span with btn/button class)
					const isButtonLike =
						(tagName === 'div' || tagName === 'span') &&
						classStr &&
						/\b(btn|button|clickable|action|command|tool|trigger|submit|play|start|toggle)\b/i.test(
							classStr
						)
					console.log(`  Is button-like (div/span with button class): ${isButtonLike}`)

					// 5. Check if filterable select wrapper (has is-filterable class + input child)
					const isFilterableSelect =
						classStr.includes('el-select__wrapper') && classStr.includes('is-filterable')
					console.log(`  Is filterable select wrapper: ${isFilterableSelect}`)

					console.log()
				}
			}

			// Also check: which elements have highlightIndex in the 30-45 range?
			console.log('=== Elements with highlightIndex 30-45 ===')
			for (const [key, val] of Object.entries(map)) {
				if (
					val.highlightIndex !== undefined &&
					val.highlightIndex >= 30 &&
					val.highlightIndex <= 45
				) {
					console.log(
						`Key ${key}: highlightIndex=${val.highlightIndex}, tagName=${val.tagName}, class=${(val.className || val.attributes?.class || '').substring(0, 60)}`
					)
				}
			}

			break
		}
	}
}
