#!/usr/bin/env node
// analyze-address-v2.cjs - Deep analysis of卸货地址1 input decision

const fs = require('fs')

const SNAPSHOT_PATH = 'D:/user/01452862/Downloads/debug_snapshots-2026-05-27T09-22-51.json'

console.log('=== Autometa Address Input Deep Analysis ===\n')

const rawData = fs.readFileSync(SNAPSHOT_PATH, 'utf-8')
const debugData = JSON.parse(rawData)
const snapshots = debugData.data[0].snapshots

// From the log, the卸货地址1 input happened at line 643:
// input_text payload=[84,"广东省深圳市宝安区龙腾街19号龙腾阁36栋 李二  15900000001"]
// The snapshot used to make this decision was collected at line 637:
// rawHtml=572093 chars, simplifiedHtml=6051 chars

// From STEP 1 output, we know:
// Snapshot 13 (step 13): KEY=3391 has "请输入详细地址" with highlightIndex=84
// Snapshot 15 (step 15): KEY=3391 has "请输入详细地址" with highlightIndex=84

// Let's find the snapshot that was used for the卸货地址1 decision
// by matching rawHtml length (~572093)

console.log('=== Finding the snapshot used for卸货地址1 decision ===\n')

let卸货DecisionSnap = null
let卸货DecisionIdx = -1

for (let i = 0; i < snapshots.length; i++) {
	const snap = snapshots[i]
	if (!snap.rawHtml) continue

	// The卸货地址1 decision snapshot had rawHtml ~572093
	// Let's look for snapshots in the 570000-575000 range
	if (snap.rawHtml.length >= 570000 && snap.rawHtml.length <= 575000) {
		console.log(
			`Snapshot ${i} (step ${snap.stepIndex}): rawHtml=${snap.rawHtml.length}, simplifiedHtml=${snap.simplifiedHtml ? snap.simplifiedHtml.length : 'N/A'}`
		)

		// Check if it has "请输入详细地址" with highlightIndex=84
		if (snap.flatTree && snap.flatTree.map) {
			const map = snap.flatTree.map
			for (const [key, node] of Object.entries(map)) {
				const attrs = node.attributes || {}
				const placeholder = attrs.placeholder || ''
				if (placeholder.includes('请输入详细地址') && node.highlightIndex === 84) {
					console.log(`  --> KEY=${key} has "请输入详细地址" with highlightIndex=84`)
					卸货DecisionSnap = snap
					卸货DecisionIdx = i
				}
			}
		}
		console.log('')
	}
}

if (!卸货DecisionSnap) {
	console.log(
		'Could not find exact match, looking for any snapshot with "请输入详细地址" at highlightIndex 84...\n'
	)
	for (let i = 0; i < snapshots.length; i++) {
		const snap = snapshots[i]
		if (!snap.flatTree || !snap.flatTree.map) continue
		const map = snap.flatTree.map

		for (const [key, node] of Object.entries(map)) {
			const attrs = node.attributes || {}
			if ((attrs.placeholder || '').includes('请输入详细地址') && node.highlightIndex === 84) {
				console.log(
					`Snapshot ${i} (step ${snap.stepIndex}): KEY=${key} has "请输入详细地址" with highlightIndex=84`
				)
				if (!卸货DecisionSnap) {
					卸货DecisionSnap = snap
					卸货DecisionIdx = i
				}
			}
		}
	}
}

