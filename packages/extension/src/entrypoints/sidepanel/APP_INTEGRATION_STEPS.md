# App.tsx 集成代码修改指南

## 第1步：添加导入语句

在App.tsx的顶部，在现有的导入语句之后添加：

```typescript
// 深度搜索功能导入
import { useDeepSearch } from './hooks/useDeepSearch'
import { DeepSearchProgress } from './components/DeepSearchProgress'
```

**位置**：第1-20行，在其他导入之后

---

## 第2步：在App组件中初始化Hook

在`export default function App() {`函数体内的状态声明部分，添加：

```typescript
  // 深度搜索功能 Hook
  const deepSearch = useDeepSearch()
```

**位置**：找到 `const [view, setView] = useState<View>...` 的地方，在其附近添加

---

## 第3步：在JSX中添加Deep Search进度显示

在 `<main className="flex-1 overflow-hidden flex flex-col">` 内部，在 `{currentTask && ...}` 之后，添加以下代码：

```typescript
              {/* Deep Search Progress Display */}
              {(deepSearch.isRunning || deepSearch.currentEvent) && (
                <div className="border-b px-3 py-2 bg-blue-50">
                  <DeepSearchProgress
                    isRunning={deepSearch.isRunning}
                    progress={deepSearch.progress}
                    currentEvent={deepSearch.currentEvent}
                    onStart={deepSearch.startSearch}
                    onStop={deepSearch.stopSearch}
                  />
                </div>
              )}
```

**位置**：在 `{/* History */}` 注释之前，约第1540行左右

---

## 第4步：可选 - 集成导出完成提示

如果需要在搜索完成时显示下载链接，在 `<footer className="border-t p-3">` 内部顶部添加：

```typescript
              {/* Deep Search Export Notification */}
              {deepSearch.currentEvent?.type === 'search-stop' && deepSearch.currentEvent?.data?.downloadUrl && (
                <div className="mb-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-semibold text-green-800">深度搜索完成！</h4>
                      <p className="text-xs text-green-700">Excel报告和截图已打包下载</p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const downloadUrl = deepSearch.currentEvent?.data?.downloadUrl
                        if (downloadUrl) {
                          const link = document.createElement('a')
                          link.href = downloadUrl
                          link.click()
                        }
                      }}
                    >
                      📥 重新下载
                    </Button>
                  </div>
                </div>
              )}
```

**位置**：在 `{/* Web Knowledge Base Control Buttons */}` 之前

---

## 第5步：处理错误显示（可选）

如果出现错误，可以添加错误提示：

```typescript
              {deepSearch.error && (
                <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600" />
                    <div>
                      <h4 className="text-sm font-semibold text-red-800">搜索出错</h4>
                      <p className="text-xs text-red-700">{deepSearch.error}</p>
                    </div>
                  </div>
                </div>
              )}
```

**位置**：同样在footer顶部

---

## 修改验证清单

完成以上修改后，请检查：

- [ ] DeepSearchProgress组件正确导入
- [ ] useDeepSearch Hook正确初始化
- [ ] 搜索进度组件正确显示
- [ ] 编译无错误（npm run build:ext）
- [ ] 输入框指令能正确触发搜索
- [ ] 搜索进度能正常更新
- [ ] 完成后能正确下载文件

---

## 代码总大小

新增代码约：
- 导入：3行
- Hook初始化：1行
- Progress组件：9行
- 导出提示（可选）：16行
- 错误显示（可选）：11行

**总计**：约40行（不含可选部分约20行）

---

## 调试技巧

### 1. 检查Hook初始化

在浏览器控制台输入：
```javascript
// 会看到DeepSearch初始化日志
```

### 2. 监听事件

如需调试事件，可以在useDeepSearch Hook中添加日志：

```typescript
// 在hook中的setState后添加
console.log('[useDeepSearch] State updated:', newState)
```

### 3. 检查导入路径

确保导入路径正确：
- `./hooks/useDeepSearch` - Hook位置
- `./components/DeepSearchProgress` - 组件位置

---

## 常见问题

### Q: 修改后编译失败？
A: 检查导入路径是否正确，确保文件确实存在在指定位置

### Q: DeepSearchProgress组件没有显示？
A: 确认条件语句中的 `deepSearch.isRunning || deepSearch.currentEvent` 是否为真

### Q: 搜索没有开始？
A: 检查是否在输入框中输入了正确的指令

---

## 完整集成时间线

1. **添加导入** - 1分钟
2. **初始化Hook** - 1分钟
3. **添加进度组件** - 2分钟
4. **编译和测试** - 5分钟
5. **调试和优化** - 5分钟

**总计**：约10-15分钟

---

## 下一步

完成App.tsx的集成后：

1. 编译项目：`npm run build:ext`
2. 测试搜索功能
3. 进行集成测试
4. 连接安全捕获脚本（见下一个任务）
