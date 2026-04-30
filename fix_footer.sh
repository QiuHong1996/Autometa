#!/bin/bash

file="packages/extension/src/entrypoints/sidepanel/App.tsx"

# Create the buttons code as a separate file
cat > /tmp/buttons.txt << 'BUTTONS'
			{/* Web Knowledge Base Control Buttons */}
			{webKBState.isRunning && (
				<div className="mb-3 flex gap-2">
					<Button
						size="sm"
						variant="outline"
						onClick={() => {
							const previousPageId = prompt('请输入上一个网页编码ID（如果是第一个页面，输入"无"）：', '无')
							if (previousPageId === null) return
							const action = prompt('请输入动作描述（如：点击按钮、手动操作等）：', '手动操作')
							if (action === null) return
							recordCurrentPage(previousPageId || '无', action || '手动操作').catch((error) => {
								console.error('[SidePanel] 手动记录页面失败:', error)
								alert(`手动记录页面失败: ${error}`)
							})
						}}
						className="flex-1"
					>
						📝 记录当前页面
					</Button>
					<Button
						size="sm"
						variant="destructive"
						onClick={() => {
							if (confirm('确定要结束网页知识库并生成报告吗？')) {
								handleStopWebKnowledgeBase()
							}
						}}
						className="flex-1"
					>
						🛑 结束并生成报告
					</Button>
				</div>
			)}
BUTTONS

# Use awk to insert the buttons
awk '
/<footer className="border-t p-3">/ {
    print $0
    while((getline line < "/tmp/buttons.txt") > 0) {
        print line
    }
    close("/tmp/buttons.txt")
    next
}
{print}
' "$file" > "$file.new" && mv "$file.new" "$file"

rm /tmp/buttons.txt
echo "Footer fixed!"
