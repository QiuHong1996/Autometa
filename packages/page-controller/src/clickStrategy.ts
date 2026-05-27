/**
 * Adaptive click strategy for different UI frameworks.
 *
 * Detects the page framework once, classifies elements at click time,
 * and selects the optimal click sequence for maximum compatibility.
 */

// === Click strategies ===

export const ClickStrategy = {
	/** Only native .click() — safest for framework menus */
	NativeOnly: 'native_only',
	/** Native click + synthetic hover events — for Ant Design dropdowns */
	NativePlusHover: 'native_plus_hover',
	/** Full synthetic event sequence + native click — maximum compatibility */
	SyntheticFull: 'synthetic_full',
} as const

export type ClickStrategy = (typeof ClickStrategy)[keyof typeof ClickStrategy]

// === Framework detection ===

export type DetectedFramework =
	| 'element_ui'
	| 'ant_design'
	| 'vue'
	| 'react'
	| 'angular'
	| 'generic'

/** Element classification at click time — fast inline checks only */
export type ElementCategory =
	| 'menu_item'
	| 'dropdown_trigger'
	| 'simple_actionable'
	| 'custom_interactive'

/**
 * Detect the UI framework present on the current page.
 * Scans the DOM once; results should be cached.
 */
export function detectFramework(): DetectedFramework {
	// 1. Element UI (Vue component library) — highest priority, synthetic events break its menus
	if (
		document.querySelector('.el-menu') ||
		document.querySelector('.el-sub-menu') ||
		document.querySelector('.el-menu--inline') ||
		document.querySelector('.el-menu-item-group')
	) {
		return 'element_ui'
	}

	// 2. Ant Design — menus need hover events to stay open
	if (document.querySelector('.ant-menu') || document.querySelector('[class^="ant-"]')) {
		return 'ant_design'
	}

	// 3. Vue.js
	if (
		typeof (window as any).__VUE_DEVTOOLS_GLOBAL_HOOK__ !== 'undefined' ||
		document.querySelector('[data-v-]') ||
		typeof (window as any).__VUE__ !== 'undefined'
	) {
		return 'vue'
	}

	// 4. React
	if (
		document.querySelector('[data-reactroot]') ||
		document.querySelector('[data-reactid]') ||
		document.querySelector('[data-react-checksum]') ||
		typeof (window as any).__REACT_DEVTOOLS_GLOBAL_HOOK__ !== 'undefined'
	) {
		return 'react'
	}

	// 5. Angular
	if (document.documentElement.hasAttribute('ng-version')) {
		return 'angular'
	}

	// 6. Unknown — default to maximum compatibility
	return 'generic'
}

/**
 * Classify an element using fast inline property reads only.
 * No DOM queries, no getComputedStyle.
 */
export function classifyElement(element: HTMLElement): ElementCategory {
	const tag = element.tagName
	const role = element.getAttribute('role')
	const className = element.className || ''

	// Menu-like elements
	if (
		tag === 'LI' ||
		role === 'menuitem' ||
		role === 'menuitemradio' ||
		role === 'menuitemcheckbox' ||
		role === 'option'
	) {
		return 'menu_item'
	}

	// Dropdown triggers
	if (
		role === 'combobox' ||
		element.hasAttribute('aria-haspopup') ||
		(typeof className === 'string' && className.includes('dropdown'))
	) {
		return 'dropdown_trigger'
	}

	// Simple actionable elements
	if (
		tag === 'BUTTON' ||
		tag === 'A' ||
		tag === 'INPUT' ||
		tag === 'SELECT' ||
		tag === 'TEXTAREA' ||
		role === 'button' ||
		role === 'link'
	) {
		return 'simple_actionable'
	}

	return 'custom_interactive'
}

// === Strategy selection matrix ===

/**
 * Select the best click strategy given the framework and element type.
 */
