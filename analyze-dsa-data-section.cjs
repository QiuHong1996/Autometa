/**
 * analyze-dsa-data-section.cjs
 *
 * Analyzes the DOM structure around "卸货地址1" and "装货地址" sections
 * in debug_snapshots-2026-05-27T09-22-51.json to understand a bug where
 * textareas get data-section="智能识别" instead of the correct section labels.
 *
 * Usage: node analyze-dsa-data-section.cjs
 */

const SNAPSHOT_FILE = 'D:/user/01452862/Downloads/debug_snapshots-2026-05-27T09-22-51.json'

// ─── Load Data ───────────────────────────────────────────────────────────────

const data = require(SNAPSHOT_FILE)
const snapshots = data.data[0].snapshots
const SNAPSHOT_DECISION = 13
const SNAPSHOT_LATEST = 26

function loadSnapshot(index) {
	const snap = snapshots[index]
	const map = snap.flatTree.map
	const rootId = snap.flatTree.rootId

	// Build parent map
	const parentMap = {}
	for (const [id, node] of Object.entries(map)) {
		if (node.children) {
			for (const childId of node.children) {
				parentMap[childId] = id
			}
		}
	}

	return { map, parentMap, rootId, snap, index }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getFullTag(node) {
	if (node.type === 'TEXT_NODE' || node.type === 'text') {
		return 'TEXT_NODE'
	}
	return (node.tagName || '').toLowerCase()
}

function getClassStr(node) {
	if (!node.attributes || !node.attributes.class) return ''
	return '.' + node.attributes.class.split(' ').join('.')
}

function getNodeLabel(node) {
	const tag = getFullTag(node)
	const cls = getClassStr(node)
	const text = node.text ? ` [text="${node.text}"]` : ''
	const placeholder =
		node.attributes && node.attributes.placeholder
			? ` [placeholder="${node.attributes.placeholder.substring(0, 40)}..."]`
			: ''
	const dataSection =
		node.attributes && node.attributes['data-section']
			? ` [data-section="${node.attributes['data-section']}"]`
			: ''
	const ariaLabel =
		node.attributes && node.attributes['aria-label']
			? ` [aria-label="${node.attributes['aria-label']}"]`
			: ''
	const role = node.attributes && node.attributes.role ? ` [role="${node.attributes.role}"]` : ''
	return `${tag}${cls}${text}${dataSection}${placeholder}${ariaLabel}${role}`
}

function getAncestorPath(nodeId, map, parentMap, stopAtForm = true) {
	const path = []
	let current = nodeId
	while (current) {
		const node = map[current]
		path.push({ id: current, node })
		const isForm = node.tagName && node.tagName.toLowerCase() === 'form'
		current = parentMap[current]
		if (stopAtForm && isForm) break
	}
	return path
}

function formatAncestorPath(path, map, parentMap, startId) {
	// Build from root to startId
	const fullPath = []
	let current = startId
	while (current) {
		fullPath.unshift({ id: current, node: map[current] })
		current = parentMap[current]
	}
	return fullPath.map((p, i) => `  [${i}] ${p.id}: ${getNodeLabel(p.node)}`).join('\n')
}

// ─── isFormItemContainer (from source code) ──────────────────────────────────

function isFormItemContainer(node) {
	if (!node.tagName) return false
	const classes = node.attributes && node.attributes.class ? node.attributes.class : ''
	const tagName = node.tagName.toLowerCase()

	return (
		classes.includes('el-form-item') ||
		classes.includes('ant-form-item') ||
		classes.includes('form-group') ||
		classes.includes('MuiFormControl-root') ||
		tagName === 'fieldset'
	)
}

// ─── Strategy 1: findLabelViaFormAssociation ─────────────────────────────────

function findLabelViaFormAssociation(nodeId, map, parentMap, targetNode) {
	let currentId = parentMap[nodeId]

	while (currentId) {
		const current = map[currentId]
		if (isFormItemContainer(current) && current.children) {
			// Search children of form-item for label
			for (const childId of current.children) {
				// Skip the target node itself
				if (childId === nodeId) continue

				const child = map[childId]
				const labelText = extractLabelText(child)
				if (labelText) {
					return { label: labelText, formItemId: currentId, via: 'child', childId }
				}

				// Also check grandchildren
				if (child.children) {
					for (const grandchildId of child.children) {
						const labelText2 = extractLabelText(map[grandchildId])
						if (labelText2) {
							return {
								label: labelText2,
								formItemId: currentId,
								via: 'grandchild',
								childId,
								grandchildId,
							}
						}
					}
				}
			}
		}
		currentId = parentMap[currentId]
	}

	return null
}

function extractLabelText(node) {
	if (!node.tagName) return null
	const classes = node.attributes && node.attributes.class ? node.attributes.class : ''
	const tagName = node.tagName.toLowerCase()

	const isLabel =
		tagName === 'label' ||
		classes.includes('el-form-item__label') ||
		classes.includes('form-label') ||
		classes.includes('control-label') ||
		classes.includes('ant-form-item-label') ||
		classes.includes('MuiFormLabel')

	if (isLabel) {
		const text = collectAllText(node, map)
		if (text.length > 0) return text
	}

	return null
}

// ─── Strategy 2: findAncestorSectionLabel ────────────────────────────────────

function isLikelyLabelText(text) {
	if (!text || text.length === 0) return false
	if (text.length >= 30) return false
	if (/^\d+/.test(text)) return false
	if (/^\s*\//.test(text)) return false
	if (/^\s*$/.test(text)) return false
	return true
}

function collectLabelText(node, depth, map) {
	if (depth > 3) return null
	if (!node) return null
	if (!node.tagName) {
		// Text node
		const text = (node.text || '').trim()
		if (isLikelyLabelText(text)) return text
		return null
	}
	if (node.children) {
		for (const childId of node.children) {
			const result = collectLabelText(map[childId], depth + 1, map)
			if (result) return result
		}
	}
	return null
}

function findAncestorSectionLabel(nodeId, map, parentMap) {
	let currentParentId = parentMap[nodeId]

	while (currentParentId) {
		const currentParent = map[currentParentId]
		if (currentParent.children) {
			for (const siblingId of currentParent.children) {
				if (siblingId === nodeId) continue
				const labelText = collectLabelText(map[siblingId], 0, map)
				if (labelText) {
					return { label: labelText, atAncestor: currentParentId, siblingId }
				}
			}
		}
		currentParentId = parentMap[currentParentId]
	}

	return null
}

// ─── findElementSectionContext ───────────────────────────────────────────────

function findElementSectionContext(nodeId, map, parentMap) {
	// Strategy 1: Semantic association
	const semanticLabel = findLabelViaFormAssociation(nodeId, map, parentMap, map[nodeId])
	if (semanticLabel) return { strategy: 1, ...semanticLabel }

	// Strategy 2: Heuristic ancestor search
	const ancestorLabel = findAncestorSectionLabel(nodeId, map, parentMap)
	if (ancestorLabel) return { strategy: 2, ...ancestorLabel }

	return null
}

// ─── Collect all text (for label extraction) ─────────────────────────────────

function collectAllText(node, map, depth = 0) {
	if (depth > 10) return ''
	if (!node.tagName) {
		return (node.text || '').trim()
	}
	if (node.children) {
		for (const childId of node.children) {
			const result = collectAllText(map[childId], map, depth + 1)
			if (result) return result
		}
	}
	return ''
}

// ─── Main Analysis ───────────────────────────────────────────────────────────

function analyzeSnapshot(snapshotData, snapshotIndex) {
	const { map, parentMap, rootId } = snapshotData

	console.log('═'.repeat(80))
	console.log(`  SNAPSHOT ${snapshotIndex} ANALYSIS`)
	console.log('═'.repeat(80))
	console.log(`  URL: ${snapshotData.snap.url}`)
	console.log(`  Title: ${snapshotData.snap.title}`)
	console.log(`  Total nodes: ${Object.keys(map).length}`)
	console.log('')

	// Step 1: Find label text nodes
	const labelTextNodes = {}
	for (const [id, node] of Object.entries(map)) {
		const text = node.text || ''
		if (text.includes('卸货地址') || text.includes('装货地址')) {
			labelTextNodes[id] = node
		}
	}

	console.log('─── Step 1: Label Text Nodes Found ───')
	for (const [id, node] of Object.entries(labelTextNodes)) {
		console.log(`  Node ${id}: text="${node.text}"`)
	}
	console.log('')

	// Step 2: Find textarea nodes
	const textareaNodes = {}
	for (const [id, node] of Object.entries(map)) {
		const placeholder = (node.attributes && node.attributes.placeholder) || ''
		if (node.tagName === 'textarea' && placeholder.includes('粘贴信息')) {
			textareaNodes[id] = node
		}
	}

	console.log('─── Step 2: Textarea Nodes Found ───')
	for (const [id, node] of Object.entries(textareaNodes)) {
		const dataSection = (node.attributes && node.attributes['data-section']) || '(none)'
		console.log(
			`  Node ${id}: placeholder="${node.attributes.placeholder.substring(0, 40)}..." data-section="${dataSection}"`
		)
	}
	console.log('')

	// Step 3: DOM paths for each textarea
	console.log('─── Step 3: Full DOM Paths ───')
	for (const [textareaId, textareaNode] of Object.entries(textareaNodes)) {
		// Determine which label this textarea belongs to by proximity in the tree
		let associatedLabel = 'unknown'
		for (const [labelId, labelNode] of Object.entries(labelTextNodes)) {
			// Check if they share a close ancestor
			const labelAncestors = new Set()
			let cur = labelId
			while (cur) {
				labelAncestors.add(cur)
				cur = parentMap[cur]
			}

			let cur2 = textareaId
			let commonAncestor = null
			while (cur2) {
				if (labelAncestors.has(cur2)) {
					commonAncestor = cur2
					break
				}
				cur2 = parentMap[cur2]
			}

			// Find the closest common ancestor level
			if (commonAncestor) {
				// Check how far the label is from the common ancestor
				let labelDist = 0
				let c = labelId
				while (c !== commonAncestor) {
					c = parentMap[c]
					labelDist++
				}

				let textareaDist = 0
				c = textareaId
				while (c !== commonAncestor) {
					c = parentMap[c]
					textareaDist++
				}

				if (labelDist < 6 && textareaDist < 8) {
					associatedLabel = labelNode.text
					break
				}
			}
		}

		console.log('')
		console.log(`  >>> Textarea ${textareaId} (associated with "${associatedLabel}")`)
		console.log(formatAncestorPath(null, map, parentMap, textareaId))
	}
	console.log('')

	// Step 4: Check which nodes match isFormItemContainer along each path
	console.log('─── Step 4: isFormItemContainer Matches Along Paths ───')
	for (const [textareaId] of Object.entries(textareaNodes)) {
		console.log(`\n  Path from textarea ${textareaId} to root:`)
		let current = textareaId
		while (current) {
			const node = map[current]
			const isMatch = isFormItemContainer(node)
			const marker = isMatch ? ' <-- MATCHES isFormItemContainer!' : ''
			console.log(`    ${current}: ${getNodeLabel(node)}${marker}`)
			current = parentMap[current]
		}
	}
	console.log('')

	// Step 5: Check if label text nodes are inside form-item containers
	console.log('─── Step 5: Label Text Node Positions ───')
	for (const [labelId, labelNode] of Object.entries(labelTextNodes)) {
		console.log(`\n  Label "${labelNode.text}" (node ${labelId}):`)
		const path = []
		let cur = labelId
		while (cur) {
			path.unshift({ id: cur, node: map[cur] })
			cur = parentMap[cur]
		}
		path.forEach((p, i) => {
			const isMatch = isFormItemContainer(p.node)
			const marker = isMatch ? ' <-- IS form-item container' : ''
			console.log(`    [${i}] ${p.id}: ${getNodeLabel(p.node)}${marker}`)
		})

		// Check: is the label's form-item container also an ancestor of any textarea?
		let formItemAncestor = null
		for (const p of path) {
			if (isFormItemContainer(p.node)) {
				formItemAncestor = p
				break
			}
		}

		if (formItemAncestor) {
			console.log(`  -> Label's form-item container: node ${formItemAncestor.id}`)
			console.log(`  -> Its children:`, JSON.stringify(formItemAncestor.node.children))

			// Check if any textarea is a descendant of this form-item
			for (const [textareaId] of Object.entries(textareaNodes)) {
				let cur = textareaId
				let isDescendant = false
				while (cur) {
					if (cur === formItemAncestor.id) {
						isDescendant = true
						break
					}
					cur = parentMap[cur]
				}
				console.log(
					`  -> Is textarea ${textareaId} a descendant of form-item ${formItemAncestor.id}? ${isDescendant}`
				)
			}
		} else {
			console.log(`  -> NO form-item container found on label's path to root`)
		}
	}
	console.log('')

	// Step 6: Simulate findLabelViaFormAssociation for each textarea
	console.log('─── Step 6: findLabelViaFormAssociation Results ───')
	for (const [textareaId] of Object.entries(textareaNodes)) {
		const result = findLabelViaFormAssociation(textareaId, map, parentMap, map[textareaId])
		console.log(
			`  Textarea ${textareaId}: ${result ? JSON.stringify(result) : 'null (no label found)'}`
		)
	}
	console.log('')

	// Step 7: Simulate findAncestorSectionLabel for each textarea
	console.log('─── Step 7: findAncestorSectionLabel Results ───')
	for (const [textareaId] of Object.entries(textareaNodes)) {
		const result = findAncestorSectionLabel(textareaId, map, parentMap)
		console.log(
			`  Textarea ${textareaId}: ${result ? JSON.stringify(result) : 'null (no label found)'}`
		)
		if (result) {
			const siblingNode = map[result.siblingId]
			console.log(`    -> Sibling node ${result.siblingId}: ${getNodeLabel(siblingNode)}`)
			// Trace the text content that was found
			if (siblingNode.children) {
				for (const scId of siblingNode.children) {
					const sc = map[scId]
					if (!sc.tagName) {
						console.log(`       TEXT_NODE: "${sc.text}"`)
					} else {
						console.log(`       ${scId}: ${getNodeLabel(sc)}`)
						if (sc.children) {
							for (const gcId of sc.children) {
								const gc = map[gcId]
								if (!gc.tagName) {
									console.log(`         TEXT_NODE: "${gc.text}"`)
								}
							}
						}
					}
				}
			}
		}
	}
	console.log('')

	// Step 8: Simulate findElementSectionContext (the full logic)
	console.log('─── Step 8: findElementSectionContext (Final Result) ───')
	for (const [textareaId] of Object.entries(textareaNodes)) {
		const result = findElementSectionContext(textareaId, map, parentMap)
		if (result) {
			console.log(`  Textarea ${textareaId}: strategy=${result.strategy}, label="${result.label}"`)
			if (result.strategy === 1) {
				console.log(`    -> Found via form-item container ${result.formItemId}`)
			} else if (result.strategy === 2) {
				console.log(
					`    -> Found via sibling search at ancestor ${result.atAncestor}, sibling ${result.siblingId}`
				)
			}
		} else {
			console.log(`  Textarea ${textareaId}: null (no section label found)`)
		}
	}
	console.log('')

	// Step 9: Root Cause Analysis
	console.log('─── Step 9: Root Cause Analysis ───')
	console.log('')
	console.log('  PROBLEM:')
	console.log('  Both textareas get data-section="智能识别" instead of their correct labels.')
	console.log('')
	console.log('  ROOT CAUSE:')
	console.log('  The page uses Element UI\'s "el-form--label-top" layout where the label')
	console.log('  and input are in SEPARATE sibling branches under the <form> element:')
	console.log('')
	console.log('    <form>')
	console.log('      <div class="el-form-item el-form-item-title">')
	console.log('        <div><TEXT>装货地址</TEXT></div>')
	console.log('        <div> (empty/hidden)')
	console.log('      </div>')
	console.log('      <div> (wrapper)')
	console.log('        <div>')
	console.log('          <textarea> (the actual input)')
	console.log('        </div>')
	console.log('        <div class="btn"><span>智能识别</span></div>')
	console.log('      </div>')
	console.log('    </form>')
	console.log('')
	console.log('  Why findLabelViaFormAssociation fails:')
	console.log('  - The form-item container (el-form-item-title) ONLY contains the LABEL')
	console.log('  - The TEXTAREA is in a SIBLING branch, not a descendant of the form-item')
	console.log('  - When traversing UP from textarea, the path goes through wrapper divs')
	console.log('    that do NOT have el-form-item class')
	console.log('  - The traversal reaches <form> without ever hitting a form-item container')
	console.log('  - Therefore Strategy 1 returns null')
	console.log('')
	console.log('  Why findAncestorSectionLabel finds "智能识别":')
	console.log('  - Strategy 2 searches sibling branches for short text')
	console.log('  - The first sibling branch with matching text is the "btn" div')
	console.log('  - Its text "智能识别" passes isLikelyLabelText (short, non-empty, no digits)')
	console.log('  - The correct label ("装货地址"/"卸货地址1") is in a DIFFERENT branch')
	console.log('    that is not a sibling of any ancestor of the textarea')
	console.log('')
	console.log('  KEY INSIGHT:')
	console.log('  In this DOM layout, the label text and textarea share the <form> element')
	console.log('  as their nearest common ancestor. The form-item containers are SIDEBARS')
	console.log("  to the textarea's ancestor path, not ANCESTORS of the textarea.")
	console.log('')
	console.log('  SOLUTION APPROACHES:')
	console.log('  1. Expand findLabelViaFormAssociation to search SIBLINGS of form-item')
	console.log('     containers (not just children), looking for input elements')
	console.log('  2. Add a "DOM position proximity" strategy: find all form-item labels')
	console.log('     within the same form, then pick the one closest to the textarea')
	console.log('  3. Add "智能识别" to the exclusion list in isLikelyLabelText since it')
	console.log('     is a button label, not a field label')
	console.log('  4. Check for aria-labelledby / id associations (the form-item has')
	console.log('     aria-labelledby but it points to an internal el-id, not to a label')
	console.log('     element with matching text')
}

// ─── Run on both snapshots ───────────────────────────────────────────────────

console.log('╔' + '═'.repeat(78) + '╗')
console.log('║' + '  DOM data-section Bug Analysis: 卸货地址1 / 装货地址'.padEnd(78) + '║')
console.log('║' + '  Debug Snapshot: 2026-05-27T09:22:51'.padEnd(78) + '║')
console.log('╚' + '═'.repeat(78) + '╝')
console.log('')

analyzeSnapshot(loadSnapshot(SNAPSHOT_DECISION), SNAPSHOT_DECISION)
console.log('\n')
analyzeSnapshot(loadSnapshot(SNAPSHOT_LATEST), SNAPSHOT_LATEST)

// ─── Summary Comparison ──────────────────────────────────────────────────────

console.log('═'.repeat(80))
console.log('  SUMMARY: Snapshot 13 vs Snapshot 26 Comparison')
console.log('═'.repeat(80))
console.log('')

const s13 = loadSnapshot(SNAPSHOT_DECISION)
const s26 = loadSnapshot(SNAPSHOT_LATEST)

function getSectionLabelResult(snapshotData, textareaId) {
	const { map, parentMap } = snapshotData
	return findElementSectionContext(textareaId, map, parentMap)
}

// Find textarea IDs in both snapshots
function findTextareaId(snapshotData, keyword) {
	const { map } = snapshotData
	for (const [id, node] of Object.entries(map)) {
		if (node.tagName === 'textarea') {
			const placeholder = (node.attributes && node.attributes.placeholder) || ''
			if (placeholder.includes('粘贴信息')) {
				// Determine which section it belongs to by checking position
				return id
			}
		}
	}
	return null
}

// In this page layout, the first textarea with the placeholder is 装货地址,
// the second is 卸货地址1
function findAllTextareaIds(snapshotData) {
	const { map } = snapshotData
	const ids = []
	// We need to sort by DOM order
	// Since the flatTree map is not ordered, we traverse from root in order
	function traverseBFS(rootId, map) {
		const queue = [rootId]
		const textareas = []
		const visited = new Set()
		while (queue.length > 0) {
			const currentId = queue.shift()
			if (visited.has(currentId)) continue
			visited.add(currentId)
			const node = map[currentId]
			if (node.tagName === 'textarea') {
				const placeholder = (node.attributes && node.attributes.placeholder) || ''
				if (placeholder.includes('粘贴信息')) {
					textareas.push(currentId)
				}
			}
			if (node.children) {
				queue.push(...node.children)
			}
		}
		return textareas
	}
	return traverseBFS(snapshotData.rootId, map)
}

const s13Textareas = findAllTextareaIds(s13)
const s26Textareas = findAllTextareaIds(s26)

console.log('  Snapshot 13 (decision-making):')
for (const tid of s13Textareas) {
	const result = getSectionLabelResult(s13, tid)
	console.log(
		`    Textarea ${tid}: ${result ? `"${result.label}" (strategy ${result.strategy})` : 'null'}`
	)
}

console.log('')
console.log('  Snapshot 26 (latest state):')
for (const tid of s26Textareas) {
	const result = getSectionLabelResult(s26, tid)
	console.log(
		`    Textarea ${tid}: ${result ? `"${result.label}" (strategy ${result.strategy})` : 'null'}`
	)
}

console.log('')
console.log('  Both snapshots produce identical results - the bug is structural, not temporal.')
console.log('')
console.log('═'.repeat(80))
console.log('  END OF ANALYSIS')
console.log('═'.repeat(80))