if (卸货DecisionSnap) {
	console.log(
		`\n=== Analyzing snapshot ${卸货DecisionIdx} (step ${卸货DecisionSnap.stepIndex}) ===\n`
	)
	console.log(`URL: ${卸货DecisionSnap.url}`)
	console.log(`Title: ${卸货DecisionSnap.title}`)
	console.log('')

	const map = 卸货DecisionSnap.flatTree.map

	// Print ALL highlighted elements with卸货 or 装货 context
	console.log('--- ALL highlighted elements ---')
	const highlighted = []
	for (const [key, node] of Object.entries(map)) {
		if (node.highlightIndex !== undefined && node.highlightIndex !== null) {
			const attrs = node.attributes || {}
			highlighted.push({
				flatKey: key,
				hl: node.highlightIndex,
				tag: node.tagName || 'TEXT',
				section: attrs['data-section'] || '',
				placeholder: attrs.placeholder || '',
				type: attrs.type || '',
				id: attrs.id || '',
				visible: node.isVisible,
			})
		}
	}
	highlighted.sort((a, b) => a.hl - b.hl)

	for (const elem of highlighted) {
		const shortPlaceholder = elem.placeholder ? elem.placeholder.substring(0, 30) : ''
		console.log(
			`  [${elem.hl}] flatKey=${elem.flatKey} <${elem.tag}> section="${elem.section}" id="${elem.id}" placeholder="${shortPlaceholder}"`
		)
	}
	console.log(`Total: ${highlighted.length} elements\n`)

	// Focus on卸货地址1 elements
	console.log('---卸货地址1 related elements (data-section contains 卸货) ---')
	for (const [key, node] of Object.entries(map)) {
		const attrs = node.attributes || {}
		const section = attrs['data-section'] || ''
		if (section.includes('卸货') || section.includes('卸货人')) {
			console.log(`  KEY=${key} <${node.tagName || 'TEXT'}>`)
			console.log(`    data-section: "${section}"`)
			console.log(`    placeholder: "${attrs.placeholder || ''}"`)
			console.log(`    highlightIndex: ${node.highlightIndex}`)
			console.log(`    isVisible: ${node.isVisible}`)
			console.log(`    children: ${JSON.stringify(node.children || [])}`)
			console.log('')
		}
	}

	// Focus on装货地址 elements
	console.log('---装货地址 related elements (data-section contains 装货) ---')
	for (const [key, node] of Object.entries(map)) {
		const attrs = node.attributes || {}
		const section = attrs['data-section'] || ''
		if (section.includes('装货') || section.includes('装货人')) {
			console.log(`  KEY=${key} <${node.tagName || 'TEXT'}>`)
			console.log(`    data-section: "${section}"`)
			console.log(`    placeholder: "${attrs.placeholder || ''}"`)
			console.log(`    highlightIndex: ${node.highlightIndex}`)
			console.log(`    isVisible: ${node.isVisible}`)
			console.log('')
		}
	}

	// All "请输入详细地址" inputs
	console.log('--- All "请输入详细地址" inputs ---')
	for (const [key, node] of Object.entries(map)) {
		const attrs = node.attributes || {}
		if ((attrs.placeholder || '').includes('请输入详细地址')) {
			console.log(`  KEY=${key} <${node.tagName || 'TEXT'}>`)
			console.log(`    data-section: "${attrs['data-section'] || ''}"`)
			console.log(`    placeholder: "${attrs.placeholder}"`)
			console.log(`    highlightIndex: ${node.highlightIndex}`)
			console.log(`    id: "${attrs.id || ''}"`)
			console.log('')
		}
	}

	// All "粘贴信息" textareas
	console.log('--- All "粘贴信息" textareas ---')
	for (const [key, node] of Object.entries(map)) {
		const attrs = node.attributes || {}
		if ((attrs.placeholder || '').includes('粘贴信息')) {
			console.log(`  KEY=${key} <${node.tagName || 'TEXT'}>`)
			console.log(`    data-section: "${attrs['data-section'] || ''}"`)
			console.log(`    placeholder: "${attrs.placeholder}"`)
			console.log(`    highlightIndex: ${node.highlightIndex}`)
			console.log(`    isVisible: ${node.isVisible}`)
			console.log('')
		}
	}

	// Print simplified HTML
	console.log('=== Simplified HTML (what LLM sees) ===')
	console.log(卸货DecisionSnap.simplifiedHtml)
	console.log('')

	// Search rawHtml for卸货地址1 label and surrounding context
	console.log('=== rawHtml context around 卸货地址1 label ===')
	const rawHtml = 卸货DecisionSnap.rawHtml
	const xieHuoLabelIdx = rawHtml.indexOf('卸货地址1')
	if (xieHuoLabelIdx >= 0) {
		const context = rawHtml.substring(Math.max(0, xieHuoLabelIdx - 500), xieHuoLabelIdx + 1500)
		console.log(context)
		console.log('')

		// Find all placeholder attributes within this卸货地址1 section
		console.log('--- Input elements within卸货地址1 section ---')
		const sectionEnd = rawHtml.indexOf('</div>', xieHuoLabelIdx + 500)
		const sectionHtml = rawHtml.substring(
			xieHuoLabelIdx,
			sectionEnd > 0 ? sectionEnd + 6 : rawHtml.length
		)

		const placeholderRegex = /placeholder="([^"]*)"/g
		let match
		while ((match = placeholderRegex.exec(sectionHtml)) !== null) {
			console.log(`  Found placeholder: "${match[1]}"`)
		}
		console.log('')
	}

	// Search rawHtml for 粘贴信息
	console.log('=== rawHtml context around 粘贴信息 ===')
	const pasteIdx = rawHtml.indexOf('粘贴信息')
	if (pasteIdx >= 0) {
		const context = rawHtml.substring(Math.max(0, pasteIdx - 300), pasteIdx + 300)
		console.log(context)
		console.log('')
	} else {
		console.log('NOT FOUND\n')
	}

	// Count all 请输入详细地址
	console.log('=== All occurrences of "请输入详细地址" ===')
	let count = 0
	let idx = 0
	while ((idx = rawHtml.indexOf('请输入详细地址', idx)) >= 0) {
		count++
		// Get 500 chars before to find context
		const start = Math.max(0, idx - 500)
		const context = rawHtml.substring(start, idx + 100)

		// Look for卸货地址 or 装货地址 in the context
		let sectionHint = 'unknown'
		if (context.includes('卸货地址1')) sectionHint = '卸货地址1'
		else if (context.includes('卸货')) sectionHint = '卸货 (other)'
		else if (context.includes('装货地址')) sectionHint = '装货地址'
		else if (context.includes('装货')) sectionHint = '装货 (other)'

		console.log(`Occurrence ${count} (section: ${sectionHint}):`)
		console.log(`  placeholder="...${rawHtml.substring(Math.max(0, idx - 30), idx + 20)}..."`)

		// Find the input tag
		const inputStart = rawHtml.lastIndexOf('<input', idx)
		if (inputStart >= 0 && inputStart < idx) {
			const inputEnd = rawHtml.indexOf('>', idx + 20)
			if (inputEnd > 0) {
				const inputTag = rawHtml.substring(inputStart, inputEnd + 1)
				console.log(`  Input tag: ${inputTag.substring(0, 200)}`)
			}
		}
		console.log('')
		idx += 1
	}
	console.log(`Total "请输入详细地址" occurrences: ${count}`)
	console.log('')

	// Print the卸货地址1 section HTML structure
	console.log('===卸货地址1 section full HTML structure ===')
	// Find the卸货地址1 div and print until the next卸货 or 装货 section
	if (xieHuoLabelIdx >= 0) {
		// Find卸货地址1 in data-section attribute
		const dataSectionIdx = rawHtml.lastIndexOf('data-section=', xieHuoLabelIdx)
		if (dataSectionIdx >= 0) {
			// Go back to find the opening tag
			const tagStart = rawHtml.lastIndexOf('<', dataSectionIdx)
			if (tagStart >= 0) {
				// Find卸货地址1 section's container div
				const searchContext = rawHtml.substring(
					Math.max(0, xieHuoLabelIdx - 2000),
					xieHuoLabelIdx + 3000
				)

				// Find "卸货地址1" in data-section
				const卸货SectionMatch = searchContext.match(/<[^>]*data-section=["']卸货地址1["'][^>]*>/)
				if (卸货SectionMatch) {
					console.log('卸货地址1 section tag:')
					console.log(卸货SectionMatch[0])
					console.log('')
				}

				// Find all elements with卸货地址1 context
				const卸货SectionEnd = Math.min(searchContext.length, 3000)
				console.log('卸货地址1 section context (simplified):')
				console.log(searchContext.substring(0, 卸货SectionEnd))
				console.log('')
			}
		}
	}

	// Print卸货人 info too
	console.log('===卸货人 related elements ===')
	for (const [key, node] of Object.entries(map)) {
		const attrs = node.attributes || {}
		const section = attrs['data-section'] || ''
		if (section.includes('卸货人')) {
			console.log(`  KEY=${key} <${node.tagName || 'TEXT'}>`)
			console.log(`    data-section: "${section}"`)
			console.log(`    placeholder: "${attrs.placeholder || ''}"`)
			console.log(`    highlightIndex: ${node.highlightIndex}`)
			console.log('')
		}
	}
}

console.log('\n=== ROOT CAUSE ANALYSIS ===\n')

console.log('Based on the data collected:')
console.log('')
console.log('The form has TWO address sections:')
console.log('  1. 装货地址 (Loading address) - has textarea with "粘贴信息" (highlightIndex 71-77)')
console.log(
	'                               - has input with "请输入详细地址" (highlightIndex 76-78)'
)
console.log(
	'  2. 卸货地址1 (Unloading address) - has textarea with "粘贴信息" (highlightIndex 77-85)'
)
console.log(
	'                                   - has input with "请输入详细地址" (highlightIndex 84-92)'
)
console.log('')
console.log('Both sections have IDENTICAL placeholder texts:')
console.log('  - Textarea: "粘贴信息，自动拆分姓名、电话和地址 示例：..."')
console.log('  - Input: "请输入详细地址"')
console.log('')
console.log('The user task says: "在"卸货地址1"的输入栏中输入"..."')
console.log('')
console.log('KEY ISSUE: The user expected input into the textarea with "粘贴信息" placeholder')
console.log('           but the LLM filled into the input with "请输入详细地址" placeholder')
console.log('')
console.log('The LLM chose highlightIndex 84, which is the "请输入详细地址" INPUT,')
console.log('NOT the "粘贴信息" TEXTAREA (which had highlightIndex 85 in the same snapshot).')
console.log('')
console.log('Why did the LLM pick the wrong element?')
console.log('  1. The task says "输入栏" (input field) - both are valid input fields')
console.log('  2. Both have similar purposes (address input)')
console.log('  3. The "粘贴信息" textarea has a more complex placeholder that suggests')
console.log('     auto-parsing of combined name/phone/address, which is what the user wanted')
console.log('  4. But the LLM interpreted "输入栏" as the simpler "请输入详细地址" input')
console.log('  5. The卸货地址1 label may not be clearly associated with the textarea in the DOM')
console.log('')
console.log('The user expected: fill into TEXTAREA with placeholder "粘贴信息，自动拆分..."')
console.log('The LLM actually: filled into INPUT with placeholder "请输入详细地址"')
console.log('')
console.log('=== END OF ANALYSIS ===\n')