export function selectStrategyFor(
	framework: DetectedFramework,
	category: ElementCategory
): ClickStrategy {
	switch (framework) {
		case 'element_ui':
			// Element UI menus: synthetic events cause open→close toggle
			return ClickStrategy.NativeOnly

		case 'ant_design':
			// Ant Design menus need hover to stay open
			if (category === 'menu_item' || category === 'dropdown_trigger') {
				return ClickStrategy.NativePlusHover
			}
			return ClickStrategy.NativeOnly

		case 'vue':
			// Vue reactive system may double-handle synthetic events
			return ClickStrategy.NativeOnly

		case 'react':
			// React synthetic event system benefits from full sequence
			if (category === 'custom_interactive') {
				return ClickStrategy.SyntheticFull
			}
			return ClickStrategy.NativeOnly

		case 'angular':
			// Angular zone.js captures events from full sequence
			return ClickStrategy.SyntheticFull

		case 'generic':
		default:
			// Maximum compatibility for unknown sites
			return ClickStrategy.SyntheticFull
	}
}

// === Element UI click target resolution ===

/**
 * For Element UI sub-menus, the click handler is bound on the inner
 * `.el-sub-menu__title` element, NOT on the outer `<li>` container.
 * Clicking the outer `<li>` with `.click()` doesn't trigger Vue's
 * event delegation properly, so `aria-expanded` stays `false`.
 *
 * This function resolves the correct click target for Element UI elements.
 */
export function resolveElementUiClickTarget(element: HTMLElement): HTMLElement {
	const tag = element.tagName
	const classList = element.classList
	const role = element.getAttribute('role')

	console.log(
		`[ClickStrategy] resolveElementUiClickTarget: tag=${tag}, role=${role}, classes="${element.className}"`
	)

	// Case 1: The element itself has el-sub-menu class (outer <li> or wrapper)
	if (classList.contains('el-sub-menu')) {
		// Try direct child first (Element UI 2.x: <li class="el-sub-menu"><div class="el-sub-menu__title">)
		const directTitle = element.querySelector(':scope > .el-sub-menu__title') as HTMLElement | null
		if (directTitle) {
			console.log('[ClickStrategy] Resolved to direct child .el-sub-menu__title')
			return directTitle
		}
		// Try any descendant (in case there are wrapper elements)
		const anyTitle = element.querySelector('.el-sub-menu__title') as HTMLElement | null
		if (anyTitle) {
			console.log('[ClickStrategy] Resolved to descendant .el-sub-menu__title')
			return anyTitle
		}
		// Element Plus (Vue 3): may use different class naming
		const plusTitle = element.querySelector('[class*="sub-menu__title"]') as HTMLElement | null
		if (plusTitle) {
			console.log('[ClickStrategy] Resolved to Element Plus sub-menu__title variant')
			return plusTitle
		}
	}

	// Case 2: The element is a <li> with role=menuitem
	if (
		tag === 'LI' &&
		(role === 'menuitem' || role === 'menuitemcheckbox' || role === 'menuitemradio')
	) {
		// Check if this <li> has an el-menu-item class (leaf menu item)
		// For leaf items, clicking the <li> itself works fine
		if (classList.contains('el-menu-item')) {
			console.log('[ClickStrategy] Element is a leaf el-menu-item, no resolution needed')
			return element
		}

		// Check if this <li> contains a sub-menu title anywhere inside
		const subMenuTitle = element.querySelector('.el-sub-menu__title') as HTMLElement | null
		if (subMenuTitle) {
			console.log('[ClickStrategy] Resolved <li> to contained .el-sub-menu__title')
			return subMenuTitle
		}

		// Element Plus variant
		const plusTitle = element.querySelector('[class*="sub-menu__title"]') as HTMLElement | null
		if (plusTitle) {
			console.log('[ClickStrategy] Resolved <li> to Element Plus sub-menu__title variant')
			return plusTitle
		}

		// Last resort: look for any child that acts as a title/trigger
		// Some Element UI versions wrap the title text in a <span> or <div> inside the <li>
		const firstChild = element.firstElementChild as HTMLElement | null
		if (firstChild && firstChild.tagName !== 'UL' && firstChild.tagName !== 'OL') {
			console.log(
				`[ClickStrategy] Resolved <li> to first non-list child: ${firstChild.tagName}.${firstChild.className}`
			)
			return firstChild
		}
	}

	console.log('[ClickStrategy] No resolution applied, using original element')
	return element
}

/**
 * Check if an Element UI sub-menu uses hover mode.
 * Element UI supports `menu-trigger="hover"` for horizontal menus.
 * When hover mode is active, sub-menus respond to mouseenter, not click.
 */
export function isElementUiHoverMenu(element: HTMLElement): boolean {
	// Walk up to find the parent el-menu element
	let parent: HTMLElement | null = element
	while (parent) {
		if (parent.classList.contains('el-menu') && !parent.classList.contains('el-menu--inline')) {
			// Horizontal menus (el-menu--horizontal) default to hover-triggered sub-menus
			if (parent.classList.contains('el-menu--horizontal')) {
				return true
			}
			break
		}
		parent = parent.parentElement
	}
	return false
}

// === Strategy execution ===

function executeNativeOnly(element: HTMLElement): void {
	if (typeof (element as any).click === 'function') {
		;(element as any).click()
	}
}

function executeNativePlusHover(element: HTMLElement): void {
	if (typeof (element as any).click === 'function') {
		;(element as any).click()
	}
	const hoverOpts: MouseEventInit = { view: window, bubbles: true, cancelable: true }
	element.dispatchEvent(new MouseEvent('mouseenter', hoverOpts))
	element.dispatchEvent(new MouseEvent('mouseover', hoverOpts))
}

function executeSyntheticFull(element: HTMLElement): void {
	const rect = element.getBoundingClientRect()
	const cx = rect.left + rect.width / 2
	const cy = rect.top + rect.height / 2

	const pointerOpts: PointerEventInit = {
		bubbles: true,
		cancelable: true,
		clientX: cx,
		clientY: cy,
		pointerType: 'mouse',
		view: window,
	}
	const mouseOpts: MouseEventInit = {
		bubbles: true,
		cancelable: true,
		clientX: cx,
		clientY: cy,
		view: window,
	}

	element.dispatchEvent(new PointerEvent('pointerdown', pointerOpts))
	element.dispatchEvent(new MouseEvent('mousedown', mouseOpts))
	element.dispatchEvent(new PointerEvent('pointerup', pointerOpts))
	element.dispatchEvent(new MouseEvent('mouseup', mouseOpts))
	element.dispatchEvent(new MouseEvent('click', mouseOpts))

	if (typeof (element as any).click === 'function') {
		;(element as any).click()
	}
}

/**
 * Execute the selected click strategy on the given element.
 */
export function executeClickStrategy(element: HTMLElement, strategy: ClickStrategy): void {
	switch (strategy) {
		case ClickStrategy.NativeOnly:
			executeNativeOnly(element)
			break
		case ClickStrategy.NativePlusHover:
			executeNativePlusHover(element)
			break
		case ClickStrategy.SyntheticFull:
			executeSyntheticFull(element)
			break
	}
}

// === Manager (singleton with cached framework detection) ===

let cachedFramework: DetectedFramework | null = null

/**
 * Get the detected framework for the current page, caching the result.
 */
export function getFramework(): DetectedFramework {
	if (cachedFramework === null) {
		cachedFramework = detectFramework()
	}
	return cachedFramework
}

/**
 * Reset the cached framework detection (e.g., after navigation to a new page).
 */
export function resetFrameworkCache(): void {
	cachedFramework = null
}

/**
 * Select the best click strategy for the given element,
 * using the cached framework detection and fast element classification.
 */
export function selectStrategy(element: HTMLElement): ClickStrategy {
	const framework = getFramework()
	const category = classifyElement(element)
	return selectStrategyFor(framework, category)
}
