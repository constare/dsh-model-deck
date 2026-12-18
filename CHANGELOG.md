# Changelog · dsh-model-deck

## 0.0.119 — 合并模型已删供应商防护 + 主题页 Hero 推理等级实时跟随

把版本号抬到 **0.0.119**（**已发布**，快照 `00-版本控制\dsh-model-deck-V0.0.119`）。本版包含 0.0.118 的全部内容（主题页签方案 B · 默认主题、0.0.117 及更早的全部内容），另修两处用户报告的 bug；相对 0.0.118，`index.js` / `restart-macos.js` 未改动。2026-12-18 已推 GitHub main（`33a7f51`）+ tag `v0.0.119`，Actions `Publish to npm` run `50288803182` success，npm `latest` = `0.0.119`（带 SLSA provenance）。

### 改了什么

- **`package.json`**：`version` → `0.0.119`。
- **`client.js`**：`CLIENT_BUILD` → `'0.0.119'`（设置页「关于作者」版本号读这个常量，必须与 `package.json` 一致）。
- **发布资料**：`package.json` 增加 `"author": "constare"`；README 顶部 `version` 徽章更新到 `0.0.119`，补 GitHub / npm 的 `constare` 维护者与包页链接；`AGENTS.md` 记录 GitHub / npm 发布账号固定为 `constare`（后续不用再问）；脱敏扫描 HIGH 0 / LOW 0、opaque 17 张图人工复核无密钥，快照与 GitHub 工作副本逐文件校验 PASS。

### 修复一 · 合并模型：当前模型已不在目录（供应商被删 / 无 currentChoice）时的父条目重建防护

- **来源**：用户报告「以前删除了模型供应商（父供应商），旧对话点开模型选择会卡在提供方列表点不动；合并模型开着，要开关一下才正常，或关掉合并选个最新模型才恢复」。
- **宿主的实际行为（DSH 0.3.0-rc.4，rc.3 的 `dsh-client-ui-model-selection` 与 rc.4 仅 CSS 哈希不同）**：`currentChoice === undefined` 时，`show()` 直接打开模型列表（`MODEL_PANE`），不经过根面板；列表里没有 `aria-checked="true"` 的选中行，`activeModelIndex = 0` → 第一行带 `data-highlighted` / `optionActive`。
- **插件侧确定的 bug**：`ensureSurface()` 原来把「既不是选中行、也没有 `data-highlighted`」的第一行当模板；没有选中行时模板从第 2 行开始。鼠标移进合成的父条目时 `clearHostHighlight()` 摘掉宿主第一行的高亮；下一次 `scan()`（任何宿主重渲染/面板变化都会触发）就把模板换成第 1 行 → `state.template !== template` → `rebuild()` 把整批父条目 + 返回键 + 标题条重建。旧版在「hover 父条目 → scan」后父条目节点被替换（`same:false, connected:false`），重建落在指针按下/聚焦期间就会吞掉这次点击或丢焦点；开关一下合并会 `forget()` + 重建，选一个有效模型后 `aria-checked="true"` 的选中行让模板不再随高亮跳，所以两种操作都会恢复。
- **`client.js` 修复**（`ensureSurface()`）：
  1. 模板优先复用仍然可用（连接在菜单里、非选中）的 `state.template`；首次挑选时在「非选中」行里取中性行中的**最后一条**，第一行高亮被清除/恢复都不再推动模板换人；`rowFrom()` 本来就会清掉 `selected` / `optionActive` / `data-highlighted`，克隆安全性不变。
  2. 直接打开的模型子页（没经过 `arrangeRootPane` / `syncEffort`）在合并折叠时补上 `data-dmk-deck-surface` 与 `--dmk-pane-width`；关掉合并且该面板不是根面板安排过的表面时摘掉这条标记，交还宿主平铺列表。
- **验证**：新增 `00-date/01-工具/04-分析探针/v166-merge-stale-template-test-20261218.mjs`（rc.4 形状的 group 列表、无选中行、首行高亮、真实鼠标）：旧 `client.js` **6/10**（hover 清高亮后 scan 重建、恢复高亮后再 scan 再重建、缺 `data-dmk-deck-surface`，以及「按住父条目期间遇到 scan → 同一次点击被吞、面板不展开」失败），修复后 **10/10**；`v112-merge-rerender-test` **7/7**；v226 / v228 / v229 / v230 / v221 / v198（带 `merge=1`）重跑无 JS 报错。`node --check client.js` exit 0。
- **边界**：本地复刻台已证明「无当前模型时，hover 清掉宿主首行高亮 → 后续 scan 换模板并整批重建父条目 → 若重建落在 mousedown/mouseup 之间，同一次点击被吞、面板停在父条目列表」这条链；用户实机里那次 scan 由宿主哪一个重渲染触发无法在本机离线复刻（与实机 DSH/旧会话状态有关）。修复后同场景 10/10。若要实机确认，需重开 DSH 加载新 `client.js` 后在旧会话再试一次。修复前备份：`00-date/03-缓存/v166-merge-stale-pre-20261218/client.js`；修复副本：`00-date/03-缓存/v166-merge-stale-fix/client.js`。

### 修复二 · 主题页 Hero 预览：拖动时「推理等级」行实时跟随

- **来源**：用户截图（设置 → 滑块设置 → 主题，Hero 预览）指出拖动 Hero 滑轨时「推理等级」仍显示 `Max`，要求「拖动的时候思考档位也要跟着变」。
- **原因**：`themeDeck()` 里 Hero 的 `推理等级` 值是一个写死 `'Max'` 的静态 span；`bindRowRail` 的 `onPreview` / `onSettle` 只更新了滑轨的 `aria-valuenow` / `aria-valuetext`，从没改这个可见节点。初始 `themeHeroIndex = 8` 但静态文字是 `Max`，而 `LIVE_PREVIEW_LEVELS[8].label` 原为 `极限`，初始值本身也对不上。
- **`client.js` 修复**：
  1. `LIVE_PREVIEW_LEVELS` 最后一档 label 改为 `Max`（九档：默认 / 关闭 / 极简 / 低 / 中 / 高 / 极高 / 最大 / Max），与初始可见值、真实满档命名一致；
  2. Hero 的「推理等级」值加 `data-dmk-theme-effort-value="hero"`，初始取末档 label；
  3. 新增 `paintThemeEffort(index)`：`onPreview`（按下 / 每次 pointermove）、`onSettle`（松手 / 键盘）和初始挂载都会把它写成当前档位；只改预览文字，不提交真实会话的 `reasoningEffort`，卡片静态预览仍固定 8 档。
- **验证**：新增 `00-date/01-工具/04-分析探针/v167-theme-effort-label-test-20261218.mjs`（真实鼠标按住→移动→读取→再移动→松手 + 键盘 Home/End/ArrowRight）：旧 `client.js` 无实时值节点（3/12），修复后 **12/12**；拖动过程中（未松手）「推理等级」依次显示 最大 → 中 → 关闭 → 极高，与 `aria-valuetext` 完全同步；松手保持 极高；键盘 End → Max、Home → 默认、→ → 关闭；真实会话 `reasoningEffort` 未变；无 JS 报错。`node --check client.js` exit 0。截图：`00-date/03-缓存/v167-theme-effort-initial.png`、`v167-theme-effort-dragging.png`、`v167-theme-effort-after-drag.png`。修复前备份：`00-date/03-缓存/v167-theme-effort-pre-20261218/client.js`；修复副本：`00-date/03-缓存/v167-theme-effort-fix/client.js`。

## 0.0.118 — 主题页签（方案 B · 默认主题）+ 版本迭代（本地开发基线）

把本地工作区版本号抬到 **0.0.118**（**开发基线，未发布、未切快照**），并按用户选定的**方案 B 实装「主题」页签 —— 只保留「默认」主题**。本版包含 0.0.117 的全部内容（0.0.116 的 macOS「记忆窗口大小」启动修复、macOS「重启 DSH」、中文 / English 界面语言切换、2026-12-17 晚全项目审计 29 组修复，以及中文语言行标题 `语言 Language`）。`index.js` / `restart-macos.js` 未改动；Windows 窗口启动脚本与 WMI 重启函数体仍逐字符未变。

### 改了什么

- **`package.json`**：`version` → `0.0.118`。
- **`client.js`**：`CLIENT_BUILD` → `'0.0.118'`（设置页「关于作者」版本号读这个常量，必须与 `package.json` 一致）。
- **主题页签（方案 B · 只保留「默认」）**：
  - 移除「开发中」占位页；布局改自用户选定的方案 B（实机 564px 内容区重排）：顶部 `全部主题 / 当前仅提供「默认」主题。`，Hero 当前主题卡（ eyebrow、标题 `默认`、描述 `透明水晶滑轨，跟随 DSH 深浅色。`、4 色板、`应用主题 / 当前使用` + `查看皮肤 →`），下方两列主题网格只保留 **1 张「默认」卡**（564px 下每卡 277px，一行可放两个主题）。没有其它 5 个示例主题、没有筛选 chip。
  - **「默认」是唯一主题，皮肤独立**（v156 按用户反馈调整）：总开关开着，主题页就一直是「使用中」；换皮肤不再让主题页变成「主题预览 / 应用主题」。`当前使用` 固定禁用，点卡片 / 按钮不改皮肤；`查看皮肤 →` 切到「皮肤」页签；总开关关闭时显示 `主题预览`，按钮禁用 + `title` 提示 `请先开启顶部总开关`，卡片禁用 / `使用中` 隐藏。
  - 顶部状态胶囊：主题页签且插件启用显示 `当前启用 · 默认`（不随皮肤变）；皮肤页 / 其它页签仍显示实际皮肤名；总开关关闭 / 熔断仍走原有文案。
  - **两处预览是真 Rail，实时跟随当前皮肤**（v156 初版；v157 再分出 Hero 可拖 / 卡片静态，见下）：Hero / 卡片各用 `buildRail()` 建一条真滑轨，满档绘制；两条都在 `RAILS` 里，切皮肤时 `applySkinToAll()` 一起换皮；`paintAll()` 测量刻度，切到主题页也重画 / 重新量。预览的「皮肤」行、Hero 说明、卡片 meta 同步：透明水晶 → `默认` + 原主题文案（色板保留）；其它内置 → 皮肤名 + `SKIN_DESCRIPTIONS`（色板隐藏）；用户皮肤 → 用户名字 / 描述（挂 `data-dmk-i18n-skip`，英文下不误翻）；总开关关闭 → 预览退回 DSH 原生 `极简`。卸载时清理 `RAILS` / `LIVE_BALLS` 与 DOM。预览面板与文字全部用 DSH token，深浅色自动跟随。
  - **Hero 可拖 / 卡片静态皮肤（v157，2026-12-18 用户反馈）**：Hero（上方正在展示的框）绑定 `bindRowRail()`，是唯一可交互的预览——`role=slider`、`tabIndex=0`、`pointer-events:auto`、`cursor:grab`，可拖动（及键盘微调）滑块到任意档位，松手吸附；`themeHeroIndex` 本地保存档位，切肤 / 切页签 / 关开总开关都保留；不写真实 `reasoningEffort`。总开关关闭时 `interactive=false`、`tabIndex=-1`、wrapper `pointer-events:none`。Hero 内部的团队开关 / 模型 / 皮肤 / 推理等级行全是展示用 `span/div`（无点击处理，各自 `aria-hidden`），点它们 / 活跃卡片 / 禁用「当前使用」都不改皮肤或状态。卡片（箭头所指「默认」卡）是静态皮肤快照：真 Rail 渲染但 `interactive=false`、不绑指针 / 键盘、`tabIndex=-1`、无 role、`aria-hidden`、wrapper `pointer-events:none`；从 `LIVE_BALLS` 摘掉星球 / 关闭球，只由 `paintAll()` 与贴图解码完成后 `draw()` 一帧；CSS 动画（含 `::before / ::after`）`animation-play-state: paused !important` 冻结；卡片固定满档不随拖动，切皮肤时仍更新皮肤。Hero 拖拽 detach 进清理。两列 277px、当前皮肤联动、用户皮肤 / 英文映射、主题始终使用中均保持不变。
  - **两列卡片尺寸优化（v155，2026-12-18 用户反馈「优化显示大小，一行能放两个主题」）**：主题网格三列 → 两列（`gap` 10px，564px 下 277px × 2）；卡片 / 缩略 deck 的字号、内边距、徽标、色板、滑轨整体放大；卡片预览恢复完整 `DeepSeek V4.1 Flash 1214 cc` 与 chevron。一行两卡实测 277 + 10 + 277 = 564，同排不换行。
  - i18n：新增主题页需要的 `I18N_EN` 映射（Hero / 卡片 / 预览标签 / `当前启用 · 默认` → `Active · Default`）；英文主题页零中文残留。没有新增 localStorage 键。
- **文档同步**：`01-Chen\02-开发日志\01-项目对话.md` / `02-版本控制.md` / `03-要求.md` / `04-新窗口提示词.md` 与 `01-Chen\03-本机为准与发版规则.md` 的当前版本改为 0.0.118 并追加本版记录；`README.md` 增加主题页说明（顶部 `version` 徽章保持 `0.0.114` 已发布版本，市场截图、DSH 兼容性说明与 0.0.117 相同）。
- **仅本地开发基线**：0.0.118 未切快照、未发 npm、未推 GitHub；最新快照仍是 V0.0.114，npm latest 仍是 0.0.114，GitHub main 最新仍是截图素材提交 `74c8f11`（package 0.0.114）。**ego UI 本轮用 `task.newPage()` 绕过 bench p1 的 `Not allowed` 后已复跑**（主题页 + 相关设置套件）；真机重启验收待补。
- 迭代前备份：`00-date\03-缓存\v118-pre-version-bump-20261217\`（版本号迭代前）、`00-date\03-缓存\v154-theme-tab-pre-20261217\`（主题页实装前）、`00-date\03-缓存\v155-theme-two-col-pre-20261218\`（两列尺寸调整前）、`00-date\03-缓存\v156-theme-live-preview-pre-20261218\`（真 Rail 实时预览改造前）与 `00-date\03-缓存\v157-theme-drag-hero-pre-20261218\`（Hero 可拖 / 卡片静态改造前）。

### 验证

- `node --check index.js` / `client.js` / `restart-macos.js` exit 0；`v195-client-build-drift-check-20261213.mjs` → `OK: CLIENT_BUILD = package.json version = 0.0.118`。
- 主题页回归（bench，宿主宽 564，真实 `client.js`；v157 新交互）：`v154-theme-tab-check-20261217.mjs` **22/22**（占位移除 / 只有 1 张卡 + 2 条真 Rail / 非透明水晶皮肤仍「使用中」且两处预览跟随 / 查看皮肤切页签 / **Hero 可拖：真实鼠标拖动 85%→22%，ratio 1→0.25、index 8→2，卡片仍 1/8，真实 `reasoningEffort` 保持 ultra** / **卡片静态：`pointer-events:none`、动画 paused、拖它无效** / 点 toggle / 行 / 卡片 / 禁用按钮无效果 / 主题页可见时实时换肤 / 总开关关 → 预览 + native + 提示 / 开回恢复 / 浅色 token 翻转 / 无 JS 错误）；`v154-theme-en-check-20261217.mjs`：英文主题页无中文残留、`Active · Default`、`Current theme · In use`、无 fuse。
- **Hero 拖动 / 卡片静态（v157）**：独立探针实测 Hero `role=slider` / `tabIndex=0` / `pointer-events:auto` / `cursor:grab` / fill 动画 running；卡片 `tabIndex=-1` / 无 role / `aria-hidden` / `pointer-events:none` / 动画 paused；切 aurora 后 Hero 保持 0.25（index 2）且动画 running、卡片 aurora 满档 paused；切 planet 后卡片 `planetcanvas display:block` 静态太阳、Hero 0.25 月球；总开关关 Hero `tabIndex=-1` + pointer-events none；卸载探针无 errors / warns。截图 `v157-theme-after-drag.png` / `v157-theme-aurora-dragged.png` / `v157-theme-planet-dragged.png`。详见 `00-date\03-缓存\v157-theme-drag-static-validation-20261218.md`。
- **真 Rail 实时预览（v156）**：新增 `v156-theme-live-preview-check-20261218.mjs` **9/9**：crystal → aurora → planet 实时换肤（两处 rail 的 `data-dmk-skin`、标签、说明、色板一起变；planet canvas 激活）、aurora 刻度 28.35px / 25.23px、`查看皮肤 →` 后头部切回实际皮肤名、英文 Aurora 零中文残留、英文切回 crystal 正常、无 errors / warns / fuse；`v155-theme-two-col-check-20261218.mjs` 更新刻度断言后 **10/10**（277×161 卡、两列 277+10+277、track 232×30）。用户皮肤探针：`user-sea-salt` 两条 rail 同步、中文 / 英文下名称与描述均为用户原文（skip=1）、无报错。
- 两列版重跑 `v154-theme-tab-check` **15/15**、新增 `v155-theme-two-col-check-20261218.mjs` **10/10**；几何：564 内容区 `grid-template-columns: 277px 277px`，卡片 **277×161**、deck 255×94、track 232×30，卡片模型值 152px 完整显示；临时克隆第二张卡实测同一行（y=420）贴合到 x=1674 网格右缘（bench 1700 视口），同排不换行；430 宽 bench 两列各 210px、主题 / 卡片无横向溢出；`node --check` / drift OK。详见 `00-date\03-缓存\v155-theme-two-col-verification-20261218.md`。
- 相关回归：`test-other.mjs` **53/53**、`accept-boxed.mjs` **27/27**、`test-defaults.mjs` **19/19**、`v116-i18n-dsh-locale-check` **27/27**、`v116-i18n-menu-style-check` **12/12**、`v117-i18n-pattern-check` **20/20**、`v117-code-audit-host-check` **16/16**、`v097-index-smoke.mjs` SMOKE OK（6 路由）；`test-other-scroll.mjs` **17/18**（唯一失败为 0.0.116 审计已注明的文案精简后旧期望）。
- `v116-i18n-check` 的英文主题页检查 `English theme tab has no untranslated Chinese text :: []` 通过；之后在 bench 里切换语言时命中**既有重排风暴**（打开根模型菜单时切语言，`重排风暴：2 秒内重排 140 次`），已在改动前 `client.js` 的 `bench-v154-baseline.html` 上复现同样 fuse，不是主题页引入。因此本版另用「根菜单关闭」路径做了英文主题页验证。完整说明、各套件结果与 bench 适配记录见 `00-date\03-缓存\v154-theme-tab-verification-20261218.md`。
- 版本号迭代后其余项目仍保持上轮结果：`v116-mac-window-boot-check-20261217.mjs` **24/24**、`v223-window-boot-check-20261214.mjs` **20/20**、`v116-mac-restart-check-20261217.mjs` **20/20**、`check-mode.mjs` ALL PASS、`host-test.mjs` 57 passed / 0 failed、`v097-test-ladder.js` ALL PASS、`v117-user-skin-persistence-check-20261217.mjs` **7/7**、`v203-manifest-integrity.py` 27 条缺失 0；`secret-scan.ps1 -Path 02-dsh-model-deck -ListOpaque` exit 0（HIGH 0 / LOW 0）；17 个 opaque 二进制与 GitHub 工作副本 `00-date\06-上架\repo` 逐文件 SHA256 全等（无新增二进制），报告 `00-date\03-缓存\secret-scan-v118-20261217.json`。
- 详细日志：`00-date\03-缓存\v118-verification-20261217\`（版本号迭代）、`00-date\03-缓存\v154-audits\`（i18n / 设置套件适配日志）、`00-date\03-缓存\v157-theme-drag-static-validation-20261218.md`（当前主题页行为 / 验证，含 `v157-theme-before-drag.png` / `v157-theme-after-drag.png` / `v157-theme-aurora-dragged.png` / `v157-theme-planet-dragged.png` 等）、`v156-theme-live-preview-verification-20261218.md`（皮肤联动记录）。0.0.116 / 0.0.117 的其余验证记录保留在下方；真机 UI 回归待补。

## 0.0.117 — 版本迭代（本地开发基线）

把本地工作区版本号抬到 **0.0.117**（**开发基线，未发布、未切快照**）。本版包含 0.0.116 的全部内容：macOS「记忆窗口大小」启动修复（含 2026-12-17 晚审计的 inner 延迟复核修正）、macOS「重启 DSH」支持、中文 / English 界面语言切换，以及 2026-12-17 晚全项目代码审计修复的 29 组逻辑 / 安全 / 中英文问题（详见下方 0.0.116 条目与 `00-date\03-缓存\v116-code-audit-fixes-20261217.md`）。版本号常量（`package.json` `version`、`client.js` `CLIENT_BUILD`）抬到 0.0.117；另外按用户要求，中文界面「语言」行标题改为双语 **`语言 Language`**（英文界面仍为 `Language`）。Windows 窗口启动脚本与 WMI 重启函数体仍逐字符未变。

### 改了什么

- **`package.json`**：`version` → `0.0.117`。
- **`client.js`**：`CLIENT_BUILD` → `'0.0.117'`（设置页「关于作者」版本号读这个常量，必须与 `package.json` 一致）。
- **中文界面「语言」行标题双语显示**：`refreshLanguageRow()` 与 `otherLanguageRow()` 初始渲染同步改为中文 `语言 Language`、英文 `Language`；说明文字、右侧语言 pill、搜索关键词（`语言` / `language`）不变。对应更新 `v116-i18n-check-20261217.mjs`（中文态断言 `语言 Language`、正文不再误报 `Language` 为英文残留；英文态仍断言无中文且为 `Language`）。
- README 顶部 `version` 徽章保持 `0.0.114`（已发布版本）；市场截图、DSH 兼容性说明与 0.0.116 相同。
- **仅本地开发基线**：0.0.117 未切快照、未发 npm、未推 GitHub；最新快照仍是 V0.0.114，npm latest 仍是 0.0.114，GitHub main 最新仍是截图素材提交 `74c8f11`（package 0.0.114）。**ego UI 套件在 0.0.116 审计时因 task space `Not allowed` 未复跑；本版沿用同样的未复跑状态，真机 UI 回归待补。**

### 验证

- `node --check index.js` / `client.js` exit 0；`v195-client-build-drift-check-20261213.mjs` → `OK: CLIENT_BUILD = package.json version = 0.0.117`。
- 0.0.116 的验证记录保留在下方（host 16/16、i18n VM 20/20、Mac 启动 24/24、Windows 20/20、Mac 重启 20/20、index smoke OK、secret-scan exit 0）；本版除版本常量外只改语言行标题与对应测试断言。ego UI 套件本轮未复跑（task space `Not allowed`）。
- 用户导入皮肤跨更新 / 卸载 / 重装保留核查：新增 `v117-user-skin-persistence-check-20261217.mjs` **7/7**（导入 → 全新 host 模块重载 = 模拟卸载重装 → 仍在列表且 CSS 完整 → 手动删除 → 目录消失、重装后不再出现）；同时只读核对当前 `DSH_HOME=C:\Users\Chen\.dsh` 下 `skins\t14-slate`（测试14 石板）正常列出。结论：用户皮肤存于 `<DSH_HOME>/dsh-model-deck/skins/`（插件包外），DSH `removeBundle` 只对 profile 包执行 `pnpm remove`，不碰该目录；详见 `00-date\03-缓存\v117-user-skin-persistence-20261217.md`。README 更新 / 卸载说明补充「只有手动删除才消失、重装自动读回」。

## 0.0.116 — 版本迭代 + macOS 适配 + 中英文界面（本地开发基线）

把本地工作区版本号抬到 **0.0.116**（**开发基线，未发布、未切快照**）。本版包含 0.0.115 的全部内容：DSH 0.3.0-rc.3 兼容性核查（无需改代码，插件仍正常加载）、插件市场换成 02-新方案 的 8 张新截图（已推 GitHub main `74c8f11`）、0.0.114 已发布的全部内容（其他设置内部滚动、0.0.112 修复与开关默认关闭一次性复位、隐藏发现组总开关修复、合并模型重渲染自愈、重启辅助脚本 v1.2 说明）。**本版另修复 macOS「记忆窗口大小」启动异常、新增 macOS「重启 DSH」支持，并新增中文 / English 界面语言切换（默认跟随 DSH 语言）；Windows 的窗口脚本与 WMI 重启函数体均逐字符不变。**

### 改了什么

- **`package.json`**：`version` → `0.0.116`。
- **`client.js`**：`CLIENT_BUILD` → `'0.0.116'`（设置页「关于作者」版本号读这个常量，必须与 `package.json` 一致）。
- README 顶部 `version` 徽章保持 `0.0.114`（已发布版本）；市场截图、DSH 兼容性说明与 0.0.115 相同。
- **macOS「记忆窗口大小」启动修复（`index.js`）**：
  - 原因：macOS Electron 的 `window.resizeTo()` 同一 tick 先更新 outer，inner 要下一帧才变；旧 `applySize()` 立刻回读并二次 `resizeTo`，再叠加 `resize` 上的 guard 反复补偿，窗口在两个尺寸间来回跳，并把中间尺寸写进 `window-size`（Mac 上实际记录到 1148×600 / 1016×600 / 1280×668 / 1280×600）。
  - 修复：`WINDOW_BOOT_SCRIPT_WINDOWS` 原样保留旧脚本（0.0.103–0.0.115 字节不变）；`WINDOW_BOOT_SCRIPT_MACOS` 用 Mac 侧提供的修复版：原生最小 520×600、动态量边框、单次 `resizeTo` + 异步复核（180ms 后每 240ms、最多 4 次、2.5s 截止）、还原期间 `save()` 不写中间尺寸、`pointerdown` / `keydown` 立即停手。`WINDOW_BOOT_SCRIPT` 按 `process.platform === 'darwin'` 二选一。
  - 新增 `v116-mac-window-boot-check-20261217.mjs`（虚拟时钟重放 4 个真实坏记录 + 当前存储 + 带边框 overshoot + 用户输入中止 + 关闭 / 过小记录 + darwin 平台选中 Mac 脚本）；`v223-window-boot-check-20261214.mjs` 改为显式验证 Windows 脚本。
- **macOS「重启 DSH」支持（分离实现，2026-12-17）**：
  - 新增只属于 macOS 的 `restart-macos.js`（host 侧）：`MAC_RESTART_SCRIPT`（helper shell，`open -a` 前用 `env -i` 清掉 `ELECTRON_RUN_AS_NODE` / `NODE_CHANNEL_FD` / `DSH_*`，SIGTERM→SIGKILL，等旧 main 退出后重开并确认新 main 存活 1.5s，日志 `~/.dsh/dsh-model-deck/restart.log`）、`readProcessCommand`、`macRestartTargets`、`restartDshProcessMac`。`package.json` `files` 增加 `restart-macos.js`。
  - `index.js`：原 Windows WMI 重启函数改名为 `restartDshProcessWindows`（函数体逐字符未变）；新增 `restartDshProcess` 平台分发（`darwin` → Mac 模块，其余 → Windows）；`restartSupport()` 增 `darwin` 分支；`/api/model-deck.restart` 响应补 `platform` / `detail`，保留原 `wmi` 字段。index.js 重新导出 Mac 函数，Mac 侧 `test-mac-restart.mjs` 可直接使用。
  - `client.js`：新增 Mac 专属 `isMacRestartClient()` / `armMacRestartWatchdog()`（成功返回后 12 秒若页面还活着，恢复按钮并提示查看 `restart.log`）；Mac 的「不能自动重启」文案单独处理。Windows 文案和原流程不变（不注册 watchdog）。
- **中文 / English 界面语言切换（默认跟随 DSH 语言，2026-12-17）**：
  - 其他设置 → 更多设置新增「语言」行（菜单行，不是开关）：右侧是**自然宽度的 pill 触发按钮**（文案按内容收缩，中文时只有「中文」那么宽；chevron 折叠图标在按钮内部）；点击弹出 `role="menu"` 的三个 `menuitemradio`：**跟随DSH**（默认）/ **中文** / **English**；支持方向键、Home/End、Enter、Esc 与点击外部关闭；当前选项带勾选，跟随DSH 右侧显示当前实际语言。总开关关掉时语言行仍可切换。
  - 语言选择单独存 `dsh-model-deck:language`（`auto` / `zh` / `en`），缺失或未知值一律按 `auto`；**既不参与 `other-defaults:v1` 等默认值迁移，也不会被总开关复位**，升级插件后保留。`auto`（菜单项已按用户要求改叫「跟随DSH」/「Follow DSH」，比「跟随系统」更准确）= 跟随 **DSH 当前语言**：读 DSH `client-locale` 服务（`ctx.get('locale')` / LocaleRuntime `getLocale()`）的 `active`，并 `subscribe()` 跟随 DSH 设置里的语言切换；DSH 中文（`zh` / `zh-TW` 等 `zh*`）→ 中文，DSH 英文 → English，DSH 其它语言（`ja` / `es` / `fr` / `de` / `ru` / `pt` 及外部语言包）→ English。手动 `zh` / `en` 始终覆盖 DSH 语言，且不受后续 DSH locale 切换影响。locale 服务尚未就绪时前 10 秒每 500ms 重试订阅；仅在服务不可用（bench / 旧宿主）时回退 `<html lang>`（仅真 DSH）/ `navigator.languages`。
  - English 覆盖：设置页全部页签（皮肤 / 导入 / 主题 / 其他设置 / 关于作者 / 致谢）、24 款内置皮肤的名称与描述、分类、根菜单皮肤子菜单、全部确认框 / 提示 / 状态行 / 无障碍标签；根菜单皮肤搜索支持英文名 / 描述；`window.confirm` 与「制作一个皮肤」提示词也按语言输出；`client.js` 的 `I18N_EN` + 动态文案 pattern 负责翻译，`I18N_PATTERNS` 处理计数 / 状态拼接。
  - 语言菜单细节（用户选定方案 01）：pill **自然宽度**（不固定 228px），中文 / English 时很窄，只有「跟随DSH」/「Follow DSH」才变长；折叠 chevron **在 pill 按钮内部**，点击按钮打开菜单；菜单**右缘对齐 pill 右缘**、向左展开，并夹在设置面板内（不再悬在面板外 / 压住滚动条）；菜单背景保持**不透明实色**（深色 #2b2d33 / 浅色 #ffffff），inline `!important` 写死 background / opacity / backdrop-filter，清掉背景图，不受壁纸插件影响。
  - 「跟随DSH」右侧的实际语言提示按 **DSH 当前语言** 计算（`followDshLanguage()`），不再误用插件当前显式语言：DSH 中文 + 手动 English 时提示「中文」（修复前会错显 English）；DSH 英文 / 其它语言 + 手动中文时提示 English。
  - 根模型菜单里三行宿主渲染的标签也随插件语言定向本地化：`模型 ↔ Model`、`推理等级 ↔ Effort`、`智能体团队协作 ↔ Agent teamwork`（英文采用 DSH 自己的 en 词典 `menu.model` / `menu.effort` / `agent-team.command.title`；bench 旧文案「启用智能体团队协作」→ `Enable agent teamwork`）。只改标签文字，不动模型名、档位值；用 `data-dmk-root-label` 标记 + 双向映射（覆盖 DSH 内置的 zh / en / ja / es / fr / de / ru / pt 标签），宿主换语言 / React 重绘也能跟随；克隆皮肤行时摘掉标记避免串扰；总开关关闭 / 卸载时把标签还给宿主当前语言并摘标记。
  - DOM 翻译层只处理插件自己的节点（`.dmk-*`、皮肤行、对话框、`data-dmk-*` 行），**不翻宿主自己的模型列表 / 团队行**；原始中文保存在 `WeakMap`，切回中文逐字还原；`MutationObserver` 只增量翻译新增 / 修改的插件节点，不全量扫描聊天正文。
  - 「更多设置」现有 3 行：语言 + 2 个开关；计数改为「共 6 项设置」「更多设置 3 项 · N 项已开启」（已开启只数 2 个开关；语言不是开关）；相关测试同步更新。
- **设置文案精简 + 英文审校 + 弹窗 / 宿主错误翻译补漏（2026-12-17 晚）**：
  - 设置页各开关说明改为「最短能说清功能」的一句话，删掉 CSS / 像素 / 内部变量等实现细节：如箭头所指「隐藏新会话按钮」从「把左侧栏的「新会话」按钮藏起来（注入 CSS，不改 DSH 源码）；关掉后立刻恢复。」改为 **「隐藏左侧栏的「新会话」按钮。」**（英文 **“Hide the ‘New Session’ button in the left sidebar.”**）；其余 6 项同步精简（合并模型 / 记忆窗口大小 / 语言 / 隐藏自动发现的模型组 / 重启 DSH / 新会话默认完全权限），危险区说明与底部脚注也收紧。
  - 英文全部重写为自然、专业的产品文案：去掉翻译腔和 AI 味（例：`Remember the current window size and restore it on the next launch.`、`Show the Restart button.`、`New sessions use full access by default, so actions run without asking for approval.`）；同步更新全权限确认框、导入安全提醒、重启确认 / 不可用 / watchdog、切换手动确认、原生 `confirm` 和皮肤制作提示词的英文。
  - **修复弹窗漏翻**：重启不可用弹窗此前把宿主返回的中文 `reason` 与中文手动重启说明直接拼成一句，DOM 词典匹配不到 → 英文界面仍出现中文（`当前不是 Windows / macOS 桌面端。请手动完全退出 DSH…`）。现在宿主 `reason` 先经 `translateHostMessage()` 翻译，再按语言拼接；重启弹窗的 title / description / 按钮改为 `tr()` 显式双语，英文模式下不再依赖 DOM 观察器兜底。
  - 新增 `HOST_MSG_EN` + `HOST_MSG_PATTERNS`：覆盖 `index.js` / `restart-macos.js` 返回的全部中文错误与不可用原因（皮肤 CSS / JSON 校验、体积 / 数量 / 路径 / 导入 / 删除 / 重启等 64 条静态与动态模板），随状态行、错误行、弹窗一起翻译，不再漏中文。
  - 新增审计：`v116-i18n-copy-dialog-check-20261217.mjs`（7 项中英文案逐字校验 + 长度约束 + 导入安全 / 重启不可用 / 全权限弹窗零中文 + 64 条宿主错误样本全部英文）**17/17**；`v116-i18n-dialogs-extra-check-20261217.mjs`（覆盖原生 confirm / 重启确认 / 切换手动 / 根菜单确认）。
  - 写进 `AGENTS.md`「中英双语规则」：中文是源文案；以后在中文环境加/改任何用户可见中文，必须同步 `I18N_EN` / `I18N_PATTERNS` / `tr()` / `HOST_MSG_EN` 的英文，新增弹窗/宿主错误要把样本加进审计；设置项说明保持一句话、不写实现细节。
- **全项目代码审计与修复（2026-12-17 晚，详见 `00-date\03-缓存\v116-code-audit-fixes-20261217.md`）**：
  - 由 Lead + 5 个只读审计任务（host / 设置与状态 / 根菜单与拖拽 / 导入删除与子菜单 / i18n）覆盖 `index.js`、`client.js`、`restart-macos.js`；本轮修复 29 组逻辑 / 安全 / 中英文问题。
  - **导入与安全**：ZIP 里 >256KB 的非皮肤文件（如 300KB `preview.png`）不再因先解压而抛 `RangeError`、整包失败；ZIP 外层容器目录允许空格 / 中文（`My Skin/skin.json`、`我的皮肤/skin.json`），最终目录仍取 manifest id；`skin.css` 校验封堵 `body div` / `html[lang]` / `:is(html) body` / `*::before` / `@media { body }` / `image-set("https://…")` / `@font-face` / `ftp://` 等绕过，合法命名空间 CSS 仍通过；`deleteSkin` 不再 trim/截断目录名（`" foo"` 不再误删 `foo`，70 字符目录可删）；`listSkins` 失败项带 `{id, folder}`，改名目录校验失败时不再误回退当前皮肤 / 剔除随机池；`watchClientBundle` 在 `rebuilt()` 抛错后真正重试。
  - **macOS 窗口启动**：inner 落定晚于 180ms 时，复核不再用「outer 新值 + inner 旧值」相对修正（旧版 450ms 延迟会落到 1346×754 并写错记忆），改为按目标绝对重发、最多 8 次 / 2.5s，未收敛不解除 restoring、不写中间尺寸；Windows 脚本逐字未动。`v116-mac-window-boot-check` 增加 200/300/450/600/1000ms 延迟 5 例，共 **24/24**；新脚本快照 `window-boot-script.fixed-v117.js`，原 Mac 实测 `fixed.js` 保留。
  - **中英文 / 用户内容**：修复导入 / 批删组合状态行（`部分导入失败：…（已成功：…）（已跳过 N 个非皮肤文件）`、`（已顶替同名旧版本）`、`部分删除失败：…`、删除后刷新失败等）英文残留中文；用户皮肤名 / 分类名命中词典时不再被改写（皮肤与分类分开判断；根菜单用户皮肤 value 挂 skip）；用户皮肤「使用中」tag 恢复翻译；英文搜 `permissions` 现在能命中危险区；模型子页 `← 返回` / `收起` / `未分组 N` 纳入 DOM 翻译；团队行英文 aria 状态显式 `On` / `Off`；账号菜单「重启」入口支持 8 个 DSH locale 的「设置」标签；补随机骰子 `· 有 N 款导入皮肤未参与`、熔断 `重排风暴：…` 翻译；语言菜单 Tab 关闭、DSH locale 变化时收起、`/` 不再越过语言菜单 / 安全提醒抢焦点；`localizeHostRootLabel` 不再覆盖未知宿主新文案；根→子页复用 surface 时还原宿主根标签。
  - **设置 / 状态 / 交互**：团队开关 RPC 后投影晚到不再永久停在旧态（`characterData` 观察 + 300/900/1800ms 兜底重扫）；隐藏的宿主团队行 `disabled` 出宿主方向键序列，团队行 / 开关支持 Enter / Space；搜索态点「← 返回」一次即回；`data-dmk-measure` 规则让自然宽度测量真正生效（长模型名不再被 300px 钉死）；旧 19 款随机池「全选」迁移到 24 款后仍正确视为默认全部；全权限成功写后置 `fullAccessBootDone` 并清旧 error；重启失败 / Mac watchdog 不再无视已关闭的总开关 / 重启开关强行启用按钮；批量删除共用 `deleteInFlight`、识别 `removed:false`、同时报刷新失败；`inRandomCategory()` 只读可见皮肤面板；分类菜单 / 新建分类输入框 Esc 不再连带关闭设置弹窗；切换手动确认卡 Esc 在焦点落 body 时也能关；首载 0 款用户皮肤空态不再卡在「正在读取皮肤目录…」；插件卸载移除 `style[data-dmk-user-skins]`；熔断后手动拨回总开关给一次低阈值试用期。
  - **本轮验证**：`node --check` 3 文件 exit 0；新增 `v117-code-audit-host-check-20261217.mjs` **16/16**、`v117-i18n-pattern-check-20261217.mjs` **20/20**；`v116-mac-window-boot-check` **24/24**、`v223-window-boot-check` **20/20**、`v116-mac-restart-check` **20/20**、`v097-index-smoke` OK、drift OK、screenshots 8/8、package files 12/12、secret-scan exit 0。**ego UI 套件本轮未复跑**（task space 持续 `Not allowed`），`test-other-scroll` 等真机期望需在 ego 可用后按新文案 / 新行为复核。
- **仅本地开发基线**：0.0.116 未切快照、未发 npm、未推 GitHub；最新快照仍是 V0.0.114，npm latest 仍是 0.0.114，GitHub main 最新仍是截图素材提交 `74c8f11`（package 0.0.114）。

### 验证

- `node --check index.js` / `client.js` exit 0；`v195-client-build-drift-check-20261213.mjs` → `OK: CLIENT_BUILD = package.json version = 0.0.116`；关于作者页复刻台读回 `V0.0.116`。
- 其他设置 `test-other.mjs` **53/53**、默认关闭/迁移 `test-defaults.mjs` **19/19**、框内开关验收 `accept-boxed.mjs` **27/27**、合并模型重渲染 `test-merge-rerender.mjs` **7/7**、内部滚动 `test-other-scroll.mjs` **18/18**。
- `v233`（record build `0.0.116`）；`check-mode` ALL PASS、`host-test` 57/0、`v097-test-ladder` ALL PASS、`v223-window-boot-check` 20/20；清单 27 条缺失 0。
- macOS 启动修复：`v116-mac-window-boot-check-20261217.mjs` **19/19**；Windows 脚本与旧版原脚本逐字符相等且 `v223` **20/20**；Mac 模拟里旧脚本复现 324 次 `resizeTo` 来回跳，新脚本 5 个记录均单次 `resizeTo` 落定并保持存储值，带边框场景经 180ms 异步复核收敛到 1100×700。
- macOS 重启：`v116-mac-restart-check-20261217.mjs` **20/20**（脚本与 Mac 实测的 `restart-dsh-macos.sh` 逐字符一致；Windows WMI 函数体逐字符不变；Windows probe 路由结构不变；Mac target 6 项判定；client 文案/watchdog 门控）；Mac 侧原 E2E `test-mac-restart.mjs` 已在 Mac 上 **23/23** 通过（同一 helper 脚本）；`v097-index-smoke` 6 条路由 SMOKE OK。
- 设置文案 / 弹窗 / 宿主错误英文审计：`v116-i18n-copy-dialog-check-20261217.mjs` **17/17**（7 项中英文案精简且一致；英文行说明均 ≤100 字符；导入安全 / 重启不可用 / 全权限弹窗零中文；全部 64 条宿主错误样本译成英文、无中文泄漏）；`v116-i18n-dialogs-extra-check-20261217.mjs` 覆盖原生删除分类 confirm、重启确认、切换手动确认、根菜单确认的英文文案与零中文。
- 语言菜单样式：`v116-i18n-menu-style-check-20261217.mjs` **12/12**（用 `[role="menu"]{background:transparent !important;opacity:.2 !important;backdrop-filter:blur(8px) !important}` 模拟壁纸插件：菜单 computed bg 仍为不透明 rgb(43,45,51) / 浅色 rgb(255,255,255)，opacity=1、无 backdrop blur、无背景图；中文与英文菜单都满足「菜单右缘与 pill 右缘对齐」且整块留在 `.dmk-settings` 面板内；pill 是自然宽的 `BUTTON`、chevron 在按钮内；中文「跟随DSH」pill 实测宽约 93px，显式「中文」约 68px，英文约 83px）。
- 根菜单宿主标签：`v116-i18n-root-labels-check-20261217.mjs` **13/13**（中文默认 模型/推理等级/启用智能体团队协作 不动；切英文 → Model / Effort / Enable agent teamwork，皮肤行 Skins / Planet Slider，模型名与 Max 值不动；切回中文逐字还原；模拟 DSH 英文宿主 + 插件中文反向本地化；真实 DSH 标签「智能体团队协作」→ Agent teamwork；总开关关闭还原宿主标签、再开恢复英文）。
- 语言切换：`v116-i18n-dsh-locale-check-20261217.mjs` **27/27**（用 bench 的 `__fakeServices.locale` 模拟 DSH locale 服务：DSH zh + navigator en-US → 中文；DSH en + navigator zh-CN → English；DSH ja / fr / de / pt / es / ru → English；DSH zh-TW → 中文；auto 下 DSH 实时 zh→en→ja→zh→zh-TW 逐次跟随；显式 zh / en 覆盖 DSH 语言且忽略后续 DSH locale 切换；auto 重新跟随 DSH）；`v116-i18n-check-20261217.mjs` **31/31**（无 DSH locale 服务时的 fallback：默认中文 / auto 无存储键；菜单 role/3 项/勾选/Esc/外部点击/方向键；英文后六个页签与根皮肤菜单无残留中文；切回中文恢复；fallback en-US / fr-FR / de-DE → English、zh-TW → 中文；手动 en 重载仍保留；非法存储值回 auto；英文搜索 language / window；全部设置 6 项、更多 3 项计数）；动态状态扫描（随机开 / 切换手动确认 / 搜索无结果 / 完整权限弹窗 / 新建分类 / 根皮肤菜单）全部零残留中文；`test-other` 53/53、`accept-boxed` 27/27、`test-other-scroll` 18/18、`test-defaults` 19/19（计数期望随语言行更新）；`node --check` / manifest 27 条 / secret-scan 全过。
- DSH 运行时 0.3.0-rc.3：插件管理器 enabled/installed，client `settings.section` 的 `model-deck` active（详见 `00-date\03-缓存\v115-dsh-0.3.0-rc.3-compat.md`）。

## 0.0.115 — 版本迭代（本地开发基线）

把本地工作区版本号抬到 **0.0.115**（**开发基线，未发布、未切快照**）。本版包含 0.0.114 的全部内容（0.0.114 已发布：其他设置内部滚动、0.0.112 全部修复与开关默认关闭一次性复位、隐藏发现组总开关修复、合并模型重渲染自愈、重启辅助脚本 v1.2 说明）。运行时行为与 0.0.114 完全一样：`index.js` 与 `client.js` 只改了版本号常量；另外本版把插件市场截图换成 02-新方案 的 8 张（见下），已作为独立素材提交推到 GitHub main（npm 版本不变，仍是 0.0.114）。

### 改了什么

- **`package.json`**：`version` → `0.0.115`。
- **`client.js`**：`CLIENT_BUILD` → `'0.0.115'`（设置页「关于作者」版本号读这个常量，必须与 `package.json` 一致）。
- README 顶部 `version` 徽章保持 `0.0.114`（已发布版本）。
- **插件市场截图（02-新方案）**：`assets/screenshots/` 换成 7 张新图（`02-effort` / `03-porcelain` / `04-moonstone` / `05-skin-menu` / `06-settings-skin` / `07-settings-other` / `08-settings-danger`），首图沿用 `assets/readme/skins.png`；`screenshots.json` 按 01–08 顺序共 8 张；删除旧 4 张 `shot-*.png`；README 截图数量 4→8。GitHub main 提交 `74c8f11`。
- **仅本地开发基线**：0.0.115 版本号未切快照、未发 npm；GitHub main 已用独立提交 `74c8f11` 更新截图素材，`package.json` 仍 0.0.114；最新快照仍是 V0.0.114。

### 验证

- `node --check index.js` / `client.js` exit 0；`v195-client-build-drift-check-20261213.mjs` → `OK: CLIENT_BUILD = package.json version = 0.0.115`；关于作者页复刻台读回 `V0.0.115`。
- 其他设置 `test-other.mjs` **53/53**、默认关闭/迁移 `test-defaults.mjs` **19/19**、框内开关验收 `accept-boxed.mjs` **27/27**、合并模型重渲染 `test-merge-rerender.mjs` **7/7**、内部滚动 `test-other-scroll.mjs` **18/18**。
- 受影响 bench：`v188` / `v192` / `v223b` / `v231` / `v232` / `v233`（record build `0.0.115`）/ `v234` / `v182` 全过；`v223-window-boot-check` **20/20**。
- `check-mode` ALL PASS、`host-test` 57/0、`v097-test-ladder` ALL PASS、`v133` A/B 22/0 + 17/0、`v097` 运行时 NO PAGE ERRORS、24 皮肤 SWEEP OK、`v238` 无残留无报错；清单 23 条缺失 0。
- 截图替换后 `secret-scan`（repo / live）HIGH 0 / LOW 0；GitHub main 的 `screenshots.json` 8 项、8 个 raw URL 全 200、旧 4 个 URL 全 404；push 只更新 main（无 tag），未触发 npm publish，npm `latest` 仍 0.0.114。
- **DSH 0.3.0-rc.3 兼容性核查**（2026-12-17，运行版本 `Runtime.getVersion` = 0.3.0-rc.3）：无需改代码，`engines.dsh` `>=0.3.0-rc.1 <0.4.0` 已接受；插件管理器仍 `enabled: true`，client `settings.section` 中 `model-deck`（order 510）`active: true`；rc.2→rc.3 的 4 篇升级指南均不涉及本插件，相关的 model-selection / settings / theme / layout / chat 等 UI 包内容一致。复刻台回归 53/53、19/19、27/27、18/18、7/7。详见 `00-date\03-缓存\v115-dsh-0.3.0-rc.3-compat.md`。
- 0.0.115 版本号未做 GitHub / npm 发布、未切快照；GitHub main 已推 `74c8f11`（截图素材，package 仍 0.0.114）。

## 0.0.114 — 版本迭代

把版本号抬到 **0.0.114**（**已发布**，快照 V0.0.114）。本版包含 0.0.113 的全部内容：其他设置内部滚动（标题 + 标签栏固定、内容在 `.dmk-other` 里滚、滚动条收在内容区右侧）、0.0.112 全部修复与开关默认关闭一次性复位、总开关关闭隐藏发现组还原修复、合并模型宿主重渲染第一次点击自愈，以及本机重启辅助脚本 v1.2 的说明。本版除此之外零改动 —— `index.js` 与 `client.js` 的行为和 0.0.113 完全一样，只改了版本号常量。

### 改了什么

- **`package.json`**：`version` → `0.0.114`。
- **`client.js`**：`CLIENT_BUILD` → `'0.0.114'`（设置页「关于作者」版本号读这个常量，必须与 `package.json` 一致）。
- README 顶部 `version` 徽章保持 `0.0.106`（已发布版本）。

### 验证

- `node --check index.js` / `client.js` exit 0；`v195-client-build-drift-check-20261213.mjs` → `OK: CLIENT_BUILD = package.json version = 0.0.114`；关于作者页复刻台读回 `V0.0.114`。
- 其他设置 `test-other.mjs` **53/53**、默认关闭/迁移 `test-defaults.mjs` **19/19**、框内开关验收 `accept-boxed.mjs` **27/27**、合并模型重渲染 `test-merge-rerender.mjs` **7/7**、内部滚动 `test-other-scroll.mjs` **18/18**。
- 受影响 bench：`v188` / `v192` / `v223b` / `v231` / `v232` / `v233`（record build `0.0.114`）/ `v234` / `v182`、`v226` / `v228` 全过；`v223-window-boot-check` **20/20**。
- `check-mode` ALL PASS、`host-test` 57/0、`v097-test-ladder` ALL PASS、`v133` A/B 22/0 + 17/0、`v097` 运行时 NO PAGE ERRORS、24 皮肤 SWEEP OK、`v238` 无残留无报错；清单 23 条缺失 0；`secret-scan` HIGH 0 / LOW 0。
- **快照 / 发布**：快照 `00-版本控制\dsh-model-deck-V0.0.114` 已切（74 文件 / 全只读 / 与 live 逐文件 SHA256 全等）；发布走 tag `v0.0.114` → GitHub Actions Trusted Publishing / OIDC → npm `latest` = 0.0.114（带 SLSA provenance）；README 版本徽章同步到 `0.0.114`。

## 0.0.113 — 其他设置内部滚动 + 版本迭代

把版本号抬到 **0.0.113**（开发基线，未发布、未切快照）。本版包含 0.0.112 的全部内容：其他设置 F 方案 + 顶部搜索、按钮审查与 4 个修复、其他设置开关默认关闭与一次性复位、总开关关闭隐藏发现组还原修复、合并模型宿主重渲染第一次点击自愈，以及本机重启辅助脚本 v1.2 的说明。**本版另外把其他设置改成「头部固定 + 内容区内部滚动」**：标题行 / 标签栏不再跟着内容滚走，滚动条收在内容区右侧。

### 改了什么

- **`package.json`**：`version` → `0.0.113`。
- **`client.js`**：`CLIENT_BUILD` → `'0.0.113'`（设置页「关于作者」版本号读这个常量，必须与 `package.json` 一致）。
- README 顶部 `version` 徽章保持 `0.0.106`（已发布版本）。
- **其他设置内部滚动（`client.js`）**：
  - 切到「其他设置」时给宿主 `.options` 加 `dmk-other-scroll-host`（与皮肤 / 导入页同一套宿主锁思路：`overflow:hidden !important` + 纵向 flex + `height:100%`），`index.js` 不改。
  - `.dmk-settings` 撑满宿主高度；`.dmk-settings__head` 与 `.dmk-settings__tabs` 设 `flex:0 0 auto` 固定；`[data-panel="other"]` 设 `flex:1; min-height:0`；`.dmk-other` 自己 `overflow-y:auto; overflow-x:hidden; flex:1; min-height:0`，滚动条在内容区右侧（10px 细条、`scrollbar-gutter:stable`、隐藏上下箭头、`overscroll-behavior:contain`）。
  - 滚动内容为搜索框 + 元信息 + 三个折叠组 + 空状态 + 脚注；标题 + 标签栏完全不动。`.dmk-other > * { flex:0 0 auto }`，避免展开的折叠组（`overflow:hidden`）在固定高度 flex 里被压扁/裁掉而不是滚动。
  - 切到皮肤 / 导入 / 关于 / 致谢或卸载设置页时撤掉 `dmk-other-scroll-host`，不影响原有皮肤 / 导入页的宿主锁。内容放得下时不出现多余滚动条。

### 验证

- `node --check index.js` / `client.js` exit 0；`v195-client-build-drift-check-20261213.mjs` → `OK: CLIENT_BUILD = package.json version = 0.0.113`；关于作者页复刻台读回 `V0.0.113`。
- 其他设置 `test-other.mjs` **53/53**、默认关闭/迁移 `test-defaults.mjs` **19/19**、框内开关验收 `accept-boxed.mjs` **27/27**、合并模型重渲染 `test-merge-rerender.mjs` **7/7**。
- 其他设置内部滚动 `test-other-scroll.mjs` **18/18**（564×722 宿主）：进入 other 后宿主锁上、外层 scrollHeight=clientHeight；默认内容刚好放下无多余滚动；展开危险区后 `.dmk-other` scrollHeight>clientHeight、滚到底时搜索框上移而标题/标签位置不变、宿主 scrollTop 仍 0；滚动条在内容区右侧（clientWidth<offsetWidth）、gutter stable；宿主缩到 600 高时滚动区跟着缩、头部仍固定；搜索无结果时 scrollTop 被夹紧且头部不动；切皮肤/关于撤锁、切回 other 重新滚动；卸载设置页清理 `dmk-other-scroll-host`；全程无报错。截图见 `00-date\03-缓存\v113-other-scroll-top.png` / `v113-other-scroll-mid.png`。
- 受影响 bench：`v188` / `v192` / `v223b` / `v231` / `v232` / `v233`（record build `0.0.113`）/ `v234` / `v182`、`v226` / `v228` 全过；`v223-window-boot-check` **20/20**。
- `check-mode` ALL PASS、`host-test` 57/0、`v097-test-ladder` ALL PASS、`v133` A/B 22/0 + 17/0、`v097` 运行时 NO PAGE ERRORS、24 皮肤 SWEEP OK、`v238` 无残留无报错；清单 23 条缺失 0；`secret-scan` HIGH 0 / LOW 0。
- **快照 / 发布**：最新只读快照仍是 V0.0.110；0.0.111 / 0.0.112 / 0.0.113 尚未切快照，0.0.113 尚未发 npm / 推 GitHub（复制快照与发布需用户点头）。

## 0.0.112 — 其他设置按钮审查 + 开关默认关闭一次性复位

把「其他设置」里的按钮逐项过了一遍（搜索框 / 清除 / 三个折叠标题 / 7 个开关 / 重启按钮 / 总开关联动 / 确认弹窗），修掉 4 个真实小 bug；同时按用户要求，**从 0.0.112 起其他设置的所有开关默认关闭（含老用户一次性复位），用户改过之后跨版本记忆**。版本抬到 0.0.112（**开发基线，未发布、未切快照**）。

### 修了什么

- **按分组名搜不到**：搜索只拼了行名 / 说明，搜「常用」「常用设置」「更多」「更多设置」返回 0 条。现在行搜索词带上所属分组名：搜「常用」→ 3 条常用设置，搜「更多」→ 2 条更多设置；搜「设置」→ 5 条普通设置（危险区仍按自己的关键词命中）。
- **确认弹窗打开时 `/` 会穿透聚焦搜索框**：完全权限 / 重启确认框打开时按 `/`，原先会聚焦到弹窗后面的搜索框。现在 `onOtherKeyDown` 遇到 `[data-dmk-modal]` 直接返回，并忽略 `defaultPrevented` / IME 组合输入。
- **总开关关掉时「重启」按钮的禁用提示不对**：重启开关已开但总开关关掉时，按钮 title 仍写「请先开启重启功能」。现在总开关关闭时统一显示「请先开启顶部总开关」；总开关开回来恢复「重启 DSH 桌面端」/「请先开启重启功能」。初始渲染的 title 同步修正。
- **只输入空格时清除按钮消失**：输入框只有空格时筛选按空查询走（全部可见），但清除按钮按 `searching` 隐藏，导致清不掉。现在按 `otherQuery !== ''` 显示清除按钮，点一下清空；筛选仍按 trim 后的词。
- **总开关关掉后「隐藏自动发现的模型组」仍保持隐藏**（逐项验收框内开关时发现的隐藏 bug）：`hideDiscoveredGroups()` 只看了 `skinState.hideDiscovered`、没看 `skinState.enabled`，且总开关关闭分支 `unfoldAllMenus()` 会忘掉菜单但不会还原已 `display:none` 的组 → 总开关关掉后 `(modlens vision)` 组仍不显示，直到下次重扫；重扫又因为总开关关掉而不认领菜单。现在 `hideDiscoveredGroups()` 要求 `enabled && hideDiscovered`；总开关关闭分支对每个 surface 调 `applyDiscoveredGroups()` 立即还原；总开关开回再重新隐藏，记忆值不动。
- **合并模型：宿主重渲染后提供方标题行第一次点击仍被吞（Mac 0.0.106 实机报告）**：报告场景是改「思考档位」→ DSH 重渲染模型列表 → 点提供方标题行无反应；0.0.112 虽已有 0.0.104 的 `intact` 重建 + 点击 stale 守卫，但 stale 分支只 `scan(); return`（第一次点击被吞），且 `intact` 没检查我们自己插的父条目是否还 connected；点击发生在重扫前、或父条目被宿主摘掉时仍会卡。现在点击时校验 live state / 当前 group / 当前 row 的连接与映射，必要时同步 `scan()` 重建并按提供方标签（再按原序号兜底）找到新 group，**在同一次点击里直接 toggle**；`intact` 增加「每条父条目仍 connected 且挂在 menu 下」；重渲染前展开的提供方按标签接到新节点，不会突然收起。
  - **首次安装 / 升级兜底**：0.0.112 起合并模型默认关闭；0.0.106 老用户升级时没有 `other-defaults:v1` 标记，旧键 `merge-models='1'` 不再沿用、v2 写 `'0'`，首次打开就是原生平铺，不会一上来就卡住。之后用户手动打开合并模型，上面的重渲染自愈也会接住。

### 其他设置开关：默认关闭 + 一次性复位 + 跨版本记忆

- **第一次安装**：5 个普通开关（合并模型 / 隐藏新会话按钮 / 记忆窗口大小 / 隐藏自动发现的模型组 / 重启 DSH）默认 `false`，直接写 `'0'`；危险区「新会话默认完全权限」和「重启后仍然开启」默认关闭。
- **已经安装的老用户**：新增不带版本号的一次性复位标记 `dsh-model-deck:other-defaults:v1`。本版首次运行时若没有这个标记，就把旧值一次性清零并落标记：
  - `merge-models:v2`、`hide-new-session`、`remember-window-size`、`hide-discovered-groups`、`restart-feature`、`full-access-persist` → `'0'`（更早的旧键 `merge-models` 照旧忽略）。
  - 「完全权限」沿用原安全规则：`full-access-persist` 被清零后，若还留着完全权限记录，启动对账会把权限恢复回 `prev` 并清掉记录（测试里 `danger-full-access` → `workspace-write`）；之后手动开启 + 打开「重启后仍然开启」仍可跨重启 / 跨版本保留。
- **之后用户改变**：写回各自的无版本键；复位标记保持 `'1'`。后续重载 / 后续版本更新都不会再复位这些开关，用户选择一直记忆。**以后若还要再复位，换 v2 标记，不要改/删这个键。**
- **窗口启动脚本（`index.js`）同步**：`remember-window-size` 只有在 `other-defaults:v1 === '1'` 时才生效；否则老用户升级后第一帧会被旧 `'1'` 先拉大窗口，等 `client.js` 复位已经晚了。`v223-window-boot-check` 新增「标记缺失 → 不拉窗口、不改写 window-size」用例。
- **测试台兼容**：`bench.html` 的 `?merge=1` 同步写 `other-defaults:v1='1'`，让依赖合并列表的旧回归不被一次性复位误伤。

### 审查确认正常的部分

- 行本身不可点（`default` 光标、无 hover 背景），只有开关 / 重启按钮 / 折叠标题 / 清除按钮可点；点行内文字 / 图标 / 说明不切换、不弹确认框。
- 搜索中切换开关：筛选结果保持、摘要与圆点实时更新；分组折叠状态在清空搜索后恢复；三个折叠组与空状态清除均正常。
- 总开关关闭（完全权限开启 + 持久开启 + 重启开启）：完全权限被关掉并恢复原默认权限（`workspace-write`），摘要回到「已关闭」且蓝色状态字消失、持久行隐藏；普通开关变灰禁用但记忆保留；总开关开回后恢复可用，重启按钮标题与可用态正确。
- 完全权限开关 / 持久开关 / 重启按钮 / 确认弹窗取消：点开关只触发一次、忙态禁用；确认弹窗打开时点取消保持关闭；重载后 5 个普通开关记忆全部保留。
- 全程 `__errors` / `__warns` 为空。

### 验证

- `node --check index.js` / `client.js` exit 0；`v195-client-build-drift-check-20261213.mjs` → `OK: CLIENT_BUILD = package.json version = 0.0.112`；关于作者页复刻台读回 `V0.0.112`。
- 其他设置新测试 `test-other.mjs` **53/53**：含分组名搜索、空格清除、总开关时重启按钮 title、确认框 `/` 守卫、重载记忆等新增用例。
- 默认关闭 / 一次性复位专项 `test-defaults.mjs` **19/19**：首次安装全关且落标记；老用户旧键全 `'1'` + 无标记 → 5 个普通开关 + 持久开关清零、完全权限恢复 `workspace-write`、旧「隐藏新会话」CSS 不再注入；用户改开后两次重载仍保持；标记存在时持久开关开启后重载仍开。
- 框内开关逐项验收 `accept-boxed.mjs` **27/27**：合并模型（实际模型菜单 4 父条目 ↔ 4 组平铺）、隐藏新会话按钮（CSS 注入/摘除 + 按钮显隐）、记忆窗口大小（写入当前内容区尺寸 + 关掉保留记录）、隐藏自动发现组（仅 C/D 隐藏 + 与合并组合 + 开关重扫）、总开关关/开对合并/隐藏/新会话/重启的门控、重载后 5 开关记忆与效果全在；**含上面「总开关关掉隐藏发现组不还原」的回归用例**。
- 合并模型重渲染专项 `test-merge-rerender.mjs` **7/7**：默认合并关 → 2 组原生平铺；合并开 → 2 父条目；宿主换掉提供方组节点后**同一轮里点旧父条目，第一次点击就展开**；宿主把父条目也摘掉 → `scan()` 重建、重建后第一次点击展开；展开状态下宿主重渲染 → 仍保持同一提供方展开；全程无报错。
- 按钮审计探针 `audit-buttons.mjs`：分组名搜索 / 搜索中切换 / 总开关与完全权限 + 持久 + 重启联动 / 弹窗 `/` 守卫 / 取消弹窗，结果与预期一致。
- 受影响 bench 复测：`v188`、`v192`、`v223b`、`v231`、`v232`（真重启 off 恢复 / on 保留）、`v233`（record build `0.0.112`）、`v234`、`v182`、`v216` / `v221` / `v226` / `v228` / `v229` / `v230`（`?merge=1`）全过；`v223-window-boot-check` **20/20**；核心 `check-mode` / `host-test` / `v097-test-ladder` / `v133` A/B / `v097` 运行时与 24 皮肤全扫 / `v238` 均通过。
- 清单完整性 23 条缺失 0；`secret-scan` HIGH 0 / LOW 0；0.0.112 **尚未切快照、尚未发 npm / 推 GitHub**（快照与发布需用户点头）。

### 本机配套：重启辅助脚本 v1.2（不在插件包内）

- **现象**：2026-12-16 18:19 点「重启」后，helper 已结束真正桌面端根 18616，却报「没能完全结束 DSH 进程：PID 49072 退出码 128」并中止，没有重新拉起 DSH；用户感知为「重启失效」。
- **原因**：`%LOCALAPPDATA%\dsh-restart\restart_dsh.pyw` v1.1 只按 `Name='DeepSeek Harness.exe'` 枚举并过滤 `cli.js` / `--no-open` / `runner.js`。PTC 工具运行时也是同一个 exe 起的 node 子进程（`--max-old-space-size=512 --experimental-vm-modules ... dsh-ptc-runtime-node\lib\process.js`，PID 49072），父进程 `runner.js` 被过滤后，它被 `roots_of` 误当成第二个根；对已随父进程退出的它再 `taskkill` 得到 128。
- **修复（v1.2）**：`HEADLESS_MARKERS` 增加 `dsh-ptc-runtime`；`desktop_rows` 跳过任何祖先含 headless 的进程；`kill_rows` 对 `taskkill` 非零但 PID 已不存在的场景（`pid_alive`）不报错。**只改本机 helper，插件代码 / 版本号 0.0.112 不变（只补了本条 CHANGELOG 记录）**。
- **验证**：用失败那次真实的 `dsh-procs.json` 回放，v1.1 根 `[18616, 49072]` → v1.2 根 `[18616]`；`v112b-restart-helper-check.py` **8/8**；当前 dry-run 根 `[35252]`；备份 / 成品在 `00-date\03-缓存\v112-restart-helper-backup\` 与 `00-date\01-工具\05-其它脚本\v112-restart_dsh-v1.2-20261216.pyw`。
- **另需注意**：0.0.112 的一次性默认复位会把「重启 DSH」开关关掉；按钮灰掉时先到「其他设置 → 更多设置」打开「重启 DSH」开关，再点「重启」。

## 0.0.111 — 其他设置改用 F 方案 + 顶部搜索、合并模型默认关闭

按实机设置页 **824×800 / 内容区 564px** 重做「其他设置」：采用布局评审选定的 **F（常用优先）**，并把 **G 的搜索框**放到顶部。普通行的「默认开启 / 默认关闭」标签移除。**合并模型默认改为关闭**，并改用新存储键，让新默认生效一次；之后手动切换会跨版本记忆。本版**未切快照、未发布**。

### 改了什么

- **「其他设置」布局（F 方案，`client.js`）**：
  - 顶部搜索框：放大镜、`/` 快捷键聚焦、清除按钮；按名称 / 说明 / 分组 / 关键词实时筛选，命中「常用设置」/「更多设置」/ 危险区时自动展开，无结果时显示空状态；搜索时显示「搜索结果 · 匹配 N 项」。
  - **「常用设置」可折叠父分类**（默认展开，原「常用」改名）：标题栏与「更多设置」同构 —— 星形图标（琥珀色）、标题、实时摘要「3 项 · N 项已开启」、3 个状态圆点、折叠箭头；组内是合并模型、隐藏新会话按钮、记忆窗口大小。点标题收起 / 展开；折叠时搜索命中会自动展开，清空搜索后恢复原折叠状态。
  - 「更多设置」可折叠组（默认展开）：隐藏自动发现的模型组、重启 DSH；标题实时显示「2 项 · N 项已开启」与状态点。
  - 「危险区域」可折叠组（默认收起）：标题实时显示完全权限状态；展开后才是「新会话默认完全权限」+「重启后仍然开启」+ 说明。危险区开关与顶部总开关的联动保持原语义。
  - **完全权限已开启时，只把危险区折叠条摘要里的状态字「已开启」变为主题强调蓝色并加粗**；前缀「新会话默认完全权限 · 」和关闭态保持原来的低饱和红灰混合色，与关闭态一眼区分。
  - 普通行去掉「默认开启 / 默认关闭」标签；危险标签「危险」保留。
  - 新行用 `role="switch"` 的 `.dmk-switch`；**只有右侧开关按钮能切换，整行不再可点**：`.dmk-f-row` 光标是 `default`、去掉行 hover 背景和整行 `onClick`；点行内文字 / 图标 / 说明不会切换，也不会触发危险区确认框；只有 `.dmk-switch`、重启按钮、折叠标题、清除搜索等真正的按钮是手型（总开关关闭时开关禁用、行变灰并保留记忆）；重启按钮随重启开关启用。
  - 新样式全部使用宿主主题 token（并给深 / 浅色图标色补了覆盖），没有写死深色卡片色。
- **合并模型**：
  - 默认值 `merge`: `true` → `false`（`readSkinState()`）。
  - 存储键改为 `dsh-model-deck:merge-models:v2`。旧键 `dsh-model-deck:merge-models` 在旧版首次运行时会写入旧默认 `'1'`，无法区分「旧默认」和「用户手动开启」，所以本版第一次运行不再沿用旧 `'1'`，直接按新默认写 `'0'`；之后用户开关会写 `'1'` / `'0'`，键名不带版本，跨版本更新不会重置。
- **`package.json`**：`version` → `0.0.111`；`client.js` `CLIENT_BUILD` → `'0.0.111'`。README 顶部 `version` 徽章保持 `0.0.106`（已发布版本）。
- **回归脚本同步**：`v188`、`v192`、`v223b`、`v231`、`v233`、`v234`、`v182-restart-dialog-check` 改用新的 `.dmk-f-row` / `.dmk-switch` / `[data-fexp-toggle="danger"]` 结构；`v234` 的「重挂」改为重新加载页面（bench 的替身 React 不会重置 `typeSlots`，同页 mount 会跳过 `useEffect([])`，不是真实 React 行为）。
- **bench 支持 `?merge=1`**：合并模型默认关闭后，依赖「合并列表 + 子页」的旧回归（`v216` / `v221` / `v226` / `v228` / `v229` / `v230`）URL 显式带 `merge=1`，由 bench 在加载 client.js 前写入 `dsh-model-deck:merge-models:v2='1'`；实测覆盖恢复（如 `v226` captions 4、`v228` back/header 各 1、`v229` 焦点回容器、`v230` 三级返回先回二级）。

### 验证

- `node --check index.js` / `client.js` exit 0；`v195-client-build-drift-check-20261213.mjs` → `OK: CLIENT_BUILD = package.json version = 0.0.111`；关于作者页复刻台读回 `V0.0.111`。
- 清单完整性 23 条缺失 0；`check-mode.mjs` ALL PASS；`host-test.mjs` 57/0；`v097-test-ladder.js` ALL PASS；`v223-window-boot-check-20261214.mjs` ALL 17 PASS；`v133-tests-a` 22/0、`v133-tests-b` 17/0；`v097-client-runtime-check` NO PAGE ERRORS；24 款皮肤 `SWEEP OK`；透明背景 `v238` 无残留、无报错。
- 实机尺寸：bench 把 `#settingsHost` 设成 **564×722**（DSH 824×800 面板扣除左栏 212 与 options 内边距 / 底部后的内容区），挂载后 `.dmk-settings` 高 **720 ≤ 722**、无横/纵溢出；截图见 `00-date/03-缓存/v111-other-*.png`。
- 其他设置新测试（`v111 test-other.mjs`，41 项全过）：旧 merge 键 `'1'` 不会把新默认顶回开启；5 项初始全关；无默认标签；**行光标 `default`、开关与折叠标题 `pointer`；点「合并模型」文字 / 图标、点「重启 DSH」文字、点「新会话默认完全权限」说明均不切换 / 不弹确认框**；合并模型开 → v2 写 `'1'` → 重载仍开；3 个折叠组标题为「常用设置 / 更多设置 / 危险区域」、常用设置带星形图标 / 摘要 / 3 圆点；常用设置收起 / 展开、折叠时搜索命中自动展开、清空后恢复折叠；常用设置摘要 3/3 与 3 圆点、更多设置摘要 1/2 与圆点；搜索「缩放 / 模型 / 危险 / 无结果 / 清除」；`/` 聚焦；更多设置 / 危险区折叠；持久开关；总开关联动；完全权限开启时危险折叠条带 `is-on`、仅状态字「已开启」计算色为强调蓝（bench 里 `rgb(122, 170, 255)`）而前缀保持原色、关闭后移除 `is-on`；全程无报错。
- 受影响 bench 复测：`v188` 勾选 / 取消 / 总开关关→按钮回来 / 记忆保留；`v192` 自动发现组隐藏与恢复；`v223b` 记忆窗口开关与尺寸记录；`v231` 持久开关默认关 / 打开 / 手动关权限时复位；`v233` 完全权限确认后不被刷新关掉（record build `0.0.111`）；`v234` 圆点点击 + 重载后权限仍开 / 持久记忆仍开；`v182` `RESTART DIALOG OK`。
- 默认关闭合并模型后的旧回归：`v216` 徽章隔离正常；`v221` 根面板守卫正常；`v226` 模型子页守卫恢复（captions 4）；`v228` 孤儿行清理正常（back/header 各 1，旧节点断开）；`v229` 返回键焦点回 `#paneContent`；`v230` 三级返回只退一级（escapes=1）；`v232` 真重启持久化（off 恢复 / on 保留）正常；`v237` 透明背景正常。
- **脱敏 / 发布**：`secret-scan.ps1 -Path 02-dsh-model-deck -ListOpaque` → HIGH 0 / LOW 0；14 个 opaque 图片与 0.0.110 相同，此前已看图复核。`00-版本控制\dsh-model-deck-V0.0.110` 仍是只读基线；0.0.111 **尚未切快照、尚未发 npm / 推 GitHub**（按红线，复制快照 / 发布需用户点头）。

## 0.0.110 — 版本迭代

把版本号抬到 0.0.110（**开发基线，未发布**）。0.0.107 / 0.0.108 / 0.0.109（同样未发布）里的全部内容都包含在这一版：透明背景适配（壁纸引擎一类把设置窗口清成透明的插件）、「重启后仍然开启」开关、返回层级修正、模型子页自愈与孤儿行清理、返回键焦点修正、记忆窗口大小。本版除此之外零改动 —— `index.js` 与 `client.js` 的行为和 0.0.109 完全一样，只改了版本号常量。

### 改了什么

- **`package.json`**：`version` → `0.0.110`。
- **`client.js`**：`CLIENT_BUILD` → `'0.0.110'`（设置页「关于作者」的版本号读的是这个写死的常量，必须和 `package.json` 的 `version` 一致）。
- README 顶部的 `version` 徽章**保持 `0.0.106`**：它跟的是已发布版本，发布时再一起改。

### 验证

- `node --check index.js` / `client.js` exit 0；`v195-client-build-drift-check-20261213.mjs` → `OK: CLIENT_BUILD = package.json version = 0.0.110`。
- 关于作者页真码复刻台读回版本号 `V0.0.110`；透明背景适配（`v238`）、窗口尺寸启动脚本（`v223`，17 项）、滑轨（`v097-test-ladder.js`，6 组）、拖拽 / 键盘 / 切肤 / 主题与 24 款皮肤全扫、0.3.0 面板兼容 / 模型子菜单 / 根面板判别、逻辑层 `check-mode.mjs`、宿主 `host-test.mjs`、ego `v133-tests-a/b` 全过。
- 回归脚本顺手修正两处旧假设：`v133-tests-a.mjs` T10 先翻到第 2 页再点 `opal`（24 款下 `opal` 不在第 1 页）；`v097-client-runtime-check-20261209.mjs` 与 `v097-skin-sweep-20261209.mjs` 的 bench 地址都带 `?reset=1`，避免与复刻台共用 localStorage 时带入上一轮用户皮肤 / 随机开关。
- 清单完整性 23 条路径缺失 0；secret-scan HIGH 0 / LOW 0（14 张 opaque 图片已看图复核）；快照 V0.0.110 与 live 74/74 SHA256 全等。

## 0.0.109 — 版本迭代

把版本号抬到 0.0.109（**开发基线，未发布**）。0.0.107 / 0.0.108（同样未发布）里的全部内容都包含在这一版：透明背景适配（壁纸引擎一类把设置窗口清成透明的插件）、「重启后仍然开启」开关、返回层级修正、模型子页自愈与孤儿行清理、返回键焦点修正、记忆窗口大小。本版除此之外零改动 —— `index.js` 与 `client.js` 的行为和 0.0.108 完全一样，只改了版本号常量。

### 改了什么

- **`package.json`**：`version` → `0.0.109`。
- **`client.js`**：`CLIENT_BUILD` → `'0.0.109'`（设置页「关于作者」的版本号读的是这个写死的常量，必须和 `package.json` 的 `version` 一致）。
- README 顶部的 `version` 徽章**保持 `0.0.106`**：它跟的是已发布版本，发布时再一起改。

### 验证

- `node --check index.js` / `client.js` exit 0；`v195-client-build-drift-check-20261213.mjs` → `OK: CLIENT_BUILD = package.json version = 0.0.109`。
- 透明背景适配（`v238`）、「重启后仍然开启」开关（`v231` / `v232` 真重启 / `v233` / `v234`）、返回层级（`v230`）、模型子页自愈（`v226`）、孤儿行（`v228`）、返回键焦点（`v229`）、记忆窗口大小启动脚本（`v223`，17 项）全过；0.3.0 面板兼容 / 模型子菜单 / 根面板判别 / 拖拽键盘切肤主题 6 步 / 24 款皮肤全扫全过。
- 清单完整性 23 条路径缺失 0；secret-scan HIGH 0 / LOW 0；快照 V0.0.109 与 live 74/74 SHA256 全等。

## 0.0.108 — 版本迭代

把版本号抬到 0.0.108（**开发基线，未发布**）。0.0.107（同样未发布）里的「透明背景适配」全部包含在这一版；本版除此之外零改动 —— `index.js` 与 `client.js` 的行为和 0.0.107 完全一样，只改了版本号常量。

### 改了什么

- **`package.json`**：`version` → `0.0.108`。
- **`client.js`**：`CLIENT_BUILD` → `'0.0.108'`（设置页「关于作者」的版本号读的是这个写死的常量，必须和 `package.json` 的 `version` 一致）。
- README 顶部的 `version` 徽章**保持 `0.0.106`**：它跟的是已发布版本，发布时再一起改。

### 验证

- `node --check index.js` / `client.js` exit 0；`v195-client-build-drift-check-20261213.mjs` → `OK: CLIENT_BUILD = package.json version = 0.0.108`。
- 透明背景适配（`v238`：初始不适配 / 真实环境垫 4 层含面板与导航列 / 浅色 `#fff` / 玻璃关掉整批撤销 / `visibility: hidden` 撤销 / 卸载后残留 0）、「重启后仍然开启」开关（`v231` / `v232` 真重启 / `v233` / `v234`）、返回层级（`v230`）、模型子页自愈（`v226`）、孤儿行（`v228`）、返回键焦点（`v229`）、记忆窗口大小启动脚本（`v223`，17 项）全过；0.3.0 面板兼容 / 模型子菜单 / 根面板判别 / 拖拽键盘切肤主题 6 步 / 24 款皮肤全扫全过。
- 清单完整性 23 条路径缺失 0；secret-scan HIGH 0 / LOW 0；快照 V0.0.108 与 live 74/74 SHA256 全等。

## 0.0.107 — 版本迭代

把版本号抬到 0.0.107（**开发基线，未发布**）。0.0.106 已经发到 npm（`latest = 0.0.106`），这一版在其之上新增「**透明背景适配**」（壁纸引擎一类把设置窗口清成透明的插件）。

### 改了什么

- **`package.json`**：`version` → `0.0.107`。
- **`client.js`**：`CLIENT_BUILD` → `'0.0.107'`（设置页「关于作者」的版本号读的是这个写死的常量，必须和 `package.json` 的 `version` 一致）。
- README 顶部的 `version` 徽章**保持 `0.0.106`**：它跟的是已发布版本，0.0.107 发布时再一起改。
- **`client.js`**：**透明背景适配**。壁纸引擎一类插件会把设置窗口的底色清成透明让壁纸透出来，本页跟着变透明之后文字会直接压在壁纸上。
  - 检测（`backdropIsTransparent()`）：从 `.dmk-settings` 的**父元素**往上走，走到**设置面板那一层**为止；这段路上只要有一层底色不透明度 ≥ 0.9 就判定"没透出来"、什么都不做，全都不够不透明才适配。
    - 只看这一段是必须的：壁纸引擎把壁纸画在应用**内部**的画布上，面板被清成透明后壁纸就透出来，而更外层的应用外壳仍然是不透明底色 —— 一路查到 `<html>` 会在那里误判成「不透」（第一版就是这么写的，实测重启后仍然透明）。
    - 「面板那一层」不靠 `position: fixed` 认（那些插件会重排设置窗口的定位，第二版就是栽在这里），而是靠结构：第一个「还有子元素不包含本页」的祖先就是面板（它多出左侧那列导航）。
    - 从**父元素**开始而不是自己：我们垫的那层底色不能算数，否则适配完下一次复查会看到自己不透明又把它撤掉，来回抖动。
    - 0.9 而不是 1.0：面板 0.92 那种「几乎不透明」的情况壁纸基本透不出来，没必要再垫一层。
  - 适配：给 `.dmk-settings` 打上 `data-dmk-opaque="1"`，底色走官方设置面板的 token `--dsw-alias-bg-layer-2`（浅色 `#fff` / 深色 `#2c2c2e`，深色由 `body[data-ds-dark-theme]` 切换）；token 被那些插件一起改成透明时，按当前深浅主题退回官方色值。
  - **范围是「整个设置页」**：本页自己 + 往上「只装着本页」的祖先（选项容器、内边距那一层）+ **设置面板本身**（它多出左侧那列导航，是第一个「还有子元素不包含本页」的祖先）全部垫上 —— 这样左导航和右侧内容是统一的官方底色。到面板为止，再往上的遮罩不动，应用背后的界面照样透出壁纸；body / html 永远不碰。
  - 面板里「**不包含本页**」的直接子元素（左导航那一列、面板自己的页眉）也一起垫上：它们自己带着背景（实测导航列是一层 `#36373c → #2b2c31` 的渐变），画在我们垫的底色之上，不垫就会和官方底色对不上（用户看到的就是左右两种颜色）。只到直接子元素为止 —— 导航里每一项自己的底色（选中项的青色高亮）保持原样。
  - 面板被我们垫上之后，检测会跳过我们垫过的层，光靠它就看不出插件什么时候关掉了 —— 所以适配过一次之后改用**官方底色 token 是不是半透明**当作「玻璃效果还开着」的信号（用一个屏幕外的探针元素量），token 换回不透明就整批撤销。适配那一刻 token 本来就不透明的话不启用这个信号（那种插件不靠 token）。
  - **绝不漏到别的设置页**：面板是所有设置页共用的，所以两条退出路径都必须撤干净 —— ① 组件被卸载（切到别的设置页 / 关掉设置）时，清理函数里除了停定时器还要 `clearOpaqueBackdrop()`（第一版漏了这一条，实测切到别人的页面后别人的也不透明了）；② 宿主用 `visibility: hidden` 把本页藏起来时也要撤（那种元素仍然有 rect，只看 `getClientRects()` 判不出来）。
  - 底色写成**带 `!important` 的内联样式**：宿主那些类选择器会盖掉我们的属性选择器，而那些插件往往正是用 `!important` 把容器底色清成透明的，普通内联样式压不过它。
  - **底色钉死官方常量，不再读任何 token**：官方设置面板底色是 `--dsw-alias-bg-layer-2`（深色 `--dsw-static-neutral-bluish-850` = `#2c2c2e`，浅色 `-00` = `#ffffff`），但那些插件把全局和本页的 token **都**换成了自己的玻璃色（实测是半透明 `color-mix`），读 token 只会拿到插件的颜色。这个值是拿「关掉壁纸引擎后的设置页截图」逐点采样核对过的：弹窗内导航区与内容区全部是 `#2c2c2e`。按 `body[data-ds-dark-theme]` 选深浅。
  - **token 本身可能是半透明的**：实测（靠一个临时诊断浮层拿到真实数据，定位完已删除，发布版一行诊断代码都不带）壁纸引擎把 `--dsw-alias-bg-layer-2` 换成了 `color-mix(in srgb, #0d1524 20%, …)`，垫上去只有 **20% 不透明**，页面看着还是透的 —— 而判断"这个色值透不透"时解析不了 `color-mix(...)`，就被当成不透明原样垫了上去。现在改成**先垫上、再量计算后的真实 alpha**，不够不透明就整批换成官方色值（先读官方静态色板 token `--dsw-static-neutral-bluish-850` / `-00`，读不到再用常量 `#2c2c2e` / `#fff`）。
  - 本页被宿主隐藏（切到别的设置页）时必须撤掉：垫底色的那几层是宿主的容器，不撤就会漏到别的设置页上。
  - 复查时**跳过我们垫过底色的那几层**，否则刚垫完下一次复查就看到「已经不透明」又把它撤掉，来回抖动。
  - 只动滑块设置这一页，宿主其它界面一律不管；背景恢复不透明时立刻撤销。
  - 触发时机：设置页挂载时查一次 + 每秒复查（那些插件的透明度可以运行时改）+ 每次 `sync()` 顺手复查（定时器在后台标签页会被浏览器挂起，不能只靠它）。

### 验证

- `node --check index.js` / `client.js` exit 0；`v195-client-build-drift-check-20261213.mjs` → `OK: CLIENT_BUILD = package.json version = 0.0.107`。
- 记忆窗口大小启动脚本（`v223`，17 项）、「重启后仍然开启」开关（`v231` / `v232` 真重启 / `v233` 勾选后不被复位 / `v234` 滑块圆点点击与重挂）、返回层级（`v230`）、模型子页自愈（`v226`）、孤儿行（`v228`）、返回键焦点（`v229`）全过；0.3.0 面板兼容 / 模型子菜单 / 根面板判别 / 拖拽键盘切肤主题 6 步 / 24 款皮肤全扫全过。
- 清单完整性 23 条路径缺失 0；secret-scan HIGH 0 / LOW 0；快照 V0.0.107 与 live 73/73 SHA256 全等。
- 透明背景适配（`v237-opaque-backdrop-bench-20261214.mjs`，复刻台页面在后台、浏览器会挂起页面定时器，所以手动触发那根 1000ms 的定时器）：初始（面板 0.92 不透明度）`detected=false`、垫底色的层数为 0；祖先全透明 → 垫了 **2 层**（`settingsHost` + `dmk-settings`）、底色 `rgb(44,44,46)`；**面板那一层恢复不透明 → 全部撤销**（0 层、底色回到透明）；**真实场景（面板这一段全透明 + 外层应用外壳不透明）→ 仍然适配**、底色 `rgb(44,44,46)`；浅色主题下 → `rgb(255,255,255)`；`__errors` / `__warns` 均为空。
  - **token 本身是半透明 `color-mix`（真实故障）→ 垫上后实测并整批换成官方色值**，底色 `rgb(44,44,46)`（完全不透明）；`__errors` / `__warns` 均为空。
  - 对齐真实环境的整轮回归（`v238`）：初始（面板 0.92）不适配；**token 半透明 + 面板这一段全透明 + 外层 html 有底色 → 垫 3 层（本页 + 选项容器 + 面板）、底色 `rgb(44,44,46)`**；浅色主题 → `rgb(255,255,255)`；**token 换回不透明（玻璃效果关掉）→ 整批撤销**；`__errors` / `__warns` 均为空。
  - 不漏到别的设置页：宿主用 `visibility: hidden` 藏起本页 → 整批撤销；**组件卸载（切到别的设置页）→ 残留 0 个 `data-dmk-opaque`、0 条内联底色**；`__errors` / `__warns` 均为空。

## 0.0.106 — 版本迭代

把版本号抬到 0.0.106。0.0.105（**未发布**）里的全部内容都包含在这一版：三级子菜单点返回回到二级标题列表、危险区域的「重启后仍然开启」开关（只在勾选后出现、默认关、自己会被记住、手动取消勾选时一起回到关闭、复位只在每次启动的第一次对账生效、开关初始渲染直接读存储值、整行点击守卫覆盖滑块圆点）。本版除此之外零改动 —— `index.js` 与 `client.js` 的行为和 0.0.105 完全一样，只改了版本号常量。

### 改了什么

- **`package.json`**：`version` → `0.0.106`。
- **`client.js`**：`CLIENT_BUILD` → `'0.0.106'`（设置页「关于作者」的版本号读的是这个写死的常量，必须和 `package.json` 的 `version` 一致）。

### 验证

- `node --check index.js` / `client.js` exit 0；`v195-client-build-drift-check-20261213.mjs` → `OK: CLIENT_BUILD = package.json version = 0.0.106`。
- 「重启后仍然开启」开关（`v231` / `v232` 真重启 / `v233` 勾选后不被复位 / `v234` 滑块圆点点击与重挂）、返回层级（`v230`）、模型子页自愈（`v226`）、孤儿行（`v228`）、返回键焦点（`v229`）、记忆窗口大小启动脚本（`v223`，17 项）全过；0.3.0 面板兼容 / 模型子菜单 / 根面板判别 / 拖拽键盘切肤主题 6 步 / 24 款皮肤全扫全过。
- secret-scan HIGH 0 / LOW 0；快照 V0.0.106 与 live 73/73 SHA256 全等。

## 0.0.105 — 版本迭代

把版本号抬到 0.0.105。0.0.104（**未发布**）里的全部内容都包含在这一版：模型子页标题行点了没反应的自愈、宿主换掉列表元素后返回键 / 顶部固定条变成孤儿的清理、点完「← 返回」之后「模型」行一直填着的焦点修正。这一版另外修掉「**三级子菜单点返回，一步跳回一级根面板**」，并给危险区域加了「**重启后仍然开启**」开关。

### 改了什么

- **`package.json`**：`version` → `0.0.105`。
- **`client.js`**：`CLIENT_BUILD` → `'0.0.105'`（设置页「关于作者」的版本号读的是这个写死的常量，必须和 `package.json` 的 `version` 一致）。
- **`client.js`**：**三级子菜单点「← 返回」应该回到二级标题列表，而不是一步跳回一级根面板**。返回键以前不管有没有提供方展开都直接发 Escape，宿主一步跳回根面板，中间那一层就被跳过去了。现在有提供方展开时先 `toggle()` 收回到标题列表（不发 Escape），只有二级（全部收起）才真的发 Escape 回根面板。
- **新功能「重启后仍然开启」**（危险区域里「新会话默认完全权限」的内层开关）：
  - **只在勾选启用之后才出现**（没勾选时整行 `hidden`）。
  - 它的作用是决定这份「已开启」**要不要跨重启保留**：默认关 → 重启 DSH（或升级插件）后自动把权限恢复回原来的默认、需要重新手动勾选；打开 → 重启后仍然保持完全权限。
  - **开关自己会被记住**（`dsh-model-deck:full-access-persist`，默认 `'0'`），但**用户手动取消勾选完全权限时它一起回到关闭**。
  - 总开关关掉时无论它是什么状态都要恢复权限：插件都停了，不能留着完全权限。
  - 实现：`refreshFullAccess()` 的启动判断从「记录里的 build 变了 / 总开关关了」改成「**这个开关关着** / 总开关关了」；`toggleFullAccess()` 的手动关闭分支里补一次 `writeFullAccessPersist(false)`；设置页危险区域那一行里加一个 `.dmk-switch`，`syncFullAccessRow()` 负责显隐与 `aria-checked`。
  - **复位只在每次启动的第一次对账生效**（`fullAccessBootDone`）：`setFullAccess(true)` 结尾还会再刷一次，如果每次刷新都按这个开关复位，用户刚勾上就会被紧接着的那次刷新关掉（勾选框闪一下变回未选）。写失败时既不清记录也不标记完成 —— 下一次刷新还要按同样的规则再试一次。
  - 开关的**初始渲染直接读存储值**（不再写死 `false`）：设置页重挂时即使 `sync` 还没跑到，这一行也不能显示成「关」。
  - 整行点击的守卫覆盖 `.dmk-check, .dmk-switch, .dmk-opt__persist`：点在开关的**滑块圆点**上也不会被整行当成「手动取消勾选」吞掉。

### 验证

- `node --check index.js` / `client.js` exit 0；`v195-client-build-drift-check-20261213.mjs` → `OK: CLIENT_BUILD = package.json version = 0.0.105`。
- 模型子页自愈（`v226`）、孤儿行（`v228`）、返回键焦点（`v229`）、记忆窗口大小启动脚本（`v223`，17 项）全过；0.3.0 面板兼容 / 模型子菜单 / 根面板判别 / 拖拽键盘切肤主题 6 步 / 24 款皮肤全扫全过。
- 返回层级回归（`v230-back-level-bench-20261214.mjs`，用 document 级 capture 监听数 Escape）：二级基线 2 行标题、0 次 Escape；点标题进三级（顶部固定条出现、标题行隐藏、0 次 Escape）；**三级点返回 → 回到二级（2 行标题、固定条隐藏），Escape 仍是 0**；二级再点返回 → Escape 变成 1（交给宿主回根面板）；`__errors` / `__warns` 均为空。
- 「重启后仍然开启」开关（`v231-full-access-persist-bench-20261214.mjs`）：完全权限已开启时这一行**可见**、开关默认 `aria-checked=false`、localStorage 里没有键；点开关 → `aria-checked=true` + `is-on` + 键写成 `'1'`；手动取消勾选 → 勾选框变未选、权限恢复成 `workspace-write`、这一行**隐藏**、键写回 `'0'`；`__errors` / `__warns` 均为空。
- 跨重启行为（`v232-persist-across-restart-bench-20261214.mjs`，**真重启**：写好记忆后重新加载页面，因为复位只在每次启动的第一次对账生效）：开关 `'0'` → 启动后权限回到 `workspace-write`、记录被清空；开关 `'1'` → 启动后仍是 `danger-full-access`、记录原样保留；`__errors` / `__warns` 均为空。
- 勾选后不被复位（`v233-stay-on-after-check-bench-20261214.mjs`）：从 `workspace-write` 起步 → 点勾选框弹确认窗 → 勾「我已了解风险」→ 等 6 秒倒计时 → 确认 → 勾选框 `true`、权限 `danger-full-access`、记忆写好、开关行出现；**再等 2 秒（`setFullAccess` 结尾那次刷新跑完之后）仍然全部保持**；`__errors` / `__warns` 均为空。
- 开关点击位置与重挂（`v234-switch-thumb-click-bench-20261214.mjs`）：点在**滑块圆点**上（不是按钮本身）→ 开关变开、键写 `'1'`、**完全权限勾选框保持已勾选**（整行没有被当成手动取消勾选）；重挂设置页后开关仍然渲染成「开」（`aria-checked=true` + `is-on`）；`__errors` / `__warns` 均为空。
- secret-scan HIGH 0 / LOW 0；快照 V0.0.105 与 live 73/73 SHA256 全等。

## 0.0.104 — 版本迭代

把版本号抬到 0.0.104。0.0.103（**未发布**）里的全部内容都包含在这一版：DSH 0.3.0-rc.2 上排查出来的五个修复 + 「记忆窗口大小」。这一版另外修掉「**删掉正在用的子模型之后，模型子页的标题行点了没反应、返回键把面板关掉**」。

### 改了什么

- **`package.json`**：`version` → `0.0.104`。
- **`client.js`**：`CLIENT_BUILD` → `'0.0.104'`（设置页「关于作者」的版本号读的是这个写死的常量，必须和 `package.json` 的 `version` 一致）。
- **`client.js`**：**模型子页的标题行点了没反应**。`ensureSurface()` 判断要不要重建只看三样：签名（提供方名 + 数量）、模板行、是不是第一次。宿主把面板内容重渲染一遍之后，提供方节点会换成新的 —— 名字和数量没变时签名相同、模板行也可能被 React 复用，三个条件都不成立，于是**不重建**：`state.rows` 还指着旧节点、`state.groups` 已经是新节点，`layout()` 里 `state.rows.get(group)` 取不到，点标题行就完全没反应。
  - 现在再确认两件事才允许「不重建」：我们自己那几行（标题行 / 顶部固定条 / 返回键）**还挂在文档里**，而且**一一对应当前这批提供方**；任何一条不成立就重建。
  - 标题行的点击处理里再加一道保险：这一行指着的提供方如果已经不在 `state.groups` 里，就当场重扫一遍，而不是什么都不做。
- **`client.js`**：**返回键不再被误藏**（先加后撤的一条，留在记录里免得再踩）。中途试过「没有当前模型时把返回键藏起来」，判断依据是目录 store 的 `state.current`；但宿主判断能不能回根面板用的是它自己的 `currentChoice`（**带默认模型兜底**）—— 触发器明明有模型、store 里 `state.current` 却是空的时候，藏掉这一行只会让用户失去唯一的返回入口。现在返回键一直在，能不能回根面板交给宿主自己的 Escape 逻辑。
- **`client.js`**：**点完「← 返回」之后，根面板的「模型」行一直填着**（和 v218 的皮肤行同一个根因）。宿主给 `.cell:focus-visible` 加的是**填充底色**（`background: var(--dsw-alias-interactive-bg-hover)`，和 `.cell:hover` 同色；`.option:focus-visible` 只是描边）。鼠标点完返回 → 宿主切回根面板并把焦点落到「模型」那一行 —— Escape 属于键盘模态，`:focus-visible` 命中，于是这一行一直填着、鼠标移开也不退。
  - 新增 `focusPaneContent(container)`：鼠标点返回时（`event.detail > 0`），下一帧 + 60ms 各兜一次，把焦点交给面板自己的内容容器（临时 `tabindex="-1"`，失焦后摘掉）—— 它仍然在菜单里（宿主不会把面板当成点击外面关掉），但没有任何焦点样式。键盘回车触发的那一下（`detail === 0`）保持原样，不打断键盘用户的焦点流。
- **`client.js`**：**宿主换掉模型列表元素后，返回键 / 顶部固定条变成没人认领的孤儿**。旧的 `forget()` 只认**自己那个 `[role=menu]` 元素**名下的行；宿主把列表元素整个换掉之后，旧状态随旧元素一起被丢弃，但我们插在**内容容器**里的返回键 / 顶部固定条还留在文档里 —— 关掉「合并模型」后返回键还在（点它就发 Escape，宿主在「没有当前模型」时把 Escape 当成关闭面板），重新折叠时还会叠出第二份。新增 `dropOrphanDeck()`：每次进模型子页都扫一遍面板，把不属于当前状态的 `data-dmk-deck` 节点摘掉（根面板的皮肤行 / 团队开关有各自的属性，绕开不动）。
  - 白名单必须**把容器和容器里那一行都算上**：返回键 / 顶部固定条是两层（外层 `data-dmk-deck="back"|"header"` + 里面的行 `data-dmk-deck="row"`），只放容器的话会把里面那行当成孤儿摘掉，容器还在但是空的 —— 用户看到的就是「← 返回」凭空消失。

### 验证

- `node --check index.js` / `client.js` exit 0；`v195-client-build-drift-check-20261213.mjs` → `OK: CLIENT_BUILD = package.json version = 0.0.104`。
- 记忆窗口大小的启动脚本（`v223-window-boot-check-20261214.mjs`）：17 项全过。
- 模型子页自愈回归（`v226-model-pane-guards-bench-20261214.mjs`）：
  - 基线：两个提供方折叠、返回键显示、顶部固定条隐藏。
  - 点第一行标题 → 该提供方展开、顶部固定条出现。
  - 模拟宿主重渲染把我们自己的行摘掉（移除与读数放在同一个 evaluate 里，避开宿主替身的 MutationObserver）→ 标题行 0；再 `scan()` → 重建回 2 行，展开状态保留；再点一次 → 正常收起。
  - `window.__store.current = undefined`（store 里没有当前模型）→ 返回键**照常显示**（不再按 store 误藏）。
  - `__errors` / `__warns` 均为空。
- 孤儿行回归（`v228-orphan-deck-rows-bench-20261214.mjs`）：基线返回键 1 / 顶部固定条 1 / 标题行 2；把 `[role=menu]` 整个换成新元素后旧返回键仍挂在文档里（孤儿）；`scan()` 之后返回键仍是 1、顶部固定条 1、标题行 2，而**旧返回键已经不在文档里**（`oldBackConnected: false`），没有叠出第二份；`__errors` / `__warns` 均为空。
  - 两条探针都额外查了**容器里那一行**（`backRow` / `headerRow` / `backRows` / `headerRows` 必须各为 1）：只数容器个数的话，「容器在、里面的行被摘掉」这种 bug 查不出来。
- 返回键焦点回归（`v229-back-focus-bench-20261214.mjs`）：鼠标点「← 返回」（`detail: 1`）后 150ms，`document.activeElement` 是面板内容容器 `#paneContent`（`tabindex="-1"`），`:focus-visible` 为 false；键盘触发（`detail: 0`）时焦点仍停在返回键上，不打断键盘用户；`__errors` / `__warns` 均为空。
- secret-scan HIGH 0 / LOW 0；快照 V0.0.104 与 live 73/73 SHA256 全等。

## 0.0.103 — 版本迭代（开发基线）

把版本号抬到 0.0.103，修掉在 DSH 0.3.0-rc.2 上排查出来的五个问题（皮肤行串进模型名 / 徽章、皮肤行返回后一直填着、档位名写进加载圈、插件 detail 面板被当成根面板、模型没有推理档位时皮肤行与团队开关消失），并新增「记忆窗口大小」。除这些改动外，`cordis.patch.yml`、`locale/`、`skins/`、`assets/`、`screenshots.json`、README 与 0.0.102 逐字节相同。

### 改了什么

- **`package.json`**：`version` → `0.0.103`。
- **`client.js`**：`CLIENT_BUILD` → `'0.0.103'`（设置页「关于作者」的版本号读的是这个写死的常量，必须和 `package.json` 的 `version` 一致）。
- **`client.js`**：**修掉「皮肤」行串进模型名和模型徽章**。新版 DSH 给带 `model.badge` 的模型在名字后面挂了一个徽章（界面上看到的 `1214`），模型 cell 变成 `span.cellValue > span[data-provider-id] > span.badgedName > [span.badgedNameText, Tag.badge]`。皮肤行是克隆模型 cell 做的，以前按「最后一个文字节点 = 值」取，拿到的是徽章 —— 于是皮肤名被写进徽章里、模型名还留在皮肤行上（`DeepSeek-V4.1-Flash 蛋白石`）。
  - 新增 `pickRowParts(row)`：取「标题之后的第一个非箭头文字节点」当值，并把值之外多出来的文字块（徽章）连元素一起摘掉；摘之前先确认那个元素不包含标题和值。
  - `buildSkinRow()` 与 `buildTeamRow()` 都改用它；`teamRowTexts()`（只读宿主那一行）同步改成同样的取值规则，但**不**动宿主的元素。
  - 模型行本身不动：那个徽章是宿主自己的模型信息，皮肤行不该有，模型行该有。
- **`client.js`**：**修掉「点进皮肤子页再返回，皮肤行一直填着」**。`closeSkinView()` 原来在摘掉皮肤页之前把焦点交回皮肤行（为了不让面板失焦被宿主当成点击外面），而宿主给 `.cell:focus-visible` 加了填充底色 —— 鼠标点完「返回」焦点落到这一行上，它就一直填着、鼠标移开也不退。
  - 现在焦点交给面板自己的内容容器（临时 `tabindex="-1"`，失焦后摘掉）：它仍然在菜单里，宿主不会把面板关掉，但没有任何焦点样式。键盘用户按方向键 / Tab 时宿主会自己把焦点落到第一行。
  - 皮肤行本身不再被我们 focus；它只在真 hover 时由宿主的 `.cell:hover` 填充，鼠标移开就退。
- **`client.js`**：**拖滑轨时档位名会被写进宿主的加载圈**。`effortNode()` 按「触发器的最后一个直接子 `<span>`」取推理等级槽，而 rc.2 在忙碌时会把最后一项换成 `StateDot`（`OngoingLoader` 渲染成 `<span aria-hidden="true">`）。现在跳过 `aria-hidden` 的 span，只认可见文字槽。
- **`client.js`**：**插件自己的 detail 面板会被当成根面板**。`arrangeRootPane()` 以前只看「有没有两行 `button[role="menuitem"]`」，插件的 detail 面板只要有两行就中招：第二行被锁成「推理等级」（`data-dmk-effort="locked"`，点击被吞），还会凭空多出一根滑轨。现在用面板自己的 `role` 判别 —— 宿主给根面板 / 推理等级面板渲染 `role="menu"`，给模型列表 / detail 面板渲染 `role="group"`；`role="group"` 一律不碰。
- **`client.js`**：**模型没有推理档位时，皮肤行和团队协作开关会消失**。宿主不给这类模型渲染「推理等级」那一行，以前 `cells.length < 2` 就直接放弃整个根面板，于是皮肤行和团队开关都没了（团队协作又变回宿主的二级菜单）。现在只有「模型」一行也照常排：皮肤行 + 团队开关都在，不建滑轨、不加锁；`syncEffort()` 在没有推理等级行时也不再建滑轨，`releaseRootPane()` 对空的 effort 做了保护。
- **新功能「记忆窗口大小」**（默认关闭，记忆跨升级保留，重启后依然生效）：
  - **`index.js`**：通过 `webserver/index-inject` 注入一段启动脚本，页面**首帧之前**就把尺寸还原掉（窗口第一次显示就是对的，不闪）。脚本只在桌面端生效（`globalThis.dshDesktop.protocolVersion === 1`），Web 端直接返回。
  - 尺寸一律按**内容区的逻辑像素**（`innerWidth` / `innerHeight`）记，不碰物理像素 —— 换屏幕或改缩放比例时逻辑尺寸不变，视觉大小也就跟着不变；真超出当前屏幕可用范围时再收进去（`screen.avail*` 减去边框差）。
  - 还原时按「外框 = 内容 + 边框差」算，量一次不对就按实测差值补一次；启动期窗口是隐藏的，所以 300ms / 1200ms 各复核一次，用户一有输入就停手。
  - **宿主显示窗口时会自己再设一次尺寸**，把首帧前的还原覆盖掉 —— 以前只靠 300ms / 1200ms 两次定时复核，那一下「先原始大小、再拉伸」是看得见的。现在**启动窗口期内（2.5 秒、且用户一有输入就停手）一旦尺寸漂移就立刻补回去**（在 `resize` 事件里同步做，另加 60 / 150 / 300 / 600 / 1200ms 五次兜底扫描），把那一帧压到最短；尺寸已经对的时候不会重复拉伸，也绝不和用户自己的拖动打架。
  - 运行中在 resize（600ms 防抖）、`visibilitychange`（托盘关闭只是藏窗口，不触发 `beforeunload`）、`pagehide`、`beforeunload` 以及每 2 秒的可见期轮询里把当前尺寸写回 `dsh-model-deck:window-size`；开关关着时一个字都不写。
  - **`client.js`**：「其他设置」新增一行「记忆窗口大小」（勾选框 + 「默认关闭」标签 + 说明 + 状态字），键 `dsh-model-deck:remember-window-size`；勾上的那一刻立刻把当前尺寸记进 `dsh-model-deck:window-size`，免得用户勾完直接关掉、尺寸还没被拖动事件记下来。受顶部总开关控制（总开关关掉时变灰、点不动，也不改写记忆）。

### 说明

- 这一版**还没发布**：npm 上 `latest` 仍是 `0.0.102`，README 顶部的 `version` 徽章也仍是 `0.0.102`（徽章跟的是已发布版本，发 0.0.103 时再一起改）。
- `CLIENT_BUILD` 变了会触发两处「换 build」行为（和 0.0.102 那次一样）：保险丝记录里的 build 对不上 → 旧熔断作废、给一次新的尝试（试用期内容错上限更低）；「新会话默认完全权限」如果开着且记录里的 build 对不上 → 升级后自动关掉并恢复原默认权限。

### 验证

- `v195-client-build-drift-check-20261213.mjs` → `OK: CLIENT_BUILD = package.json version = 0.0.103`。
- 清单自检（`v203-manifest-integrity.py`）：`icon` / `main` / 全部 `exports` / 4 张截图 / `files` 每一项共 22 条路径全部存在，缺失 0。
- `node --check client.js`、`node --check index.js` 均 exit 0；secret-scan HIGH 0 / LOW 0。
- 带徽章的模型 cell 回归（`v216-badged-model-cell-bench-20261214.mjs`）：
  - 带徽章：皮肤行只有「皮肤 星球滑块」，**不含** `1214`、**不含**模型名，`.badge` 元素 0 个；模型行照旧保留徽章（`模型 DeepSeek-V4.1-Flash 1214`）。
  - 不带徽章：皮肤行「皮肤 星球滑块」，行为与之前一致。
  - `__errors` / `__warns` 均为空。
- 皮肤子页返回回归（`v218-skin-back-focus-bench-20261214.mjs`）：
  - 修之前：返回后 `document.activeElement` 就是皮肤行、`matches(':focus-visible') === true`、背景 `rgba(255,255,255,.08)`，鼠标移开也不退。
  - 修之后：焦点在面板内容容器上，皮肤行 `:focus-visible` 为 false；鼠标移开后背景回到透明（只剩真 hover 时由宿主填充）。
  - 真实鼠标路径（点皮肤行 → 点「返回」）与 `__errors` / `__warns` 均为空。
- 根面板判别回归（`v221-root-pane-guards-bench-20261214.mjs`）：
  - 根面板只有「模型」一行（模型没有推理档位）：皮肤行 1、团队开关行 1、滑轨 0、锁 0，宿主团队行照旧隐藏；顺序 模型 20 / 团队 10 / 皮肤 30 / 我们的团队行 10。
  - 面板 `role="group"`（插件 detail）且有三行 menuitem：皮肤行 0、团队行 0、滑轨 0、**锁 0**、宿主团队行没被藏、没有任何 `order` 被改。
  - 面板 `role="menu"` + 模型 / 推理等级 / 团队三行：与之前完全一致（皮肤行 1、团队行 1、滑轨 1、锁 1）。
  - `__errors` / `__warns` 均为空。
- 记忆窗口大小（`v223-window-boot-check-20261214.mjs`，用 Node `vm` 给启动脚本一个最小假环境，17 项全过）：
  - 开关全开 + 有记录：调用 `resizeTo(1490, 830)`，内容区变成 1474×822。
  - 启动窗口期内的定时复核：尺寸已经对的时候**不会**重复拉伸（calls 1 → 1）。
  - 功能开关关 / 总开关关：一次 `resizeTo` 都不调。
  - 记录 5000×4000、屏幕可用 1920×1040：内容区收进 1904×1032。
  - 没有记录：不动；随后触发 resize → 600ms 后把当前内容区尺寸写回 `dsh-model-deck:window-size`。
  - Web 端（没有桌面桥）：直接返回，不调 `resizeTo`、不注册任何监听。
  - 开关关着时运行中不写记录。
  - 宿主在显示窗口时把尺寸改回原始值：`resize` 监听里**立刻**补回 1474×822（calls 1 → 2）。
- 设置页那一行（`v223b-window-size-row-bench-20261214.mjs`）：标题 / 说明 / 状态字 / `aria-checked` 正常；默认 `0` 且没有尺寸记录；勾上 → `remember-window-size=1` 且立刻记下 `{"width":1380,"height":883}`；取消勾选 → 开关变 `0`、尺寸记录留着；`__errors` / `__warns` 均为空。
- 其它回归全过：0.3.0 面板兼容、团队协作开关（点标题无反应 / 点开关才切 / 宿主行始终没被点到）、模型子菜单不再有根面板那两行、拖拽 / 键盘 / 切肤 / 主题 6 步、24 款皮肤全扫。

## 0.0.102 — 版本范围收紧到 DSH 0.3.0-rc.1 起

把 `engines.dsh` 的下界从 0.2.2 抬到 0.3.0-rc.1：这一版的 0.3.0 兼容改动（团队协作开关、模型子菜单不再漏出根面板那两行、克隆行不再继承宿主高亮）都建立在 0.3.0 的 DOM 结构上，0.2.x 上跑不了。**除此之外行为零改动**——皮肤、滑轨、折叠、导入、随机、危险区域、设置项、locale、`index.js`、`cordis.patch.yml`、市场素材（头像 / 简介 / 4 张附图）与 0.0.101 逐字节相同。

### 改了什么

- **`package.json`**：`version` → `0.0.102`；`engines.dsh` 从 `>=0.2.2-0 <0.4.0` 改成 `>=0.3.0-rc.1 <0.4.0`。
- **`client.js`**：`CLIENT_BUILD` → `'0.0.102'`（设置页「关于作者」的版本号读的是这个写死的常量，必须和 `package.json` 的 `version` 一致）。

### 版本范围的实际含义（node-semver）

- 当前 DSH `0.3.0-rc.1` 正好落在下界 ✓；`0.3.0` / `0.3.x` 正式版 ✓。
- `0.4.0-rc.1` 这类 **0.4.0 预发布进不来**：带预发布标签的版本只有在「同一个 [主,次,补] 元组上至少有一个比较符也带预发布」时才允许满足区间，而 `<0.4.0` 那个比较符不带预发布。
- 同理 `0.3.1-rc.1` 这种「非 0.3.0 元组的预发布」也不匹配（区间里只有 `>=0.3.0-rc.1` 带预发布标签）。这是 npm 的既有行为，不是这个区间写错了。

### 验证

- `v195-client-build-drift-check-20261213.mjs` → `OK: CLIENT_BUILD = package.json version = 0.0.102`。
- 清单自检（`v203-manifest-integrity.py`）：`icon` / `main` / 全部 `exports` / 4 张截图 / `files` 每一项共 22 条路径全部存在，缺失 0；头像规则（包内相对路径 / `.png` / 42,860 B ≤ 256 KiB）通过。
- `node --check client.js`、`node --check index.js` 均 exit 0；secret-scan HIGH 0 / LOW 0。
- 复刻台回归（直读 live `client.js`）：0.3.0 面板兼容、团队协作开关（点标题无反应 / 点开关才切 / 宿主行始终没被点到）、模型子菜单不再有根面板那两行、隐藏自动发现的模型组、设置页不再接管宿主底色、拖拽 / 键盘 / 切肤 / 主题 6 步、24 款皮肤全扫 —— 全部通过，`__errors` / `__warns` 均为空。

## 0.0.101 — 「其他设置」新增「隐藏新会话按钮」+ 适配 DSH 0.3.0

把原先单独装的本地插件 `dsh-hide-new-session`（0.1.0）并进本插件：设置页「其他设置」多一行开关，勾上就用一条注入 CSS 把左侧栏的「新会话」按钮藏起来，不用再装第二个插件。同时修掉 DSH 0.3.0-rc.1 上暴露出来的两处兼容问题。**皮肤、模型菜单折叠、滑轨、导入、随机、危险区域、`index.js`、`cordis.patch.yml`、`icon.svg`、`locale/`、`skins/`、`assets/`、`screenshots.json` 全部不变。**

### 改了什么

- **`client.js`**：
  - `SKIN_STORAGE` 新增 `hideNewSession`（`dsh-model-deck:hide-new-session`），默认**关闭**、跨插件升级保留；`readSkinState()` / `getSkinState()` / `persistSkinState()` / `updateSkinState()` 带上这一项。
  - 新增 `applyHideNewSession()`：按「总开关 && 本项」挂上 / 摘掉页面级的 `style[data-dmk-hide-new-session]`，内容是 `button[class*="newSession"] { display: none !important; }`。`start()` 里落地一次（设置页一直不打开也生效），卸载时摘掉；总开关关掉或保险丝熔断时立刻把按钮还回去，只读状态、不改记忆。
  - 「其他设置」新增一行 `data-opt="hide-new-session"`（勾选框 + 标题「隐藏新会话按钮」+「默认关闭」标签 + 说明 + 状态字），`sync()` 跟着刷新勾选态 / 禁用态 / 状态字；下面那句说明补上这一项。
  - 新增一条 CSS 规则 `.dmk-opt--hide-new { margin-top: 8px; }`，与「重启 DSH」那行同间距。
  - **DSH 0.3.0 兼容①**：根面板取「模型 / 推理等级」时不再按位置拿前两个 `button[role="menuitem"]`。0.3.0 起根面板还会渲染别的插件通过 `conversation.input.model.options` 注入的行（`data-model-menu-pane`，例如「智能体团队协作」），它们同样是 menuitem；推理等级那一行不在时（模型没有推理档位）它们会被当成推理等级锁死，点不开自己的二级面板。现在这类行被排除，并且每次重排都会扫一遍面板、把不属于当前推理等级行的锁全部撤掉（升级前留下的脏锁也会被清）。
  - **DSH 0.3.0 兼容②**：`HEADING_SELECTOR` 从 `[class*="_heading_"]` 改成 `[data-menu-group-heading], [class*="_heading_"]`。0.3.0 的提供方标题类名变成 `<hash>_heading`（不再带尾部下划线），旧选择器一个都匹配不到，展开某个提供方时原生标题不会被隐藏，会和置顶的折叠条重名。
  - **DSH 0.3.0 兼容③**：「智能体团队协作」那一行换成「标题 + 左右开关」，**只有开关能点**。0.3.0 起 Team 插件把它渲染成 `button[data-model-menu-pane="agent-team"]`，点开是 detail 面板、开关在面板里。现在插件把宿主那一行藏起来、自己渲染一行：左边标题、右边一个真正的左右开关（`role="switch"`、可聚焦、轨道 + 圆钮，去掉「还有下一层」的箭头），整行不再进二级菜单——点标题什么都不发生，开关直接调 `remote.agentTeams.setEnabled`（关闭也不再退回宿主面板 / 它的确认框）。拿不到服务 / 投影 / 会话或调用失败时，才整行退回宿主原生。
  - **新开关「隐藏自动发现的模型组」**（`dsh-model-deck:hide-discovered-groups`，默认关闭）：把别的插件自动发现出来的模型组从模型菜单里整组藏起来。判据两条——显示名带 `(modlens vision)`，或目录里那组的 provider id 符合 modlens 自己的约定（`modlens-<上游>` / `deepseek-modlens`）。只是不显示：路由照旧注册、照旧能跑；折叠里不给它们建标题行，DOM 上整组 `display: none`；开关一关立刻还原。这一项独立于「合并模型」，关掉合并时也生效。
  - **模型子菜单里不再出现「皮肤」行和「智能体团队协作」开关**。根面板和模型面板共用同一个面板元素（`MenuSurface`），宿主换面板时不会替我们摘掉 append 进内容容器的节点，所以那两行会跟着漏进模型子菜单。现在只要面板里出现了内层 `[role="menu"]`（模型列表），就先把这俩行摘掉、同时关掉可能开着的皮肤子页；不是根面板（推理等级 / 插件自己的 detail 面板）时同样处理。切回根面板时两行会照常重建。
  - **修掉「鼠标移开后按钮仍然填着」的残留高亮**（两处）：
    1. 我们克隆出来的行会继承模板行的**状态类**。宿主给「当前高亮行」的是 `.optionActive`（CSS 里就是那块填充色），克隆那一刻模板行正好被鼠标指着，这几行就会一直填着、移开也不退 —— 它们没有宿主的 `onMouseMove`，宿主那边的高亮索引永远不会跟着挪走。现在克隆时剥掉状态类，并且优先挑一条「中性」行当模板（既不是当前选中的模型、也没被指着）。
    2. 指针落到我们自己的一行上时，把宿主那边「最后被指着的模型行」的残留高亮（`data-highlighted` + `.optionActive`）摘掉。摘的是纯视觉标记，宿主行为不看它。
    - 另外补了 `[data-dmk-deck="row"]` 自己的 hover / `:focus-visible` 填充：宿主那条 hover 规则是 `.option:not(.modelOption):hover`，而我们的行带着 `.modelOption`，本来根本吃不到 hover 填充。
  - **插件市场头像换成设置页那个头像**：`package.json` 的 `icon` 从 `./icon.svg` 改成 `./assets/avatar.png`。DSH 的图标加载器只认 `.svg / .png / .jpg / .jpeg / .webp`（其它扩展名直接抛错）、必须是包内相对路径、原始字节 ≤ 256 KiB，所以 GIF 不能用。新生成的 `assets/avatar.png`（160×160，42,860 B）取的是设置页那张 GIF 的第 1 帧，按设置页的显示方式（`object-fit: cover`）居中裁成正方形。`exports["./icon"]` 一并指向这张 PNG，`files` 里的 `icon.svg` 去掉，**旧的 `icon.svg` 已删除**。
    - `assets/icon-180.png` **内容换成同一张新头像**（重采样到 180×180，56,505 B），文件名不变：市场不显示它，但 awesome-dsh-plugin PR #22219 的条目 `icon` 指向它的 GitHub raw 链接，这样那个 PR 的图标继续有效、并且也换成新头像。
  - **插件市场简介与附图**按 `04-dsh-model-deck  最终介绍.md` 更新：
    - 简介：`locale/zh.json` 的 `meta.description` 换成 md 里那句「一句话介绍」，**逐字符一致**（70 字）。`locale/en.json` 与 `package.json` 的 `description` 同步换成同一句的英文版。
    - 附图：`screenshots.json` 从 7 张改成 md 里的 4 张 —— `assets/readme/skins.png`（四款皮肤对照）、`assets/screenshots/shot-effort-slider.png`（推理等级滑轨）、`assets/screenshots/shot-skin-menu.png`（皮肤子菜单）、`assets/screenshots/shot-other-settings.png`（其他设置页）。后三张从 Obsidian 库拷进包内，合计 868,885 B。
    - **旧的 7 张截图（`01-model-groups.png` … `07-skins-light.png`）已删除**，README 里「插件市场展示的 7 张截图」改成 4 张。
  - **设置页底色改回和官方一致**。以前插件给包住这一页的宿主对话框压了一层 76% 的暗底（`.dmk-calm-host`）并把面板底色清成透明（`.dmk-calm-pane`），结果「滑块设置」这一页比官方设置页暗一档——实测我们 `#1f1f1f`、官方 `#2c2c2e`（`--dsw-alias-bg-layer-2`）。现在这两条规则和挂类逻辑整体删掉，底色完全交给宿主：这一页和官方设置页用同一套宿主表面（暗色 / 亮色都跟着宿主走）。
  - **关于作者页的爱发电地址**换成 `https://afdian.com/a/constare`（原 `https://afdian.com/a/cvxcvvvcx1`）。只有 `AFDIAN_URL` 一处常量，页面文案与样式不变。
  - **关于作者页的版本号**跟着包版本走：`CLIENT_BUILD` 从 `'0.0.91'` 改成 `'0.0.101'`。设置页显示的版本号读的是这个写死的常量（浏览器 bundle 读不到 `package.json`），之前它停在 0.0.91 没跟着走，所以页面一直显示旧版本。已加 `v195-client-build-drift-check-20261213.mjs` 复核两者一致，不一致就 exit 1。
    - 顺带影响两处安全机制，都是「新 build 该有的行为」：保险丝记录里的 build 对不上 → 旧熔断作废、给一次新的尝试（试用期内容错更低）；「新会话默认完全权限」如果开着且记录里的 build 对不上 → 升级后自动关掉并恢复原默认权限（这条本来在关于作者页就写着「升级插件后会自动关闭」）。
- **`package.json`**：`version` → 0.0.101；`engines.dsh` → `>=0.2.2-0 <0.4.0`（0.3.0 正式版与 0.3.x 预发布都放行）。

### 说明

- 选择器与本地插件保持一致：宿主的类名带构建哈希前缀（0.2.x 是 `_2H3hWW_newSession`，0.3.0-rc.1 是 `wtg9ga_newSession`），每次升级都会变，所以只匹配稳定的 `newSession` 后缀，并且**只认 `<button>`**——同一模块里的 `newSessionRow` / `newSessionLabel` / `newSessionShortcut` 挂在 div / span 上，不会被误伤。
- 非 macOS 上左上角的品牌图标也能新建会话，它是另一个元素（`brand`），按原插件的取舍保持可见。
- 这一项和「合并模型」「重启 DSH」一样受顶部总开关控制：总开关关掉时这一行变灰、点不动，按钮立刻回来，但记忆不改写。
- 并进来之后，本地插件 `dsh-hide-new-session` 可以停用或删除（它当前就是停用状态）。

### 验证

- `node --check client.js`、`node --check index.js` 均 exit 0。
- 复刻台（`v135-drag-bench`，`<script src>` 直读 live `client.js`，挂的是插件真正的设置页）实测，页面里另放一个假的侧栏结构（`button._abc_newSession` + 兄弟 `span._abc_newSessionLabel` / `span._abc_newSessionShortcut`）：
  - 默认关闭：`style` 不存在、`localStorage` 为 `0`、按钮 `display: inline-block`。
  - 勾选：`style` 立刻出现、按钮 `display: none`、两个兄弟 `span` 仍是 `inline`（没被误伤）、`localStorage` 变 `1`、状态字「已开启」。
  - 取消勾选：`style` 立刻摘掉、按钮回来、`localStorage` 变 `0`。
  - 勾选后关总开关：按钮立刻回来、这一行变灰且勾选框禁用、`localStorage` 仍是 `1`（记忆没被改写）；再打开总开关按钮重新隐藏。
  - `__errors` / `__warns` 均为空。
- 0.3.0 形状的面板回归（把 portal 换成带 `data-model-menu-pane` 的根面板 / 带 `data-menu-group-heading` 的模型面板）：
  - 有推理等级：模型 `order 20`、推理等级被锁且 `order 40`、插件面板行**没有锁**且 `order 10`，滑轨与皮肤行都在，面板行的 click 没被吞。
  - 没有推理等级：不建滑轨、不建皮肤行，面板行与模型行都没有锁。
  - 人为把面板行锁成旧版本的样子再让推理等级消失：锁被扫掉（`data-dmk-effort` / `aria-disabled` / `tabindex` 全部还原）。
  - 模型面板：折叠行标题取到 `magpie` / `openai`；展开第一个提供方后它的原生标题 `display: none`、另一个提供方整组隐藏。
- 团队协作开关行（注入假的 `remote.agentTeams` / `sessions`）：
  - 常态：宿主那行 `display: none`；我们的行是「标题 + `role="switch"` 的左右开关」（开关 `tabindex=0`、`.is-on` 控制圆钮位置、整行没有箭头、整行 `cursor: default`、开关 `cursor: pointer`）。
  - **点标题区域：什么都不发生** —— 不调 `setEnabled`，宿主那行也不会被点到。
  - **点开关**：直接调 `setEnabled(sessionId, false)`，再点调 `setEnabled(..., true)`；宿主那行自始至终没被点开，不进二级菜单。
  - 拿不到服务 / 调用失败：整行退回宿主原生，我们的行不存在。
  - `__errors` / `__warns` 均为空。
- 隐藏自动发现的模型组（模型面板放 2 个正常组 + 2 个 `(modlens vision)` 组，目录里带 `modlens-*` 的 id）：
  - 默认关闭：4 组都在折叠里，各有一行标题。
  - 打开：两个 vision 组带上 `data-dmk-discovered-hidden`、整组 `display: none`、折叠里不再有它们的标题行；两个正常组不受影响。
  - 关回去：4 组全部还原。
  - 设置页那一行标题 / 说明 / 状态字正常，`localStorage` 落 `0` / `1`，`__errors` / `__warns` 均为空。
- 版本号一致性：`v195-client-build-drift-check-20261213.mjs` → `OK: CLIENT_BUILD = package.json version = 0.0.101`；复刻台读回「关于作者」页的「版本」行是 `V0.0.101`。
- 模型子菜单不再有根面板那两行（同一个面板元素上原地换内容来模拟宿主换面板）：
  - 根面板：皮肤行 1、团队开关行 1、滑轨 1，宿主团队行照旧隐藏。
  - 换成模型列表（内层 `[role="menu"]`）：皮肤行 0、团队开关行 0、滑轨 0。
  - 换成推理等级列表：同样全为 0。
  - 切回根面板：两行与滑轨全部回来。
  - `__errors` / `__warns` 均为空。
- 残留高亮（模板行同时是「当前选中」+「正被鼠标指着」）：
  - 克隆出来的折叠行 / 返回行 / 置顶行**不带**任何状态类（只剩 `option modelOption`），computed 背景是透明的。
  - 指针落到我们的一行上：宿主那条模型行的 `data-highlighted` 变成 `null`、`.optionActive` 被摘掉（`selected` 保留 —— 那是真选中的模型，它的样式本来就是 `background: 0 0`）。
  - `__errors` / `__warns` 均为空。
- 设置页底色：挂载后页面上 `.dmk-calm-host` / `.dmk-calm-pane` 元素数为 0，注入的样式表里也没有这两条规则；`.dmk-settings` 自身背景是透明的（底色由宿主表面提供）。
- 截图取色对比（同一台机器、同一主题）：官方「账号与余额」内容区众数色 `rgb(44,44,46)` = `--dsw-static-neutral-bluish-850`；改动前「滑块设置」内容区是 `rgb(31,31,31)`（正是 `.dmk-calm-host` 那层 76% 暗底合成的结果）。
- 原有回归：拖拽 / 键盘 / 切肤 / 主题 6 步全过、无页面报错；24 款皮肤全扫 `skin mismatch = []`、`errors` / `warns` 为空。

## 0.0.100 — 改用 npm Trusted Publishing 发版：推送 tag 即发布

0.0.99 是用一次性令牌从本机发到 npm 的。从这一版开始发布改走 GitHub Actions + OIDC：推送形如 `v0.0.100` 的 tag，CI 自己向 npm 换一次性发布凭证完成发布，仓库里不再需要保存任何 npm 令牌。**插件行为零改动**——`client.js`、`index.js`、`cordis.patch.yml`、`icon.svg`、`locale/`、`skins/`、`assets/`、`screenshots.json` 与 0.0.99 逐字节相同。

### 改了什么

- **`.github/workflows/publish.yml`**（新增，不进 npm 包）：`push tags: v*` 触发，`permissions: id-token: write` + `contents: read`，`ubuntu-latest` + Node 24，固定 `npm@11.21.3`（Trusted Publishing 要求 npm ≥ 11.5.1；用 OIDC 发 dist-tag 还要 ≥ 11.21.0）。发布前四道守卫：tag 必须等于 `package.json` 的版本、这个版本还没发过、`node --check index.js` / `client.js`、最后才 `npm publish`。全程不设 `NODE_AUTH_TOKEN`。
- **`README.md`**：命令行安装从只有 `github:constare/dsh-model-deck` 改成 npm 包名 `dsh-model-deck`（GitHub 方式保留为备选），更新一节补 `add dsh-model-deck@latest`，首屏徽章加 npm 版本、版本号改 0.0.100，英文摘要同步。
- **`package.json`**：`version` → 0.0.100。

### 验证

- `npm pack --dry-run` → 75 个文件，`.github` 0 个条目（工作流不进包）。
- 工作流 YAML 解析通过：`on.push.tags = ["v*"]`、`permissions.id-token = write`、7 个步骤、发布步骤只有 `npm publish`、全文无 `NODE_AUTH_TOKEN`、无 Tab。
- `node --check client.js`、`node --check index.js` 均 exit 0。
- 脱敏：`secret-scan.ps1 -Path 02-dsh-model-deck -ListOpaque` → HIGH 0 / LOW 0，exit 0。

## 0.0.99 — 主页图换成方案 A：4 款皮肤 × 左深色 / 右浅色（2 倍图）

仓库首屏那张图重做：原来是 876×506 的单套深色行条，放进 README 被放大后发糊；现在换成 1960×1250 的 2 倍图，四款皮肤（星球滑块 / 青花瓷 / 凝霜极光 / 透明水晶）每款一行，左半深色、右半浅色，整行内容（图标 + 名称 + 描述 + 滑轨）都在。**只换图与它的一句 alt 文案**，代码、皮肤、设置项、locale、`cordis.patch.yml`、`icon.svg`、`screenshots.json` 与 0.0.98 逐字节相同。

### 改了什么

- **`assets/readme/skins.png`**（876×506 / 157713 B → 1960×1250 / 629054 B）：方案 A「逐款对照」。素材取自设置页真实像素——在复刻台里挂载真实设置页，用 CDP `Emulation.setDeviceMetricsOverride` 把设备像素比设为 2、`Page.captureScreenshot` 截 2000×2800 的整页，再按每行的实测矩形逐行裁切（星球 canvas 的 dpr 上限就是 2，所以 2 倍下是清晰的）；行条外圈留 8px 真实面板底色，圆角由 HTML 的 `border-radius` 裁出，最后整块 `.hero` 再按 2 倍截一次。
- **`README.md`**（7157 → 7187 B，116 行不变）：首屏 `<img>` 的 `alt` 补上「左半深色、右半浅色」。
- **`package.json`**：`version` → 0.0.99。

### 说明

- 图里「星球滑块」那一行的描述是**截图台里临时改短的**（去掉结尾的「，少一档少一颗」，让四行行高统一成 103px），`client.js` 的 `SKIN_DESCRIPTIONS.planet` 没有动——产品里那一行仍是原文案、仍会折成两行。
- 这张图仍然不进 `screenshots.json`（市场画廊已有 7 张，上限 8）。

### 验证

- 看图复核：新图里只有 4 条皮肤行与文字标签，没有密钥 / 二维码 / 内网地址 / 账号名。
- `node --check client.js`、`node --check index.js` 均 exit 0。
- 复刻台截图（`v147-hero-short-2x-20261209.mjs`）：四行行高都是 103，星球描述 1 行（15.9px），`__errors` / `__warns` 均为空。
- 方案页渲染（`v147-hero-render-20261209.mjs`）：`.hero` 实测 980×625，8 张图全部解码，输出 `hero-A-rows.png` 1960×1250。
- 脱敏：`secret-scan.ps1 -Path 02-dsh-model-deck -ListOpaque` → HIGH 0 / LOW 0，exit 0。
- 与 V0.0.98 快照逐文件比对：76 个文件，改动 4 个（`CHANGELOG.md`、`README.md`、`assets/readme/skins.png`、`package.json`），新增 0 个，删除 0 个，其余 72 个 SHA256 全等。

## 0.0.98 — 上架准备：主页 4 皮肤图、README 重写、重启入口降级

准备把插件挂到公开仓库与插件市场：主页换上一张 4 款皮肤的真实滑轨拼版，README 从 180 行压到 117 行并改成「装上以后 → 安装 → 更新 → 卸载 → 皮肤 → 已知限制 → 许可证」的顺序，历史条目里的本机绝对路径全部清掉；设置页「重启 DSH」在不能重启的环境里改成提示手动重启，不再把注定失败的请求发出去。**皮肤 id、皮肤顺序、设置项、locale 文案、`cordis.patch.yml`、`icon.svg`、`screenshots.json` 与 0.0.97 逐字节相同。**

### 改了什么

- **`assets/readme/skins.png`**（新增，876×506，157713 B）：星球滑块 / 青花瓷 / 凝霜极光 / 透明水晶四款皮肤的真实滑轨行，由设置页截图裁切拼成。不进 `screenshots.json`（市场画廊已有 7 张，上限 8）。
- **`README.md`**：整篇重写（14810 → 7157 B）。顶部放 4 皮肤拼版；正文改成「装上以后」4 条 → 安装（插件市场 / 命令行 / 本地目录）→ 更新 → 卸载 → 皮肤（24 款全表收进 `<details>`）→ 自己写皮肤 → 已知限制 → 许可证，末尾留一段英文摘要。命令行只保留 `github:constare/dsh-model-deck`——插件还没发 npm，不写不存在的命令。
- **`index.js`**（34675 → 35853 B）：新增 `restartSupport()`；`/api/model-deck.restart` 支持 `?probe=1`（只回答能不能重启，不触发重启），真请求前先过这道守卫，不可用时直接回 400 + 原因，不再去调 PowerShell / WMI。
- **`client.js`**（1037966 → 1039892 B）：`showRestartDialog()` 接受 `options`（标题 / 描述 / 按钮 / 单按钮）；新增 `probeRestartSupport()`（结果按会话缓存，探测失败退回旧行为）；`requestRestart()` 先问宿主，不能重启时弹「这个环境不能自动重启 + 请手动完全退出 DSH」单按钮提示。
- **`CHANGELOG.md`**：历史条目里的 6 行本机绝对路径（`C:\Users\…`、`D:\07-Work\…`）换成脚本名或仓库内目录名。
- **`package.json`**：`version` → 0.0.98。

### 验证

- `node --check client.js`、`node --check index.js` 均 exit 0。
- 路由冒烟（真 import `index.js` + stub ctx）：6 条路由全部注册成功。
- 重启探测（`v182-restart-probe-check.mjs`）：本机有重启脚本 → `{"ok":true,"available":true,"reason":""}`；把 `LOCALAPPDATA` 指到空目录 → `{"ok":true,"available":false,"reason":"没有找到重启脚本 …"}`，不带 probe 的真请求被守卫拦成 400，全程没有起 PowerShell。
- 重启弹窗（`v182-restart-dialog-check.mjs`，ego + `v135-drag-bench` 直读 live `client.js`）：宿主说不能重启 → 标题「这个环境不能自动重启」、描述带原因与手动重启指引、单按钮「知道了」、只发出 1 次 `?probe=1` 请求；宿主说能重启 → 确认框与原来一致（标题「确认重启 DSH？」、按钮「取消 / 重启」），同样只发出 1 次 probe 请求；两条路径 `__errors` / `__warns` 均为空。
- README 自检（`v182-readme-check-20261209.py`）：4 个相对路径全部存在，5 个外链全为公开地址，私人痕迹 0 命中。
- 与 V0.0.97 快照逐文件比对：76 个文件，改动 5 个（`CHANGELOG.md`、`README.md`、`client.js`、`index.js`、`package.json`），新增 1 个（`assets/readme/skins.png`），删除 0 个，其余 70 个 SHA256 全等。
- 脱敏：`secret-scan.ps1 -Path 02-dsh-model-deck -ListOpaque` → HIGH 0 / LOW 0，exit 0；列出的 16 个图片文件里 15 个与 V0.0.97 快照逐个 SHA256 全等（该批图片此前已看图复核），新增的 `assets/readme/skins.png` 已看图复核（画面只有 4 条皮肤滑轨，没有密钥 / 二维码 / 内网地址 / 账号名）。

## 0.0.97 — 关于页「群组」条目改名为「交流」

设置页「关于作者」信息列表里的最后一行，键名从「群组」改成「交流」，链接文字与地址不变（仍是 Telegram，指向同一个地址，新标签打开）。鼠标悬停提示同步从「Telegram 群组」改成「Telegram 交流群」。**只改这两处文案**，除此之外与 0.0.96 逐字节相同。

### 改了什么

- **`client.js`**（关于作者面板的信息列表，2 处）：
  - 键名 `群组` → `交流`。
  - 悬停提示 `Telegram 群组` → `Telegram 交流群`。
- **`package.json`**：`version` → 0.0.97。
- 关于页「版本」一行仍然读 `CLIENT_BUILD`（0.0.91），与之前一样没有动：这个常量同时参与保险丝记录与「完全权限」记录，改它会把用户开着的完全权限自动恢复掉，所以它只在自己的语义变了的时候才改。

### 验证

- `node --check client.js`、`node --check index.js` 均 exit 0。
- 全包检索 `群组`：`client.js` / `index.js` / `locale/*` / `README.md` / `SECURITY.md` / `cordis.patch.yml` / `package.json` 均为 0 命中（`CHANGELOG.md` 里剩下的 2 处是历史条目原文，不改）。
- 与 V0.0.96 快照逐文件比对：75 个文件，改动 3 个（`client.js`、`package.json`、`CHANGELOG.md`），新增 0 个，删除 0 个。
- 脱敏：`secret-scan.ps1 -Path 02-dsh-model-deck -ListOpaque` → HIGH 0 / LOW 0，exit 0；列出的 15 个图片文件与 V0.0.96 快照逐个 SHA256 全等（该批图片已于 2026-12-07 用联系表看图复核，画面里没有密钥 / 二维码 / 内网地址 / 账号名）。

## 0.0.96 — 内部标识符整理

把 `client.js` / `index.js` 里 8 个内部函数（模块级、均未导出、也不在 `package.json` 的任何子路径上）的标识符统一加上 `constare` 前缀，共 47 处出现点。**函数体、调用关系、时序、对外行为一律不变**：皮肤 id（24 个）、`SKIN_ORDER` / `SKIN_NAMES` / `CAT_OF`、设置项、locale 文案、README、截图清单、`cordis.patch.yml`、`icon.svg` 全部与 0.0.95 逐字节相同。

### 改了什么

- **`client.js`**（5 个函数，33 处）：`railSkin` → `constareRailSkin`、`paintPlanet` → `constarePaintPlanet`、`effectiveSkin` → `constareEffectiveSkin`、`ratioFromEvent` → `constareRatioFromEvent`、`stepFromRatio` → `constareStepFromRatio`。
- **`index.js`**（3 个函数，14 处）：`guarded` → `constareGuarded`、`userSkinsRoot` → `constareSkinsRoot`、`validateCss` → `constareValidateCss`。
- 只改标识符本身，没有新增 / 删除 / 移动任何语句；改名前先过一道原始文本闸，拦截属性访问 / 对象简写 / 解构 / 对象键 / export·import 列表，这 8 个名字全部零命中。

### 验证

- 改名工具自检：旧名零残留、新名出现次数与旧名一致、新名没有属性访问、**把新名反向替换回旧名后 SHA256 与原文件逐字节全等**。
- `node --check client.js`、`node --check index.js` 均 exit 0。
- `index.js` 真 import + stub ctx 跑 `apply()`：6 条路由（open-skins / skins / skins.import / skins.import-package / skins.delete / restart）全部注册成功。
- `client.js` 真机回归（ego 打开 `00-date/04-实验页面/v135-drag-bench/bench.html`，`<script src>` 直读 live `client.js`）：9 档表下真实指针拖拽 50%→85%（`Extreme` → `Ultra`，ratio 1 → 0.875，天体 `sun` → `jupiter`）、键盘 `ArrowLeft`（→ `Max` / `saturn`）、设置页切到 `planet` 皮肤、再拖 85%→30%（→ `Low` / `moon` / ratio 0.25）、深浅主题切换——页面内 `__errors` / `__warns` 全程为空；24 款皮肤逐个点一遍，轨道 `data-dmk-skin` 全部与所选一致。
- `v097-test-ladder.js`（planet 阶梯映射，6 组档位表）ALL PASS。
- 脱敏：`secret-scan.ps1 -Path 02-dsh-model-deck -ListOpaque` → HIGH 0 / LOW 0，exit 0。

## 0.0.95 — 上架准备：截图清单合规、插件描述修正、皮肤表补全到 24 款

按 awesome-dsh-plugin 的上架要求（`contributing.md`、`scripts/probe-screenshots.mjs`、`scripts/check-submission.mjs`、`scripts/lib/entries.mjs`）与 DSH 插件详情页规范（`plugin-details.md`）整理包结构与元数据。**行为与界面零改动**：`client.js` / `index.js` / `cordis.patch.yml` / `icon.svg` 与 0.0.94 快照逐字节相同。

### 改了什么

- **`screenshots.json` 改成字符串数组**（原来每一项是 `{ src, label }` 对象）。awesome 列表的 `probe-screenshots.mjs` 只接受「字符串数组 / `{ "screenshots": [...] }` / 单键映射」三种形状，并逐项要求非空字符串——旧格式会被判成 malformed，然后回退到本仓库并不存在的旧截图文件，结果是市场与站点上一张图都看不到。现在是 7 条相对路径（`assets/screenshots/01…07-*.png`，上限 8 张以内），会被解析成 `raw.githubusercontent.com/constare/dsh-model-deck/HEAD/assets/screenshots/…`。
- **`locale/en.json` / `locale/zh.json`**
  - `meta.description` 里的「17 swappable skins / 17 款皮肤」是错的，改成 **24**；并按 `plugin-details.md` 的要求补上精确的界面位置（`Settings → Model Deck` / 「设置 → Model Deck」）与已知限制（宿主菜单结构变化时退回原始模型列表）。
  - 删掉 `meta.detail: "README.md"`：`plugin-details.md` 规定只有「只含一张特征图的文档」才能声明 `meta.detail`，README 是多图文档，属于不合规声明。删掉后宿主走 README 回退，**详情页显示的内容与现在完全一致**（原来 `detail` 指的就是 `README.md`），不引入未验证的预览图。
- **`package.json`**
  - `version` → 0.0.95。
  - `exports` 追加 `"./cordis.patch.yml": "./cordis.patch.yml"`（补丁成为可解析子路径，不再只能靠 `dsh.bundle.patch` 拿到）。
  - `files` 追加 `"SECURITY.md"`。
  - `keywords` 追加 `skins` / `slider` / `reasoning-effort` / `ui`。
  - `engines.dsh` 保持 `>=0.2.2-0 <0.3.0` 不变：dsh-market 的 `verify.js` 与 `discovery-compatibility.js` 都在 `includePrerelease` 下判定，本机运行时 0.2.2-rc.5 满足；插件没有任何 `dependencies` / `peerDependencies`，不存在 ERESOLVE 风险。
- **`README.md`**
  - 「Built-in skins」表从 19 行补全到 **24 行**（原来缺 青花瓷 / 凝霜极光 / 透明水晶 / 虹彩贝母 / 月光石），每行给出 UI 里显示的名字（`SKIN_NAMES`）、皮肤 id、设置页分类（`CAT_OF`）与外观；并说明 `native` / `amethyst` / `rose` 定义在 `client.js` 内、其余 21 款是 `skins/` 下的文件夹，以及选择器内的皮肤菜单是「全部皮肤 + 5 个主题分组」（原文写的「six categories」不准确）。
  - Install 段改写：市场里搜索 `dsh-model-deck` 安装（原文写的 `market → Theme` 与本插件的 `ui` 分类不符），命令行给出 npm / GitHub / 本地三种写法，并把写死的 `--profile desktop` 改成 `<profile>`（桌面端 `desktop`、Web 端 `web`）。
  - Update 段改写：市场更新列表里一键更新（可用「全部更新」；刚发布未满一天的版本会被发布等待期挡住，可点「立即更新」），命令行重跑 `add`；并说明更新不会动用户皮肤与 `localStorage` 里的随机模式 / 池 / 分类。
  - Uninstall 段的 `--profile desktop` 同样改成 `<profile>`。
  - 新增「Security」小节指向 `SECURITY.md`；「Screenshots」小节说明图单由 `screenshots.json` 声明。
- **新增 `SECURITY.md`**（与仓库里已有的一份逐字一致：私密漏洞上报方式 + 第三方插件免责声明），并进 `files`。

### 验证

- `node --check client.js`、`node --check index.js` 均 exit 0；`client.js`、`index.js`、`cordis.patch.yml`、`icon.svg`、`LICENSE` 与 V0.0.94 快照 SHA256 全等。
- 与 V0.0.94 快照逐文件比对：改动 6 个（`package.json`、`README.md`、`CHANGELOG.md`、`screenshots.json`、`locale/en.json`、`locale/zh.json`），新增 1 个（`SECURITY.md`），删除 0 个。
- `npm pack --dry-run`（`00-date/01-工具/04-分析探针/v095-pack-check.mjs`）：`dsh-model-deck@0.0.95` 共 74 个条目，解包 3.60 MB / 压缩 2.78 MB，21 个皮肤目录；`package.json` 的 `files` 每一项都在包内、必含文件齐全、顶层无多余条目（唯一被 npm 排除的是 `.gitignore`）。
- 脱敏：`secret-scan.ps1 -Path 02-dsh-model-deck -ListOpaque` → HIGH 0 / LOW 0，exit 0；列出的 15 个图片文件与 V0.0.94 快照逐个 SHA256 全等（V0.0.94 已于 2026-12-07 用联系表 `v092-opaque-screens.jpg` / `v092-opaque-assets.jpg` 看图复核，画面里没有密钥 / 二维码 / 内网地址 / 账号名）。

## 0.0.94 — 修重排风暴：滑轨「先量完再统一写」，重复同步合并成一次

设置页挂载时每条滑轨都按「读布局 → 写 style」交替着画，24 款皮肤就是 24 次强制布局；首挂时 `applyImport` / `syncUserRows` / 订阅回调又会连着跑好几遍 `sync()`，每遍都把全部滑轨重画一次。两件事叠起来会在 2 秒内打出上百次重排，直接撞上插件自己的保险丝（`FUSE_STORM_SCANS = 140`）被关掉。这一版把读和写彻底分开、把同一轮的重复同步合并成一遍，行为与画出来的结果不变。**同时把 0.0.93 之后在 live 里试过的诊断层（`window.__dmkDiag`、诊断横幅、`dsh-model-deck:diag*` 存储键）整层摘掉，发布版里一行诊断代码都不带。**

### 改了什么

全部改动都在 `client.js`，与 0.0.93 快照逐行比对：136 行新增 / 48 行删除，其余 73 个文件一字未动。

- **读 / 写分离（核心）**
  - `paintTickStep`（原 `client.js:10137`）拆成三段：`measureTickStep(rail, count)` 只读、返回 `string | null`；`writeTickStep(rail, step)` 只写；`paintTickSteps(rails)` 先把所有滑轨量完再统一写。`paintTickStep` 保留成「量一条 + 写一条」的便捷入口，行为不变。
  - `paintEffort(rail, model, deferTickStep = false)`：`deferTickStep = true` 时不碰 `--step`，交给调用方在全部写完后统一量一次。
  - `paintAll`（`client.js:11874`）：先 `paintEntry(entry, true)` 把所有轨的 style 写完，再 `paintTickSteps(all.map((entry) => entry.rail))` 量一次。强制布局从 N 次降到 1 次。
  - `repaintRails`（`client.js:11156`）、`repaintImportRails`（`client.js:12876`）：都改成 `targets` → `measured` → 写三段式，量的时候不写任何东西。
  - `syncImportTools`（`client.js:12831`）：`--tools-w` 先把整屏行量完再统一写。
  - `calmHost` 判定（`client.js:13027`）：先沿祖先链一路量到底（纯读），再决定停在哪一层，不再「量一层 → 判一层 → 加 class」把写夹在读之间。
  - 这些量出来的值与「逐条读写」完全相同：`--step` / `--count` / `--dmk-ratio` 只进 `background-size` / `clip-path` / `left`，`--tools-w` 只进 `.dmk-skin-row__name` 的 `max-width`，都不改轨道和旋钮自己的计算尺寸。
- **重复同步合并**
  - 新增 `requestSync()`（`client.js:11944`）：`queueMicrotask` 把同一轮里的多次 `sync()` 合成一遍。`applyImport`（12982）、`syncUserRows`（13014）改调它，`subscribeSkin` 也改挂 `requestSync`（13204）。
  - 新增 `syncFullAccessRow()`（`client.js:11944` 起）：只重画「其他设置」里危险区域那一行。`refreshFullAccess()` 是异步的，回来时 `notifyFullAccess()` 以前挂在 `sync()` 上，为了刷新一行文字把全部滑轨重画一遍；现在 `subscribeFullAccess(syncFullAccessRow)`（13206），`sync()` 里那 21 行内联逻辑删掉改成调用它。
- **值没变就不写**
  - 新增 `setPropIfChanged(el, name, value)`（`client.js:10598`）：自定义属性值没变就不写 style，避免首挂多遍 `sync()` 里重复的写每次都让样式失效（`paintPlanet` 早有这层保护）。
  - `applySkinToRail`（`client.js:5893`）的 `--dmk-spectrum`、`paintEffort` 的 `--dmk-spectrum` / `--dmk-ratio` / `--count` 都改用它。
- **没动的**：`CLIENT_BUILD` 仍是 `0.0.91`（它参与 fuse / 完全权限记录，改它会把用户开着的完全权限自动恢复掉，0.0.92 起就保持不动）；保险丝阈值未改；24 款皮肤、行星滑块、海王星贴图、`SKIN_ORDER` 全部未改。

### 验证

- `node --check client.js` 通过（exit 0）；`client.js` 1,037,652 B / 13,780 行（+4,229 B / +88 行），LF、无 BOM（CRLF 0 / CR 0 / 首 3 字节 47,42,42）。
- 脱敏：`secret-scan.ps1 -Path 02-dsh-model-deck -ListOpaque` → HIGH 0 / LOW 0，exit 0；列出的 15 个图片文件与 V0.0.92 快照逐个 SHA256 全等，并已看图复核（`00-date/03-缓存/v092-opaque-screens.jpg`、`v092-opaque-assets.jpg`）：画面里没有密钥 / 二维码 / 内网地址 / 账号名。
- 复刻台 `00-date/04-实验页面/v133-replica`（`v180-verify-stripped-20261209.mjs` + `v180b-verify-stripped-20261209.mjs`，ego 跑）：
  - **零诊断残留**：`typeof window.__dmkDiag === 'undefined'`、横幅不在 DOM 里、`data-dmk-diag` 属性 0 个、清理后 `dsh-model-deck:diag*` 存储键为空。
  - **性能**：挂载 116 ms；最长 long task 103 ms（修复前用户截图里是 326 ms）。
  - **画得全**：24 条滑轨全部带 `--step` / `--dmk-ratio` / `--count`，`#settingsHost` 外 0 条；`__errors` / `__warns` 全空。
  - **点选换肤**：星球滑块 → 凝霜极光，`is-active` 行、状态文字「当前启用 · 凝霜极光」、行内根皮肤 `frost`、目标轨 `--dmk-ratio 0.5` / `--step 27.55px` 全部对上。
  - **键盘步进**：4 → 5（「中」→「高」），`--dmk-ratio` 0.5 → 0.625，`--step` 保持 `28.30px` 不被重写。
  - **导入面板**：2 行都拿到 `--tools-w: 170px`，2 条导入轨都拿到 `--step: 27.55px`，tab 计数「2」。
  - **保险丝仍会兜底**：`storm()` 之后记录变成「重排风暴：2 秒内重排 140 次」。

## 0.0.93 — 内置皮肤 22 → 24（虹彩贝母 / 月光石）

内置皮肤从 22 款加到 24 款：新增「虹彩贝母」「月光石」两款纯 CSS 皮肤（第三批候选里用户选中的两款，来源 `00-date/04-实验页面/v145-batch3-skins-20261208/skins/`；同批的「天青冰裂」未入选，不实装）。顺序紧跟第一批（青花瓷 / 凝霜极光 / 透明水晶）之后，即第 7–8 位。

### 改了什么

- **`SKIN_ORDER`（`client.js:5426`）**：`'crystal'` 之后插入 `'nacre', 'moonstone'`；其余 22 款相对顺序不变。
  - 改后：`['native', 'planet', 'gradient', 'porcelain', 'frost', 'crystal', 'nacre', 'moonstone', 'holo', 'aurora', 'nyan', 'shard', 'amethyst', 'rose', 'silk', 'prism', 'nebula', 'candy', 'cloud', 'bubbles', 'glass', 'opal', 'salt', 'photon']`
- **CSS**：新增 `SKIN_PACK4_CSS`（`client.js:5069` 起，接在 `SKIN_PACK3_CSS` 之后），只重绘轨道 / 填充 / 刻度 / 圆钮；几何与 `clip-path` 沿用插件默认（30px 圆钮、12px / 24px 内缩），不写 `transition`，与第一批一致。
  - **虹彩贝母 `nacre`**（候选名「珍珠母贝」，实装改名）：珍珠白贝母釉槽（上亮下暗 + 极淡虹彩伴色）；填充是虹彩薄膜干涉（粉 / 青 / 金 / 紫 / 薄荷五条色带之间留白，260px 周期 22s 横移）+ 反向明暗带 B（240px，16s）+ 珠光（300px，26s）；圆钮是珍珠（一片柔和高光 + 右上粉 / 左下青伴色 + 右下青 → 粉 → 金偏心虹彩弧 + 左上锐利反光）；阴刻暖灰刻度只在空槽一侧露出。菜单分类「碎钻晶体」，设置页分类 `glass`。
  - **月光石 `moonstone`**：乳白半透明月光石槽（`color-mix` 84% + 72° 蜈蚣包体细纹 + 玻璃光泽）；填充是蓝月光石（越靠圆钮越亮的乳蓝底 + 宽而柔的晕彩 A 260px / 17s + 窄而亮的晕彩 B 150px / 23s 反向 + 圆钮处入射光晕 + 两套斜向包体）；圆钮是月光石珠（乳白球 + 右下蓝色晕彩 + 两道偏心解理弧 + 锐利高光）；月光刻线（深蓝细线紧挨一线亮）只在空槽一侧露出。菜单分类「碎钻晶体」，设置页分类 `glass`。不用 `mix-blend-mode`。
- 皮肤页色板 2 条、46px 缩略图 2 组、名称 / 描述 2 条一并加上；`skins/020-nacre`、`skins/021-moonstone` 两个目录各带 `skin.json` + `README.md`；`skins/README.md`、`package.json` 描述、`README.md` 三处 22 → 24。
- `CLIENT_BUILD` 仍是 `0.0.91`（它参与 fuse / 完全权限记录，改它会重置用户的完全权限开关；0.0.92 起就保持不动）。行星滑块与海王星贴图未改。

### 验证

- `node --check client.js` 通过（exit 0）；`client.js` 1,033,423 B / 13,692 行（+22,503 B / +430 行），LF、无 BOM（CRLF 0 / CR 0 / 首 3 字节 47,42,42）。
- 离线验证页 `00-date/04-实验页面/v146-plugin-css-harness-20261208/harness.html`：用插件真实注入的 16 个 CSS 常量 + 真实 DOM 结构复刻设置页皮肤行 / 真实尺寸滑轨（低 3/8、中 4/8、极限 8/8、拖拽态 6/8）/ 菜单色块，ego 截图看图复核通过（`00-date/03-缓存/v146-harness-full.png`）：填充在圆钮处正确截断，四档都对，深浅面板都正常。
- 抽取集成点 `harness-report.json`：SKIN_ORDER 24 款、两款紧随 `crystal`、菜单分类 `crystal`、设置页分类 `glass`、track / fill / ticks / knob / 缩略图 / 色块 6 类规则齐全、`celadon` 不存在。
- 运行中热改即生效：桌面 profile 以 `link:` 方式挂载本目录（`profiles/desktop/node_modules/dsh-model-deck` 是 Junction），`index.js` 的 `watchClientBundle` 每 500ms 检测 `client.js` 变化并 `rebuilt()` 推给已打开页面，不需要重启 DSH。

## 0.0.92 — 内置皮肤顺序：三款新皮肤挪到「渐变」之后

0.0.91 追加的三款内置皮肤（青花瓷 / 凝霜极光 / 透明水晶）原本排在 `SKIN_ORDER` 末尾，「皮肤」页要翻到最后才看得到；现在紧跟「渐变」之后（第 4–6 位），和原生 / 星球 / 渐变这组基础皮肤放在一起。只动顺序，没有改任何皮肤的样式、分类、缩略图或描述。

### 改了什么

- **`SKIN_ORDER`（`client.js:5002`）**：`'porcelain', 'frost', 'crystal'` 从末尾（`photon` 之后）挪到 `'gradient'` 之后，其余 19 款相对顺序不变。
  - 改后：`['native', 'planet', 'gradient', 'porcelain', 'frost', 'crystal', 'holo', 'aurora', 'nyan', 'shard', 'amethyst', 'rose', 'silk', 'prism', 'nebula', 'candy', 'cloud', 'bubbles', 'glass', 'opal', 'salt', 'photon']`
  - 改前（0.0.91）：同样 22 款，但 `porcelain` / `frost` / `crystal` 排在 `photon` 之后。
- 顺序表是唯一事实来源（皮肤页列表、随机候选、「全部 N 款」计数、导入去重都读它），所以这一行改动同时生效于皮肤页排序与随机池顺序；款数仍是 22，用户导入的皮肤仍追加在末尾。
- 行星滑块（`PLANET_ORDER` / `PLANET_DROP_ORDER`，`client.js:8843` / `8847`）未改；**海王星贴图未改**（5 版候选已出，暂不实装）。

### 验证

- 与 0.0.91 快照逐文件比对：70 个文件里只有 `client.js` 不同，长度同为 1,010,920 B / 13,262 行，行级差异只有 `SKIN_ORDER` 那一行。
- `node --check client.js` 通过（exit 0）；LF、无 BOM（CRLF 0 / CR 0 / 首 3 字节 47,42,42）。
- 该顺序自 2026-12-07 13:36 起已在用户自己的 DSH 里实际运行（运行中热改），本版只是把它固化进版本快照。

## 0.0.91 — 内置皮肤 19 → 22（青花瓷 / 凝霜极光 / 透明水晶）+ 分类操作改右键菜单 + 导入前来源提醒

内置皮肤从 19 款加到 22 款：新增「青花瓷」「凝霜极光」「透明水晶」三款纯 CSS 皮肤（第一批，从 ego 皮肤实验室移植）。「导入皮肤」页的分类管理不再在下方多出一排按钮，改成**右键分类名弹出菜单**（重命名 / 删除分类）；两个导入入口（「导入皮肤」「导入皮肤包」）都会先弹**来源提醒**，点「我已知晓，继续导入」才真正打开文件选择器。

### 改了什么

- **内置皮肤 19 → 22**（`SKIN_ORDER` 末尾追加 `porcelain` / `frost` / `crystal`；CSS 放在新的 `SKIN_PACK3_CSS`，接在 `SKIN_PACK2_CSS` 之后）：
  - **青花瓷 `porcelain`**：白瓷釉槽（上亮下暗 + 三组冰裂开片细线 + 钴蓝弦纹边）；填充是钴蓝釉 + 留白青海波（半径 20px 同心圆，两行错位 20px、行距 12px，下行压上行，整体横移 40px 无缝循环）；圆钮是青花瓷珠（白釉球 + 两道钴蓝弦纹）；弦纹刻度只在空槽一侧露出。分类「碎钻晶体」，特效组 `glass`。
  - **凝霜极光 `frost`**：磨砂玻璃槽（`currentColor` 打底 + 冷色玻璃厚度 + 斜向冰晶纹）；填充是流动极光（冷青 → 紫 → 薄荷 300px 周期 + 反向明暗带 240px 周期 + 两层竖向帘幕 88px/11s 与 138px/17s 反向流动 + 霜纹 + 冰晶高光）；圆钮是玻璃珠（半透明白 + 珠内三色折射 + 高光点 + 右下焦散 + 边缘暗环）；刻度是冰晶。分类「流动丝绸」，特效组 `fx`。**不用 `mix-blend-mode`**（浅色面板上 `screen` 会把颜色洗白）。
  - **透明水晶 `crystal`**：几乎全透明的玻璃槽（`currentColor` 4% + 极细玻璃边 + 亮带紧挨暗带的斜向反光 + 底部折射暗影）；填充是透明水晶（`currentColor` 6% → 14% 锚在 `--s-k` + 三处棱镜色散 + 118°/62° 两组切面棱线 + 冷色内辉 + 极淡气泡，没有任何不透明色块），`fill::before` 是 45° 亮带、`fill::after` 是反向 45° 棱镜光谱；圆钮是水晶球（中心近乎透明，球内折射 + conic 色散环）。分类「碎钻晶体」，特效组 `glass`。
  - 三款**只重绘 track / fill / ticks / knob，几何与 `clip-path` 沿用插件默认**（30px 圆钮 / 15px 内缩），并且**都不写 `transition`** —— 拖拽跟手不受影响（0.0.86 的教训）。
  - 皮肤页色板 3 条（`.dmk-sm-sw[data-skin=…]`）、46px 缩略图 9 条（`__groove` / `__knob`，水晶多一条 `__knob::after`）、描述 3 条一并加上；`skins\017-porcelain` / `018-frost` / `019-crystal` 三个目录各带 `skin.json` + `README.md`。
- **分类操作改成右键菜单**（「导入皮肤」页）：删掉原来点分类后在下方多出来的那一排 `.dmk-imp-catmgr`（重命名 / 删除按钮）。
  - 右键用户分类名 → 弹出 `.dmk-imp-menu`（`role="menu"`，`aria-label="分类操作"`），两项：**「重命名…」**、分隔线、**「删除分类」**（红色）。浮层挂在导入面板里（`position: fixed; inset: 0; z-index: 60; pointer-events: none`），按自身 rect 定位、离屏幕边缘 6px，越界自动翻到左 / 上。
  - 打开后焦点落在第一项；`ArrowDown` / `ArrowUp` 在两项间循环；点外面 / `Esc` / 窗口失焦 / 缩放 / 滚动都会关闭；当前分类加 `.is-menu-target` 高亮；分类名的 `title` 提示「右键：重命名 / 删除分类」。
  - 删除确认文案与行为不变：删完皮肤回到「未分类」、皮肤本身不删；正在看该分类时回到「全部」。行内下拉的占位文案从「移动分类…」缩短成「移动」。
- **导入前来源提醒**（「导入皮肤」与「导入皮肤包」两个入口都过）：点按钮先弹 `role="alertdialog"` 的提醒框，确认后才 `input.click()` 打开文件选择器。
  - 标题「导入皮肤前，请确认来源可信」；正文明确写「请不要导入来路不明的皮肤，尤其不要导入陌生人主动发来的皮肤包 —— 一旦轻信，可能直接造成财产损失」，并列出三条：皮肤里的名称 / 描述 / 样式可能被用来伪装成「系统提示」诱导转账或交出账号密码；以「解锁」「激活」「内部皮肤」名义要求付费 / 扫码 / 转账的一律是骗局；只导入自己写的或来自官方渠道、信任的人的皮肤。另注「本插件只读取 `skin.json` 与 `skin.css`，其余文件会被跳过；发现可疑皮肤可在列表中删除」。
  - 按钮「取消」/「我已知晓，继续导入」；`Esc` 在捕获阶段拦下（不会连带把宿主面板关掉）；Tab 焦点只在两个按钮间循环；点遮罩等于取消；取消后焦点还给触发按钮；面板被销毁时兜底 `resolve(false)`；`prefers-reduced-motion` 下无动画。
- **导入页工具 / 滚动 / 页码**：切到导入页时先自己给宿主挂 `dmk-skin-scroll-host`（`installSkinLayout` 的 `setTimeout(0)` 太晚），离开时只摘自己加的那一个，不会把宿主永久锁住；高度钉稳前隐藏列表滚动条（修「右侧滚动条闪一下再消失」）；每行工具组实测宽度写进该行 `--tools-w`，名称限宽改成 `max(72px, calc(100% - var(--tools-w, 200px) - 14px))`，窄行兜底阈值 470px → 406px；页码条始终显示（每页 10 款，只有一页时页码夹到第 1 页）。
- **静底**：给包住设置页的宿主对话框压 76% 暗底 + 虚化（`.dmk-calm-host`），面板自己不再单独铺底（`.dmk-calm-pane`）；逐层向上找，碰到整屏遮罩或 `body` 就停，卸载时摘掉两个类。
- **设置页新增「主题」页签（占位）**：只显示「开发中 / 主题功能正在开发中，敬请期待。」，没有功能。

### 验证

- `node --check` `client.js` / `index.js` 均通过；两份文件 `crlf=0`、无 BOM。
- 逻辑：`00-date/04-实验页面/v131-mode-logic/check-mode.mjs` ALL PASS；`00-date/01-工具/04-分析探针/v097-test-ladder.js` 6 组 ALL PASS。
- 宿主：`00-date/04-实验页面/v132-audit-20261204/host-test.mjs` 57 passed / 0 failed。
- ego 真码复刻台：`v133-tests-a.mjs` 22 / 0、`v133-tests-b.mjs` 17 / 0（内置皮肤 19 → 22 之后 T22 / T24 / T28 / T35 四条测试里写死的行数与分页假设失效，已改成跨页取行、断言用运行时值）。
- 导入页端到端 `dmk-import-e2e/import-page.mjs` 20 / 0；真实宿主自己导入 `import-real.mjs` ALL PASS（临时 `DSH_HOME`，不碰用户自己的皮肤目录）。
- 三款内置皮肤专项 `dmk-builtin-skins-20261207/verify.mjs` 29 / 0（分类归属、顺序末尾、逐款应用后的 `data-dmk-skin` / 轨道底色 / 渐变填充 / `--s-k` 几何、设置页 22 款与缩略图 46×46、玻璃与光效分组、导入页空态、全程无报错）。
- 主题页签 `theme-tab-check.mjs` 6 / 0；静底 `calm-check.mjs` 7 / 0；导入提醒 `flash-check.mjs` 6 / 0。
- `client.js` 1,010,920 B / 13,262 行 / LF；`index.js` 34,583 B / 747 行（未改）。

## 0.0.90 — 导入皮肤页的行与「皮肤」页一模一样，工具挪到右上角

「导入皮肤」页每行不再比「皮肤」页多出一行：分类徽章 /「移动分类…」/ 删除改成浮在行的右上角，不占布局宽度，缩略图 + 名称 / 描述 + 整行宽滑轨的排版与官方「皮肤」页逐项一致。

### 改了什么

- **行排版与「皮肤」页一致**：`.dmk-imp-row__head` 不再 `flex-wrap`，`.dmk-imp-row__tools` 改 `position: absolute; top: 9px; right: 11px`，工具组里的徽章 / 下拉 / 删除统一 18px 高。实测（复刻台加宽到真机面板宽度）：行高 102.6 = 102.6、缩略图 46×46 = 46×46、名称 / 描述区 521.4 = 521.4、字号 13px / 11px 相同、滑轨 580.4 = 580.4、侧栏 132 = 132；头部高度 46px 与官方页同高（工具不再撑出一行）。
- **名称不再钻到按钮下面**：名称文本包一层 `.dmk-imp-row__nametext`（省略号截断 + `title` 悬停提示），`.dmk-imp-row .dmk-skin-row__name` 限宽 `max(120px, calc(100% - 300px))`；实测名称右边缘 872.9px 在工具左边缘 1142px 之内，工具底边 257.3px 在描述顶边 264.2px 之上（不压字）。
- **窄行兜底**：`.dmk-imp-row` 加 `container-type: inline-size`，行宽 < 470px 时退回「工具另起一行」（真机面板约 506px，不会触发）。

### 验证

- `node --check` `client.js` / `index.js` 均通过；两份文件 `crlf=0`、无 BOM。
- 逻辑：`00-date/04-实验页面/v131-mode-logic/check-mode.mjs` 35 条 ALL PASS；`00-date/01-工具/04-分析探针/v097-test-ladder.js` 6 组 ALL PASS。
- 宿主：`00-date/04-实验页面/v132-audit-20261204/host-test.mjs` 57 passed / 0 failed。
- ego 真码复刻台：`v133-tests-a.mjs` 22 / 0、`v133-tests-b.mjs` 17 / 0。
- 导入页端到端 `dmk-import-e2e/import-page.mjs` 16 / 0（新增 I15「皮肤显示效果与官方页一致 + 工具在右上角」，并把复刻台 `#settingsHost` 加宽到 760px 以复现真机面板几何）。
- `client.js` 954,492 B / 12,235 行 / LF；`index.js` 34,583 B / 747 行。

## 0.0.89 — 导入皮肤设置页重做：分类 · 搜索 · 批量 · 坏皮肤可管

「导入皮肤」页从「一行行横向滑轨 + 底部一排按钮」改成和「皮肤」页同一套布局：左侧 132px 分类栏（导入入口在最上面），右侧搜索 + 列表 + 分页，每行整行宽滑轨。自己导入的皮肤可以建分类、移动分类、搜索、批量处理；以前看不见也删不掉的「重复 id」「读取失败」皮肤现在各占一行，能看原因也能删。

### 改了什么

- **布局与「皮肤」页一致**：导入页也用 `.dmk-skin-layout`（侧栏 `132px`）+ `.dmk-skin-main` > `.dmk-skin-scrollbox` > `.dmk-skin-list` + `.dmk-pager`，行内滑轨整行宽。原先导入页的滑轨写死 `flex: 0 0 280px`（横向排在行尾），已删除。实测两页侧栏与滑轨宽度差 < 0.5px（导入页 `cats 132 / stage 250.4 / track 250.4`，官方页同值）。
- **分类**：左侧「全部 / 未分类 / 你建的分类 / 重复 id / 读取失败」，每项带数量；「+ 新建分类」（最多 24 个、每个名字 ≤ 12 字，可重命名、可删除，删分类后皮肤回落「未分类」）。分类与归属存在 `localStorage`：`dsh-model-deck:user-cats:v1` = `[{ id, name }]`、`dsh-model-deck:user-skin-meta:v1` = `{ [皮肤 id]: { cat } }` —— 按皮肤 id 记，重新导入或目录改名都不丢分类。
- **每行**：`46px` 缩略图（里面是这款皮肤自己的迷你滑轨，所以颜色就是它的真配色）+ 名称 + 描述 + 徽章（分类 / 随机池 / 使用中）+「移动分类…」下拉 + 删除；下方整行宽的可拖预览滑轨。正在使用的那款排最前。
- **工具条**：搜索（名称 / 描述 / id / 目录名）、「共 N 款」、批量选择；批量可移动分类、加入 / 移出随机池、删除。
- **分页**：每页 10 款，与「皮肤」页一致；翻页 / 跳页 / 8px 列表内滚动条同样照搬。
- **导入入口**：侧栏顶部「导入皮肤」「导入皮肤包」；底部「刷新」「打开目录」「制作一个皮肤」。原「3 条步骤说明」和「皮肤目录」那一行不再占版面（皮肤目录写在「打开目录」的提示里）。
- **读取失败 / 重复 id 变成真正的行**：读取失败行显示宿主给的原因，重复 id 行显示是哪个包导入的；两类都能单行删除。

### 修了什么

- `loadUserSkins()` 把 `userSkins.error = ''` 写在 `applyUserSkins()` 之后，而 `applyUserSkins` 会触发重绘 —— 上一次失败留下的错误文案会在成功那一帧被画出来，而且再没人清。改成先清。
- 导入 / 导入皮肤包成功后无条件报「已导入…」，即使随后的列表刷新失败。现在刷新失败会明说「已导入…但刷新列表失败：…，请点「刷新」重试」。
- 读取失败的目录以前只汇总成一段文字，删除又被宿主 `deleteSkin` 的 `SKIN_ID` 校验挡住 —— 名字不合规的目录永远删不掉。现在 `deleteSkin` 只要求「安全的单段目录名」（不含 `/ \ : * ? " < > |`、不是 `.` / `..`、不是 Windows 设备名），`../..`、文件、缺 `skin.json` 的目录仍然拒绝。
- `userSkins.duplicates`（同 id 的多余目录）以前完全不渲染，只在控制台 warn。
- `rowOf()` / `syncUserRows()` 用全局 `.dmk-skin-row` / `.dmk-skin-list` 选第一个 —— 导入页也有了同名的类，官方页会选错。现在限定在皮肤面板内。
- `installSkinLayout` 的 `syncHost()` 只给 `skin` 页挂 `dmk-skin-scroll-host`，导入页的列表滚不起来；现在 `import` 页同样处理。
- 面板变窄时行内名称被工具挤成竖排（实测行高 283px）→ `.dmk-imp-row__head` 改 `flex-wrap`、`.dmk-skin-row__pick` 设 `flex: 1 1 200px; min-width: min(200px, 100%)`、工具 `margin-left: auto`（修后行高 139px）。
- 重复 id / 读取失败行以前会带一个隐藏的「使用中」标签；现在只有真正的皮肤行才有。

### 验证

- `node --check` `client.js` / `index.js` 均通过；两份文件 `crlf=0`、无 BOM。
- 逻辑：`00-date/04-实验页面/v131-mode-logic/check-mode.mjs` 35 条 ALL PASS；`00-date/01-工具/04-分析探针/v097-test-ladder.js` 6 组 ALL PASS。
- 宿主：`00-date/04-实验页面/v132-audit-20261204/host-test.mjs` 57 passed / 0 failed（真实 `index.js` + 临时 `DSH_HOME`）。
- ego 真码复刻台：`v133-tests-a.mjs` 22 / 0、`v133-tests-b.mjs` 17 / 0。
- 导入页端到端（新增 `dmk-import-e2e/import-page.mjs`，15 条 ALL PASS）：几何与官方页同宽、分类计数、分页、行结构、缩略图吃到皮肤 CSS、新建 / 移动 / 重命名分类、搜索、翻页、读取失败行删除、重复 id 行删除、批量移动 / 随机池 / 删除、卸载重挂后持久化、无脚本错误。
- 真实宿主自己导入一遍（`dmk-import-e2e/import-real.mjs`）：10 个文件夹 + 10 个 zip 全部导入成功；再造重复 id、目录名不合规、CSS 含 `@import` 三种坏皮肤，`listSkins` 21 款 + 2 条错误，三种坏目录都能删掉，`../..` 仍被拒。
- `client.js` 953,281 B / 12,212 行 / LF；`index.js` 34,583 B / 747 行。

## 0.0.88 — 面板不透底 · 全项目审计修复 · 随机池三态 · 滑块重新跟手

开着壁纸引擎玻璃包时，面板不再透出壁纸；一次审计算出的 48 条缺陷全部修完；随机皮肤池改成「默认全选 / 自选白名单 / 0 款」三态；拖动滑轨时每帧的重复工作砍掉，圆钮重新贴住指针。

### 改了什么

- **面板底色不再读宿主别名**：壁纸引擎玻璃子包会把 `--dsw-alias-bg-layer-1` 从实色改写成带 alpha 的 `color-mix`（实测 alpha 0.7745），插件再叠一层 64% 的 `--dsw-menu-surface-fill`，总不透明度掉到 91.9%。现在所有面板底色一律用插件自算的不透明色 `--dmk-solid-layer-1`（深色 `rgb(35,35,36)` / 浅色 `#ffffff`）加 `isolation: isolate`，分页器、弹窗卡、二级页背景层同样处理；玻璃开启时总不透明度 91.9% → 100.0%。
- **随机皮肤池三态**（新存储键 `dsh-model-deck:random-pool:v2`）：
  - 未设置（`null`）= 默认全选，新导入的皮肤自动参与随机；
  - 非空数组 = 用户自选白名单，新导入的皮肤不自动参与，顶带提示「有 N 款导入皮肤未参与」；
  - 空数组（`[]`）= 0 款，保持 0 款并提示，不再悄悄退回全部。
  - 0.0.87 的「全选」写的是冻结的 19 个内置 id，老键迁移时按「默认全选」处理，不还原成白名单。
- **「切换为手动模式?」确认框**：同一轮随机里只问一次，第二次直接切手动并关随机、徽章显示「手动模式」；复位时机是「每次打开设置页」，另加 IntersectionObserver 兜底（宿主把设置页留在 DOM 里只隐藏时也能复位）。
- **设置页「清空 / 全选」** 被三态文案挤成竖排 → `.dmk-rm-pool__btn` 加 `flex: 0 0 auto; white-space: nowrap`。
- **滑块跟手性**：0.0.87 真机反馈拖动不跟手。根因不是版本回归（两版拖拽逻辑等价），而是每帧重复工作；改 6 处纯 JS，CSS 一字未动：
  - `planetsByLevel` 按标签串缓存（`PLANET_LEVEL_CACHE`，上限 64）；
  - `paintPlanet` 在「行星与皮肤都没变」时整体 return；
  - `PlanetBall` / `OffBall` 的 `tick` 加 `still` 参数，拖拽期停转；
  - `tickLiveBalls` 调 `anyRailDragging()`；
  - `scan()` 开头「有滑轨在拖就 return」，抬起后 `flushDeferredScan()`；
  - 拖拽期 `aria-*` 只在值变化时写。

### 修了什么

- **宿主 `index.js` 12 项**（审计 13 条，A3 判定为误报）：A1 补 `stat` 导入让 `watchClientBundle` 热更复活；A2 包内非 `.css` / `.json` 条目改为跳过并回 `skipped`；A4 导入改成 staging → 备份改名 → 交换、失败回滚；A5 逐个提交并回 `failed`；A6 大小写撞目录拒绝；A7 `deleteSkin` 校验目标；A8 `readJson` 上限放宽；A9 `execFileSync` → 异步 `execFile`；A10 `revealDirectory` 失败回 500；A11 目录条目不占 `MAX_FILES`；A12 路由注册中途抛错不泄漏；A13 注释去掉无法验证的「300 MB」说法。另补一处：`deleteSkin` 原先要求 `skin.json` 可读，清单损坏或超大的皮肤删不掉，改成只 `lstat` 要求它是普通文件。
- **客户端状态层 14 项**：熔断的 `autoDisabled` 会把用户手动关掉的开关复活、已删皮肤永远留在随机池、重复 id 只显示一行、设置页「使用中」被藏、路由改根绝对路径、请求超时等。
- **皮肤菜单 / 滑轨 / 弹窗 20 项**：行星阶梯两端锁定（三档 = 月 / 地 / 日，两档 = 月 / 日，一档 = 日）、贴图缺失画兜底圆盘、浅色主题对比度、当前行悬停 / 焦点反馈、`aria-current`、确认卡可 Esc 取消、`setPointerCapture` 抛错不再冻结滑轨。
- **ego 真码复刻台又抓出 2 个**（审计没发现）：
  - B39「刷新」的状态行永远写不进去：`refreshUserSkins` 先读 `userSkinLoadSeq` 再调 `loadUserSkins()`，后者在第一个 `await` 之前就同步把序号 +1，于是「序号没变」的守卫每次都成立。改成先启动请求再读序号。
  - B40 皮肤 tab 的提示行根本不存在：`setSkinStatus` 找的是「导入皮肤」面板里的那一行。给皮肤面板加了自己的 `.dmk-skin-panel__error`。
- 删掉 `planetForRatio` 那段「按比例挑星球」的死代码（0.0.87 已改成逐格排）。

### 验证

- `node --check` `client.js` / `index.js` 均通过；`client.js` 仍是整份 IIFE；两份文件 `crlf=0`、无 BOM。
- 逻辑：`00-date/04-实验页面/v131-mode-logic/check-mode.mjs` 35 条 ALL PASS；`00-date/01-工具/04-分析探针/v097-test-ladder.js` 6 组 ALL PASS。
- 宿主：`00-date/04-实验页面/v132-audit-20261204/host-test.mjs` 57 passed / 0 failed（真实 `index.js` + 临时 `DSH_HOME`）。
- ego 真码复刻台（`00-date/04-实验页面/v133-replica/index.html`，加载真实 `client.js`）：`v133-tests-a.mjs` 22 / 0、`v133-tests-b.mjs` 17 / 0。复刻台的 React 替身同时修正一处：卸载后没清组件类型槽位（补 `typeSlots.clear()`），真 React 卸载再挂载会重跑 `useEffect([])`，替身原先会跳过。
- 透底复刻台（真实 CSS 拼装，24 次加载 = after / before / none × 玻璃开 / 关 × 深 / 浅 × 壁纸 a / b）：`after` 四态 root 0/45600、skin 0/61712 差异像素；`before` 只在玻璃开时漏（root 42067/45600、skin 59003/61712，max 21）；`none` 四态全漏。
- 拖拽基准页（`00-date/04-实验页面/v135-drag-bench`，planet 60 步 × 16 ms 往返）：rAF 回调 0.83 → 0.055 ms、`putImageData` 433 → 15 次、`getBoundingClientRect` 20 → 3、`scrollWidth` / `clientWidth` 34 → 0、CDP `ScriptDuration` 0.834 → 0.150 s。
- `client.js` 902,002 B / 11,093 行 / LF；`index.js` 33,688 B / 733 行。

## 0.0.87 — 行星滑轨：九档满编 / 少一档少一颗

行星滑块这款皮肤不再按比例临时挑星球，而是**按推理等级表逐格排**：默认与关闭是空球，剩下每一格对应一颗行星，档位少一颗就撤一颗，两端（月球、太阳）锁定。

### 改了什么

- 新增四颗行星：海王星、天王星、土星（带环）、木星。贴图与填充条来自 `00-date/02-素材/01-行星贴图/2k_*.jpg`（Solar System Scope，CC BY 4.0，与地球/月球/太阳同一来源），按真机 30px 圆钮渲染 384×192 贴图、384×24 填充条，约 87 KB base64 内联进 `client.js`。
- 满编顺序（九档）：默认 → 关闭 → 月球 → 地球 → 海王星 → 天王星 → 土星 → 木星 → 太阳。
- 少档规则：行星池 `moon → earth → neptune → uranus → saturn → jupiter → sun`，从中间先撤（`uranus → neptune → saturn → jupiter`），两端留到最后；少于三档时固定「月球 / 地球 / 太阳」三颗，即常见提供方的五格。
  - 八档 → 默认 / 关闭 / 月球 / 地球 / 海王星 / 土星 / 木星 / 太阳（撤天王星）
  - 五档 → 默认 / 关闭 / 月球 / 地球 / 太阳
- 土星环：46px 独立画布（五道环、压扁 0.30、倾角 −0.34），只在土星那一格显示；环与圆钮一起动。
- 填充条：从三条写死的 `[data-planet=…]` 选择器改成「行星皮肤 + 非空球」通用规则，新增的星球自动带填充与 9 s 流光；空球仍是 18 s 淡雾。
- 设置页预览：三条预览滑轨固定在满编九档（默认/关闭/极简/低/中/高/极高/最大/极限），不再随真机档位数变化——预览就是「满编长什么样」。
- 默认档标签：提供方没给 `defaultEffort` 时插件补出来的那一档，标签从英文 `Default` 改成中文 `默认`，与其余文案一致。

### 验证

- 逻辑：`00-date/01-工具/04-分析探针/v097-test-ladder.js` 覆盖 9/8/7/5 档、无默认档、英文档名六组，全部 PASS。
- 复刻台（`00-date/04-实验页面/v084-skinrow/harness-ladder.html`，store 真的落盘）逐档拖拽：九档九格依次 空球/空球/月球/地球/海王星/天王星/土星/木星/太阳，土星格出现环；八档撤天王星；五档只剩月/地/日；零报错。
- 出图：`00-date/04-实验页面/v088-drag-diag/shots/10-行星滑轨-九八五档.png`。
- `client.js` 821,302 B / LF，`node --check` 通过。

## 0.0.86 — 拖拽跟手修复 · 当前皮肤置顶

圆钮在拖拽时重新跟在指针上（原先落后 22–75 px），皮肤列表把当前款提到最前。

### 修了什么

- 拖拽跟手：碎钻三款（镭射碎钻 / 镭射碎钻-紫晶 / 镭射碎钻-玫红）与其余九款（极光丝绸、棱镜、星云、糖果、云朵、气泡、玻璃、欧泊、盐晶）在拖动时圆钮都钉在指针上，松手才做 150 ms 吸附。
  - 原因：这些皮肤把自己的 `transition: left …` 以**同权重后置**写进同一个 `<style>`，压住了全局 `[data-dragging="true"]` 那条 `transition: none`，所以拖动时 `left` 还在 160 ms 缓动里排队。
  - 修法：给每一款补一条更高权重的拖动态规则，只掐 `left`（填充条掐 `clip-path`），各自的按压反馈（`transform` / `box-shadow` / `filter`）保留；整块包在 `@media (prefers-reduced-motion: no-preference)` 里，不覆盖「减少动效」用户的 `none !important`。
  - 实测（ego 复刻台，264 px 轨道、40 ms 采样）：修复前偏移 −18.6 … −74.9 px，修复后全部在 −0.5 px 以内；松手后的吸附动画仍正常（例如碎钻 329.9 → 262.5 → 255 px）。
- 皮肤列表当前款置顶：0.0.85 的日志写着「当前皮肤带勾并固定置顶」，实际只画了勾，重新进列表时当前款仍停在自己原本的位置（例如彩绘玻璃永远在碎钻那组的最后一行）。现在当前款排在最前，搜索时除外（搜索结果保持名字相关性顺序），并给这一行补上 `aria-current="true"`。

### 验证

- 19 款皮肤逐个量拖拽偏移：12 款受影响（碎钻 3 + 其余 9），全部修好；极光、流光、渐变、全息、原生、星球滑块本来就没病（规则在全局兜底之前），光子环只过渡 `transform`，也未误伤。
- 0.0.85 → 0.0.86 复刻台回归：根面板 4 行顺序（团队协作 → 模型 → 皮肤 → 推理等级 → 滑轨）、二级 6 行分类、三级 19 款与勾、Esc 逐级退、8 / 7 / 1 / 0 档滑轨、10 次开合零泄漏、零报错、无熔断；当前款置顶生效（碎钻组与全部皮肤都排在第一）。
- `client.js` 751,945 B / LF，`node --check` 通过。

## 0.0.85 — 模型选择器里的皮肤浏览器

点模型选择器里的「皮肤」行，面板原地换成皮肤菜单：分类 → 皮肤列表 → 选中即换，全程不关面板。

### 改了什么

- 皮肤行变成入口：点「皮肤　镭射碎钻-玫红　›」后，面板内容原地切到皮肤菜单（外层面板、背景层、滑轨都不动）。
- 二级 · 分类：标题「皮肤」+ 左「‹」返回；右侧显示当前皮肤名与总款数（`共 19 款 · 当前 …`）；一行搜索框；六行分类（全部皮肤 / 极简与星球 / 渐变光谱 / 碎钻晶体 / 像素 / 流动丝绸），每行一个色板方块、名称与款数，当前所在分类带勾。
- 三级 · 列表：分类内逐款一行（色板缩略、名字、一句描述），当前皮肤带勾并固定置顶；点一行立刻换肤，页面留在原地，勾与标题同步。
- 搜索：输入即出结果，标题变「搜索」，清空回到原分类；Esc / 「‹」逐级退（三级 → 二级 → 关闭）。
- 模式方牌：标题右侧一枚 `● 自动 / ● 手动` 小牌，按当前随机设置显示，设置页切换随机模式时即时刷新。
- 分类行不带勾（分类不是选项，勾只出现在皮肤列表里，且只在手动模式）；总开关关闭时皮肤行连同菜单一起消失。

### 修了什么

- 重启后第一次点皮肤行，面板一闪就关：DSH 把「焦点离开面板」当成关闭信号，而二级页要隐藏刚点中的那一行，焦点掉到 body 就被判成点了外面。现在皮肤行 mousedown 不抢焦点、打开时焦点先交给「‹」返回键、列表重建前把焦点从被删节点收回、关闭时焦点还给皮肤行。
- 二级页面板全透明：隐藏原生行时把面板背景层（`aria-hidden="true"` 的 `.material`）一起隐藏了，直接透出壁纸。隐藏规则现在豁免这一层，`arrangeRootPane` 也跳过它。
- 设置页切换随机模式时，已打开的皮肤菜单方牌不刷新：`setRandomMode` / `setRandomEnabled` 末尾补 `refreshSkinViews()`。

### 验证

- ego 复刻台 33 项断言全绿（分区顺序 team → model → skin → effort → rail、二级 6 行分类、三级 19 款与勾、搜索「钻」3 条、Esc 逐级退、返回后面板仍在）；压力测试 30 轮开合 + React 重渲染 + 连打搜索词，零泄漏、零报错、无熔断。
- 焦点用例单独跑：先 focus 皮肤行再点，面板不关、`__dismissed.blur === 0`、焦点落在返回键。
- `client.js` 748,423 B / LF，`node --check` 通过。
## 0.0.84 — 模型选择器里的「皮肤」行

用户选定方案 E1：在模型选择器根面板加一行「皮肤」，与「模型」「推理等级」同一套排版，只显示当前皮肤名。

### 改了什么

- 根面板新增皮肤行：`皮肤　镭射碎钻-玫红　›`，位于「模型」与「推理等级」之间，即推理等级标题正上方。
- 这一行是**克隆模型行**得到的（`entry.model.cloneNode(true)`），所以字号、字重、左右内距、右侧对齐、行高、悬停底色都与「模型」行逐项一致，不引入任何自定义排版。克隆后去掉 `id` 与全部状态型 ARIA（`aria-checked` / `aria-expanded` / `aria-controls` / `data-state` 等），只保留末尾那枚 `›` 箭头（模型行左侧的厂商标图标不带过来）。
- 文案固定为左边「皮肤」、右边当前皮肤名，行尾 `›` 与模型行的 `›` 右缘对齐。
- 总开关关闭时这一行整体消失（不留空行）；随机掷皮、导入皮肤、手动换肤都会立刻改字，路径是 `updateSkinState()` → `refreshSkinRows()`。
- 点击暂不跳转：`click` 只做 `preventDefault + stopPropagation`（拦住菜单「选中模型」的默认处理），不做导航。进入皮肤设置的入口留到下一版。
- 行序改为 `ROOT_ORDER = { model:'10', rest:'20', skin:'30', effort:'40', effortRail:'50' }`，用间隔给皮肤行预留位置，其余行相对顺序不变。

### 修了什么

- **重排风暴（真 bug）**：`arrangeRootPane()` 用 `button[role="menuitem"]` 收集根面板的行，会把我自己这枚同样是 `menuitem` 的皮肤行也算进去，于是「推理等级格」被认成皮肤行、`lockEffortCell()` 给它打上锁、每次 scan 增删一次，约 2 秒 140 次重排后触发熔断（`skin-enabled` 被自动写回 `"0"`，功能静默关闭）。修法：收集 cells 时 `filter((cell) => !cell.hasAttribute(SKIN_ROW_ATTR))`。
- 皮肤行只 `appendChild` 进面板、靠 flex `order` 决定视觉位置，不 `insertBefore` 到 React 管理的两个格子中间 —— 与滑轨同一套做法，React 重渲染后不会打架。

### 验证

- ego 复刻台（`00-date/04-实验页面/v084-skinrow/index.html`）：皮肤行出现、`order:"30"`、label 的 computed style 与「模型」行逐项相同（13px / 400 / rgb(232,238,248)）、右侧 `›` 与模型行右缘同为 451.0；点击该行面板不关闭、不跳设置。
- React 重渲染模拟（整块 `.content` 换掉后 400ms）：皮肤行自动回来，文本不变，熔断原因为空，控制台零报错。
- 回归：`smoke-v083` 7/7、`verify-skin-layout-v082` 22/22、`verify-scrollbar-v082` 11/11、`verify-v082-random` 三模式全绿。其中 `three tracks 384x30` 一项因复刻台渲染缩放报 385×30，换上 V0.0.82 的旧版 `client.js` 复测同样是 385×30，属环境差异、不是本版回归。
- `client.js` 724,126 B / 9,452 行 / LF；`index.js` 27,267 B / 613 行。

## 0.0.83 — C12 蔚蓝 + 紫晶 / 玫红三款邻接皮肤

用户选定 C12 蔚蓝，并要求新增「紫晶」「玫红」两款皮肤，排序时三款相邻。

### 改了什么

- 镭射碎钻新增右侧染色层 `.dmk-effort__tint`：`mix-blend-mode: hue`，左侧 0–42% 透明保持原紫色，右侧 62%–100% 渐入色相，填充形状与宽度不变。
- C12 蔚蓝使用 `hsl(198 100% 55%)`；新增 `amethyst`（紫晶，`hsl(270 100% 55%)`）与 `rose`（玫红，`hsl(306 100% 55%)`）。
- `SKIN_ORDER` 在 `shard` 后插入 `amethyst`、`rose`，三款连续；分类归入「光效」，总计 **19 款**。
- 三款共享同一套黑玻璃碎钻 CSS（选择器用 `:is()` 合并），只通过 tint 色相区分。
- 版本升到 **0.0.83**。

### 验证

- ego：19 行、顺序 `shard, amethyst, rose, silk`；三款轨道均 384×30，tint `mix-blend-mode:hue`，背景 `rgb(26,186,255)` / `rgb(140,26,255)` / `rgb(255,26,232)`。
- `verify-skin-layout-v083.mjs` 22/22、`verify-scrollbar-v082.mjs` 11/11、`verify-v082-random.mjs` 三模式全绿；关于页显示 `V0.0.83 · 内置皮肤 19 款`。
- `client.js` 715,306 B / 9,268 行 / LF。

### 追加（2026-12-01 20:00 三款碎钻图标与命名）

- 紫晶、玫红行缩略图改为与镭射碎钻同一套碎钻几何（斜纹白缝 + 银水晶钮），只把 conic 底色换成各自色相：紫晶 `#b98cff/#8b5cff/#d9a5ff/#6f3ecf`，玫红 `#ff8ae2/#ff4fd8/#ffb3ec/ffc026a8`。
- 皮肤名改为「镭射碎钻-紫晶」「镭射碎钻-玫红」，与「镭射碎钻」成组。
- `client.js` 716,513 B；快照 64 文件 3,385,558 B。

### 追加（2026-12-01 20:22 关于页群组入口）

- 关于作者页 kv 区新增「群组 / TG」行，链接 `https://t.me/dsh_ai_01`，新标签打开。
- `client.js` 716,805 B；快照 64 文件 3,386,528 B。

### 追加（2026-12-01 20:54 审计修复与精简）

- 修 `performRestart` 的 Promise 错误分支：`.then` 第二个参数接不到 `response.text()`/校验 throw，路由 400 时按钮会永久卡「正在重启…」；现改为 `.then(...).catch(...)`，失败恢复「重启失败，再点一次」。
- 修 `readTextCapped()` 的符号链接逃逸：改用 `lstat` 并拒绝非普通文件，用户 skins 目录无法通过 symlink 读到根外。
- 修 `watchClientBundle()` 的 effect 重入状态泄漏：`seen`/`busy` 移入 `scoped.effect()` 内部。
- 精简 README：补 19 款皮肤表中的紫晶/玫红，五个 tab 与致谢页说明；删掉项目根误放的 `main.js`（移至 `00-date/05-说明/DSH-main-patched-backup.js`）；CHANGELOG 去掉旧个人名。
- 回归：smoke 7/7、layout 22/22、scrollbar 11/11、random 三模式全绿；`client.js` 716,808 B / 9,294 行，`index.js` 27,267 B / 613 行。

## 0.0.82 — 皮肤预览滑轨回归七档

用户反馈：点一次滑轨后不再归中；希望“回归七档，放弃中线，通过调整宽度让中间档刚刚好在中间”。

### 改了什么

- `LIVE_PREVIEW_LEVELS` 从 8 档（Default / Off / Minimal / Low / Medium / High / XHigh / Max）改为 **7 档**（Off / Minimal / Low / Medium / High / XHigh / Max），中间档 `Medium` 的 index 3 正好落在 `0.5`。
- `ACTIVE_START` 改为 `MIDDLE_INDEX`；删除皮肤示范行里强制 `--dmk-ratio: 0.5` 的 override，预览滑轨现在使用真实七档位置，点击/拖动落在哪个档位就显示哪个档位。
- 版本升到 **0.0.82**（`CLIENT_BUILD` 与 `package.json` 同步）。

### 验证

- ego 模拟：轨道 384.67px / 滑钮 30px / 步长 59.11px；七档中心误差 0px；点击 25% → Minimal、75% → XHigh，不再归中。
- `regress-v082.mjs` **102/102**、`verify-skin-layout-v082.mjs` 22/22、`verify-scrollbar-v082.mjs` 11/11、`verify-v082-random.mjs` 三模式全绿。
- `client.js` 708,912 B / 9,157 行 / LF。
### 追加（2026-12-01 19:00 镭射碎钻交界左移与填充纹理修复）

- 用户反馈：镭射碎钻在满档时填充与旋钮的交界处会「向左跑」。
- 根因：`paintPlanet()` 给每条轨道都写 `data-planet`（默认 moon），而通用规则 `.dmk-effort__track[data-planet="moon"] .dmk-effort__fill` 无条件套用 `dmk-fillflow`（9s 左移 384px 再跳回），于是 shard、silk、prism、bubbles、glass、opal、salt、photon 这些自带图案的皮肤也被拖着跑。
- 修复：把该组规则限定到 planet 皮肤（`.dmk-effort[data-dmk-skin="planet"] .dmk-effort__track[data-planet="…"]`），其它皮肤不再继承 `dmk-fillflow`；ego 逐皮肤审计确认 native/gradient/holo/aurora/shard/silk/prism/nebula/bubbles/glass/opal/salt/photon 的 `animationName` 均为 `none`，只有 planet 仍是 `dmk-fillflow 9s`。
- 同时把碎钻马赛克层从 `100% 100%` 拉伸改回原生 `264px 30px` + `repeat-x`，亮钻层同样按 264px 平铺：三角网格不再被横向放大 1.46×，也不会在 264px 后断成黑底。
- 验证：`regress-v082.mjs` 102/102、`verify-skin-layout-v082.mjs` 22/22、`verify-scrollbar-v082.mjs` 11/11、`verify-v082-random.mjs` 三模式正常；截图 `v080-render/shard-fixed/tile-full.png`。
- `client.js` 712,204 B / 9,239 行 / LF。
### 追加（2026-12-01 15:40 重启确认弹窗）

- 用户反馈：两个重启入口容易被误触，点击后需要先确认再重启。
- 新增 `showRestartDialog(onConfirm)`：用现有 `.dmk-modal` 样式弹出「确认重启 DSH？」，说明「重启会关闭当前桌面端并重新启动；正在运行的会话会中断。」，按钮为「取消 / 重启」。
- 左下角账号菜单的「重启」与设置页「其他设置」的重启按钮都走同一个 `requestRestart()`，现在先确认；取消、按 Esc、点击遮罩都只关闭弹窗，不发送重启请求；确认后才执行原 HTTP 重启路由。
- 验证 `round-38-restart-confirm.mjs`：设置页弹窗标题/说明/按钮正确，取消后弹窗消失；模拟账号菜单会出现「设置 / 重启 / 意见反馈」，点击重启同样弹确认，Esc 关闭；截图 `restart-confirm-settings.png` / `restart-confirm-menu.png`。
### 追加（2026-12-01 00:58 恢复每行全宽演示滑轨）

- 用户反馈：“布局不对啊 按以前的布局啊 你看完全不一样了 滑块进度条变的太短了”。
- 撤回「只有选中行显示右上角滑轨」的方案，恢复 V0.0.81 的皮肤列表布局：`.dmk-skin-list .dmk-skin-row__stage { flex: 1 1 auto; width: 100%; max-width: none; }`，每行简介下方都显示全宽滑轨；选中行的「使用中」高亮与点击换肤保持不变。
- 回归测试同步恢复全宽期望：可见行 stage/轨道 >=350×30，非选中行也有滑轨；行标签点击/滑轨拖动逻辑按原布局验证。
## 0.0.81 — 关于页支持条：G4 卡片外细条 + C15 虹彩按钮

用户需求：选择 G4 卡片外细条布局，按钮使用 C15 虹彩；实装进 DSH 并更新迭代，爱发电地址为 https://afdian.com/a/cvxcvvvcx1。

### 改了什么

- 关于作者卡片下方新增 `.dmk-afdian-strip` 支持条：左侧「喜欢这个插件？/ 如果它帮到了你，可以请作者喝杯咖啡。」，右侧「去支持发电」按钮。
- 按钮使用 C15 虹彩渐变 `linear-gradient(120deg,#ff8fab,#ffd166 35%,#a5f3fc 68%,#c4b5fd)`，深色文字 `#071018`，30px 高 / 11.5px 字，与作者卡高度解耦（G4）。
- 爱发电链接固定为 `https://afdian.com/a/cvxcvvvcx1`；深色/浅色主题各有独立背景、边框与文字色，浅色主题下仍保持足够对比度。
- 设置页版本号与 `package.json` 升至 **0.0.81**；README 功能列表补充支持条与致谢页，并把分页描述从 15 款/页修正为 10 款/页。

### 验证

- `node --check client.js` / `node --check index.js` 通过。
- 复刻台（v080-settings，about）：支持条位于作者卡与 kv 信息表之间，按钮 30px/11.5px；深色主题截图 `afdian-g4-colors/c15.png`，选定 C15。
- 回归：`regress-v081` **102/102**、`verify-skin-layout-v081` 22/22、`verify-scrollbar-v081` 11/11、`verify-v081-random` 三模式全绿。
- 本次为 V0.0.81 版本迭代；不包含其他 UI 改动。
## 0.0.80 — 关于页作者名：M3 金属金渐变 + 流动反光

用户反馈（原话）：你这个反光都做错了 你还是去网络上查一下 怎么做金色 渐变 加反光的文字吧 / 选M3 然后你热重启 然后不用让我刷新 马上生效

### 改了什么

- `.dmk-settings__author-name` 从 0.0.79 的「静态平金 + 独立白色扫光」改为 **M3 三层金属金**：垂直金属底渐变 + 上下立体明暗层 + 暖象牙白高光带，光带每 5.2 秒从右向左扫过一次（`dmk-gold-metal`，`prefers-reduced-motion` 时静止在 50% 高光位置）。
- 浅色主题三层：`linear-gradient(180deg, rgba(255,255,255,.22) 0%, rgba(255,255,255,0) 18%, rgba(255,255,255,0) 72%, rgba(90,52,0,.32) 100%)` / `linear-gradient(105deg, rgba(255,255,255,0) 38%, rgba(255,244,194,.22) 44%, rgba(255,255,255,.80) 49%, rgba(255,244,194,.22) 54%, rgba(255,255,255,0) 60%)` / `linear-gradient(180deg, #fff6d0 0%, #f7d76a 16%, #d4a017 40%, #8a5a00 58%, #f5d76e 78%, #b8860b 100%)`；深色主题三层对应 `rgba(255,255,255,.16→0→0→rgba(0,0,0,.25))` / `rgba(255,244,194,.18→rgba(255,255,255,.86)→.18)` / `linear-gradient(180deg, #fff6d0 0%, #ffe9a8 16%, #f6d365 38%, #c98a12 54%, #8a5a00 68%, #ffe9a8 84%, #d9a020 100%)`。
- 关键是让**金属渐变本身带明暗段和近白高光段**、整段渐变滑动，而不是在静态平金上盖纯白条；高光改用暖象牙白/香槟色，避免金色被洗淡。
- `CLIENT_BUILD` → 0.0.80；`package.json` 0.0.80。
- 修复 `index.js` 的 `watchClientBundle()`：`index.js:430-434`（启动 PRIME）与 `index.js:443-447`（变化回调）恢复 `registry.rebuilt(CLIENT_BUNDLE_ID)` 调用；这是 0.0.77 之后遗留的空 `try` 块回归，插件侧 bundle 热更桥重新接通。
- `hot-sync.ps1` 默认目标改为 **profile 当前 Junction 指向的快照**（而不是永远选最新快照），避免运行中宿主挂旧快照时写错目录。

### 验证

- `node --check client.js` / `node --check index.js` 通过；`client.js` 689,595 字节 / 8,703 行 / 全 LF；`index.js` 25,998 字节 / 全 LF。
- 复刻台 `v080-replica` + `v080-settings`：深浅两主题截图 `v080-render\V080-author-dark.png` / `V080-author-light.png`；computed fontSize 18px、animation `dmk-gold-metal` 5.2s、backgroundSize `100% 100%, 250% 100%, 100% 100%`。
- 回归：`regress-v080.mjs` 99/99、`verify-skin-layout-v080.mjs` 22/22、`verify-scrollbar-v080.mjs` 11/11、`verify-v080-random.mjs` 三模式全绿。

### 追加（2026-11-28 03:35 文案热更）
- 关于页作者简介从 `dsh-model-deck 的作者。` 改为 `如果觉得插件不错,记得去GitHub收藏支持我哦.`（`client.js:8374`）。已通过 `hot-sync.cmd` 热更到 V0.0.80 安装快照，未升版本。

### 追加（2026-11-28 04:39 作者卡背景）
- 用户从第二批背景方案中选定 **01 极光织带**，已应用到关于页 `.dmk-settings__author`：深青黑底 + 青绿/蓝/紫极光斜带 + 星点/噪点纹理 + 深阴影，文字说明与 GitHub 按钮同步适配浅色主题可读性。
- 预览截图：`00-date\04-实验页面\v080-render\author-bg01-dark.png` / `author-bg01-light.png`；已通过 `hot-sync.cmd` 热更到 V0.0.80 安装快照，未升版本。

### 追加（2026-11-28 05:10 皮肤示范滑块居中）
- 皮肤页每一行的「示范状态」滑块默认显示在视觉正中，不再因为 8 档没有整数中点而停在 4/7（闲置）或 5/7（活动）的偏右位置；拖动离开后按实际档位显示，拖回中线（ratio ±0.06）会重新吸附回 0.5，不会永久锁在 4/7 或 5/7。
- 实现：`paintEntry` 在 `paintEffort` 后对 `rail.preview === true && rail.previewTouched !== true` 的轨道覆盖 `--dmk-ratio: 0.5`，并同步 `planetBall` / `offBall` 的 `ratio`；`bindRowRail.onMove` / `onKey` 设置 `previewTouched`；`onSettle` 在 preview 行 ratio≈0.5 时清除 `previewTouched` 并重绘。
- ego 实测：planet 行初始 delta 0，向右拖动后 delta 75.94，拖回中线后 delta 0；截图 `00-date\04-实验页面\v080-render\skin-preview-recenter.png`。未升版本。

### 追加（2026-11-28 10:20 重启 DSH 入口）
- 左下角账号菜单新增「重启」项：`installAccountMenuRestart()` 观察 `[role="menu"]`，克隆「设置」菜单项并插入其后，点击调用 `POST /api/model-deck.restart`；宿主用 `pythonw.exe restart_dsh.pyw --auto` 重启桌面端（旧实现，10:36 已改为 WMI 脱离进程树）。
- 「其他设置」新增「重启 DSH」行（`.dmk-opt[data-opt="restart"]`），说明「关闭并重新启动桌面端，正在运行的会话会中断。」，右侧「重启」按钮。
- 截图：`00-date\04-实验页面\v080-render\restart-settings-row.png`、`restart-account-menu-mock.png`。未升版本。

### 追加（2026-11-28 10:36 重启修复与独立开关）
- 修复「点重启只关闭、不重启」：旧实现由 DSH 宿主直接 spawn `restart_dsh.pyw`，helper 属于 DSH 进程树，脚本自己的 `taskkill /PID <root> /T /F` 会先把 helper 杀掉。改为 `powershell.exe` 调 `Invoke-CimMethod -ClassName Win32_Process -MethodName Create`，让 helper 由 `WmiPrvSE.exe` 创建，不在 DSH 进程树内。
- 「重启 DSH」改为默认关闭的独立开关：`dsh-model-deck:restart-feature` 记忆单独保存、插件升级不重置；只有总开关开启且该开关开启时，左下角菜单才注入「重启」，设置页按钮才可点。
- 设置页「其他设置」的重启行改为与「合并模型」一致的勾选框（默认关闭、受顶部总开关控制），右侧「重启」按钮只在该开关开启后可用；关闭开关会立即移除账号菜单里的重启项。
- 验证：ego 复刻台默认 `aria-checked=false` / `已关闭` / 按钮 disabled；开启后菜单注入 `["⚙设置Ctrl+,", "↻重启", "✈意见反馈"]`、刷新后仍保持开启；关闭总开关时行变灰、勾选框与按钮 disabled，再开总开关恢复；截图 `restart-toggle-on.png` / `restart-toggle-off.png`。

### 追加（2026-11-28 11:37 作者简介青色）
- 关于页作者简介文字颜色从 `#b8d8de` 改为青色 `#67e8f9`（`client.js` 的 `.dmk-settings__author .dmk-settings__author-desc`）。未升版本，仍为 V0.0.80。

### 追加（2026-11-28 11:47 完全权限复选框状态同步）
- 修复「新会话默认完全权限」在 DSH 已在别处开启 full access、但插件无本地记录时显示为未勾选且点击无弹窗：`refreshFullAccess()` 直接以 DSH 的 `view.preset === FULL_ACCESS_PRESET` 为准；`toggleFullAccess()` 在真实已开启时直接取消并回退到 `workspace-write`，不再因 `record === null` 阻断。未升版本，仍为 V0.0.80。

### 追加（2026-11-28 11:56 模式状态标签）
- 滑块设置标题右侧新增模式状态小标签：`手动模式`（随机方式 = 手动选择）或 `随机模式`（点一下 / 每次启动），跟随随机方式切换实时更新；样式为小圆点胶囊，异常时与总开关同步变灰。

### 追加（2026-11-30 19:40 随机换肤总开关 V10）
- 用户反馈（原话）：我选V10  你帮我实装进DSH 并实现功能 注意检查逻辑。
- 随机分区顶部新增 V10「随机换肤」卡片：左侧渐变问号图标，标题「随机换肤」，说明随当前状态变化；右侧独立开关。关闭时只保留卡片，随机方式、骰子、候选池与启动提示全部收起；开启后恢复上次选择的随机方式。
- 独立记忆：`dsh-model-deck:random-enabled`（默认 `0`，升级不重置），与随机方式/候选池分开保存；顶部皮肤总开关关闭时卡片与开关变灰，随机入口不可用，但不会改写独立记忆。
- 逻辑：`randomEnabled=false` 时 `roll()` 直接返回、启动不随机换肤、候选池不再接受勾选；`applyBootRandom()` 要求 `randomEnabled && randomMode==='2' && skinState.enabled`；顶部模式标签在随机关闭或 mode 3 时显示「手动模式」，开启且 mode 1/2 时显示「随机模式」。
- 验证：`round-23-v10.mjs` 覆盖默认关闭、开启后 mode1/2/3 文案与显隐、顶部总开关关闭/恢复、刷新后记忆保持；回归 `regress-v080` 99/99、`verify-skin-layout-v080` 22/22、`verify-scrollbar-v080` 11/11、`verify-v080-random` 三模式全绿（后三个测试脚本已显式设置 `random-enabled=1`）。
- 截图：`00-date\04-实验页面\v080-render\v10-toggle-off.png` / `v10-toggle-on.png`。

### 追加（2026-11-30 20:20 点皮肤自动关闭随机）
- 用户反馈（原话）：逻辑优化一下, 在我开启随机皮肤的时候, 当我点一下 全部 或者其他分类中的皮肤 则关闭随机皮肤开关 模式切换成 手动模式 (因为用户点全部皮肤 表示他想手动了)。
- 开启随机时，从「全部」或其他普通分类点选任意皮肤，会自动关闭随机开关并把随机方式切到「手动选择」；随机分类内的点选属于选池/管理，不会自动关闭随机。
- 实现：`selectSkinFromList(skin, resetRandom=true)` 检测 `randomEnabled`，通过 `randomBridge.setEnabled(false)` 关闭随机并设 `randomMode='3'`；内置/用户皮肤行与预览滑轨统一用 `inRandomCategory()` 判断当前是否在随机分类，随机分类内的点选不会自动关闭随机。
- 同一款皮肤重选时直接早退（无需关闭随机时），避免激活滑轨的 pointerdown 触发整块重建、把正在拖动的节点换掉；修掉了随之出现的 8 项滑轨拖动/键盘回归。
- 验证：`round-24-random-off-on-pick.mjs`；All 点 native 后 `enabled=false`、`mode='3'`、badge 手动模式、strip `dmk-rm-top dmk-rm-off`、storedSkin `native`。回归 `regress-v080` 99/99、`verify-skin-layout-v080` 22/22、`verify-scrollbar-v080` 11/11、`verify-v080-random` 三模式全绿（三个脚本先显式开启 `random-enabled=1`）。
- 源码：`client.js` 699,306 字节 / 8,870 行 / LF。

### 追加（2026-11-30 21:05 随机池「使用中」标签）
- 用户反馈（原话）：我这还没勾选呢 怎么出现使用中了 只有勾选后才能出现使用中(点击后显示)。
- 随机方式为「手动选择」时，皮肤行左侧的「使用中」标签现在只在该行已勾选参与随机池时显示（`.dmk-rm-picked`）；未勾选的当前皮肤仍保留高亮边框，但不再显示「使用中」。勾选后立即出现，取消勾选立即隐藏。
- 验证：`round-25-pool-tag.mjs` 实测 aurora 为当前皮肤且未勾选 → `tagDisplay:none`；点击复选框加入池子 → `picked:true`、`tagDisplay:block`，截图 `in-use-tag-before.png` / `in-use-tag-after.png`。
- `client.js` 699,454 字节 / 8,872 行 / LF；未升版本号。
### 追加（2026-11-30 21:12 蛋白石填充修复）
- 用户反馈：这个皮肤有bug 花纹没填充好整个进度条。
- 修复：`.dmk-effort[data-dmk-skin="opal"] .dmk-effort__fill::before` 的 `background-size` 从 `272px 30px` 改为 `100% 100%`，整张变彩 SVG 按填充段拉伸；底色原来在 384px 轨道上两侧各露约 64px 灰边，现在从填充起点到当前滑钮位置全部覆盖。`background-repeat` 仍为 `no-repeat`，伪元素 `inset:-8px` 与 `k116-drift` ±4px 漂移不会露边。
- 验证截图：`00-date\04-实验页面\v080-render\opal-fill-100.png`、`opal-fill-50.png`；`node --check` 通过。
- `client.js` 699,461 字节 / 8,872 行 / LF；未升版本。
### 追加（2026-11-30 22:30 致谢页 V4 · 玻璃光谱）
- 用户选择：V4 · 玻璃光谱；要求部署并检查英文语法。
- 致谢页改为深色玻璃风格：`#08111d` 底 + 青/紫模糊光晕、34px 渐变标题、`rgba(255,255,255,.065)` 玻璃卡片、`backdrop-filter: blur(14px) saturate(140%)`、青色 `#67e8f9` 链接与徽标。
- 英文文案已核对：`SOURCES & LIGHT REFRACTION`、`CREDITS · SOURCES & PERMISSIONS`、`Solar System Scope`、`CC BY 4.0`、`MIT`、`github.com/constare/dsh-model-deck` 均拼写与大小写正确；描述性英文均按设计标签使用，无语法错误。
- 验证：`regress-v080.mjs` 102/102、`verify-skin-layout-v080.mjs` 22/22、`verify-scrollbar-v080.mjs` 11/11、`verify-v080-random.mjs` 三模式全绿；截图 `credits-v4-panel-dark.png`（1460×1095）与 `credits-v4-panel-light.png`。
- `client.js` 706,703 字节 / 9,087 行 / LF；未升版本号，仍为 V0.0.80。
### 追加（2026-11-30 21:30 致谢页）
- 用户需求（原话）：增加一个致谢 页面, 然后你扫描我最近生成的ego 和dsh对话 找到我现在的皮肤 用到的素材 来源网站  然后写到这个致谢里面  这样也能防止抄袭嫌疑。
- 设置页 tabs 新增第五个「致谢」，放在「关于作者」后；最终只保留两张卡：01 Solar System Scope（地球/月球/太阳纹理，CC BY 4.0，含源站与许可链接）与 02 代码许可（MIT + GitHub）。按用户要求删除了「其余 16 款内置皮肤」「头像与图标」和底部说明，序号重排 01/02。
- 素材扫描结论：插件实际分发的第三方图片只有 `earth-tex.jpg / moon-tex.jpg / sun-tex.jpg`，来自 Solar System Scope；其余皮肤均为 CSS/SVG/Canvas 原创绘制；头像来自作者本地 `DSH.gif`。
- 验证：`regress-v080.mjs` 102/102（含 5 tabs 与致谢卡片/外链断言）、`verify-skin-layout-v080.mjs` 22/22、`verify-scrollbar-v080.mjs` 11/11、`verify-v080-random.mjs` 三模式全绿；截图 `credits-dark.png` / `credits-light.png`。
- 追加（2026-11-30 21:59）：CREDITS 小标改为放在「致谢」标题下方（`display:block`，`margin-top:1px`），不再与中文同排；`client.js` 705,244 字节；未升版本号。
### 追加（2026-11-30 20:52 随机模式标签）
- 用户反馈（原话）：优化一下bug , 在随机模式下多选, 则该模式是 随机模式。
- 顶部 `手动模式 / 随机模式` 标签改为只看随机总开关与皮肤总开关：`manual = !randomEnabled || !skinEnabled`。随机开启时，即使随机方式是「手动选择」（mode 3）并勾选了多款候选皮肤，也显示「随机模式」；只有随机关闭或皮肤总开关关闭时才显示「手动模式」。卡片内的「当前方式：手动选择」文案保留。
- 验证：`round-19-mode-badge-fix.mjs` 实测 `enabled=0` → 手动模式；`enabled=1` 的 mode 1/2/3 全部 → 随机模式（`is-random`），截图 `mode-badge-manual.png` / `mode-badge-random-mode3.png`。
- `client.js` 699,218 字节 / 8,870 行 / LF；未升版本号。
### 追加（2026-11-30 20:44 每页 10 款）
- 用户反馈（原话）：改一下每页最多显示10个皮肤  所有页面生效。
- 皮肤页分页常量 `PAGE_SIZE` 从 15 改为 **10**：全部/分类/随机池共用同一分页逻辑；17 款内置皮肤现在为 2 页（10 + 7），随机模式池列表同样每页 10 款。
- 验证：`verify-skin-layout-v080.mjs` 22/22（首页 10 行、第 2 页 7 款 candy/cloud/bubbles/glass/opal/salt/photon）、`regress-v080.mjs` 99/99、`verify-scrollbar-v080.mjs` 11/11；随机三模式报告的 `visibleRows/checkShown` 均为 10。
- `client.js` 699,306 字节 / 8,870 行 / LF；未升版本号。

## 0.0.79 — 关于页作者名：金色渐变 + 动态扫光

用户反馈（原话）：这个反光可以实现么 动态反光 然后金色渐变 / 好你帮我实装 可以的 就是金色没有渐变了感觉

### 改了什么

- `.dmk-settings__author-name` 从 16px/700 的青紫粉渐变改为 **18px/700 金属金渐变**：浅色底 `linear-gradient(100deg,#6f4300 0%,#a76f08 14%,#d4a017 30%,#8a5a00 46%,#b8860b 62%,#6f4300 78%,#c8901a 92%,#8a5a00 100%)`，深色（`body[data-ds-dark-theme]`）底 `linear-gradient(100deg,#a86b00 0%,#d9a020 14%,#ffe9a8 30%,#c98a12 46%,#f6d365 62%,#b87300 78%,#fff0b8 92%,#e0a92e 100%)`。
- 叠加一层窄高光带 `linear-gradient(105deg, rgba(255,255,255,0) 46%, rgba(255,248,214,.48) 48.8%, rgba(255,255,255,.95) 50%, rgba(255,248,214,.48) 51.2%, rgba(255,255,255,0) 54%)`，`background-size: 250% 100%, 100% 100%`，`animation: dmk-gold-sheen 4.8s cubic-bezier(.45,0,.15,1) infinite`，约每 4.8 秒从左扫到右；`prefers-reduced-motion` 下静止在 50% 高光位。
- 金色层固定 100% 全宽（不再随高光一起拉伸），避免「颜色有了但渐变看不出来」；`filter: drop-shadow(...)` 增加金属厚度；`@supports not` 退化为纯金 `#8a6508`。
- `CLIENT_BUILD` → 0.0.79；`package.json` 0.0.79；README 热更段落删除旧「刷新」按钮说明。

### 验证

- `node --check client.js` / `node --check index.js` 通过；`client.js` 676,541 字节 / 8,437 行 / 全 LF。
- 复刻台 `v079-replica` + `v079-settings`：深浅两主题截图 `v079-render\V079-author-dark.png` / `V079-author-light.png`；computed fontSize 18px、animation `dmk-gold-sheen`、backgroundSize `250% 100%, 100% 100%`。
- 回归：`regress-v079.mjs` 99/99、`verify-skin-layout-v079.mjs` 22/22、`verify-scrollbar-v079.mjs` 11/11、`verify-v079-random.mjs` 三模式全绿。

## 0.0.78 — 热更闭环收尾：IIFE 包裹 + 移除无效的「刷新」按钮

用户反馈（原话）：刷新两次仍然是2个句号, 是不是dsh不支持热重载 / 现在都不用重启刷新 就能立竿见影了

### 改了什么

- `client.js` 整份包进 IIFE（`(() => { … })()`）：DSH 的 client bundle 以经典 script 方式加载，重复执行时顶层 `const` 会冲突（宿主日志里是 `Identifier 'fullAccessListeners' has already been declared`）；包裹后 `@deepseek-ai/dsh-client-hmr` 的 `entries.reload()` 才能安全地热替换模块。
- 删除「刷新」按钮与 3 秒确认弹窗：正式桌面版的页面刷新永远使用 app 启动时收集的 boot injections（插件清单只收集一次），刷新只会加载旧 bundle，留着按钮反而误导；移除 `DEV_RELOAD` / `RELOAD_ASK_SECONDS` / `reloadRenderer()` / `showReloadDialog()` 以及 `.dmk-settings__refresh*` / `.dmk-reloadask*` / `.dmk-modal__primary*` 全部 CSS。
- `index.js` 保留 `watchClientBundle()`：`ctx.inject(['clientModules'])` + 500ms 比对 `size:mtimeMs` + 启动 PRIME 一次，变化即 `registry.rebuilt('dsh-model-deck')`。
- 顶部简介文案定为：`dsh-model-deck 滑块皮肤设置。`

### 验证

- 把简介改成 3 个句号，未重启、未点刷新，用户确认「变成3个句号了」；再改回 1 个句号，用户确认「现在都不用重启刷新 就能立竿见影了」。
- `node --check` client.js / index.js 通过；`client.js` 675,323 字节 / 8,412 行 / 全 LF；快照 64 文件。

## 0.0.77 — 改完代码不用重启：客户端 bundle 热更新打通

用户反馈（原话）：我刚刚点刷新了 为什么 没变化 你排查一下

### 根因（读宿主源码 + 真机验证）

- DSH 把每个插件的 `client.js` 当成「带修订号、永不失效」的资源发给渲染进程：URL 形如 `/plugins/<包>/client.js?rev=<12 位哈希>`，响应头 `public, max-age=31536000, immutable`；`rev` 由 `artifactRevision()` 用文件的 `mtime / ctime / size` 现算。
- 只有宿主自己的 `@deepseek-ai/dsh-client-hmr` 轮询发现 bundle 变了（默认 500ms），才会调用 `clientModules.rebuilt()` 重算 rev、换 URL、并经 SSE 推 `rebuilt` 事件。
- 我们的插件在 profile 里是 Junction，那条轮询看不到快照里的改动，于是 rev 一直不变 —— 点「刷新」请求的还是同一个 URL，渲染进程按 `immutable` 直接从缓存返回旧字节。**所以不是新代码没写进去，是缓存键没换。**

### 变更

- `index.js` 新增 `watchClientBundle(ctx)`：通过 `ctx.inject(['clientModules'])` 拿到宿主注册表，每 500ms 比对自身 `client.js` 的 `size:mtimeMs`，一变就 `registry.rebuilt('dsh-model-deck')` —— 宿主重读文件、升 rev，并向已打开的页面推 `rebuilt`。宿主没有该服务时静默降级（改了还是要重启，和以前一样）。
- `client.js` 新增 `reloadRenderer()`：先用 `history.replaceState` 把一次性 `?__dmk_reload=<时间戳>` 写进地址，再 `window.location.reload()`。桌面壳会吞掉 `location.replace()` 这种真正的导航（刷新按钮点了没反应就是这个原因），但允许原地改地址后 reload；reload 会重新取 shell 文档，从而拿到新 rev 的 bundle。
- `CLIENT_BUILD` → 0.0.77；`package.json` 0.0.77。

### 校验

- 真机：0.0.76 时代用 `window.location.reload()` 的刷新按钮曾让 `0.0.76R` 探针生效；0.0.77 改成 `location.replace()` 后在桌面壳里被拦，界面无变化 —— 由此定位并改为 `history.replaceState` + `location.reload()`（本次修复需重启一次装入，之后即可用刷新按钮取到新 rev）。
- `node --check client.js` / `node --check index.js` 通过；`client.js` 全 LF。
## 0.0.76 — 关于页加「重新加载界面」按钮（改插件不用退出 DSH）

用户要求（原话）：能在插件中 加个刷新按钮 这样就不用重启么

### 背景

- 桌面壳（app.asar）里「重新加载页面 / 重启 Host」两个菜单项包在 `...development ? [...] : []`，而 `development = !app.isPackaged`，正式安装版永远没有；全包 `webContents.reload()` 0 命中，Ctrl+R 无效。
- 但 DSH 自带 `@deepseek-ai/dsh-hmr`（0.2.2-rc.5，active）：profile 的 `cordis.patch.yml` / `package.json` 内容一变，它就重新比对已加载模块，只把真改过的重载。实测：碰 patch → Host 半区 1 秒内重新 import；只碰 patch 不改代码则不重载。
- 于是需要一个「让渲染进程重新加载」的入口，把新 client.js 取回来。

### 变更

- 关于页「版本」行前缀改为大写 V（'V' + CLIENT_BUILD + ' · 内置皮肤 N 款' → 显示 V0.0.76），与版本控制文档的写法统一。
- 刷新按钮放在标题行：`.dmk-settings__titlerow` 里「滑块设置」右侧紧跟一个 22 px 高的幽灵按钮「刷新」；点它先弹确认窗 `showReloadDialog()`（`.dmk-modal[data-dmk-modal="reload"]`，文案「刷新会用新代码重建界面，正在进行的对话会被打断。」），确定键 `RELOAD_ASK_SECONDS = 3` 秒倒计时结束才可点，Esc / 点遮罩 / 「取消」均可撤销，焦点默认落在「取消」上。
- 新增常量 `DEV_RELOAD = true`（一行关掉，方便将来对普通用户隐藏）。
- 新增 CSS：`.dmk-settings__titlerow`（flex + 10px 间距）、`.dmk-settings__refresh`（22px / 11.5px 字 / hover 描边+底色 / active 下沉 1px）。
- `CLIENT_BUILD` 0.0.75 → 0.0.76；`package.json` 0.0.76。

### 校验

- `node --check client.js` 通过；8,542 行 / 全 LF；681,879 B。
- 复刻台 v076 实测：按钮「刷新」42.6×22、与标题间距 10 px、右侧开关区 `x 698.4` 不受挤压；确认窗 460×128、倒计时 3→1 期间确定键 `disabled` 且文案「确定刷新（N）」，到 0 变「确定刷新」可点，Esc / 遮罩 /「取消」三种方式都能关，重开重新从 3 计时，焦点在「取消」；截图 `v076-head-refresh-dark.png`、`v076-reload-ask-wait-dark.png`、`v076-reload-ask-still-dark.png`、`v076-reload-ask-ready-dark.png` 与探针 `v076-head.json`、`v076-reload-ask.json`。
- 快照 `00-版本控制\dsh-model-deck-V0.0.76` 64 文件 / 3,315,557 B，与工作区逐文件 SHA256 `diffs=0`；Junction、profile `package.json`、`pnpm-lock.yaml` 三处均已改指 V0.0.76，经链接读到 `0.0.76`。

### 顺带修

- 0.0.75 段落里被转义吃掉的 `\f`/`\b` 控制字符还原成 `f`/`b`（`node --check`、`font-size`、`background-image` 等）。
## 0.0.75 — 关于页作者名放大并改成彩色渐变

用户要求（原话）：把我的名字constare  改成合适大小 然后改成彩色

### 变更

- .dmk-settings__author-name：13px / 600 → **16px / 700**，加 letter-spacing: .3px。
- 文字改成三色渐变：linear-gradient(96deg, #38bdf8 0%, #8b5cf6 48%, #f472b6 100%)（青 → 紫 → 粉），用 -webkit-background-clip: text + -webkit-text-fill-color: transparent 实现，color: #6f8cff 作纯色兜底。
- 新增 @supports not ((-webkit-background-clip: text) or (background-clip: text)) 兜底，退化成纯紫色 #8b5cf6（老内核不吃渐变也看得清）。
- 关于页布局不变：头像 56 px、简介「dsh-model-deck 的作者。」、GitHub 按钮仍在右侧。

### 校验

- 
ode --check client.js 通过；8,404 行 / 全 LF。
- 复刻台实测：作者名 font-size 16px、background-image 命中 linear-gradient、background-clip text、-webkit-text-fill-color rgba(0, 0, 0, 0)、深色/浅色两套主题都能读出渐变。
## 0.0.74 — 关于页只保留「dsh-model-deck 的作者。」

用户要求（原话）：保留前面半句话啊 你怎么把整句话删了（上一版把整句删了，只该删后半句「自用为主，顺手打磨。」）

### 变更

- **关于页简介只留前半句**：恢复 .dmk-settings__author-desc 与其 CSS，文案改成「dsh-model-deck 的作者。」（原来整句是「dsh-model-deck 的作者；自用为主，顺手打磨。」，半句结尾的「；」顺手改成「。」）。
- client.js 674,585 → 675,014 字节。

### 校验

- 
ode --check client.js 通过；8,394 行 / 全 LF。
- 复刻台实测：.dmk-settings__author-desc 节点数 1、文案「dsh-model-deck 的作者。」、作者卡文本 constaredsh-model-deck 的作者。GitHub、头像 56×56、版本行 V0.0.74 · 内置皮肤 17 款。
## 0.0.73 — 关于页去掉作者简介那一行

用户要求（原话）：把这句话删了（箭头指向关于页作者卡里的「dsh-model-deck 的作者；自用为主，顺手打磨。」）

### 变更

- **关于作者卡片不再显示简介**：删掉 .dmk-settings__author-desc 那个 <p> 与它现在无用的 CSS 规则。卡片只剩「56 px 圆形头像 + constare + 右侧 GitHub 按钮」，高度仍由头像撑起（81.6 px，与 0.0.72 一致，不会出现空行）。
- client.js 674,833 → 674,585 字节（删掉 248 字节）。

### 校验

- 
ode --check client.js 通过；8,387 行 / 全 LF。
- 复刻台实测：.dmk-settings__author-desc 节点数 **0**、作者卡文本 constareGitHub、头像 56×56、img.complete true、版本行 V0.0.73 · 内置皮肤 17 款、GitHub 按钮在位。
## 0.0.72 — 关于页头像换成动态图（放大到 56 px）

用户要求（原话）：把我的桌面上的DSH.gif  放到设置页 头像中,  然后放大一点

### 变更

- **关于作者的头像改成动画图**：原来是一个 38 px 的青色圆片写着 C，现在是 56 px 的圆头像，内容是 DSH.gif（160×181、4 帧、每帧 100 ms）。图片以 data:image/gif;base64,… 内联进 client.js（AVATAR_GIF），包仍然是单文件、离线可用；源文件留在 assets/avatar.gif。
- **头像放大到 56 px**（原 38 px），border-radius: 50% + overflow: hidden + object-fit: cover 保证任意画幅都居中裁成圆形，作者卡高度随内容自适应（实测 81.6 px）。
- 头像内联体积：原图 222,900 B（320×362）→ 缩到 160 px 宽并调色板优化后 **94,345 B**，base64 后约 126 KB；client.js 543,750 → 674,833 B。
- assets/avatar.gif 进包，README.md 的资源段与 screenshots.json 不需要改。

### 校验

- 
ode --check client.js 通过；client.js 674,833 B / 8,394 行 / 全 LF。
- 复刻台实测（940×940 @2x）：头像 56×56、border-radius 50%、overflow hidden、img.complete true、
aturalWidth 160、objectFit cover、作者卡 81.6 px、作者名 constare、版本行 V0.0.72 · 内置皮肤 17 款。
- 回归：verify-skin-layout-v070.mjs 22/22、verify-scrollbar-v070.mjs 11/11。
## 0.0.71 — 逻辑巡检：21 处缺陷修复、死代码与过期注释清理、host 端加固

用户要求（原话）：`现在更新迭代: 现在优化本项目的逻辑  找一下有没有bug  精简优化无用代码和注释  02-dsh-model-deck 然后安装到我的DSH 我重启看看`

### 修复（用户能感知的）

- **保险丝关掉的皮肤总开关在新版本里自动恢复**。以前保险丝触发会把 `skin-enabled` 写成 `0`，升级插件后「新 build 自动重试」只剩保险丝记录在重试，插件仍旧关着，必须手动点开。现在 `writeFuseRecord()` 带 `autoDisabled: true`，`readFuseRecord()` 发现记录已过期时顺手把总开关写回 `1`。
- **模式 3（手动选择）里往下滚不再被打回顶部**：滚动条缩略块高度以前写死 `Math.max(24, …)` 而 CSS 是 `min-height: 30px`，两边差 6 px；点轨道也用 `ratio * scrollHeight - clientHeight / 2` 算，落点偏半屏。现在统一走 `thumbMetrics()`（`height = max(30, round(view² / full))`、`top = ratio * (view - height)`），并在拖动时补了 `pointercancel` / `lostpointercapture` 复位。
- **「随机」第一次点滑块不再被吞**：`rolling = 0` 让页面打开后的 700 ms 内第一次点击被当成连点，现在初值是 `-1e9`。
- **分页：输入页码后点页码按钮不再落空**：输入框 `blur` 里的 `jumpTo()` 会先重渲染页码按钮，导致紧接着的点击打在旧节点上。现在 `pagesBox` 上的 `pointerdown` 会把 `blur` 跳过。
- **复选框 / 模式条可被读屏识别**：模式三按钮补 `aria-pressed`；池子为空时文案改成「勾选参与随机的皮肤 · 未勾选时全部 N 款参与」，不再显示容易误读的「已选 0 款」。
- **选项池写入去重**：`togglePool` / 全选 / 清空 / 探针统一走 `setPool()`，重复项与空串在落盘前就被过滤。
- **删除用户皮肤的结果会显示在「皮肤」tab**：以前只写进「导入皮肤」面板的状态行，在皮肤页点删除看不到任何反馈；现在两个 tab 都写（`setSkinStatus()` + `.dmk-user-skins__error.is-ok`）。
- **导入皮肤包并发保护**：`importInFlight` 判断提到读取/清空 `<input>` 之前，忙时给「上一个皮肤包还在导入，请稍候再试」而不是静默丢弃。
- **皮肤回退不再吞掉尚未加载的用户皮肤**：`updateSkinState()` 只把「非 `user-` 前缀且不在 `SKIN_ORDER`」的 id 回退成 `planet`，真正的「文件夹已消失」判断留给 `applyUserSkins()`（原先启动早期任何写入都会把还没加载完的用户皮肤记成 planet）。
- **危险区总开关不会再被静默丢弃**：连续切换时 `refreshFullAccess()` 现在把「关掉完全权限」的请求排队（`pendingFullAccessOff`）补执行；恢复原权限写入失败时也保留上一次的记录，不再丢 prev。
- **皮肤导入失败不再被误报成「导入成功但报错」**：导入结果里 `item` 为 null 时不再抛 TypeError。
- **动画重复触发不再被上一次的 timer 清掉**：`animate()` 用 `WeakMap` 记住每个元素的定时器。
- 视觉：opal 皮肤的 12 px 变彩片从 `left/top: 7px` 修正为 `9px`（`(30-12)/2`），此前整体偏左偏上 2 px。
- **皮肤页分页条上提 8 px**：.dmk-pager 补 margin-bottom: 8px。以前它紧贴面板底边（间距 0），拖到面板底部时页码几乎压线；现在分页条下方留 8 px，页码与「跳至」输入框都稳稳落在面板内。

### 精简

- 删掉重复的 `.dmk-settings__panel[hidden]`（`SKIN_LAYOUT_CSS` 与 `SETTINGS_CSS` 各一份）、`.dmk-skin-flash` 及其 keyframes、native/gradient knob canvas 的一整段隐藏规则（与后文 `:not([data-dmk-skin="planet"]) … canvas { display: none !important }` 重复）、`apply()` 里无人读取的 `data-dmk-cat` 属性和一句空操作 `classList.add('dmk-skin-hide')`。
- 注释：修正 7 处把旋钮写成 `25 / 26 px`（实际 `--knob: 30px`）的尺寸说明，改掉 4 处描述与实际行为相反的注释（「来回」「只碰 transform」「规则不存在」等），删掉 3 处挂在常量上却不相关的段落。
- `PLANET_ASSETS.credit` 保留：那是 Solar System Scope 的 CC BY 4.0 署名，删掉不符合许可要求。

### host 端（index.js）

- 皮肤包导入先校验 `content-length` 再 `arrayBuffer()`，不再先缓冲任意大小的请求体。
- `MAX_USER_SKINS` 在导入时真正生效（以前只在列表里截断，超出的皮肤会写到磁盘上却永远不显示）。
- 导入改为「先写 `.tmp-<id>-<随机>` 目录，成功后再替换」：中途失败不会摧毁正在使用的同名皮肤。
- 列表读取只接受普通文件（`stat` 跟随符号链接，链接出去的 `skin.json` 会被读成内容回显）。
- Windows 设备名（`nul.css` / `con.json` …）在导入时直接拒绝，不再出现「报成功但文件不存在」。
- 皮肤包里 `skin.json` 的 `id` 不合法时（例如 `"My Skin"`）先 slug 化再导入，而不是整包失败；zip 中央目录偏移补边界检查，损坏的包给出中文提示而不是 Node 的 `RangeError`。

### 验证

- `regress-v070.mjs` **99/99**、`verify-skin-layout-v070.mjs` **22/22**、`verify-scrollbar-v070.mjs` **11/11**、`verify-v070-random.mjs` 三模式全绿（池内随机 10 次全命中池子、离开随机恢复 15 行 / 全部 17）。
- `verify-v071-fixes.mjs`（本轮新增）：模式 3 滚到 600 后 8 次采样稳定、缩略块高度 = `max(30, round(view²/full))`、点轨道落点比例正确、输入页码后点页码 1 停留在第 1 页、清空池子显示「未勾选时全部 N 款参与」。
- `node --check` 两文件通过；`client.js` 8,382 行 / 548,652 字节 / 纯 LF / UTF-8 无 BOM。
## 0.0.70 — 「随机」三种模式 + 关于页 GitHub 按钮 + 作者名改为 constare

用户要求（原话）：`把当前渲染的 实现功能,然后实装进DSH 并且更新迭代 插件 然后 我重启看看有没有bug` / `我的仓库地址是https://github.com/constare/dsh-model-deck` / `在这个页面中 加个合适的按钮 GitHub 按钮` / `把这个项目中 关于作者的名字都改成constare`

### 新增

- **「随机」分类**（左侧第 8 项，42 px 独立分隔线、右侧手绘骰子图标）：点进去列表清空，列表上方出现一条顶带，顶带里是问号滑块。滑块本体 = 彩虹 conic 缩略图（11 s 色相旋转）+ 30 px 流动渐变轨道（7 s 位移）+ 白色 22 px「?」旋钮（hover 时自己滑到 66%）。点轨道、拖轨道松手都算一次随机：0.52 s 甩动 + 缩略图自转，然后从候选里挑一款（排除当前款）真换上，副标题回显「换上了 · <中文名>」6 秒。
- **三种随机模式**（顶带里的三选一，落在 `localStorage` 的 `dsh-model-deck:random-mode`）：
  - `1` 点一下 —— 只有手动点/拖滑块才换。
  - `2` 每次启动 —— `start()` 里 `applyBootRandom()` 每次 DSH 启动掷一次（`randomBootApplied` 保证一个会话只掷一次），滑块下多一行说明「每次启动 DSH 随机换一款 · 本次启动随机到 X，点滑块还能再换」。
  - `3` 手动选择 —— 17 款全摊开成勾选清单，每行左侧 `.dmk-rm-check` 复选框（点复选框只勾选、不换肤，`preventDefault + stopPropagation`），顶带里变成「勾选参与随机的皮肤 · 已选 N 款」+ 清空/全选；勾选结果存 `dsh-model-deck:random-pool`（JSON 数组），随机时只在池子里挑，池子为空则退回全部 17 款。
- **关于页 GitHub 按钮**：作者卡右侧 `a.dmk-gh` 药丸（Octocat + 「GitHub」+ 外链箭头，`target=_blank`、`rel=noopener noreferrer`），`dl` 里多一行「仓库 constare/dsh-model-deck」；SVG 用 `h('svg', …)` 逐个 createElement 拼（复刻台的 React 桩不支持 `dangerouslySetInnerHTML`）。
- 常量 `REPO_URL` / `REPO_LABEL`；`window.__dmkDeck` 探针加 `random()` / `setRandomMode()` / `setRandomPool()`。

### 架构上必须记住的一条

- **皮肤列表是 client.js 独占的**。`installSkinLayout()` 自己在 `.dmk-skin-list` 上挂了 `MutationObserver({childList:true})`，任何列表子节点增删都会 `apply(current, page)` 整块重渲染、`scrollTop` 归零。所以随机顶带**不能塞进列表**，只能作为 `.dmk-skin-scrollbox` 的兄弟节点放在列表上方（`scrollbox.insertBefore(strip, list)`，`display` 由 `.dmk-rm-open` 控制）。
  - 这个 bug 的表现是「手动模式里往下滚，立刻被打回顶部」。定位靠两个探针：`diagnose-scroll.mjs` 观察 `.dmk-skin-list.scrollTop` 从 420 变 0；`diagnose-scroll3.mjs` 清掉所有定时器后采样稳定在 420，从而锁定不是宿主/浏览器的问题。

### 变更

- 删除皮肤列表顶部的「随机皮肤」虚线大卡片（`div.dmk-skin-random` 及其 6 条 CSS）；随机改由左侧分类进入，列表首屏不再被卡片占掉一行。
- `CLIENT_BUILD` 0.0.69 → 0.0.70；`package.json` version 同步，并补 `repository` / `homepage` / `bugs`（`constare/dsh-model-deck`）。
- 关于页作者名统一为 `constare`（`LICENSE` 的版权行同步），`README` 里的 `github:<owner>` 占位换成 `github:constare/dsh-model-deck`，新增 Random skin 小节与 GitHub 按钮说明。

### 验证

- 主回归 `regress-v070.mjs` **99 项全绿**（原套件针对 0.0.69 语义，两处需要跟着改：清理 `random-mode`/`random-pool` 两个 localStorage 键，否则启动随机会污染整轮断言；关于页文案断言改 `constare` + `0.0.70`；缩略图断言 scope 到 `.dmk-skin-list`，因为顶带的骰子缩略图复用了 `.dmk-skin-row__thumb` 类）。
- 皮肤页布局 `verify-skin-layout-v070.mjs` **22 项全绿**（随机卡片断言改为「顶带在『全部』下不显示」，随机换肤改为点分类 + 点顶带滑块）。
- 滚动条 `verify-scrollbar-v070.mjs` **11 项全绿**。
- `node --check` 通过；`client.js` 8,294 行 / 543,750 字节 / 纯 LF / UTF-8 无 BOM；快照 63 文件 / 3,063,275 字节。

## 0.0.69 — 上架准备：精简注释、重写 README、补齐商店素材

用户要求（原话）：`优化迭代到本项目…保证文件夹内是最新实机内容` / `根据 插件仓库的结构 (包含 下载  更新  如何后续更新 等等 ) 去优化 本项目 准备上架` / `删除无用 冗余的 代码注释 精简` / `检查一遍项目 有没有泄露的个人隐私 key  ipa   病毒木马等等` / `最后再优化一遍 不要出现bug`

### 变更

- **注释精简**：`client.js` 404 段注释里把 26 个大块压成 1–3 行（文件头 48 行历史叙述 → 12 行现状），删 4 段噪声注释（`/* ignore */` ×2、`/* same */`、纯空 `//`），合并重复的皮肤页说明。**代码零改动**：用自写 tokenizer 剥掉两侧全部注释后逐行 diff，只剩被删死常量的那一行。
- **死代码**：删掉全文件唯一未被引用的顶层常量 `ENV_STORAGE`（229 个顶层定义里只有它命中）；`index.js` / `client.js` 无重复函数定义。体积 529,885 → 523,836 字节（8,057 → 7,914 行；随后又加了几行 ResizeObserver 修复，最终 524,501 字节 / 7,930 行），模板字符串（183,129 字符的 CSS 与贴图 data URI）一行未动。
- **隐私清理**：`client.js` 里的生成器脚本私有路径、`index.js` 头注释里的内部快照目录、本文件里 30 余处本机盘符路径与内部工作目录名、`skins/001-planet-slider/README.md` 里的私有素材路径，全部换成中性说法或相对名。包内 `.js` / `.json` / `.yml` / `.md` 复扫本机盘符、用户目录与内部目录名均零命中；无密钥、无内网 IP、无凭据。
- **README 重写成面向使用者的版本**：英文正文，功能清单、截图、安装（市场 / `dsh plugin add github:…` / 本地目录 / GUI Add plugin）、更新、卸载、设置页四个 tab、17 款内置皮肤表、用户皮肤格式与 CSS 白名单、宿主锚点表、已知边界、许可与贴图署名。逐版本开发史只留在本文件。
- **商店素材**：新增 `assets/icon-180.png`（由 `icon.svg` 栅格化，180×180）与 `assets/screenshots/01-model-groups.png` … `07-skins-light.png`（7 张，1400 px 宽，取自已安装版本的真实复刻台渲染），新增 `screenshots.json`（7 条相对路径 + 英文标签，供市场 App Store 式展示）；`package.json` 的 `files` 补 `assets` 与 `screenshots.json`。
- **上架元数据**：`package.json` 去掉 `private` 字段（公开插件不需要，市场上的插件也都没有），`description` 与 `locale/zh.json`、`locale/en.json` 的 `meta.description` 统一改成「提供方分组 + 推理等级滑轨 + 17 款可换皮肤 + 设置页导入切换」，与实际功能一致（`meta.detail` 仍指向 `README.md`）。
- `CLIENT_BUILD` 0.0.68 → 0.0.69；`package.json` version 同步。

### 顺手修掉的一个噪声

- `installSkinLayout()` 的 `ResizeObserver` 回调原本同步写 `scrollbox.style.height`，皮肤页会偶发 `ResizeObserver loop completed with undelivered notifications.` 这条页面报错，导致十个套件里 `tabs: no errors` / `merge: 这一节零报错` 间歇性变红（三次跑两次绿）。现在高度只在真的变化时才写，观察者回调改成 `requestAnimationFrame` 合并执行（`pendingFit` 去重，cleanup 里 `cancelAnimationFrame`）；连续三次 `regress.mjs` 全绿。

### 验证

- 十个套件 **375 项全绿**（regress 99 / merge 23 / gating 18 / busy 9 / verify-skins 105 / verify-open-skins 17 / verify-skin-loader 30 / verify-package 14 / verify-full-access 29 / fuse 31）。
- 皮肤页专项 `verify-skin-layout.mjs` **21 项**、滚动条专项 `verify-scrollbar.mjs` **11 项**全绿。
- `node --check` 通过（`client.js` / `index.js`），全部文件纯 LF（CR 字节 0），UTF-8 无 BOM。
- 包内 63 个文件（含 `assets/` 8 个图片与 `screenshots.json`）与安装后的只读快照逐文件 SHA256 一致。
- 隐私复扫：全包 63 个文本文件对本机盘符、用户目录、内部工作目录名零命中。

## 0.0.68 — 修皮肤页滚动条：真机上列表内部看不到上下滚动条

用户反馈（原话）：`有bug  内部没有上下滚动条`

### 修复

- **根因**：真机窗口 150% 缩放时，设置区块外面还包了一层，`.dmk-settings` 的百分比高度链断掉；`.dmk-skin-list` 撑成了完整内容高度（`scrollHeight == clientHeight`），没有被约束成滚动容器。`syncScrollbar()` 见到「不需要滚动」就直接 `display:none` 掉整条自绘轨道 —— 于是整页不滚、列表也滚不动，看起来就是完全没有滚动条。
- **`fitHeight()` 钉高度**：不再依赖 CSS 百分比链，直接用宿主（设置面板的 `.options`）实测的剩余高度给 `.dmk-skin-scrollbox` 写 `height: Npx`。调用点：`apply()` 末尾、`ResizeObserver(host + scrollbox)`、`window resize`、tab 切回皮肤页的 `requestAnimationFrame`。
- **高度链兜底**：`.dmk-skin-scroll-host{height:100%}`，`.dmk-skin-scroll-host .dmk-settings{flex:1 1 auto;height:100%;min-height:0}`（后代选择器，兼容槽位包一层的情况）。
- **滚动条可见性**：轨道 6→8px、颜色 9%→10%；滑块 6→8px、最小高度 24→30px，背景优先 `var(--dsh-scrollbar-thumb)`，兜底 `color-mix(in srgb, currentColor 42%, transparent)`，并补 `:hover`。

### 实现

- `SKIN_LAYOUT_CSS` 三处规则替换（host 高度、rail/thumb 尺寸与颜色）。
- `installSkinLayout()` 新增 `fitHeight()`（约 15 行）；`apply()` 里 `list.scrollTop = 0` 之后先 `fitHeight()` 再 `syncScrollbar()`；`ResizeObserver` 同时观察 `host` 与 `scrollbox`；新增 `window.addEventListener('resize', onResize)` 并在 cleanup 里移除；`syncHost()` 切换 tab 后在下一帧重新 `fitHeight()/syncScrollbar()/repaintRails()`。
- `CLIENT_BUILD` 0.0.67 → 0.0.68。

### 验证

- 滚动条专项 `verify-scrollbar.mjs` **11 项全绿**：列表 `client 594 / scroll 1787`、轨道 `display:block / 8px / 590`、滑块 `8px / 197px / rgb(84,85,87)`、滚动 240px 后 `translateY(80px)`；把 `.dmk-settings` 塞进 `height:auto` 的包装层模拟真机后，列表仍是 `588 / 1787`、滑块 193px。
- 十个套件 **375 项全绿**（regress 99 / merge 23 / gating 18 / busy 9 / verify-skins 105 / verify-open-skins 17 / verify-skin-loader 30 / verify-package 14 / verify-full-access 29 / fuse 31）。
- 皮肤页专项 `verify-skin-layout.mjs` **21 项全绿**（7 分类计数、17 行 / 首页 15、随机行可见性、分页 2 页、`--step` 重算、切换 tab 恢复整页滚动）。

## 0.0.67 — 皮肤页改版：左分类 + 右单列大皮肤 + 列表内滚动 + 分页 + 随机皮肤

用户确认设计稿后要求实装（原话）：`感觉差不多了,  你把这个按照最新渲染  把设置页实装到我的DSH 并且实现对应的功能 然后我重启 看看有没有bug  你注意别把dsh弄崩溃`

### 新增

- 「皮肤」tab 左侧新增 7 个分类：全部 / 基础 / 星球 / 光效 / 像素 / 玻璃 / 导入。分类只做显示筛选（`dmk-skin-hide`），不销毁行，点行仍走插件原本的换肤逻辑；「导入」按 `data-skin` 前缀 `user-` 识别用户皮肤，配合 `MutationObserver` 自动跟随用户皮肤的增删，空分类显示「还没有导入的皮肤 / 去导入」。
- 「随机皮肤」行：与皮肤行同款外观（46px 虚线问号缩略图 + 30px 虚线滑轨 + 圆形问号钮），只出现在「全部」第 1 页；点击后从当前分类里随机挑一款，按 pool 索引算出所在页、先翻页再 `pick.click()`，并闪一下。

### 实现

- 新增 `SKIN_LAYOUT_CSS`（约 60 条规则）并接入样式注入链（`${SETTINGS_CSS}` 之后、`${FUSE_CSS}` 之前）：`.dmk-skin-layout`（132px 分类列 + 1fr）、`.dmk-skin-scrollbox` / `.dmk-scrollrail` / `.dmk-scrollthumb`、纵向皮肤行（46px 缩略图 + 100% 宽 stage）、`.dmk-skin-hide` / `.dmk-skin-flash` / `.dmk-pager`。
- 新增 `installSkinLayout(root)`（在 `makeSettingsSection` 之前）：把 `.dmk-skin-list` 搬进新的 grid 容器；`apply(cat, page)` 负责分页 + 计数 + 分页器显隐；`repaintRails()` 对每个可见行按 `track.getBoundingClientRect().width` 重算 `--step`（补 `paintTickStep` 在隐藏行宽度为 0 时提前 return 的坑）；`syncScrollbar()` 维护自绘滚动条（滚动监听 + `ResizeObserver` + 滑块拖拽 + 点轨道跳转）；`syncHost()` 只在「皮肤」tab 给宿主加 `dmk-skin-scroll-host`，切到别的 tab 立刻去掉，避免影响「导入皮肤」「其他设置」「关于作者」。
- effect 里 `sync()` 之后调用 `installSkinLayout(root)`，cleanup 时释放（断开 observer / 移除监听 / 去掉 host class）。
- `CLIENT_BUILD` 0.0.66 → 0.0.67。

### 验证

- `verify-skin-layout.mjs` 21 项全绿：分类计数 17/2/3/5/4/3/0、默认「全部」、首页 15 行、随机行只在全部第 1 页、分页「共 2 页 · 17 款」、第 2 页 salt/photon、基础 2 款无分页、列表 `overflow:auto`（570/1787）且整页 `overflow:hidden`、stage/track 385px、`--step 51.52px`、随机换肤 bubbles→aurora、点行换肤 planet、零报错。
- 几何审计：panel 800×800、cats 132×603、list 418×570、random 408×102、row 高 102、stage 385×30、`clipped: []`、无横向溢出；切「导入皮肤」tab host class 正确移除。
- 全套 10 个套件 375 项断言全绿（regress 99 / merge 23 / gating 18 / busy 9 / verify-skins 105 / verify-open-skins 17 / verify-skin-loader 30 / verify-package 14 / verify-full-access 29 / fuse 31）。

## 0.0.66 — 回滚「推理等级快开」功能（含设置里的开关）

用户反馈（原话）：`仍然失败, 回滚吧 我不要这个功能了. 你回滚 迭代到没有提这个需求之前 然后设置中的这个入口也回滚 不要了`

### 回滚

- **整份回退**：`client.js` 取回 `v0.0.61` 里的那份（510,512 字节 / 7,668 行 / 纯 LF），逐字节与 V0.0.61 一致；唯一改动是 `CLIENT_BUILD = '0.0.61'` → `'0.0.66'`（否则版本号倒流，profile 与日志会分不清这一版是新的还是老的）。
- **删除全部快开代码**：`QUICK_*` 常量与状态机、`labelNode` / `syncQuickMark` / `refreshQuickMarks` / `dialogCount` / `settingsDialog*` / `quickSectionCell` / `settingsTriggerCandidates` / `pressSettingsShortcut` / `settingsShortcutSteps` / `dismissPicker` / `pickerMounted` / `closeQuickWrong` / `dismissQuickDialog` / `stopQuickRun` / `pressQuickStep` / `tickQuickRun` / `openQuickSettings`，以及 `trapEffortCell` 末尾那句 `if (quickOpen()) openQuickSettings()`。
- **删除设置入口**：设置页「其他设置」里的 `div.dmk-opt[data-opt=quick]` 整行（含「隐藏功能」标签与改写过的描述）、`sync()` 里的 `quickOpt` 同步块；`p.dmk-settings__note` 回到 0.0.61 的单句文案。
- **删除记忆与样式**：`SKIN_STORAGE.quick`、`readSkinState` / `persistSkinState` / `getSkinState` / `updateSkinState` 与 `quickOpen()` 里的 `quick` 字段；`LOCK_CSS` 里两条 `[data-dmk-quick*]` 的 cursor 规则。
- **测试面清理**：`window.__dmkDeck` 去掉 `quick` / `quickProbe` / `quickTrace` / `openSettings`。

### 验证

- 新脚本 `verify-rollback.mjs`（15 项，`v066-verify\probe-rollback.json`）：其他设置只剩 `["merge","full-access"]`、没有 `data-opt=quick`、note 回到 0.0.61 文案；推理等级行 `data-dmk-effort="locked"`、无 `data-dmk-quick`、行与四个字 `cursor` 均为 `default`；点这四个字 **不弹任何 `role="dialog"`**、不写 `quick-open` 键；关于作者 `0.0.66 · 内置皮肤 17 款`；页面零报错。
- 10 个套件 **375 项断言全绿**（regress 99 / merge 23 / gating 18 / busy 9 / verify-skins 105 / verify-open-skins 17 / verify-skin-loader 30 / verify-package 14 / verify-full-access 29 / fuse 31）。
- 证据图：`v066-verify\other-dark-rollback.png`、`other-light-rollback.png`（其他设置页只剩两行）。

## 0.0.65 — 修「推理等级」快开在真机上没反应（先关面板，再按快捷键）

用户反馈（原话）：`现在点 推理等级 无反应` —— 附图为模型面板展开、点完四个字什么都没发生。

### 修复

- **先关面板再按快捷键**：`openQuickSettings()` 现在第一步是 `dismissPicker()`（对 `[data-menu-material]` 派发 Escape），因为宿主的 `settings.open` 命令带 modal 守卫 —— 模型选择器开着时它返回 `{status: "blocked", reason: "modal"}`，0.0.64 把和弦放在候选之后，等于永远轮不到。
- **等面板卸载再按**：新增 `quickPrimed` / `quickPickerWaits` / `pickerMounted()`。React 在下一帧才移除节点，同一帧派发的和弦仍会被守卫吃掉；所以首个和弦延后到 `[data-menu-material]` 消失后再发（最多等 `QUICK_PICKER_WAITS` = 12 tick ≈ 480ms）。
- **和弦优先、候选兜底**：步骤表改成 `settingsShortcutSteps().concat(settingsTriggerCandidates())`，顺序是 `Ctrl+,` → `Ctrl+Alt+,` → `Meta+Alt+,` → `Meta+,` → 候选按钮。
- **侧栏格匹配放宽**：新增 `quickCellText(cell)`（`textContent` 压缩空白），先精确等于「滑块设置」，再退化成 `includes`，避免角标 / 图标字符导致读不到。
- **不再把已经打开的设置页关掉**：`tickQuickRun()` 里如果 `settingsDialogStrict()` 已存在，就只等格、不再走「超时 → Escape 关闭」那条分支；等满 `QUICK_POLL_TRIES` 仍读不到格则记一笔并停手，面板留着。
- **未命中留痕**：`quickNote()` 收集每步用时与结果，穷尽后 `console.info('[dsh-model-deck] 快开未命中：' + trace.join(' | '))`，测试面新增 `__dmkDeck.quickTrace()`。
- **候选来源扩宽**：除 `button[aria-haspopup="dialog"]` 外还收 `[class*="triggerRow"] button` 与 `[class*="TriggerRow"] button`；候选预算从 30 tick 收紧到 `QUICK_CANDIDATE_TICKS`（12 tick ≈ 480ms），避免最坏情况静默 7 秒。

### 实现

断言式补丁三步（`patch-v065.py` → `patch-v065b.py` → `patch-v065c.py`），每处替换都校验唯一命中数，写盘前查 `\r`；`node --check` 通过。`CLIENT_BUILD` → `0.0.65`。

### 验证

- `verify-quick-shortcut.mjs` 四场景：和弦正路 45–90ms 落到「滑块设置」；和弦全被拒时退候选 2.1s 成功；侧栏格带角标 44ms 命中；设置已开但无格时面板保留（`settings open, cell missing after ~1.2s`）。
- `test-quick-open.mjs`：手形仍只认四个字（cell `default` / label `pointer` / value `default`），点字才触发。
- `verify-quick-recovery.mjs`：诱饵排在前面仍能自愈（`hits ["decoy","decoy","settings"]`，无误开残留）。
- `verify-trigger-pick.mjs`：六个 dialog 诱饵 + 外语 label 两场景仍只点真触发器。
- 十个套件 **375 项断言全绿**（regress 99 / merge 23 / gating 18 / busy 9 / verify-skins 105 / verify-open-skins 17 / verify-skin-loader 30 / verify-package 14 / verify-full-access 29 / fuse 31）。

## 0.0.64 — 修「推理等级」快开仍开错弹窗（候选逐个试 + 结果验证）

用户反馈（原话）：`点这四个字在 弹出来是上下文窗口` —— 附图为模型面板展开后浮出的「上下文已用 21% ~223K / 1M」面板（系统提示词 2.7K / 工具定义 22.7K / 对话消息 797K）。

### 修复

- **认错对象换锚点**：原来点完按钮靠 `[role="dialog"][aria-modal="true"]` 里找文字为「滑块设置」的按钮来判断成功；上下文面板是 `role="dialog"` 但**没有** `aria-modal`，费用胶囊同理。现在成功判据改为宿主打在设置面板上的 `[data-shortcut-modal="settings"]`（全 asar 仅 7 处，设置面板独有，且有 `role="dialog"` + `aria-modal` 兜底）。
- **按错一个不再整轮失败**：`settingsTriggerCandidates()` 从「返回一个按钮」改成「返回排好序的候选数组」，`openQuickSettings()` 按步推进；`tickQuickRun()` 每 40ms 检查一次 —— 出现目标侧栏格就停下并点它，出现「新 dialog 但没有设置锚点」就在 `QUICK_EARLY_TICKS`（8 tick ≈ 320ms）后判定为按错。
- **误开的非 modal 面板要原样收回**：`closeQuickWrong()` 先对记下的 `quickPressed` 按钮再按一次（这些都是 toggle），失败才退回 `dismissQuickDialog()` 的 Escape。0.0.63 只有 Escape，对 ContextMeter / 费用胶囊无效，面板会残留在屏幕上。
- **按钮试完退化成快捷键**：新增 `pressSettingsShortcut()` / `settingsShortcutSteps()`，依次派发 `Ctrl+,` → `Ctrl+Alt+,` → `Meta+Alt+,` → `Meta+,`（桌面端绑 `Ctrl+,`、Web 端绑 `Mod+Alt+Comma`）；`aria-haspopup="dialog"` 的候选按钮全部先试，和弦作为兜底，每步独立 `ticks` 预算（和弦 8 tick，按钮 30 tick）。
- **打分表修正**：`_triggerRow` 结构分 4 + `_trigger` 类名分 2 + 8 种语言「设置」标签分 3；新增排除 `aria-label` 命中 `/上下文|Context|已用|用量|费用|输出速度|速度|Token|缓存/` 的按钮（`ContextMeter`、`StatsPills`、`TurnUsagePanel` 都会被跳过）。

### 实现

- 整段重写 `client.js` 里从 `Quick open: 「推理等级」row -> 滑块设置` 到 `effort rail` 之间的区块（`patch-quick-v064.py`、`patch-shortcut-steps.py`、`patch-early-toggle.py`、`patch-step-budget.py` 四个断言式补丁，全部 `node --check` 通过）。
- 新增 `dialogCount()` / `settingsDialogStrict()` / `closeQuickWrong()`；`quickPressed` / `quickBaseline` / `quickLimit` 三个运行状态；测试面加 `quickProbe()`。
- 教训记一笔：正则替换整块函数时曾把 `const label = …` 行连带删掉，`node --check` 仍然 exit 0（那是运行时 `ReferenceError`）。语法检查 ≠ 运行检查，改完必须把函数体回读一遍。
- `CLIENT_BUILD` → `0.0.64`。

### 验证

- 新增 `verify-quick-recovery.mjs`：把「高分诱饵（`_triggerRow` + `_trigger` + `aria-label=设置`）点击后弹出 `role="dialog" aria-label="上下文已用 21%"`」摆在真触发器前面，验证 `hits: ["decoy","decoy","settings"]`（按了一次、按错后原样收回、换真身）、`meterLeftBehind: false`、`decoyExpanded: "false"`、`landedOnSection: true`、`landedMs: 473`；`chordFallback` 四个和弦全部发出；`alreadyOpen` 只跳转不按按钮。
- 复刻台全套 10 个套件 **375 项断言全绿**（regress 99 / merge 23 / gating 18 / busy 9 / verify-skins 105 / verify-open-skins 17 / verify-skin-loader 30 / verify-package 14 / verify-full-access 29 / fuse 31）。
- 新增 `verify-trigger-pick.mjs`（沿用并跑通）与 `probe-quick-recovery.json` / `probe-trigger-pick.json` / `probe-quick-open-fix.json` / `other-dark-quick-on.png` / `other-tab-clip.png`，汇总在 `v064-verify\regression-v064.json`。

## 0.0.63 — 修「推理等级」快开的两处手感（手形范围 / 误开费用明细）+ 触发器挑选加固

用户反馈（原话）：`1-推理等级这一行, 我要的是 移动到字上才能点击 移动到其他部位 鼠标不要变成小手`；`2-点击推理等级这4个字 弹出来的居然是 本回合费用明细, 你弄错了 我要的是弹出来的是 我这个插件的设置界面(dsh设置 里面的滑块设置 页面)`。

### 修复

- **手形范围**：0.0.62 的 `LOCK_CSS` 写的是 `[data-dmk-effort="locked"][data-dmk-quick="on"], … * { cursor: pointer }`，整行与全部子节点都是手形。现在标记拆成两层：行上仍留 `data-dmk-quick="on"`（状态），新增 `data-dmk-quick-label="on"` 只挂在「推理等级」那个 caption span 上；CSS 改成 `… * { cursor: default }` + `[data-dmk-quick-label="on"] { cursor: pointer }`。
- **点击范围**：`trapEffortCell` 的 handler 原来只要行被 locked 且开关开启就调 `openQuickSettings()`；现在先取 caption（`labelNode()` = `cell.querySelector('[class*="cellLabel"]')`），只有 `label.contains(event.target)`（点在四个字上）才触发，点行体 / 档位值 / 滑轨一律什么都不做。
- **误开「本回合费用明细」**：`settingsTriggerButton()` 原来取「第一个 `button[aria-haspopup="dialog"]` 且带 `aria-expanded`」，而 `dsh-cost-meter` 的胶囊（`className` 含 `cm-dp`，同样带 `aria-haspopup="dialog"` + `aria-expanded`）在侧栏里排得更前，结果被当成设置触发器点开。现在改成三层打分挑选：**结构分** —— 触发器在宿主的 `_triggerRow` 座位里（`closest('[class*="_triggerRow"]')`，+4，与连接状态点同一行，别的弹窗按钮不在那儿）；类名 `_trigger` +2；`aria-label` 属于 `['设置','Settings']` +1。同时 `continue` 掉 `data-cm-display` 与 `cm-dp` 两种费用按钮；找不到就返回 null（宁可不开，也不开错）。加结构分是因为宿主自带 8 种语言，`aria-label` 可能是 `設定` / `Configuración` / `Einstellungen` 等，只靠标签打分在多语言下会打平，结构分不受语言影响。
- **误开之后的收尾**：40ms × 30 次轮询没等到「滑块设置」侧栏格时，新增 `dismissQuickDialog()`，对最上层 `[role="dialog"][aria-modal="true"]` 派发 Escape，把误开的弹窗关掉而不是留在屏幕上。
- **文案同步**：开关描述从「…行上会变成手形…那一行恢复成不可点的标签」改成「…四个字上会变成手形…那四个字恢复成不可点的标签」，与新交互一致。

### 实现

- `client.js` 8 处断言替换（`patch-quick-fix.py`）：新增 `QUICK_TEXT_ATTR = 'data-dmk-quick-label'` 与 `QUICK_TRIGGER_LABELS = ['设置','Settings']`；新增 `labelNode(cell)`；重写 `syncQuickMark()`（行 + caption 两层标记）；改 `trapEffortCell` 的点击判定；重写 `settingsTriggerButton()`；新增 `dismissQuickDialog()`；重写 `LOCK_CSS` 的两条 cursor 规则；`CLIENT_BUILD` → `0.0.63`。
- 一条独立的文案补丁脚本（`patch-desc.py`）改开关描述，仍是「唯一锚点 + 命中数断言 + 保 LF」。
- 触发挑选的加固单独走 `patch-trigger-row.py`（加 `_triggerRow` 结构分 4 分）。**踩坑记录**：那一次替换误删了 `const label = …` 一行，`node --check` 仍然通过（运行时才会 ReferenceError），是用 `patch-label-back.py` 补回来的 —— 语法检查不等于运行检查，凡改正则块都要回读全文核对。

### 验证

- V0.0.63 复刻台（`v063-replica` + `v063-settings`）回归出图：`v063-verify\other-dark-quick-on.png` / `other-dark-quick-off.png` / `probe-quick-open-fix.json`。
- 关键读数：`cursors = { cell: 'default', label: 'pointer', value: 'default', labelBox: 52×20 / cellW 280 }`；点值 `{ triggerClicks: 0, cellClicks: 0, decoyClicks: 0 }`；点四个字 `{ triggerClicks: 1, cellClicks: 1, decoyClicks: 0, landedOnSection: true }`（诱饵就是仿 `cm-dp` 与 `data-cm-display` 的两颗费用按钮，都没被点）；关开关后 `labelCursor: 'default'`、点四个字 `{ triggerClicks: 0, cellClicks: 0 }`；总开关关掉 `{ rowOff: true, checkDisabled: true, state: '已关闭' }`；`consoleErrors: []`。
- 专门的触发器挑选回归 `verify-trigger-pick.mjs`（`v063-verify\probe-trigger-pick.json`）：同时摆 6 个 `aria-haspopup="dialog"` 候选 —— 仿 `dsh-cost-meter` 的 `cm-dp cm-dp-header` 胶囊、`cm-btn cm-stat-entry`（带 `data-cm-display`）、仿 chat 包 `TurnUsagePanel` 的 `BI5uFG_trigger`（无 aria-label）、仿 `StatsPills` 的 `.pill`、仿 `ContextMeter` 的 `Zz9_trigger`，以及真触发器 `AnXs9G_triggerRow > AnXs9G_trigger`。三种场景都只点到真触发器与目标侧栏格（`hits: ['__settingsTrigger','section']`，`decoyExpanded` 四个 `false`、`consoleErrors: []`）：① 中文 `aria-label=设置`；② 德文 `Einstellungen`（结构分单独胜出）；③ 无 `_triggerRow` 的退化场景（只剩 `_trigger` +2 与标签 +1，仍胜其它诱饵）。
- 全套 10 个套件 / **375 项断言全绿**（regress 99 / merge 23 / gating 18 / busy 9 / verify-skins 105 / verify-open-skins 17 / verify-skin-loader 30 / verify-package 14 / verify-full-access 29 / fuse 31；`v063-verify\regression-v063.json`）。
## 0.0.62 — 推理等级行「快开滑块设置」隐藏功能（含开关）

需求（原话）：`把鼠标移动到推理等级的时候 能快速打开滑块皮肤设置页面(打开dsh设置并且马上跳转到 滑块皮肤)`；`鼠标移动到 推理等级 上时候 鼠标指针变成手的形状`；`然后在我的 滑块设置 其他设置中 给这个功能加一个开关 如图 放到合并模型 这个开关下面 ( 默认开启 同 合并模型这个开关的逻辑一样 可以记忆 但是优先级没有 总开关大)`。

### 新增

- **推理等级行 → 滑块设置**：滑轨接管后「推理等级」行本来是惰性标签（点它什么都不发生）。现在这一行鼠标移上去是手形（`cursor: pointer`，只换指针、不改颜色、不加动效），点一下直接打开 DSH 设置并跳到「滑块设置」。
- **「其他设置」→「推理等级行快开本页」**：排在「合并模型」下面，标签「隐藏功能」，勾选框 + 「已开启 / 已关闭」，整个卡片行都能点。默认开启、独立记忆 `dsh-model-deck:quick-open`；与「合并模型」同款口径——受顶部总开关支配（总开关关掉时整行变灰、勾选框禁用、点了也不改写记忆），首次运行就把默认值落盘。
- 面板底部注记改口径：「上面两项的记忆各自单独保存，但都受顶部总开关控制…」。

### 实现

- 新开关进 `skinState`：`readSkinState()` / `persistSkinState()` / `getSkinState()` 各加一条 `quick`；判定函数 `quickOpen()` = `skinState.enabled && skinState.quick`，与 `mergeModels()` 完全同构。
- 手形标记：`lockEffortCell()` 锁行时按 `quickOpen()` 挂 `data-dmk-quick="on"`，解锁或开关关掉时摘掉；`LOCK_CSS` 只加两条规则（`[data-dmk-effort="locked"][data-dmk-quick="on"]` 及其子元素的 `cursor: pointer`），不引入任何新特效。
- 点击入口：`trapEffortCell()` 的处理器在 `preventDefault()/stopPropagation()` 之后调用 `openQuickSettings()`。
- **打开设置的路径**：DSH 没给插件「以编程方式打开设置并选中某节」的服务——`createSettingsShellStore()` 的 `open` / `select` / `openSection` 只在宿主内部，`settings.launcher` 槽是 single 且带默认按钮（注册它会顶掉原按钮）。所以走宿主自己的 DOM：先点带 `aria-haspopup="dialog"` + `aria-expanded` 的按钮（设置触发器；类名带构建哈希，不能用），40ms 轮询等侧栏出现，再点文字正好是「滑块设置」的那一格。全程 `try/catch` 静默：DSH 哪天换了外壳，这条捷径最多失效，绝不抛错打断面板。
- 面板同步：`sync()` 里补「快开」行的 `aria-checked` / `.is-off` / 状态文字；`updateSkinState()` 在 `quick` 或总开关变化时 `refreshQuickMarks()` 立刻改手形标记，不触发重排。
- 测试面：`window.__dmkDeck.quick()` 返回 `{ open, marked }`，`window.__dmkDeck.openSettings()` 直接调用入口；`start()` 返回的 cleanup 里清轮询定时器。

### 验证

- 复刻台 `v062-settings\`（V0.0.62 版，引 `..\v062-replica\client.js`）：出图 `v062-verify\other-dark-quick-on.png` / `other-light-quick-on.png` / `other-dark-quick-off.png`，新行确实在「合并模型」下面、默认「已开启」。
- `probe-quick-open.json`：行 `data-dmk-quick="on"` / `cursor: pointer` / 值文本同为 `pointer` / 行内箭头仍 `display:none`；把设置面板从 DOM 摘走、换成假的设置触发按钮后点该行 → 触发按钮被点 1 次、侧栏格被点 1 次、面板回到页面（与真机流程一致）；关掉开关 → 记忆写 `0`、标记摘掉、指针回 `default`、再点不触发；总开关关掉 → 行变灰 + 勾选框 `disabled`，开回来恢复。
- `node --check` 通过；`client.js` 518,393 字节 / 全 LF / 无 BOM / 7,852 行；复刻台 `errors: []`。

## 0.0.61 — 内置皮肤 14 → 17 款（批次五 3 款）

需求：`out_slider_batch4_20261125` 里「90 种模型选择器滑块皮肤（第四批 + 第五批）」的 116-蛋白石 / 120-盐湖结晶 / 159-光子环，渲染、优化后放进自带皮肤库。

### 新增

- **蛋白石**：黑欧泊乳灰底（potch）+ 二十余片变彩碎块，未填充侧只留 24% 幽灵彩片；填充侧是打磨过的亮奶白欧泊；8s 只换色相（0 → +26° → −12°）不换位置，对应欧泊「同一块料在不同角度换色」的游彩。
- **盐湖结晶**：背光干盐壳底 + 龟裂网（三层描边）+ 细盐粒，填充侧是浅青卤水与地平线反光；5 档。
- **光子环**：近黑底 + 16 颗极淡星点 + 2 颗稍亮，填充侧是暖青铜实心导管（顶缘白灼、底缘焦褐），圆钮是白灼环心，亮弧沿线跑；6 档。

### 实现

- 提取：源页 90 款是 `{ n, slug, name, … css }` 对象字面量经 `SKINS.push(...)` 汇总（不是逐条 `window.SKINS.push`），用 vm sandbox 执行 `window.TEX=` / `SKINS.push` 的脚本块后取 `sandbox.SKINS`。
- 转换：`[data-skin="NN"]` → `.dmk-effort[data-dmk-skin="{key}"]`；`.track/.band/.fill/.ticks/.fx/.knob/.core` → `.dmk-effort__track/__rail/__fill/__ticks/__fx/__knob/__core`；`var(--ratio)` → `var(--dmk-ratio)`；每款补 `--knob: 30px`、`rail { inset: 0; overflow: hidden }`、fill 的 15/30 版 `clip-path`。
- 样式作为 `SKIN_PACK2_CSS`（44,117 字节）注入，排在 `EFFORT_CSS` 之后、`SKIN_PACK_CSS` 之后，与既有十四款同级覆盖。
- `SKIN_ORDER` 扩到 17、`SKIN_NAMES` / `SKIN_DESCRIPTIONS` 补三条、`SETTINGS_CSS` 补三款 46px 缩略图；新增 `skins/014-opal`、`015-salt-flat`、`016-photon-ring` 说明包与 `skins/README.md` 清单。

### 验证

- regress 99/99、merge 23/23、gating 18/18、fuse 31/31、busy 9/9、open-skins 17/17、skin-loader 30/30、package 14/14、fourteen-skins 105/105。
- 复刻台量到十七行圆钮 `[24,30,24,30×14]`、`--step` 全为 `33.43px`；三款新皮肤与素材页逐款比对（`v061-verify\demo\`）。
## 0.0.60 — 修批次四八款皮肤的刻度：`--step` 从未定义

真机反馈：「彩绘玻璃 这个皮肤中间有一条竖线  优化掉」。

### 根因

批次四的八款皮肤（镭射碎钻 / 极光丝绸 / 棱镜 / 极光星云 / 像素彩虹糖 / 像素云朵 / 彩虹泡泡 / 彩绘玻璃）的刻度是用 `background-size: var(--step) …` 平铺出来的，但移植时只搬了使用处、漏了 demo 里 `.rail` 上的 `--step: calc((100% - var(--knob)) / (var(--count) - 1))`。变量未定义 → 该 `background-size` 声明被丢弃 → 浏览器把「一枚刻度」的图铺满整层，彩绘玻璃那枚 2px 琥珀色刻度就被拉伸成一条贯穿上下的中线。

### 修复

- `client.js` 新增 `paintTickStep(rail, count)`：按 `.dmk-effort__track` 的实测宽度与 `.dmk-effort__knob` 的实测宽度算出 `(宽 - 钮) / (档位数 - 1)`，写入 `--step`；`paintEffort()` 在写 `--count` 之后调用它。
- `.dmk-effort__track` 补 `--step: 33px` 兜底（正常情况下会被实测值覆盖），避免任何一次测量失败又退回「整条中线」。

### 验证

- 复刻台专项 `verify-tick.mjs`：八款皮肤的 `--step` 均为 33.43px、`background-size` 为 `33.43px …`，与 `(264 - 30) / 7` 一致；彩绘玻璃行截图确认竖线消失、七枚刻度落在档位中心。
- ego 九套全绿：regress 97/97、merge 23/23、gating 18/18、fuse 31/31、busy 9/9、open-skins 17/17、skin-loader 30/30、package 14/14、fourteen-skins 87/87。
## 0.0.59 — 全项目审查：修 12 处逻辑 / 安全 / 健壮性问题

用户要求：「看一下整个项目 找一下有没有明显错误 低级bug 或者什么逻辑错误 修复一下 别把dsh弄崩溃」。这一版不加功能、不改界面，只修审查中确认的问题。

### 宿主半区 index.js

- **zip 炸弹**：`inflateRawSync` 原来没有输出上限，2MB 的包可解出几 GB 内存 → 加 `maxOutputLength: MAX_FILE_BYTES + 1`，超限直接报错。
- **导入后删不掉**：文件夹名合法但与 `skin.json` 里的 `id` 不一致时，写入磁盘用文件夹名、列表/删除用 `manifest.id`，两边对不上 → 一律按 `manifest.id` 落盘；删除时优先用磁盘真实目录名（`folder` 优先于 `id`）。
- **请求体为 null 时抛原始 TypeError**：`importSkin` / `deleteSkin` 先规整成对象再取字段，错误信息变成可读的中文提示。
- **超大文件先读进内存**：新增 `readTextCapped()`，`listSkins()` 读 `skin.json` 与 CSS 前先 `stat`；用户皮肤最多 64 款，超出的只记进 `errors`、不中断列表。
- **CSS 校验可绕过**：CSS 转义 `\75 rl(...)` 能绕过 `url()` 检查 → 拒绝反斜杠转义；另外禁止改写全局选择器 `html` / `body` / `:root` / `*`（用户皮肤只能作用于自己的 `data-dmk-skin="user-…"` 命名空间）。注释仍然是先剥离再检查。
- **`requestBody: 'buffered'` 全覆盖**：五条路由逐条确认，0.0.58 的 HTTP 400 就是漏了这一条。

### 客户端 client.js

- **关总开关后用户皮肤 CSS 还在页面上**：`injectUserSkinCss()` 现在在插件关闭时清空 `<style data-dmk-user-skins>`，`updateSkinState()` 切换时立刻重注入。
- **导入 / 删除可能永久锁死**：`handleUserSkinImport` 原来若中途抛错，`importInFlight` 永远是 true，之后所有导入与删除都被静默吞掉 → 整段包 `try/finally`，并给导入 / 删除都加防重入。
- **刷新竞态**：连续刷新时后到的旧响应会覆盖新结果 → 加 `userSkinLoadSeq` 序号，过期响应直接丢弃。
- **监听器泄漏**：用户皮肤行每次重建只加不减（`detachers` 只增不减）→ 改成条目自带 `detach`、内置行只 detach 一次、`clearUserEntries()` 统一回收。
- **设置页预览行档位**：首次进入时所有行都停在中间档，与设计不符 → 活跃行落 High、其余落 Medium（由档位表长度推导，不写死 5）。
- **超时定时器不清理**：`settings.describe()` 的 8 秒兜底永不 `clearTimeout` → 新增 `withTimeout()`。
- **外部开启完全权限后被静默降级**：完全权限是别处开的、插件没有「原值」记录时，点一下会把 DSH 降成 `workspace-write` → 现在只提示「完全权限已在别处开启；取消后需手动恢复」，不改设置。
- **导入非皮肤文件**：选择文件夹时夹带的 `README.md` 之类不再导致整批失败，按 `.css` / `.json` 过滤并提示「已跳过 N 个非皮肤文件」。

### 文档

- `skins/README.md` 澄清这是内置皮肤目录；用户皮肤在 `<DSH_HOME 或 ~/.dsh>/dsh-model-deck/skins/`，升级与卸载都保留。
- 主 README 的 `index.js` / `skins/` / 「皮肤目录约定」/ 「已知边界」四处旧口径（还写着 `skins/000-import`）同步更新。

### 验证

- 宿主半区运行时单测 19/19（临时 `DSH_HOME` + 手写 zip：path 穿越、绝对路径、非白名单扩展名、注释里的 `@import` 放行、`body`/`:root`/反斜杠拒绝、zip 炸弹、多皮肤包、真实 zip 解码）。
- ego 全套：regress 97/97、merge 23/23、gating 18/18、fuse 31/31、busy 9/9、open-skins 17/17、verify-skin-loader 30/30、verify-package 14/14、verify-skins 87/87。
## 0.0.58 — 修「读取用户皮肤失败：HTTP 400」

真机反馈：导入页顶部红字「读取用户皮肤失败：HTTP 400」，列表一直空；0.0.57 的「刷新」按钮也点不出数据。

### 根因

`SKINS_LIST_PATH`（`GET /api/model-deck.skins`）注册时漏了 `requestBody: 'buffered'`。DSH 的 shared fetch handler 对「精确路由 + 匹配方法」返回 `route.requestBody`；为 `undefined` 时走流式分支，用 `new Request(url, { method: 'GET', body: … })` 构造请求，而 GET 不允许带 body，整条请求在桥接层就报错，浏览器侧表现为 HTTP 400。

### 修复

- 给该 GET 路由补 `requestBody: 'buffered'`（5 条路由现在全部显式声明）。
- 版本号 0.0.58；无客户端行为改动。

### 验证

- 新增静态断言：`index.js` 里 5 个 `fetch.register` 全部含 `requestBody`。
- regress 97/97、merge 23/23、gating 18/18、fuse 31/31、busy 9/9、open-skins 17/17、verify-skin-loader 30/30、verify-package 14/14、fourteen-skins 87/87。
## 0.0.57 — 导入后立刻显示 + 「刷新」按钮

真机反馈：导入皮肤后当前页面不显示（状态行说已导入，但列表为空），需要加一个刷新按钮。

### 修复

- 导入成功先把返回的皮肤**本地合并**进列表，不再依赖随后那次 GET 是否成功；列表接口慢或失败时也能立刻看到、立刻选用。
- 用户皮肤列表读取失败时，在列表上方显示红色原因，不再静默留白。

### 新增

- 导入页路径行新增「刷新」按钮：重新读取 `~/.dsh/dsh-model-deck/skins/`，完成后提示「已刷新：共 N 款用户皮肤」。

### 验证

- verify-skin-loader 30/30（新增刷新与「列表接口失败仍立即显示」回归）、verify-package 14/14、regress 97/97、merge 23/23、gating 18/18、fuse 31/31、busy 9/9、open-skins 17/17、fourteen-skins 87/87。
## 0.0.56 — 导入页用户皮肤改为与皮肤主页一致的行式布局

用户反馈：导入页里的用户皮肤列表也要像「皮肤」主页那样显示——缩略图、名称、说明、真滑轨，点选就能启用。

### 改动

- 导入页 `.dmk-user-skins` 从表格改为与皮肤主页相同的 `.dmk-skin-row` 行：左侧 46px 缩略图 + 名称（启用时显示「使用中」标签）+ 说明，右侧 280px 真滑轨（可点选/拖动，按当前档位预览）。
- 删除按钮移到行尾，保持独立可点。
- 导入页切回时重新绘制滑轨（隐藏面板期间量到的宽度为 0）。

### 验证

- verify-skin-loader 26/26、verify-package 14/14、regress 97/97、merge 23/23、gating 18/18、fuse 31/31、busy 9/9、open-skins 17/17、fourteen-skins 87/87。

## 0.0.55 — 皮肤包导入修复 + 「我的皮肤」表格

真机反馈：导入 `sea-salt.zip` 时提示「skin.css 不允许 @import」，但该文件的 `@import` 只出现在开头注释里；另外导入页需要把用户自己的皮肤列成一张表。

### 修复

- `validateCss()` 先剥掉 `/* … */` 注释再做安全检查：注释里的 `@import` / `expression()` / `javascript:` / `url(http…)` 不再误判；真正的危险写法仍然拒绝。
- 导入页路径行四个按钮不再换行错位（去掉 ghost 按钮的自动外边距）。

### 新增

- 导入页「我的皮肤」表格：列为 皮肤 / 版本 / 作者 / 标识 / 操作；每行一个已导入皮肤，可单独删除；0 个皮肤时显示原空状态卡。

### 验证

- verify-package 14/14、verify-skin-loader 26/26、regress 97/97、merge 23/23、gating 18/18、fuse 31/31、busy 9/9、open-skins 17/17、fourteen-skins 87/87。
## 0.0.54 — 皮肤包（zip）导入 + 父文件夹多皮肤导入

需求（m03653）：导入后皮肤没显示；而且「怎么是上传文件夹，不是皮肤包」。

### 新增

- 导入页新增「导入皮肤包」按钮：选一个 `.zip` / `.dshskin` 文件即可导入；一个包里可放一个或多个皮肤文件夹（每个含 `skin.json` + `skin.css`），支持文件在包根或任意一层文件夹里。
- 宿主半区新增 `POST /api/model-deck.skins.import-package`：自行解析 zip（EOCD → central directory → local header，仅 stored / deflate），限制 2MB、32 个文件、单文件 256KB，条目路径不允许 `..` / 绝对路径 / 非白名单扩展名。

### 修复

- 「导入后皮肤没显示」：`importSkin` 的文件夹名校验改为「优先用请求里的合法 id，否则用 `skin.json` 的 `id`」——此前选中文父文件夹（如 `DSH滑块皮肤`）会因为文件名不合法而整体失败。
- 文件夹导入现在支持选父文件夹：按 `webkitRelativePath` 自动分组，父目录里多个皮肤可一次全部导入，并汇总成功 / 失败。

### 验证

- 新增 `verify-package.mjs` 14/14；`verify-skin-loader` 26/26、regress 97/97、merge 23/23、gating 18/18、fuse 31/31、busy 9/9、verify-open-skins 17/17、verify-skins 87/87。
- 桌面 `DSH滑块皮肤` 下提供 `sea-salt.zip` / `midnight-neon.zip` 两个包，可直接「导入皮肤包」测试。
## 0.0.53 — 皮肤加载器：导入自己的皮肤，升级不覆盖、卸载不丢

需求（m03305）：实现皮肤加载器，并研究「更新后会不会被覆盖 / 卸载插件能不能保留 / 有哪些坑」，同时在桌面 `DSH滑块皮肤` 放两个皮肤供手动导入测试。

### 新增

- 用户皮肤目录 `~/.dsh/dsh-model-deck/skins/<id>/`（可用 `DSH_HOME` 改根），每个皮肤一个 `skin.json` + 一个 CSS 文件；内置的 14 款不占这个目录。
- 导入皮肤页：文件夹选择（`<input type="file" webkitdirectory multiple>`）、已导入列表（名称 / 版本 / 作者 / id / 删除）、状态提示（成功绿色、失败红色）。
- 宿主半区三条路由：`GET /api/model-deck.skins`、`POST /api/model-deck.skins.import`、`POST /api/model-deck.skins.delete`。

### 安全与健壮性

- id 只接受 `^[a-z0-9][a-z0-9-]{0,63}$`；文件只收 `.json` / `.css`；最多 32 个文件、单文件 256KB、合计 1MB、CSS 200KB。
- 拒绝绝对路径、`..` 与路径分隔符穿越；CSS 拒绝 `@import`、`expression(`、`javascript:`、`url(http…)` 与协议相对地址。
- 单个坏皮肤只进 `errors[]`，不影响其它皮肤；加载失败保留上一份、不崩溃。
- 用户目录独立于插件安装包：升级换版不覆盖、卸载不自动删除（Electron/NSIS 默认保留用户数据）。

### 验证

regress 97/97、merge 23/23、gating 18/18、fuse 31/31、busy 9/9、open-skins 17/17、fourteen-skins 87/87、skin-loader 26/26。
## 0.0.52 — 内置皮肤 6 → 14 款（批次四 8 款）

需求（m02939）：把研究页「40 种模型选择器滑块皮肤（第四批）」里的 71-镭射碎钻 / 76-极光丝绸 / 78-棱镜 / 80-极光星云 / 81-像素彩虹糖 / 83-像素云朵 / 87-彩虹泡泡 / 92-彩绘玻璃 优化后放进内置皮肤，「踩过的坑和 bug 注意一下，注意质量」。

### 新增

- 八款皮肤：`shard`（镭射碎钻）、`silk`（极光丝绸）、`prism`（棱镜）、`nebula`（极光星云）、`candy`（像素彩虹糖）、`cloud`（像素云朵）、`bubbles`（彩虹泡泡）、`glass`（彩绘玻璃），跟在原有六款后面，共 14 款。
- 滑轨 DOM 增加 `.__ticks`（刻度/星点层）、`.__fx`（装饰层，overflow hidden）、`.__core`（圆钮内芯）；这三个是空节点，样式全部由每款皮肤自己画。`--count` 变量现在会写到 `.dmk-effort__track` 上，供按档位等分的皮肤使用。
- 每款皮肤都有 46px 缩略图（设置页行首）与独立说明包 `skins/006-holo-shard` … `skins/013-stained-glass`。

### 质量与移植口径

- 全部照搬研究页的 22 个 keyframes，但只保留 `transform` / `background-position` / `opacity` 动效；`prefers-reduced-motion: reduce` 下全部停止。
- 移植时统一 30px 圆钮：把 `.band` 映射到满 30px 的 `.dmk-effort__rail`，填充 clip 从 12/24 改成 15/30，其余几何沿用插件默认。
- 修掉研究页 `.stage` 卡片背景与 `[data-skin].rail{--knob:Npx}` 规则（会把圆钮改回 24px），不引入任何外链图片。

### 验证

regress 97/97（14 行 / 14 轨 / 8 款动效与缩略图）、merge 23/23、gating 18/18、fuse 31/31、busy 9/9、open-skins 17/17、fourteen-skins 87/87。

## 0.0.51 — 完全权限开关：改用设置域共享表单 configForms 读写

真机反馈（m02799）：「我刚刚试了下 启用按钮后 无用」。

### 修复

- 读取改用 `configForms.get('permission').getSnapshot()` —— 与 DSH 原生「权限」行同一份镜像，不再依赖 `remote.settings.describe()` 在插件上下文里是否能通。
- 写入改用 `configForms.get('permission').set('defaultPreset', value)`：由设置域代持正确的 provider 作用域与 revision；只有 configForms 不可用时才回退到 `remote.settings.mutate`。
- 模块 `inject` 补 `configForms`；错误路径保留 8 秒超时与「保存失败，请重试」，不会再无声无息。

### 验证

full-access 29/29（含 6 秒倒计时、重开重新计时、外部改动对账）、regress 95/95、merge 23/23、gating 18/18、fuse 31/31、busy 9/9、open-skins 17/17、six-skins 39/39。
## 0.0.50 — 完全权限开关：6 秒紫色倒计时；外部改动后不再失灵

真机反馈（m02506 后续）：①倒计时改成 6 秒，并且倒计时要是紫色、显眼一点（保持在按钮里）；②开启后如果去 DSH 原生「权限」行把默认值改成「工作区内修改」，这个开关就失效了。

### 修复

- **6 秒紫色倒计时**：确认窗一打开，按钮变成紫色实心 + 呼吸光晕，显示「启用完全权限（6）」并逐秒递减；倒计时结束才回到红色危险样式（仍需勾「我已了解风险，并愿意继续」）。
- **外部改动后不再失灵**：点击时先重新读取真实的 `permission.defaultPreset`（不再信任挂载时的旧快照）——用户把默认权限改成「工作区内修改」后，点这个开关会立刻回到「已关闭」并正常弹出确认窗，而不是停在「已开启」上点一下没反应。切回「其他设置」或窗口重新获得焦点时也会重新对账。
- 新增回归：`verify-full-access.mjs` 29/29（含倒计时 6 秒 / 紫色 `is-cooldown` / 外部改动后再次开启 4 项）。

### 验证

- 全量：regress 95/95、merge 23/23、gating 18/18、fuse 31/31、busy 9/9、open-skins 17/17、six-skins 39/39。

## 0.0.49 — 完全权限开关：不再卡住，确认按钮加 3 秒倒计时

真机反馈（m02506）：「有个bug , 我点红色启用后 它并没有 勾选 反而变得不能选中勾选了 , 第二个 红色按钮没有三秒倒计时 在倒计时中 ()红色按钮不能按下) 还有如果我取消勾选后 想再次勾选 仍然要再走这三秒冷却 强制观看的哦」。

### 修复

- **点确认后不再卡在「保存中…」**：客户端模块 `inject` 补上 `remote`、`remote.settings`（之前只声明 `slots`，`settings.describe()` 的调用会一直挂着不返回，`setFullAccess` 的 `await` 永远等不到结果、`busy` 一直是 true）；`readPermissionView()` 增加 8 秒超时兜底；`setFullAccess()` 的 `finally` 改为先画状态、再后台 `refreshFullAccess()`，不再让第二次 describe 把界面锁住。
- **红色确认按钮 3 秒倒计时**：弹窗一打开就显示「启用完全权限（3）」并禁用，每秒递减到「（2）」「（1）」，归零后且勾了「我已了解风险，并愿意继续」才可点。
- **每次重新勾选都要重新等 3 秒**：取消后重新打开弹窗会重新从 3 开始计时；关闭弹窗会清掉计时器。

### 验证

- `verify-full-access.mjs` 24/24（新增倒计时 3 项、重开重新计时 1 项）。
- 全量：regress 95/95、merge 23/23、gating 18/18、fuse 31/31、busy 9/9、open-skins 17/17、six-skins 39/39。

## 0.0.48 — 危险区域：新会话默认完全权限

真机需求（m02158）：「在当前页面 新增一个功能, 勾选后 dsh创建的新窗口 自动就是完全权限 这个按钮是默认关闭状态 有记忆 重启后也有记忆 除非被总开关关闭后 关闭这个功能 更新后自动关闭这个功能 更新后 要手动再次勾选 (同时给这个功能 弄一个红色框 危险区域的 标识 同时勾选的时候 要弹窗 弹出 此按钮谨慎勾选 有什么后果 精简提示下 有免责说明)」。

### 界面

- 「其他设置」页在合并模型行下面新增红色 **危险区域**：34% 红描边 + 5% 红底的圆角卡片，标题「危险区域」。
- 卡片里一行 **「新会话默认完全权限」**：18×18 勾选框（危险态红色实心）、「危险」红标签、两行说明，右侧状态字（已开启 / 已关闭 / 当前部署不支持 / 不可写 / 保存中… / 保存失败，请重试）。
- 卡片底部注记：「本功能默认关闭，只影响新会话；升级插件后会自动关闭，需要重新手动勾选。」
- 勾选时先弹确认窗：标题「确认启用完全权限？」+ 后果说明 + 红色免责说明（「本开关只是修改 DSH 的默认权限设置（permission.defaultPreset），不会绕过 DSH 的权限系统。是否开启及由此产生的风险与后果由你自行承担；随时回来取消勾选即可恢复原来的默认权限。」）+「我已了解风险，并愿意继续」勾选框；不勾时「启用完全权限」禁用。

### 行为

- 勾上 → 把 DSH 的 `permission.defaultPreset` 写成 `danger-full-access`，**之后新建的会话**默认完全权限；取消勾选 → 写回开启前记录的 `prev`（默认 `workspace-write`）。
- 记忆独立存 `dsh-model-deck:full-access`（`{ on, build, prev }`）。
- **升级插件后自动关闭**：记录的 `build` 与当前 `CLIENT_BUILD` 不一致时，自动写回 `prev` 并清掉记忆，需要重新手动勾选。
- **总开关关掉时自动还原**：与合并模型一样受顶部总开关支配；保险丝自动关闭也会走同一条还原路径。
- 只改权限默认值，不绕过 DSH 的权限系统，也不影响已存在的会话。

### 验证

- 新脚本 `verify-full-access.mjs` 21/21：渲染、弹窗（含取消不写入）、开启写入 `danger-full-access`、关闭写回、同版本重启保持、旧版本记忆自动还原、总开关关闭自动还原、无页面错误。
- regress 95/95、merge 23/23、gating 18/18、fuse 31/31、busy 9/9、open-skins 17/17、six-skins 39/39。
- 截图：`v048-verify/other-tab-danger.png`、`danger-modal.png`。
## 0.0.47 — 全息镭射 / 极光：未填充段连轨道底色也不铺了

真机反馈（m02036）：「你看图，在滑块右侧 仍然能见到残留的颜色」。上一版只把彩虹膜 / 光幕收进填充段，但两款皮肤的 track 还各自刷了底色（#5a6270 石墨银 / #050914→#0a1428 深空夜空），圆钮右侧仍是一条有色槽。

### 改法

- 两条 track 规则退回基础中性凹槽（color-mix(currentColor 6%) + 1px 细边），不再有底色、外发光与彩色描边。
- 石墨银 / 夜空渐变搬进 .dmk-effort__rail::before，用与 .dmk-effort__fill 完全相同的 clip-path: inset(0 calc(100% - (12px + (100% - 24px) * var(--dmk-ratio))) 0 0 round 999px)，只画在圆钮左侧的已填充区。
- 像素彩虹猫保持原样（夜空星点属于它的设计本体）。

### 验证

- 暗色主题截图对照：全息 / 极光圆钮右侧与「极简 / 星球 / 渐变」行的中性凹槽同色（采样差 ≤1 级），像素猫仍为夜空。
- regress 95/95、merge 23/23、gating 18/18、fuse 0 失败、busy 9/9、open-skins 17/17、six-skins 39/39。
## 0.0.46 — 全息镭射 / 极光：未填充段不再发光

真机反馈（m01841）：「优化一下这两款皮肤 滑块左侧不应该有填充 只有滑块右侧有填充 注意优化出bug」。用户随后澄清：只有选中的档位才有填充，未选中的档位应该像星球滑块一样干净、不带装饰；方向仍是左→右填到圆钮。

### 修了什么

- **全息镭射**：删掉铺满整条轨道的 
ail::before 彩虹膜（它让未填充的右半段也亮着），彩虹只保留在填充段里（fill::before，不透明度 42% → 50%）；未填充段改成更暗的石墨银（#5a6270 + 五段金属渐变 + 顶部薄高光 / 底部暗角）。
- **极光**：
ail 不再带夜间渐变；原来整轨铺开的四段 
radial 光幕（blur(4px) + screen + dmk-aurora-curtain 13s）移到 fill::before（inset:-8px，溢边被填充的 clip-path 裁掉）；未填充段只剩纯夜空；填充不透明度 84% → 70%；拖动加速与 prefers-reduced-motion 里的选择器同步改到 fill::before。

### 验证

- regress 95/95（新增两条「未填充段不铺彩虹膜 / 不铺光幕」断言）、merge 23/23、gating 18/18、fuse 0 失败、busy 9/9、open-skins 17/17、six-skins 39/39。
- 未填充区平均色采样：全息 (165,146,170) → (86,92,105)，极光 (44,70,102) → (7,13,28)；对照图 0-date/04-实验页面/v046-verify/fill-fix-before-after.png。
## 0.0.45 — 内置皮肤 3 → 6 款（全息镭射 / 极光 / 像素彩虹猫）

真机需求（m01601）：「18-全息镭射 / 21-极光 / 31-像素彩虹猫 这几个皮肤做的不错 你帮我优化一下，然后放到这个项目自带皮肤中，要求能用、好用……这样自带就有6个皮肤了」。

### 新增

- `SKIN_ORDER` 扩到六款：`native / planet / gradient / holo / aurora / nyan`；`SKIN_NAMES` 与 `SKIN_DESCRIPTIONS` 同步（全息镭射 / 极光 / 像素彩虹猫）。
- `EFFORT_CSS` 新增三段皮肤样式 + 六个 keyframes（`dmk-holo-flow` / `dmk-holo-spin` / `dmk-aurora-curtain` / `dmk-nyan-march` / `dmk-nyan-twinkle` / `dmk-nyan-trot`），并补 `@media (prefers-reduced-motion: reduce)` 全停。
- 非星球皮肤统一隐藏圆钮里的 canvas（`.dmk-effort:not([data-dmk-skin="planet"]) .dmk-effort__knob canvas { display: none !important }`）。
- `SETTINGS_CSS` 新增三款 46px 缩略图示意；`SkinThumb` 三个分支都补上 `data-skin`，缩略图与行内滑轨一一对应。

### 三款皮肤的做法

- **全息镭射**：轨道石墨银五段金属渐变；未填充段的彩虹膜 300% 宽、12s 一循环、`screen` 混合、不透明度 46%（只当镀膜，不抢亮度）；填充是冷白激光底 + 更快（8.5s）的膜（42%，`saturate(1.2)`）+ 斜向镜面；圆钮银盘外套一圈 conic 彩虹环（`mask` 只留细环）14s 自转，拖动时加速到 3.5s。
- **极光**：轨道深空蓝黑三段落；`rail` 里 `inset:-8px` 的四段 radial 光幕 + `blur(4px)` + `screen`，13s 只横移 13px（呼吸，不是扫过）；填充 `screen` + 竖光丝，从蓝紫落到薄荷绿；圆钮冷白冰晶球。
- **像素彩虹猫**：轨道 6 段硬停夜空 + 5 组 `steps(2)` 硬闪星点；填充六色各 8px、48px 一循环、`steps(6)` 每次整跳一格；圆钮 `border-radius:2px` 的 30px 像素窗，猫是 17 层 2px 格纯色渐变拼的（耳朵用浅灰蓝区分、眼睛 2×4 深色、粉鼻粉腮、饼干身 + 糖霜彩针），小腿 `steps(2)` 原地踏步。

### 顺带

- 关于作者页的版本行改成 `` `${CLIENT_BUILD} · 内置皮肤 ${SKIN_ORDER.length} 款` `` —— 以后加皮肤不会忘记改文案。
- 新增说明包 `skins/003-holographic`、`skins/004-aurora`、`skins/005-pixel-cat`（`skin.json` + README，纯 CSS，无 `style` 字段，样式留在 `client.js`，与 `001-planet-slider` 同惯例）；`skins/README.md` 列出六款。

### 验证

- regress **93/93**（新增 8 项：六行皮肤 / 名称 / 圆钮 30px / 只有星球有 canvas / 三款动效 / 缩略图 `data-skin`）
- six-skins 专项 **39/39**（六款逐一点选：记忆、激活标签、`data-dmk-skin`、圆钮尺寸、其余行复位、不提交模型；刷新后仍是最后一次选择，选择器里的滑轨同样切换）
- merge 23/23、gating 18/18、fuse `failures: []`、busy 9/9、open-skins 17/17
## 0.0.44 — 「其他设置」页按方案稿改成卡片行

真机需求（m01413）：「把这个页面也实装到我的dsh 并且更新迭代」，配图是 ego 方案稿里的「其他设置」那一栏。

### 界面（照 `v041-models-page` 的 `.dk-row` 定稿）

- 合并模型那一行从「左文字 + 右状态字与勾选框」改成**一行式卡片**：左边 18×18 实心勾选框（白勾），中间「合并模型」+ 灰蓝小标签「默认开启」+ 两行说明，右侧「已开启 / 已关闭」。
- 说明文案换成定稿那句（「把同一个提供方下的子模型收进父条目里，展开才显示；关掉后模型列表回到原生平铺。」），删掉原来多出来的第三行小字（「已开启：模型列表按提供方合并显示。」）。
- 卡片：0.5px 描边、圆角 16、padding `10px 14px 10px 12px`、行内 gap 12；标题 14/22 500、标签 11/16 品牌蓝 + 10% 底、说明与状态字 12/18 三级文字。
- 底部注记改成定稿那句，字号 11 → 12、行高 18、上间距 10。
- **整行都能点**：点在勾选框以外的任意位置也算切换，且不会切两次（事件里认 `.dmk-check` 就跳过行上的 handler）。总开关关掉时整行变灰、勾选框禁用、点了也不改写记忆（口径与 0.0.40 一致）。

### 顺带修掉一个真机里一直存在的缺陷

- 白勾以前是 `h('svg', …)` 画的，而插件的 `h()` 只用 `document.createElement`，`<svg>` 落在 HTML 命名空间里 → 真机上那个勾选框其实**一直没有勾**（实测 svg 是 0×0、`stroke: none`，只是没人盯着 18×18 的小方块看）。0.0.44 改成用两条边框 CSS 画的白勾（`border-left` + `border-bottom` + `rotate(-45deg)`），不再依赖 SVG。

### 验证

- 复刻台 `v044-replica`（由 `v043-replica` 复制后覆盖 client.js，SHA256 与工作区一致）。
- 回归 **85/85**（新增 2 项：点整行文字能切换、点回勾选框恢复）、合并闸门 **23/23**、总闸 **18/18**、保险丝 `failures: []`、busy **9/9**、open-skins **17/17**；关于页文案断言升到 0.0.44。
- 截图 `v044-verify\other-tab-clip.png`（浅色 token、@2x）：行 760×62、勾选框 18×18 白勾可见、标签 `#4176e6` + 10% 底、说明 `#81858c`。

## 0.0.43 — 「打开目录」接上宿主：在文件管理器里打开皮肤目录

真机需求（m01082）：「实现这个功能,打开我dsh本机的皮肤目录(自定义皮肤目录)」。

### 界面

- 导入皮肤页的「打开目录（即将支持）」改成可点的 **「打开目录」**，`title` 是「在文件管理器里打开皮肤目录」（原来 disabled 且提示「皮肤加载器做好之后可用」）。位置、26px 高、胶囊边框都没动。

### 行为（浏览器碰不到文件系统，所以补了宿主半边）

- `index.js` —— 之前是 11 行空壳（只为携带 `dsh.bundle` 条目），现在注入 `connection` 并注册 `POST /api/model-deck.open-skins`：用 `import.meta.url` 定位到**当前安装的这一份**插件，`mkdir -p <package>/skins/000-import`，再交给系统文件管理器（win32 `explorer.exe` / darwin `open` / linux `xdg-open`），返回 `{ ok: true, path }`。
- 路径不从请求里读，固定为插件自己的 skins 目录，没有可穿越的输入；路由走 `connection` 的同一个认证通道（和 `present.host` 等宿主路由同一套 Host/Origin 围栏）。
- 客户端：点击后按钮先显示「正在打开…」，成功后恢复「打开目录」；宿主半边缺失或报错时显示「打不开，再试一次」，1.8 秒后自动恢复——不弹窗、不打断。
- 为什么不走官方的 `remote.session.openWorkspacePath`：它要过 `verifyDesktopPath`，而那里要求 `realpath(path) === resolve(path)`；插件是通过 profile 的 junction 安装的，realpath 必然不同，会被判 `Path has no verified Host path`。也不用 `dsh-apiproxy`（本 asar 里没有这个包）。

### 已知取舍（写清楚，免得以后当 bug）

- 打开的是**当前安装的这份插件自己的** `skins/000-import/`：升级换版会整包换成新的只读快照，往里放的皮肤不会跟着新版本走。真正的「自定义皮肤目录」（用户可写、升级保留，例如 `%USERPROFILE%\.dsh\dsh-model-deck\skins`）要和皮肤加载器一起做，届时界面上的路径文案也要一起改——这次没动文案。

### 验证

- 复刻台 `v043-replica`（由 `v042-replica` 复制；`effort-test.html` 里加了 `window.fetch` 拦截，把宿主路由假掉、只记录请求）。
- 新增 `verify-open-skins.mjs` **17/17**：按钮可点 / 文案 / tooltip / 形态、点击发一次 `POST api/model-deck.open-skins`、成功后文案复原、连点两次发两次、失败态提示 + 1.8s 自动恢复、右边缘仍与面板齐平、无页面报错。
- 回归全绿：83/83、23/23、18/18、保险丝 `failures: []`、busy 9/9（关于页文案断言升到 0.0.43）。
- **真机未验**：宿主路由与 `explorer.exe` 只有重启后才加载，须在真机点一下确认。

## 0.0.42 — 导入皮肤页按定稿实装，「制作一个皮肤」一键开新对话

真机需求（m00727）：「把这个地方实装进我的DSH, 就按图, 然后 点击制作第一个皮肤 改成 制作一个皮肤 , 点击的效果是 自动创建一个新的DSH对话框, 然后内容 你大概简短写一下 让别的用户能体验到自己做插件皮肤的快乐」。

### 界面（按 ego 方案稿 `v041-models-page` 的定稿 B）

- 空状态卡从「居中竖排图标 + 标题 + 长说明」改成**一行式**：左边 34×34 方块图标、右边两行（标题 + 一句说明）；边框从虚线改成 1px 实线描边，圆角 12。
- 三步说明换成 16px 编号圆 + 24px 缩进（之前是 `<ol>` 自带序号叠手写圆号，真机上会印成「1. ①」）。
- 皮肤目录一行去掉边框盒子，改成「标签 + 代码 chip + 两个按钮」：左边 `皮肤目录` 与 `skins/000-import/`（chip 底），右边「打开目录（即将支持）」（禁用，`margin-left:auto`）与新增主按钮 **「制作一个皮肤」**（26px 高、圆角胶囊、白字，底色 `--dsw-alias-button-info-fill` 回退 `#4176e6`）。
- 删掉底部占位说明（这一页现在有真动作了）。

### 行为

- 点「制作一个皮肤」→ `uiWorkspace.startSession(undefined, { prompt })`：新开一个会话、输入框预填做皮肤提示词（**不自动发送**），随后关闭设置弹层。为此给 `settings.section` 的注册回调补上 slot 传来的 props（`close`）——之前写的是 `() => React.createElement(SettingsSection)`，把 `close` 丢掉了。
- 提示词常量 `SKIN_WORKSHOP_PROMPT`：`教我做一款自己的滑块皮肤。先在 skins/000-import/ 下建一个能立刻跑起来的最简皮肤（圆钮 + 色阶），再逐项告诉我每个字段怎么改。一步一步来，每改完一处就让我去设置里的「滑块设置」看效果。`
- `uiWorkspace` 不可用时兜底：把提示词复制到剪贴板，按钮文字临时变成「提示词已复制」。

### 顺带

- 关于作者页「插件」值改成 `dsh-model-deck（DSH模型滑块皮肤）`；删掉一句不存在的说明（「右上角的『打开配置文件』…」，这个设置页里没有那个按钮）。

### 验证

- 复刻台 `v042-replica`（由 `v041-replica` 整目录复制；`effort-test.html` 里给 `slots.get` 加了 `uiWorkspace` stub，只记录调用）。
- 回归：83/83、23/23、18/18、保险丝全过、busy 9/9；新增 `make-skin` 20/20（排版几何 13 项，接线与存储 7 项：只调一次 `startSession`、`prompt` 等于常量、`workspaceId` 为 `undefined`、不发消息、点完关闭弹层）。
- 两处测试自身修：关于页文案断言升到 0.0.42 + 新插件名；`boot()` 里清掉 `merge-models` 记忆（上次遗留的 `0` 会让「首次运行默认值」断言失效），读白勾前注入 `transition:none`（后台标签页 transition 会被节流，会读到起始帧）。

## 0.0.41 — 切推理等级时，顶部「启用智能体团队协作」开关不再暗一下

真机反馈（m00314）：「每次选中新的思考档位  最上面那个按钮  就会暗一下 又变回,  实际上选择思考档位 不应该影响到这个按钮颜色明暗变化  这是个bug」。

### 成因（全是 DSH 原生行为，滑轨只是把它暴露出来）

- 滑轨松手后调 `ModelDirectory.select()`；`dsh-client-ui-model-selection` 的 `directory.ts`（`select()`）在整个请求期间把 store 标成 `pending`，`ModelSelect.tsx` 把 `pending` 当 `busy` 传给 options 槽：`renderSlot('conversation.input.model.options', { locked: locked || busy, ... })`。
- 「启用智能体团队协作」那行的 `TeamModeToggle.tsx` 把 `locked` 直接接到 `Switch disabled`，而 shell 包里的 `._switch_1ik0f_5:disabled{cursor:default;opacity:.5}` 会把 disabled 的开关画成半透明 —— 「暗一下」就是这条 `opacity: .5`。
- 原生选档 / 选模型都会把面板关掉，那 100ms 看不见；我们的滑轨让面板一直开着，于是每次提交都闪一次。

### 修法（只动视觉，不动语义）

- 开关**继续 disabled**：提交中本来就不该让人改团队模式。
- 提交前给根面板加 `data-dmk-busy`，并注入 `[data-dmk-busy] button[role="switch"]:disabled { opacity: 1 }`（特异性 0,3,1，压过 `._switch:disabled` 的 0,2,0）；请求落定后延迟 180ms 摘标记，等 React 把开关重画回 enabled 再放开，避免捕到一帧。
- 根面板里没有原生开关时什么都不做（设置页预览等场景不受影响）。
- `CLIENT_BUILD` 升到 `0.0.41`（保险丝的构建指纹，换版即让旧的熔断记录作废并进入试用期）。

### 验证

- 复刻台 `04-实验页面\v041-replica`（= 工作区 client.js 逐字节一致）：总回归 83/83、合并闸门 23/23、开关总闸 18/18、保险丝全过。
- 新增专项 `busy.mjs`：9/9（规则注入、平时无标记、提交期间标记在位且 opacity=1、只发出一次选择、落定后标记撤掉并回到原生 .5、store 已更新）。
- 视觉取证：同一页面 A/B 采样 24 帧（40ms 步长，pending 窗口 700ms）—— 修复前 17 帧停在 `opacity: .5`，修复后 0 帧低于 `1.0`；产物 `04-实验页面\v041-verify\busy-timeline.png` 与 `.json`。
- 待真机验收：重启后在模型面板里连续切换几个推理档位，顶部开关应保持原有明暗不变。
## 0.0.40 — 其他设置栏：合并模型的独立开关（受总开关支配）

用户原话（m05159）：「可以 帮我迭代更新 安装进DSH 我重启看看效果  然后这个合并按钮 也是有记忆功能  但是这个合并子模型  受制于 总按钮  它的优先级在总按钮之下」。

### 界面

- 设置页栏目条新增 **`其他设置`**，插在 `导入皮肤` 与 `关于作者` 之间；副标题补成「换皮肤只是其中一项，导入、其他设置、关于都在下面的栏目里。」
- 栏目里一行设置 **「合并模型」**：左边 18×18 勾选框（`button[role=checkbox]`，勾上时青底白勾），右边名称 + 灰标签「默认开启」+ 说明「把同一个提供方下的子模型收进父条目里，模型列表只显示父条目；点开父条目才看到子模型。」+ 右侧状态字「已开启 / 已关闭」，下面一行灰色提示。
- 默认勾选；点勾选框、名称或说明都能切换。
- 记忆独立：`localStorage` 键 `dsh-model-deck:merge-models`（`'0'` / `'1'`），首次运行把默认值落盘，之后刷新、重启、升级都保持。
- **受总开关支配**：总开关关掉时这一行整行变灰、勾选框禁用、提示改成「顶部总开关已关闭，这一项当前不生效」，但记忆不会被改写；总开关开回来立刻恢复原来的选择。
- 关掉合并只还原模型列表：提供方父条目、收起条、返回行、`min/max-width` 全部撤掉，回到 DSH 原生平铺列表（子行缩进也还原），当场生效不用刷新；皮肤与推理等级的星球滑轨一动不动，仍按总开关工作。

### 代码

- `SKIN_STORAGE` 增加 `merge: 'dsh-model-deck:merge-models'`；`readSkinState()` 读 `merge`（只有 `'0'` 才算关），首次运行与 `enabled` / `skin` 一起落盘。
- 新增 `mergeModels()`：`skinState.enabled === true && skinState.merge === true` —— 「总开关优先」这条口径只写在它里面。
- `updateSkinState()` 增加 `merged` 分支：开回来 → `canonicalWidth = initialCanonicalWidth()` + `measuredPanels = new WeakSet()` + `scan()`；关掉 → `unfoldAllMenus()`。皮肤与滑轨两种情况都不碰。
- `ensureSurface()` 的闸门从 `skinState.enabled !== true` 改成 `mergeModels() !== true`，并在关掉时 `detachRail(surface)`，避免根面板留下的滑轨浮在平铺列表上。
- `TABS_CSS` 增加 `.dmk-opt` 系列与 `.dmk-check`；渲染树新增 `data-tab="other"` / `data-panel="other"`，`sync()` 末尾同步 `aria-checked` / `disabled` / `is-off` / 状态字 / 三态提示；`CLIENT_BUILD` 升到 `0.0.40`（保险丝的构建指纹，换版即让旧的熔断记录作废并进入试用期）。

### 验证

- 复刻台总回归 **83/83**（含新增 8 条合并项：默认勾选、落盘、点掉、点回、总开关关掉禁用 / 提示 / 不改写记忆、开回来恢复）。
- 合并专项 **23/23**：默认合并；关掉当场平铺且面板宽度释放；皮肤滑轨不受影响；重新打开列表仍平铺；开回重新折叠；刷新后记忆保持（`'0'` 平铺 / `'1'` 折叠）；总开关关掉时列表一律平铺且勾选框禁用。
- 开关总闸 **18/18**、保险丝全部通过；四套脚本零页面报错。
- `client.js` 283,047 字节 / 3,334 行 / 全 LF / `node --check` 通过 / SHA256 `DE5DE197AA1E53CBA48416B28C6D397BED2A888B352D6BE0CB6CA22959B536FB`。
- 截图与单文件渲染稿：`v040-verify\`。

## 0.0.39 — 设置页分栏目：顶部标题 + 总开关，三个 tab（已安装）

用户原话（m04619）：「现在我的设置页 只能换皮肤，我想在换皮肤只是其中一个选项，我还有 导入皮肤功能 关于作者页面 … 现在顶部渲染出 导航顶部栏目 … 把总开关和 滑块皮肤设置 标题 提到最顶部 … 总标题就叫滑块设置」；
随后（m04757）「更新日志删了, 然后 改成滑块设置」。

### 界面

- 顶部一行：主标题「滑块设置」（左侧）+ 一行副标题「换皮肤只是其中一项，导入、关于都在下面的栏目里。」（紧跟标题下方）+ 右侧状态胶囊（「当前启用 · 星球滑块」/「已关闭 · 已恢复 DSH 原生」/「已自动关闭 · 插件保护」）+ 总开关，三者与标题顶部对齐。
- 标题行下面一排栏目 tab：`皮肤` / `导入皮肤 0` / `关于作者`，当前栏目有青色下划线（`::after` 2px），键盘可聚焦（`aria-selected` / `tabIndex` 跟随）。
- 皮肤：沿用 0.0.38 的三行（极简 / 星球滑块 / 渐变），每行「缩略示意 + 名称 + 使用中 + 说明 + 自己的 264×30 真滑轨」，点行换皮肤、按任意行滑轨即选中该行并可拖动。
- 导入皮肤：空状态卡（「还没有导入的皮肤」+ 说明）+ 三步说明（每皮肤一个文件夹 / skin.json 与素材 / 重启 DSH）+ 皮肤目录 `skins/000-import/` + 禁用的「打开目录（即将支持）」按钮 + 一小段占位说明。**本版只有界面，没有加载器。**
- 关于作者：头像 + 作者 + 一句话简介；四行键值：插件 / 版本（跟随 `CLIENT_BUILD`）/ 许可 MIT / 贴图 Solar System Scope（CC BY 4.0）；末尾一句提示「打开配置文件」在右上角。
- 「更新日志」栏目按用户要求**不做**。

### 代码

- 新增 `TABS_CSS` 常量（tab / 面板 / 空状态 / 步骤 / 目录 / 作者卡 / 键值行样式，全部走 `--dsw-alias-*` 平台 token 与 `color-mix`），并入 `start()` 注入的样式表。
- `SettingsSection` 的渲染树重写：header（标题 + 副标题 + 胶囊 + 重试 + 开关）→ `__fuse` 占位 → `.dmk-settings__tabs`（三个 `role="tab"` 按钮）→ 三个 `.dmk-settings__panel`（`data-panel="skin|import|about"`，后两个 `hidden`）。
- tab 切换是**命令式**的（设置宿主只渲染一次组件，不受 React state 驱动）：`useEffect` 里给三个按钮绑 click，切 `is-active` / `aria-selected` / `tabIndex` 与面板 `hidden`；回到皮肤页时 `paintAll()` 重画一次（隐藏期间量到的宽度是 0）。
- `CLIENT_BUILD` 0.0.37 → `0.0.39`（保险丝记录里的 build 指纹，换版即让上一次熔断记录作废并进试用期）。
- 侧栏 label：`'滑块皮肤设置'` → `'滑块设置'`。
- 皮肤行的类名、`data-skin`、`bindRowRail` 全部不动，所以 0.0.32 的拖动连续、抓轨即选中、0.0.34 的开关语义、0.0.35 的模型列表总闸、0.0.37 的保险丝都原样保留。

### 验证（ego 复刻台 `v039-replica`）

- 总回归 `regress.mjs`：**70/70 全过**（原 55 项 + 15 项栏目断言：三个 tab、默认皮肤页、导入/关于文案、点击切换、`aria-selected` 跟随、来回切换后档位与轨道尺寸不丢、切回后仍可拖、零报错；同时把「皮肤页正文不含被删文案」限定在皮肤面板内——`000-import` 现在正大光明出现在导入页）。
- 开关总闸 `gating.mjs`：**18/18**。
- 保险丝 `fuse.mjs`：**全过**（含熔断后设置页仍能打开三个栏目）。
- 截图：`v039-verify/v039-settings-sheet.png`（2×2：皮肤 / 导入皮肤 / 关于作者 / 关开关态），单张 `settings-v039-{skin,import,about,off}.png`。

`client.js`：275,658 字节 / 3,192 行 / 全 LF / `node --check` 通过 / SHA256 `61E7180D2A2E74D616FDFCF446348D87091CB9F600F8042040B0C4B61BECC4E9`。
## 0.0.38 — 内置的第一款皮肤改名「极简」（已安装）

- 用户要求原话（附设置页截图，红箭头指着第一行）：「把这个皮肤改成 极简   就两个字」。
- 只改显示名，不改 id、不改行为：`SKIN_NAMES` 里 `native` 的值由「原生滑块」改为「极简」，其余（`planet: 星球滑块`、`gradient: 渐变`）不动。存储键 `dsh-model-deck:skin` 里仍写 `native`，所以老用户已选的皮肤、0.0.37 之前写下的记录都原样生效，不需要迁移。
- 连带跟着变的地方（都读同一份 `SKIN_NAMES`，无需单独改）：设置页三行里的行名、行内滑轨的 `aria-label`（`滑轨预览 · 极简`）、右上角胶囊（`当前启用 · 极简`）、底部说明里提到皮肤名的文案。
- 卡片描述保持不变：「DSH 原生白色圆钮，不铺色阶」——名字叫「极简」说的是观感，描述说清它画的是什么，也不会和「关掉开关 = 回 DSH 原生」那条语义混起来。
- README 里「皮肤目录约定」一段的三款皮肤列表跟着改成「极简 / 星球滑块 / 渐变」；历史版本段落的旧名字（0.0.23 / 0.0.25 当时确实叫「原生滑块」）保留不改，那是当时的记录。
- 验证（ego 复刻台 v038-replica）：三套回归全过——**55/55**（设置页 + 模型选择器）、**18/18**（开关 = 整个插件）、**31/31**（保险丝）。改名相关的点：三行行名依次为「极简 / 星球滑块 / 渐变」，选中第一行后胶囊变「当前启用 · 极简」、该行 `aria-pressed="true"`、行内滑轨 `aria-label="滑轨预览 · 极简"`；点其它行、拖动、开关级联、熔断全部不受影响。
- 状态：`node --check` 通过；`client.js` 266,034 字节、2,939 行、全 LF，SHA256 `F39CF73CB15C8869F5817E4E113F709F4028FD81471C93C0D930AD7934A2BE03`。截图 `v038-verify/settings-v038-minimal.png`（选中「极简」后的设置页）。

## 0.0.37 — 保险丝：跟当前 DSH 不兼容就自动关掉开关，别拖垮 DSH

- 用户需求原话：「你查一下, 怎么可以让我做到 升级后 遇到插件失效后 自动关闭这个按钮 防止dsh崩溃」。
- 先查了 DSH 本体会不会替我们兜底（app.asar 里检索）：有 SlotErrorBoundary / FactoryErrorBoundary，**React 渲染期抛错只让那一个槽位条目变空白**（data-slot-error），不会白屏；但检索 crashLimit / safeMode / safe-mode / clientPluginError 全部 0 命中——**DSH 没有任何「插件连续报错就自动停用」的机制**。而我们真正危险的不是渲染，是插件自己的副作用：MutationObserver、直接改 DOM、rAF、指针事件。DSH 升级若改了模型选择器结构，scan → ensureSurface → rebuild → 观察器再触发 可能自激成重排风暴，把渲染进程拖死。所以保险丝必须做在插件侧。
- 判据（四类触发，任一到阈值即熔断）：
  1. **连续报错**：8 秒窗口内失败 ≥5 次。来源是 scan() 里每个面板的 catch（面板重排）、观察器回调（观察器重排）、input 捕获（搜索重排）、resize（缩放重排）、以及 window.onerror 里属于本插件脚本的脚本报错。
  2. **重排风暴**：1.5 秒内 scan() 被调用 ≥140 次。
  3. **试用期**（见下）：上面两个阈值各减半（≥2 次报错 / ≥70 次重排）。
  4. 熔断后不再自动重试——状态写进 localStorage，下次启动继续关着。
- 熔断时做什么：写记录（{tripped,reason,env,build,at}，键 dsh-model-deck:fuse）→ 断开观察器 / 移除 input、resize 监听 / 停 rAF / 移除注入样式（unmountRuntime()）→ 撤掉所有滑轨与接管（releaseAllRails() + unfoldAllMenus()，模型列表回到平铺）→ 把开关持久化为关。设置页胶囊变「已自动关闭 · 插件保护」，下面多一段金色提示写明原因，旁边给「重新尝试」按钮。
- 升级语义：记录里存了「DSH 版本指纹 + 插件构建号」。下次启动时两者都还匹配 → 继续关闭；只要有一个变了（升级了插件或 DSH），旧记录自动作废、并进入**试用期**（probation，阈值减半），10 秒内没出事就转正。用户手动打开开关、或点「重新尝试」，也都会清记录并重新挂载，试用期同样生效。
- 验证（ego 复刻台 v037-replica，三套全绿）：
  - 保险丝专项 **31/31**：干净状态无记录、滑轨在；连报 6 次故障 → 记录「bench 在 8 秒内失败 5 次」、面板里 0 条滑轨、行序/接管全部还原、开关落盘 0、胶囊与金色提示正确、重开面板不复活、刷新仍关着；点「重新尝试」后记录清空、滑轨回来、皮肤仍是上次选的 planet；风暴测试 →「重排风暴：2 秒内重排 70 次」（试用期减半生效）；预置「旧构建号」记录后启动 → 不拦、probation=true、旧记录被清、开关仍归用户。
  - 既有回归 **55/55**、开关总闸专项 **18/18** 全过。
- 状态：node --check 通过；client.js 266,040 字节、2,939 行、全 LF，SHA256 0D919D0386147620866E12381DE4F3DAB99FA46A0ACF88C7CDDD0DE4BE3237FE。截图 v037-verify/v037-fuse-banner.png（左=正常，右=自动关闭后的提示与「重新尝试」）。

## 0.0.36 — 首次安装默认开启（并把默认值落盘）

- 用户要求原话：「设置一下 更新迭代, 第一次安装的时候 默认开启」。
- 行为（之前其实已经是「默认开」，但没有落盘，靠的是内存里的默认值）：
  - 全新安装、localStorage 里没有任何记录时，开关是**开**的，皮肤是**星球滑块**；
  - 现在读取偏好时，如果 `dsh-model-deck:skin-enabled` / `dsh-model-deck:skin` 这两条键不存在，会**当场把默认值写进去**（`'1'` / `'planet'`）。这样「首次安装默认开启」就是一个记录在案的事实，而不是某个常量碰巧的取值——以后如果改默认值，也不会悄悄翻转那些从没动过开关的安装。
  - 用户显式关掉（`'0'`）永远被尊重：刷新、重启、升级都不会被默认值覆盖；只有皮肤记录、没有开关记录的半截状态（早期版本可能留下）会被补成开，并保留用户选过的皮肤。
- 验证（ego 复刻台 v036-replica）：专项 **12/12**——首次安装 checked=true / 状态「当前启用 · 星球滑块」/ 落盘 `enabled=1, skin=planet` / 根面板滑轨在且 order=4；关掉后落盘 `0`、三行变灰不可选、根面板无滑轨，刷新后仍然关着；只有 `skin=gradient` 时默认开启且保留渐变；显式选过 planet 后刷新仍保留。既有 **55/55** 回归与 **18/18**「开关 = 整个插件」专项全过。
- 状态：`node --check` 通过；`client.js` 255,840 字节、2,668 行、全 LF，SHA256 `B54FFCA0DF823415074F1752D4EE4619E2BD1ABAA2208A78935A473AAB061335`。截图 `v036-verify/first-run-on.png`（首次安装即开启、三行皮肤与开关状态）。

## 0.0.35 — 开关覆盖整个插件：关掉后模型列表也回到 DSH 原生平铺

- 用户需求原话：「继续优化逻辑, 在设置中关闭这个按钮的时候, 应该合并子模型这个功能也关掉 就相当于恢复到没装插件的状态 (但是你得保留DSH设置页面 里面有滑块设置入口) 更新迭代」。
- 0.0.34 让开关管住了根面板（滑轨 / 推理等级行 / 行序），但模型列表那一侧还在合并——关掉之后父条目、收起条、返回行照旧在，面板宽度也还被 288px 的 floor 钉着，看起来不像「没装插件」。现在开关是**整个插件的总闸**：关掉时插件不介入模型列表，回到 DSH 自己那份平铺列表。
- 具体做法（共 8 处）：
  - `ensureSurface()` 开头：`skinState.enabled !== true` 时若这个菜单已经重排过就 `forget(menu)`（把克隆行、返回条、父条目行全部摘掉，恢复分组与标题的显示、子行缩进），再 `clearPanelWidth(surface)`，然后直接 return true —— 不重建、不测量。
  - 新增 `clearPanelWidth(panel)`（清 `min/maxWidth` 并把 panel 从 `measuredPanels` 里删掉）；`applyPanelWidths()` 关闭时直接 return；`releaseRootPane()` 与新增的 `unfoldAllMenus()` 都复用它。
  - `scan()` 里关闭态不再测量面板宽度（避免重新记回 floor）。
  - `updateSkinState()` 的开关切换分支：开 → `canonicalWidth = initialCanonicalWidth()`、`measuredPanels = new WeakSet()`、`scan()`；关 → `releaseAllRails()` + `unfoldAllMenus()`。
  - 开关的无障碍名从「启用自定义皮肤」改为「启用插件界面（皮肤与模型列表合并）」，因为它现在管的是两件事。
- 行为：关掉后模型列表 = DSH 原生（提供方标题 + 全部模型行平铺，可搜索，无父条目、无返回行、无宽度约束）；设置页入口照旧保留（侧栏「滑块皮肤设置」），开关一开立刻装回来，不用刷新。设置页本身不受影响：三行皮肤仍然各自预览自己的皮肤，只是关闭态下不可选。
- 验证（ego 复刻台，新增模型列表面板 harness）：专项 18/18——开着时 4 个模型行全被折叠、出现 magpie / openai 两个父条目与返回行、原分组整体隐藏；关掉后插件节点 0 个、4 个模型行全部可见、分组标题恢复、子行缩进清空、面板 `min/maxWidth` 为空；根面板滑轨为 0 且行序还原；重开滑轨当场回来、列表重新折叠；零报错。既有 55 项回归全过（设置页 26 + 选择器 29）。
- 状态：`node --check` 通过；`client.js` 255,349 字节、2,662 行、全 LF，SHA256 `6213C6D773B0D56F10F2CD07C48E6A1DF9A5EE2DCD1714D49A1F255289218CA6`。截图 `v035-verify/v035-models-merged-vs-flat.png`（上=开着时合并成提供方，下=关掉后 DSH 原生平铺）。

## 0.0.34 — 关掉开关 = 恢复 DSH 原生（不再接管推理等级那一行）

- 真机反馈原话：「优化一下逻辑 更新迭代 点击关闭按钮的时候 恢复dsh到原来的( 原生状态 相当于不启用皮肤) 实际上dsh原生状态目前没有滑块 你就让关闭按钮的时候 复原dsh原来的思考界面, 然后启用按钮的时候才有皮肤 包括原生皮肤 所有皮肤」。
- 旧语义是「关掉 = 换成原生外观的白钮」：滑轨还在，那一行仍被插件接管，点不开 DSH 自己的档位面板。现在**关掉即插件不介入**——整条滑轨从根面板移除（根面板高度 147 → 110，正好少掉 37px 的那一条），推理等级那一行恢复成 DSH 原生的可点条目（`data-dmk-effort` / `aria-disabled` / `tabindex` 全部还原，点它打开的是 DSH 自带的档位面板），三行的 `order` 重排也一并撤销，行序回到 DSH 原生。打开开关后当场装回来，不用刷新、不用重开面板。
- 实现：`syncEffort()` 里改成 `const model = skinState.enabled === true ? effortModel() : null`，关掉时走与「这个模型没有档位」同一条清理路径；`arrangeRootPane()` 在开关关掉时直接 `releaseRootPane(surface)`（撤掉 order 重排）；`updateSkinState()` 检测到开关翻转就 `scan()`（开）或 `releaseAllRails()`（关），所以设置页里一点开关，已经开着的选择器面板会立刻跟着变；`lockEffortCell()` 新增 `cellTabindex` WeakMap 记住那一行原本的 `tabindex`，解锁时把原值放回去（以前直接删属性，会丢掉 DSH 自己的 `tabindex="0"`）。
- 设置页：三行仍各自预览自己的皮肤（关掉时整组变灰、不可点、不可拖）；状态胶囊文案从「已关闭 · 使用 DSH 默认滑轨」改成 **「已关闭 · 已恢复 DSH 原生」**——DSH 原生没有滑块，旧文案不准确。
- ego 验证：`round-01.mjs` **27/27**（开着：rail 在、那一行被接管 lock/aria-disabled/tabindex=-1、order 1/3/2；点开关关掉：rail 计数归零、那一行三项属性还原、order 全清、胶囊变「已关闭 · 已恢复 DSH 原生」、三行变灰不可选；关着点推理等级 → 打开 DSH 原生 5 档面板且面板里没有 rail；关着重开根面板仍无 rail；再打开 → rail 立刻回来并重新接管；刷新后关闭态依然不接管）。`regress-v034.mjs` **55/55**（0.0.33 的 55 项里只改了一条：关掉后三行仍各自预览自己的皮肤，不再统一回落 native）。
- 截图：`v034-verify\v034-off-restores-native.png`（左=开、右=关；上=设置页、下=根面板）。
- `client.js` 254,015 字节，SHA256 `B063B9D754C7CFA34069DDB201A3F9720050B4D6F60A29BB74CE404069B7CF40`（2,626 行、全 LF、`node --check` 通过）。

## 0.0.33 — 设置页：删掉底部的两段说明文字

- 真机反馈：截图上把设置页底部的两段文字框住，原话「把这些文字都删了」。删掉的是 ①使用提示「点行首换皮肤，也可以直接拖任意一行的滑轨……另外两行会复位到中间档位，互不干扰。当前档位 Max。」与 ②打包说明「三套皮肤都随插件一起打包……skins/000-import 预留给后续的皮肤导入功能，当前版本还不会自动加载里面的内容。」
- 同时删掉只为这两段服务的代码：`levelRef`、「当前档位」读数函数 `readout()` / `paintReadout()`、`activeEntry()`、以及 `.dmk-settings__foot` / `.dmk-settings__foot-on` / `.dmk-settings__foot-off` / `.dmk-settings__desc` 四条 CSS 与「开关切换时两段互换显示」的规则。
- 保留的是抬头那句话「行首的小方块是这种皮肤的缩略示意，右边就是它的真实滑轨；点哪一行换哪种皮肤。」与标题右侧的「当前启用 · 皮肤名」胶囊——被框住的是底部，不是抬头。
- 行为一条没改：三行皮肤、点行即换、拖动 1:1 跟手 + 松手吸附、抓任意一行即选中、关闭开关三行回落原生。档位信息不再有文字读数，但每行的滑轨 `aria-valuenow` / `aria-valuetext` 照旧实时更新（读屏仍能读到档位）。
- ego 验证：`regress-v033.mjs` **55/55 全过**（0.0.32 的 53 项一条不少 + 新增两项：设置页里 `.dmk-settings__foot` / `.dmk-settings__desc` 节点数为 0、正文不含「当前档位 / 000-import / 另外两行会复位」；并把原来读「当前档位」文字的断言改成读对应行的 `aria-valuenow`）。
- 截图：`v033-verify\settings-v033-planet.png`（星球行使用中，页面到渐变行为止、底部无文字）、`settings-v033-gradient.png`（渐变行使用中且拖动中圆钮停在两档之间）。设置段高度从 350 CSS px 降到 **281**。
- `client.js` 252,457 字节，SHA256 `6517B1AD7C75D5235CE56D4B5200329C99C44EB9C7D12D55A20B4F683FEBCFB1`（2,590 行、全 LF、`node --check` 通过）。
## 0.0.32 — 设置页：拖动无段落感，抓任意一行滑轨即选中该皮肤（已安装）

- 真机反馈两条：①「滑块拖动有段落感了，不是无级拖动」；②「我点其他滑块的时候你要直接选中其他滑块（从一个滑块到另一个滑块，拖动意味着选中）」。
- 段落感根因：设置页的 `onPreview` 里调了 `paintEffort(rail, { index })`，而 `paintEffort` 会把 `--dmk-ratio` 重置成整数档位的位置，于是 `bindRowRail` 刚按指针画出的连续位置立刻被吸回最近的档位点。现在 `onPreview` 只更新读数与 `aria-valuenow/valuetext/title`，位置完全交给 `paintRatio`——拖动时圆钮 1:1 跟手，松手才吸附到最近档位（与模型选择器里那条滑轨一致）。
- 拖动即选中：三行滑轨现在都能按下（`rail.interactive = 有开关`），`bindRowRail` 在 `pointerdown` / `keydown` 里先调 `onActivate` → `selectSkin(该行皮肤)`，再开始拖；所以从一行滑轨按下去，那一行立刻变成「使用中」，另外两行按 0.0.31 的规则复位到中间档。键盘方向键同样先选中再改档。
- 滑轨的无障碍：开关打开时三行的 track 都是 `tabIndex 0`、`aria-disabled=false`，并加 `aria-label="滑轨预览 · 皮肤名"`；关闭开关后三行 `tabIndex -1`、`aria-disabled=true`、`cursor: default`，按下去无效。
- 底部说明改成「点行首换皮肤，也可以直接拖任意一行的滑轨——拖动即选中该皮肤并跟手滑动；另外两行会复位到中间档位，互不干扰。当前档位 …」。
- ego 验证：`regress-v032.mjs` **53/53 全过**（设置页 26 项 = 0.0.31 的 20 项 + 拖动中途 ratio 跟手 0.37±0.02 且不等于 3/7、2/7 + 抓未激活星球行即选中 + 状态胶囊跟随 + 松开吸附到 3(Low) + 其余行仍复位到 4；模型选择器 27 项与 0.0.30/0.0.31 完全一致）。另有 `round-01.mjs` 35 项专项检查（连续拖动、按未激活行选中、点击不移动也选中、关开关后抓不动、重开恢复）全过。
- 截图：`v032-verify\settings-v032-drag.png`（拖到 0.504 时圆钮停在两档之间、读数 Medium）、`settings-v032-grab.png`（抓原生行滑轨后该行变「使用中」、星球/渐变两行停在中间档）。
- `client.js` 254,391 字节，SHA256 `D678A6302DB46B5EACBA5D050DDE8AFC61F82B8A5A939893C7C3737396988513`。
## 0.0.31 — 设置页：每行滑轨各自独立，侧栏入口改名（已安装）

- 真机反馈两条：①「拖动滑块就不用控制其他皮肤的滑块了；点某个皮肤后能自由滑那个皮肤，其他皮肤的滑块直接复位回中间」；②侧栏里这一项要从「模型选择器」改成「滑块皮肤设置」。
- 设置页每行滑轨现在各自独立：每行有自己的档位（默认 High），**拖哪一行只动那一行**；点某一行换皮肤后，另外两行立刻复位到中间档（8 档里的第 5 档 Medium，索引 4），互不干扰。切回来时该行停在自己当前的档位（它在你切走那一刻就被复位了），不再三行互相影子。
- 底部读数跟着当前皮肤那一行走：`当前档位 High` / `Medium` / `Max`…… 关掉开关时三行仍一起回落 DSH 原生白钮，重开恢复上次选择。
- 侧栏入口 label：`模型选择器` → `滑块皮肤设置`（页面内大标题仍是「滑块皮肤」）。
- 代码改动：`SettingsSection` 里把单个 `stepRef` 换成按皮肤的 `Map`，新增 `stepOf()` / `paintEntry()` / `activeEntry()` / `paintReadout()`；`bindRowRail` 的 `onPreview` / `onSettle` 只作用于本行；`sync()` 里记住上一次的激活皮肤，切换时把非激活行设为 `MIDDLE_INDEX = Math.round((档位数 - 1) / 2)`；`ctx.slots.register({ label })` 改为「滑块皮肤设置」。
- ego 回归 `regress-v031.mjs`：**47/47 全过** —— 设置页 20 项（label、三行 264×30、圆钮 24/30/24、星球 canvas 2 个、色带 12px、当前行 High 且另外两行 Medium、点渐变换肤并写 localStorage、换行后旧行复位、拖动只动当前行 7/4/4、读数 Max、`__calls` 仍 0、圆心 = 钮半径 + (264 − 钮宽)·ratio、Home 只影响当前行、关开关三行回落原生且不可点、零报错）+ 模型选择器 27 项（与 0.0.30 完全一致）。
- 截图：`v031-verify\settings-v031-planet.png`（星球行 High、另外两行停中档）、`settings-v031-gradient.png`（渐变行 High）。
- `client.js` 252,634 字节，SHA256 `132DE0F3AB42476BBCFB393C4B06C6115F68F4977900255D3F8AA7C41323C8D6`。
## 0.0.30 — 设置页改版：三行皮肤，点哪行换哪种（已安装）

- 按用户拍板的方案 03 重写「滑块皮肤」设置页。旧版是「三卡 + 单条预览」，选皮肤和看效果是两件事；新版把两者合成一件事：**每一行皮肤右边就是这条皮肤自己的真实滑轨**，点哪一行就换哪种皮肤并立刻生效，当前那行的滑轨可以直接拖。
- 页面结构：标题行「滑块皮肤」+ 状态胶囊（「当前启用 · 星球滑块」/「已关闭 · 使用 DSH 默认滑轨」）+ 开关挪到标题右侧；三行皮肤各含 46px 缩略示意（原生=白钮槽、星球=活体地球、渐变=七段色带）、名称、「使用中」标签与一句说明、右侧 264×30 真实滑轨；底部一行操作说明与「当前档位」实时读数。
- **开关级联**：关掉开关时三行一起变灰、不可点，三条滑轨立刻回落 DSH 原生白钮（等于关闭皮肤功能）；重新打开时恢复上次选的那款（0.0.29 及以前会把选择重置成原生，这次不再重置）。
- 代码侧改动：新增 `railSkin(rail)`，让 `applySkinToRail` / `paintPlanet` / `paintEffort` / `bindRail` 都按「这条滑轨自己的皮肤」绘制——设置页三行各自固定 skin，而模型选择器里的滑轨继续跟随全局；`applySkinToRail` 支持第二个参数固定该轨的皮肤；新增 `bindRowRail()`（只作用于设置页：拖动与键盘只改预览，不调用 `select`，不写模型）；`makeSettingsSection` 从 React 状态驱动改成命令式同步（`useEffect` 建三条滑轨 + `sync()` 统一刷新），`__PreviewComponentForTest` 现在指向 `SettingsSection` 本身。
- 顺带把皮肤描述缩短成一行：原生「DSH 原生白色圆钮，不铺色阶」、星球「月球 / 地球 / 太阳 + 薄雾填充」、渐变「七段光谱，只填到档位」。
- ego 复刻台回归 `regress-v030.mjs`：**48/48 全过**——设置页（三行 264×30、圆钮 24/30/24、星球 canvas 2 个、点行换皮肤并写 localStorage、关开关三行回落原生且不可点、重开恢复上次选择、拖动只改预览 `__calls` 仍为 0、键盘 Home → Default、fill 收成 9px、零报错）；模型选择器（planet 264×30 / 30px 球、无 `--dmk-glow`、悬停与拖动无光环、cursor pointer、拖动提交落到真实档位、键盘 focus 3px 环、Home、resize 后仍 288/264、零报错）。
- 截图：`v030-verify\settings-v030-planet-high.png`（星球行选中、High 档）、`settings-v030.png`（渐变行选中、Home 档）、`rails-3x.png`（三条滑轨 3× 放大）。
- `client.js` 251,258 字节，SHA256 `DAF07548AA177F4AB0CD13C08FADEA093EF17ED70994134F34F351AF9B207643`。

## 0.0.29 — 渲染清晰度：月球不再发糊、地球不再有 1px 亮边

- 真机反馈两条：月球看起来「有点模糊」，地球一周有 1 像素白/亮蓝边。两条都只在 30px 的球钮上出现，放大看能定位到具体原因。
- **球画布比圆钮大 4px（0.0.26 的遗留）**：0.0.26 把 CSS 圆钮从 34px 收到 30px，但 `PlanetBall` / `OffBall` 的构造参数还是硬编码 34，内联 `style.width = 34px` 压过 `.dmk-effort__knob canvas { width: 100% }`，于是球比圆钮大一圈、还向右下偏 2px。改为 `const PLANET_KNOB_SIZE = 30`（一处常量，三个调用点共用），实测 `canvas` 的 `cssW 34 → 30`、backing `43 → 38`（1.25 DPR）。
- **球体边缘没有抗锯齿**：`planetTableFor()` 只收「像素中心落在圆内」的点，`renderPlanetPixels()` 把 alpha 一律写 255，所以球缘是硬锯齿。`PlanetBall` 改为 3× 超采样：背衬画布 `this.d = out × 3`（`out = round(size × dpr)`，≤48 时 ss=3，否则 2），渲染完 `drawImage` 用 `imageSmoothingQuality = 'high'` 缩回 `out`，边缘由浏览器高质量插值出面平滑过渡。代价：每帧 0.2ms → 1.3ms（两个球），仍远低于 16.7ms 预算。
- **地球的 1px 亮边**：atmos 分支的边环 `const k = Math.pow(1 - Z, 3.0)` 在 Z→0 的最外一像素加到 `+24/+74/+165`，30px 尺寸下正好只占一整像素，读起来就是描边。改为 `Math.pow(1 - Z, 3.0) * 0.55`，最外圈亮度带 `91.7 → 75.6`、四方向边缘台阶 `up 138.2 → 128.1` / `down 76.1 → 62.1` / `left 12.7 → -1.8` / `right 24.7 → 8.9`，左/右两侧亮边基本消失，球心区域亮度不变（`60.9 → 60.8`）。
- **月球发糊**：月面贴图 384×192，30px 球每输出像素只摊到约 1 个纹素，且着色把月海压成一片灰。非大气分支改为 `shade = 0.13 + 1.02 * Math.pow(lam, 0.92)`（原来 `0.19 + 0.94 * lam^0.82` 把暗部抬平），夜色侧加性雾从 `16/19/28 + 7/11/22*dark` 收到 `14/17/25 + 3/4/9*dark`；载入时对月面图做一次 4 邻域 unsharp（`sharpenPlanetTexture(px, w, h, 1.8)`，经度 wrap、纬度 clamp，只动 RGB）。核心盘锐度 `22.72 → 34.65`、`coreStd 37.9 → 44.6`、`coreMean 144.9 → 136.7`（略变暗、对比拉开），环形山在 6× 放大下可辨。
- 变体筛选过程：c（只提对比）`mean 137.8 / std 41.8 / sharp 20.5`、e（+unsharp 0.9）`138.1 / 42.2 / 27.58`、f（+unsharp 1.8）`138.3 / 42.7 / 34.71`，肉眼 20× LANCZOS 对比选 f，无振铃。三个变体与最终版的地球像素**完全相同**（diff `(0,0)`），证明改动严格限于月球。
- 像素级复核：固定自转相位（stub `requestAnimationFrame` + 手动按 0.08s 步进）后，工作区产物与选定变体 f 的月球 canvas diff `(0,0)`。
- ego 复刻台回归：`regress-v029.mjs` **43/43 全过**（三皮肤 264×30、球 30/24/24、色带 12px/9px、悬停无环、拖动/提交/回滚、键盘 3px 聚焦环、Home、fill clip、零页面报错）；真实选择器面板截图 `ui-earth-1x.png` / `ui-moon-1x.png`（288×147，track 264×30、knob 30、`cssW 30px / backing 38`）。
- 对照图：`v029-verify\v029-before-after-zh.png`（上 = 0.0.28、下 = 0.0.29，8× LANCZOS）、`earth-limb-18x.png`、`ui-rail-strip-6x.png`（真实面板滑轨 6×）、`moon-variants-deterministic.png`（四版月球 11×）、`moon-zoom-e-vs-f.png`（20×）。
- `client.js` 246,891 字节，SHA256 `0317C506D36C2DDED894901D8BF3C06679C57FDB072A9A3120EAA928323D0655`。
- 说明：`skins/002-gradient/gradient.css` 仍是 V0.0.19 历史快照（当前不被加载），未改。

## 0.0.28 — 去掉星球悬停光晕（已安装）

- 真机反馈：鼠标移到星球上，球外会浮出一圈白光，看起来像「选中状态」，但这条滑轨没有选中态，很丑；悬停有小手光标就够了。
- 根因：`.dmk-effort__track:hover .dmk-effort__knob`（以及 `[data-dragging="true"]` 那条）叠了第三层 `box-shadow: 0 0 0 5px color-mix(in srgb, var(--dmk-glow) 26%, transparent)`，`--dmk-glow` 由 `paintRatio` / `paintEffort` 写入（拖到哪一档就是哪一档的颜色），于是球外出现一圈随档位变色的柔光。
- 改法：删掉那条 hover/dragging 规则与 `--dmk-glow` 变量；`--dmk-glow` 的两次写入、`glowColor()` 函数一并删除（`levelColor()` 继续给色带用）；圆钮保留基础投影 `0 2px 6px rgba(0,0,0,.45)`，圆钮过渡只留 `left`；拖动时圆钮 `transition: none` 保持不变。轨道上的 `cursor: pointer` 与键盘 `:focus-visible` 的 3px 聚焦环都保留——悬停只给小手，键盘访问仍有可见焦点。
- 三张皮肤都受影响（它们共用这条 hover 规则）：planet / native / gradient 悬停都不再有环；native / 渐变白钮自己的 1px 深色描边保留。
- ego 复刻台回归（`round-01.mjs` / `round-02.mjs`）：新包悬停、拖动时圆钮 `box-shadow` 恒为 `rgba(0, 0, 0, 0.45) 0px 2px 6px 0px`，无 5px 层、无 `--dmk-glow`、样式表里不再出现该变量；旧包（V0.0.27）同条件悬停确实多出 `… 0px 0px 0px 5px` 一层（对照组）。三皮肤 hover 都无环、cursor 均为 pointer；键盘 `:focus-visible` 轨道 3px 环仍在；设置页 264×30 预览悬停同样无环；星球几何 264×30 / 球 30px / 色带首档 12px / 填充 `clip-path` 两端 12px 未回潮。
- 对照图：`v028-verify\hover-halo-before-after.png`（上 = 0.0.27 悬停有光圈，下 = 0.0.28 悬停无光圈）、`knob-zoom-v027.png` / `knob-zoom-v028.png`（4× 放大）、`rail-hover-v028-raw.png` / `rail-hover-v027-raw.png`、`settings-hover-v028-raw.png`。
- `client.js` 244,155 字节，SHA256 `871E216C7E1AF1AE1FAA15B70AC2948152D3EC8E84184125D56F38F7CCD32092`。
- 说明：`skins/002-gradient/gradient.css` 是 V0.0.19 的历史快照（当前不会被加载），其中仍保留当年的 hover 光晕写法，按「快照不改」的惯例未动。

## 0.0.27 — 设置页只显示「当前档位」（已安装）

- 真机反馈：选「渐变」或「原生滑块」时，实时预览右上角仍显示「当前星球 —」，这两个皮肤下根本没有星球，属于噪声。
- 改法：删掉「当前星球」这一项，右上角只保留「当前档位 <档名>」；顺带移除因此不再被引用的 `SKIN_PLANET_LABELS`、`planetLabel()`、`planetForLiveIndex()`（星球与档位的映射由 `planetForModel()` 继续服务真实滑轨，不受影响）。
- 滑轨本身、几何、皮肤切换、8 档预览行为都没变。
- 验证：复刻台重新渲染设置段，三张皮肤下 meta 均为 `当前档位 <档名>`（无「当前星球」字样）；`node --check` 通过；`client.js` 245,258 字节，SHA256 `06B6FAE0B72437E11BCA988127D6C9550839127911156F6573AC7F41C5945975`。

## 0.0.26 — 版式：球与轨道齐平（30px）

- 用户在设计稿的 6 种排版变体里拍板 **③ 齐平 30**：星球圆钮从 34px 收到 30px，与 30px 轨道完全齐平，不再上下各溢出 2px；设置页的实时预览、皮肤卡里的迷你滑轨同步改成 30px。
- 几何三处一起改（少改一处色标就会偏离球心）：`EFFORT_CSS` 的 `.dmk-effort__knob`（`width/height: 30px`、`left: calc(15px + (100% - 30px) * var(--dmk-ratio))`、`margin: -15px 0 0 -15px`）、`.dmk-effort__fill` 的 `clip-path`（`12px + (100% - 24px) * ratio`）、`spectrumCss()` 的 planet 首档 inset（**14 → 12**，等于球半径 − 3）；`ratioFromEvent()` 与 `bindRail()` 的轨道内边距 17 → 15（抓取判定与指针换算）。native / gradient 的 24px 白钮与 9px 色带不变。
- ego 复刻台回归（`round-19.mjs`，21 项全过）：面板 288/轨道 264×30、色带内缩 3px、球 30×30；圆钮圆心 r=0/0.25/0.5/0.75/1 → 15/73.5/132/190.5/249（= `15 + (264 - 30) × ratio`）；色带四档停靠点 `12px` / `calc(12px + (100% - 24px) * 0.3333)` / `… 0.6667` / `calc(100% - 12px)` 与圆心逐档对齐；填充 `clip-path` 两端 `12px`；缩放后仍 288/264（0.0.24 的宽度回归未回潮）；拖动到左端提交 `Off` 成功；设置页 8 档预览首档 12px、fractions = i/7、球 30px、圆心 15/182.14/249、保留当前档位 High。
- 对照图：`v026-verify\`（`ball-compare-30-vs-34.png` 30 vs 34 的 2× 对照、`settings-v026.png` 设置段、`v026-boards-raw.png` 原图）。
- `client.js` 245,548 字节，SHA256 `7E50ED6FFBF1A6589A442B30B1A2AB7EC1E1D1E1B43D903CD065174710EF86F6`。

## 0.0.25 — 修复包（已安装）

- 修复 0.0.24 引入的宽度回归：`onResize` 原本用 `clampWidth(readStoredWidth())`，在新配置（localStorage 没有 `dsh-model-deck:pane-floor`）下 `clampWidth(0)` 被夹到下限 240，导致**第一次窗口缩放就把模型选择器从 288px 缩到 240px**（滑轨 264→216），刷新才恢复。现在 `start()` 与 `onResize` 共用 `initialCanonicalWidth()`（`remembered > 0 ? remembered : DEFAULT_PANE_WIDTH`），新配置缩放后仍保持 288px；已存宽度（如 330）行为不变。
- 设置页文案纠偏：删掉「把皮肤文件夹放进 skins/000-import 后重启 DSH 即可导入」——目前没有皮肤加载器，这句话不成立；改为说明三套皮肤随插件打包、`000-import` 预留给后续导入功能。
- 「原生滑块」卡片描述改为「还原 DSH 原生外观的白钮，不铺色阶」；开关关闭时的说明改为「换成原生外观的白钮」（实际是插件绘制的原生外观滑轨，不是 DSH 原生控件）。
- 无障碍：设置页开关（`role="switch"`）补 `aria-label="启用自定义滑轨皮肤"`，读屏不再报无名开关。
- 补齐发布要件：新增 `LICENSE`（MIT），`package.json` 增加 `license` 字段并把 `LICENSE` 纳入 `files`；README 增加「许可与署名」小节（行星贴图 Solar System Scope / CC BY 4.0）。
- 文档纠偏：0.0.24 条目此前写「未安装」，实际已安装（安装目录 `client.js` 244,800 字节 / SHA256 `16D3D0B8…` 与快照一致）；README 与皮肤目录 README 的过时描述同步更新。
- ego 复刻台回归：新配置 resize 前后都 288px、预置 330px 缩放后仍 330px；星球/渐变几何、8 档设置预览、连选/回滚、设置预览拖动与换肤保档全部复跑通过。
- `client.js` 245,551 字节，SHA256 `7FF1A909712F6C1FC20229211CEEA97518E0A20272DFD8E4E52088F990B46F28`。

## 0.0.24 — 稳定性修复（已安装）

- 修复窗口缩放时迭代 `WeakMap.values()` 抛错：改从已跟踪菜单查询状态并重新扫描面板。
- 推理滑轨连续按键/拖动期间的异步选择改为串行提交并保留最后一次意图；选择失败后，从模型目录快照回绘整个滑轨、辅助功能值及文字，不再只恢复标签。切换会话期间不重放旧会话的待提交档位。
- 统一色标、填充边界与圆钮坐标系：34px 星球在内缩 3px 的色带上以 14px 为首档色标；24px 渐变以 9px 为首档色标；换肤时重算色带。
- 设置实时预览拖动时关闭过渡、更新 `aria-valuenow` / `aria-valuetext` 并聚焦滑轨；切换皮肤保留当前预览档位。
- ego 复刻台已验证缩放、异步连选与拒绝回滚、渐变几何和设置预览拖动/换肤；已安装，真实 DSH 待用户验收（0.0.25 修掉了本版引入的宽度回归）。
- `client.js` 244,800 字节，SHA256 `16D3D0B8E0C0A3AE3640F5B0D455DDC975DD1F14A22DD75C7F82DCEDED554CDE`。

## 0.0.23 — 2026-11-24

- **设置入口与滑轨皮肤选择**：通过 `settings.section` 在设置侧栏「壁纸引擎」下方新增「模型选择器」页；开关「启用自定义滑轨皮肤」，三张卡「原生滑块 / 星球滑块 / 渐变」。
- 关闭开关自动切到原生滑块，三张卡全部不可选；开启后三张卡均可选，选原生滑块**不会**自动关闭开关；右上角「当前启用」实时同步。
- 皮肤选择写入 localStorage：`dsh-model-deck:skin-enabled` 与 `dsh-model-deck:skin`；真实模型选择器的推理等级滑轨即时换肤。
- 设置页的实时预览复用插件的真实 `buildRail()` 运行时：264×30 轨道 / 34px 星球，8 档 `Default / Off / Minimal / Low / Medium / High / XHigh / Max`，可鼠标拖动与键盘操作。
- 原生/渐变模式使用 24px 白钮；星球模式保持 34px 星球与对应材质填充。
- `client.js` 243,119 字节，SHA256 `080BA20BE6103BCF8113003A4F0D2A9E477454B422FEEAA7772394E4539CDF3B`；V0.0.23 已建快照并安装。

## 0.0.22 — 2026-11-24

- 修复 V0.0.21 星球滑轨的圆钮定位：`.dmk-effort__knob` 的 `left` 与 `.dmk-effort__fill` 的 `clip-path` 中 `calc(... * var(--dmk-ratio, 0))` 的 fallback 会让 Chromium 把整条声明按无效处理（`left:auto`，圆钮停在轨道右端）；改为 `var(--dmk-ratio)` 后，0/0.25/0.5/0.75/1 的 left 分别为 17/74.5/132/189.5/247px（264px 轨道）。
- `client.js` 222,236 字节，SHA256 `7AE03EF146BE951666F41C93D246F99EA9E75B946B07D5E60F07C9AA2F1B7572`；34px 圆钮、30px 轨道、行星映射与 01 薄雾填充均保持 V0.0.21 行为。

## 0.0.21 — 2026-11-24

- **内置星球滑块**：推理等级滑轨的圆钮改为 34px canvas 星球（30px 轨道），Default/Off 显示 04 斜轴白色虚线空球，Low 显示月球、High 显示地球、Max 显示太阳；方块填充段改为对应星球的表面材质，Off 使用 01 薄雾。
- 星球支持 10s/圈自转；按档位标签映射，兼容 4 档模型与 Default + 7 efforts 的 8 档模型（Default/Off→空球，Minimal/Low/Medium→月球，High/Xhigh→地球，Max→太阳）。
- 行星贴图来自 Solar System Scope（CC BY 4.0），已内联为 data URI，详见 `skins/001-planet-slider/`。
- `client.js` 222,242 字节；已用复刻台验证 4 档/8 档行星映射、34×34 圆钮、264×30 轨道与填充 data URI。V0.0.21 已建快照并安装，完整包位于 `v0.0.21`。
- 修复 V0.0.20 重启后仍显示普通白色圆钮的问题（V0.0.20 只有色阶逻辑，没有星球渲染代码）。

## 0.0.20 — 2026-11-24

- 推理等级滑轨改为**色阶数 = 档位数**：`spectrumCss(count)` 按档位数生成停靠点，`levelColor(index, count)` 把档位映射到色带，`glowColor(ratio, count)` 按档位插值，保证圆钮颜色与脚下色带一致。
- 已用复刻台验证 2–7 档停靠点数量与逐档色带 / 光圈 rgb 一致；`round-25.mjs` 全量回归通过。
- `client.js` 50,315 字节；V0.0.20 已建快照并安装，完整包位于 `v0.0.20`。

## 0.0.19 — 2026-11-22

滑轨改成**跟手**：拖动时圆钮 1:1 跟着指针走，**松手那一刻**才吸附到最近的推理等级。

- **用户原话**：「我左右滑动的时候 发现滑块不跟手, 你优化下 滑块跟鼠标 只有松开鼠标的时候 滑块自动归位到对应的等级 或者你优化下 去网络上看看对应滑块有没有专门的写法 配色先别动 滑块实现方式 你查一下. 记得只能学习 不能完全复刻代码 就算复刻代码 也要带上原作者」。
- **为什么原来不跟手**：0.0.15 起，`pointermove` 里走的是 `preview(step)` —— 每一帧都把 `--dmk-ratio` 直接写成**最近档位的比例**。轨道宽 264px、7 档时每档约 40px，于是圆钮最多能落后指针 20px，手指动、圆钮「隔一会儿跳一格」。这不是性能问题，是**语义写错了**：把「指针的连续位置」和「落入的档位」混成了同一个值。
- **查了什么（只学写法，未复制任何代码）**：W3C Pointer Events（`setPointerCapture` 就是为自定义滑块准备的）、javascript.info 的 pointer events 一节（drag 中 thumb 严格水平跟随 `clientX - rect.left`）、ARIA APG 与 MDN 的 slider 角色（键盘 Home/End/±1、`aria-valuetext`）、javaspecialists.eu Issue148（原生滑块的手感就是「拖动时 thumb 自由跟手，松手才吸附到刻度」）、StackOverflow 54133545（用抓取偏移保证不跳）、Reddit webdev「red dot lag」（跟随类元素绝不能挂 transition）。结论：**没有引入任何第三方代码**，全部按这些通用写法自己实现，因此不需要署名——源码里也没有粘贴任何外部片段。
- **改法**：
  - 新增 `paintRatio(rail, ratio)`：只写 `--dmk-ratio` 和 `--dmk-glow`，**不碰** `rail.index` / aria-valuenow —— 拖动时圆钮与填充按指针的原始比例画，可以停在两档之间。
  - 「推理等级」行右侧的值、合成器胶囊、`aria-valuetext` 仍然跟着手走（0.0.15 的行为保留），但它是按「当前指针落在哪一档」算出来的**预览**，不再反过来约束圆钮的位置。
  - `ratioFromEvent()` 增加 `grabOffset` 与冻结几何：`pointerdown` 时量一次 `getBoundingClientRect()` 存进 `frozen`，`pointermove` 只做算术和写样式，**不再读 layout**（每次 move 强制 layout 会跟上一帧的样式写交错，这也是自定义滑块「追指针」的经典来源）。
  - 抓取判定改用圆钮**真实的盒子中心**（`knob.getBoundingClientRect()`）而不是按逻辑比例算出来的位置：吸附动画进行到一半时按下，两者会差几像素，用真实盒子才不会把圆钮瞬间拽走（实测跳动 −9.5px → −0.01px）。
  - `pointerup` / `pointercancel` 才调 `settle()`：`paintEffort()` 把 `--dmk-ratio` 写成最近档位，CSS 的 `clip-path`/`left` 过渡把圆钮滑过去。`pointercancel` 没有可靠坐标，用最后一次 move 的比例。
  - 拖动期间 `.dmk-effort__fill` 的过渡设为 `none`、圆钮只留 `box-shadow` 过渡（`left` 过渡关掉）—— 跟手类元素挂 transition 就一定是滞后；松手后过渡自动回来，于是「滑到位」有回弹感。
- **配色一个字没动**：七个 `--dmk-hue-*`、`--dmk-spectrum` 的色标位置、`glowColor()`、`clip-path` 的展开方式、尾段不画颜色（0.0.18 的修复）全部原样。
- **保留**：轨道 30px / `inset: 3px` / 圆钮 24px 行程 `12px + (宽 - 24px) × 比例` / 无刻度点 / 只读「推理等级」行 / 松手才提交一次 `select` / `prefers-reduced-motion` 关过渡 / 键盘 ←→↑↓HomeEnd 仍是逐档跳。
- **代价**：`client.js` 44163 → 47953 字节（+3790）。
- 自测（复刻台 `round-46.mjs`，7 档，轨道 left 774 / 宽 264）：
  - 拖动 14 个**非整档**位置（0.95 → 0.04），圆钮相对轨道的偏移与指针偏移**逐点相等，误差只有亚像素舍入（0 / −0.01px）**；
  - 同点旧版对照（`round-45.mjs`，同一批位置分别加载 V0.0.18 与 0.0.19）：**旧版只有 6 个离散位置、最大偏差 19.2px、平均 10.65px；新版 13 个位置、最大 0.01px、平均 0**；
  - 松开在 0.615 → 吸附到 `High`（0.6667），圆钮从 0.615 滑到 0.6667 用了 `left 0.15s` + `clip-path 0.15s`；
  - 拖动中 `cursor: grabbing`、`fill transition: none`、圆钮只有 `box-shadow 0.15s`；松手后恢复 `left 0.15s`、`clip-path 0.15s`、`cursor: pointer`；
  - 逐动画帧采样（`round-43.mjs`，100 帧）：指针与圆钮偏差平均 1.1px，帧与帧之间出现 47 个不同位置（旧版只有 6 个）；
  - 4 档模型同样 1:1 跟手（6 个点位误差全 0），松手吸附到第 4 号色 `--dmk-hue-4`；
  - 抓圆钮左边缘按下，圆钮跳动 −0.01px（改前 −9.5px）；
  - `round-25.mjs` 全量回归通过（滑轨在位、`order 4`、`dots 0`、只读锁、拖 Off/High、`End`/`Home` 四次 `select` 全部提交、关面板滑轨消失）；`round-34.mjs` 拖动实时回显通过（三处同步、松手提交一次、`Home` 回 `Off`）。
- 截图：`test\sheet-71-drag-old-vs-new.png`（同一指针位置：左 0.0.18 已吸附、右 0.0.19 停在指针处）、`test\sheet-72-dark-mid-vs-settled.png`（深色拖动中 vs 松手后）、`test\sheet-73-light-mid-drag.png`（浅色拖动中）。

## 0.0.18 — 2026-11-22

修 0.0.17 引入的**未达档位带颜色**问题：圆钮右侧（还没到的等级）不该有颜色。

- **用户原话**：「你有没有发现 bug，滑块的右侧不应该出现颜色　未达到的级别 不应该有颜色」，附三张真机截图（Minimal / High / Default 三档，红箭头都指着圆钮右侧那条淡彩色带）。
- **原因**：0.0.17 为了让「后面还有哪些颜色」可见，给未填充尾段加了一层 `.dmk-effort__rail::before`，用的是同一条渐变、`opacity: .18`。这在深色主题下只有淡淡一层，但到浅色主题就是一片明显的淡彩——而且从语义上讲是错的：**没达到的等级不该带着自己的颜色**，那等于把「还没发生的事」画成了已发生。
- **改法**：删掉 `.dmk-effort__rail::before` 整块（4 行 CSS），尾段回到轨道自己的中性底（`color-mix(in srgb, currentColor 6%, transparent)`）+ 1px 内描边。填充、色标位置、圆钮、光圈变色全部不动。
- **代价**：`client.js` 44294 → 44163 字节（−131）。没有新增任何规则。
- 自测（复刻台 `round-38.mjs`，7 档逐档，隐藏圆钮后取轨道像素）：
  - 深色尾段 7 档全部为 `rgb(46,47,52)`——就是轨道底色本身，与档位无关；填充侧仍是 `#6a99d3` / `#71a8fd` / `#9795fb` / … 逐档色标；
  - 浅色尾段 7 档全部为 `rgb(169,170,172)`，填充侧同样是逐档色标（`#4b85ec` / `#684eea` / …）；
  - `.dmk-effort__rail::before` 的 `content` 已是 `normal`（伪元素不再生成）；
  - `round-25.mjs` 全量回归通过（滑轨在位、`order 4`、`dots 0`、只读锁、拖 Off/High、`End`/`Home` 四次 select 全部提交、关面板滑轨消失）；
  - `round-34.mjs` 拖动实时回显通过（拖动中三处同步，松手提交一次）。
- 截图：`test\sheet-59-before-after.png`（左列 0.0.17 带淡彩尾段，右列 0.0.18 干净尾段，Minimal/Medium/Xhigh 三档对照）、`test\sheet-57-tail-fixed-dark.png`（修复后 7 档逐档）、`test\panel-58-minimal.png`。

## 0.0.17 — 2026-11-22

滑轨改成**整轨光谱**：轨道本身就是一条固定色带，「思考状态」不同时圆钮停在不同的颜色上。

- **用户原话**：「不同状态的进度条，当处于不同思考状态的时候进度条呈现不同颜色。我们现在先规划颜色，你列几个颜色方案先发给我看看」，看完六套对比图后说：「按这版生成迭代」——选的是 **F 方案（整轨光谱）**。
- **为什么不做「每档一个颜色块」**：档位数随模型变（本机 `DeepSeek V4.1 Flash cc` 现在就是 7 档），按档位硬配颜色，换模型就要重配一套，而且相邻两档的颜色跳跃没有连续性——看不出「这是同一根刻度上的不同位置」。整轨光谱把颜色变成位置本身：一条色带从灰走到红，圆钮站在哪就显哪个色，档位多少都成立。
- **改法**：
  - 色带写在 `.dmk-effort__track` 的七个自定义属性上（`--dmk-hue-0…6`），全部是平台 token：`static-neutral-500`、`static-blue-400`、`state-business-primary`、`state-done-primary`、`state-success-primary`、`state-warn-primary`、`state-error-primary`。浅色/深色主题因为用的是 alias token，自动跟着变。
  - `--dmk-spectrum` 把这七段拼成一条 `linear-gradient(90deg, …)`，**色标按「圆钮圆心」定位**（`9px` 起、`calc(100% - 9px)` 止，中间六等分）：7 档模型每档正好踩一个色标，4 档模型正好踩第 0/2/4/6 个，不会出现某个档位卡在两色之间。
  - `.dmk-effort__fill` 不再改 `width`，改成整条色带 + `clip-path: inset(0 <剩余> 0 0 round 999px)` 由左端展开。这样**色带在轨道上的位置永远不动**，拖动时是「遮罩往右拉开」，而不是「一条渐变色块被拉长」——后者会让颜色随进度漂移。
  - 未填充的尾段用同一条渐变 `opacity: .18` 打底（`.dmk-effort__rail::before`），还能看见后面是什么颜色，而不是一条灰槽；原轨道底色的 6% `currentColor` 与 1px 内描边原样保留。
  - 圆钮的 hover / 拖动光圈从固定品牌蓝改成**跟着当前色标走**：`paintEffort` 用 `glowColor(ratio)` 算出当前站位的颜色表达式写进 `--dmk-glow`（落在两个色标之间时用 `color-mix` 按比例混），所以高亮也不会出现「滑轨已经变红、光圈还是蓝」的错位。
- **保留**：轨道几何（30px 高、`inset: 3px`、填充左端 3px 起、圆钮行程 `12px + (宽 - 24px) × 比例`）、无刻度点、只读标签行、「拖动中实时回显三处」、松手才提交一次、`prefers-reduced-motion` 关过渡——全部没动。
- **代价**：`client.js` 41870 → 44294 字节（+2424）。纯 CSS 与一个 6 行的 `glowColor()`，没有新增 DOM 节点、没有新增依赖。
- 自测（复刻台 `round-36.mjs` / `round-37.mjs`，轨道宽 264、`inset 3px`）：
  - 深色 4 档（Off/Low/High/Max）拖满四档，取下圆钮正下方的像素：`#3c3e43`(灰底) → `#3c4558` → `#2c4a3b` → `#51373b`，与第 0/2/4/6 个色标一致；
  - 深色 7 档（Off/Minimal/Low/Medium/High/Xhigh/Max）逐档：填充实色 `#7f8186` → `#669de2` → `#74a9fe` → `#9d91fb` → `#3eb87f` → `#c7a61d` → `#f26849`，正是 neutral-500 / blue-400 / business / violet-400 / green-500 / amber-500 / red-400 七站；
  - 浅色 7 档同样逐档对上（`#7f8389` / … / `#a195b7` / `#b58e90`），说明 alias token 换肤生效；
  - 满档 `clip-path: inset(0 calc(0% + 9px) 0 0 round 999px)`、圆钮圆心 252 = 轨道右端 252，零溢出；`dots: 0` 仍然成立；
  - `round-25.mjs` 全量回归通过（`rail true / order 4 / index 3 / Max / dots 0 / lock locked`，拖 Off、拖 High、`End`、`Home` 四次 `select` 全部提交，关面板后滑轨消失）；
  - `round-34.mjs` 拖动实时回显回归通过（拖动中三处同步、松手 `High` 提交、`Home` 回 `Off`）。
- 截图：`shot-53-panel-xhigh-both.png`（深/浅两套面板，Xhigh 档并排）；逐档拼图 `sheet-d4.png` / `sheet-d7.png` / `sheet-light.png`；单档 `shot-49-dark-step0..6.png`、`shot-51-light-step0..6.png`。

## 0.0.16 — 2026-11-22

滑轨上的档位小圆点去掉，只留轨道、蓝色填充和圆钮。

- **用户原话**：「把小白点 去掉 (滑块保留)」，附真机截图，四个红箭头分别指着轨道的四个刻度点。
- **改法**：删掉 `.dmk-effort__tick` 那条样式与 `paintEffort` 里创建刻度点的整块循环；`buildRail` 的返回对象去掉 `ticks` 字段，`paintEffort` 改为把档位数写进 `rail.count`（拖动与键盘的 `rail.count` 依赖它）。共删 21 行，`client.js` 42770 → 41870 字节。
- **保留**：轨道、渐变填充、24px 白色圆钮、四档仍按等距吸附（`stepFromRatio` 不变），所以圆钮还是会停在四个位置上，只是不再画点。
- 自测（复刻台 `round-25.mjs` 全量回归）：`dots: 0`、`rail true / order 4 / index 3 / text Max / lock locked`；拖 Off、拖 High、`End` → Max、`Home` → Off 四次 `select` 全部提交；关闭后 0 个滑轨；重开仍是 locked。
- 截图 `shot-44-nodots.png`（满档）、`shot-45-nodots-drag.png`（拖到 1/3，面板值 `Low`）。

## 0.0.15 — 2026-11-22

拖动滑轨时，等级名跟着手指实时走：不再等松手才更新。

- **问题**：拖动过程中只有圆钮和蓝色填充在动（`--dmk-ratio`），而「推理等级」行右侧的值、合成器胶囊里的等级、`aria-valuetext` 都还是提交后的旧值；用户要低头看松手后的结果才知道自己停在哪一档。
- **改法**：`bindRail` 的 `preview(step)` 每走一步同时写三处 —— 根面板演示行右侧的值（`[class*="cellValue"]`）、合成器胶囊的等级槽（触发器里最后一个 `<span>`，只有模型真有档位时组件才渲染它，单 span 时不碰）、滑轨的 `aria-valuetext` 与 `title`。
- **为什么能直接写 React 的文本节点**：React 只在「渲染值变了」时重写文本。拖动期间 store 里的 `reasoningEffort` 还没变，组件重渲染出同一个旧值，React 认为 DOM 已一致、不会覆盖预览值；提交完成后再用 store 真值回写一次（`commitEffort` 末尾 `setTimeout(..., 120)`），被拒绝的选择不会留下从未发生的等级。
- **拖拽中的重绘保护**：提交后组件重渲染 → `scan()` → `syncEffort` 会 `paintEffort` 把圆钮弹回提交值，看起来像被拽回去。现在 `syncEffort` 在 `rail.dragging === true` 时跳过绘制，松手那一帧再对齐。
- **动效**：拖动时圆钮取消位移过渡（跟随手指无延迟），只有填充保留 90ms 线性过渡。
- 自测（复刻台 `round-34.mjs` / `round-35.mjs`）：
  - 按住不放：拖到最左 → 值/胶囊/aria 全为 `Off`；拖到 1/3 → `Low`；拖到 2/3 → `High`；拖回最左 → `Off`；
  - 松手（停在 2/3）→ 三处均为 `High`，`select` 收到 `{provider:'magpie', model:'deepseek-v4.1-flash-cc', reasoningEffort:'high'}`；
  - 拖动中途触发一次面板重渲染，预览值不被 store 弹回（`round-35.mjs`）；
  - `round-25.mjs` 全量回归通过（锁定行、拖动、键盘、关闭重开、无档位模型）。

## 0.0.14 — 2026-11-22

滑轨几何对齐：蓝色填充从轨道**最左端**起、左右与上方文字对齐、圆钮不再顶出右端，鼠标拖动后也不再留一圈焦点描边。

- **为什么**：0.0.12 的填充是从轨道内 13px 处才开始画的（那段留白本来是给圆钮的回旋空间），于是满档（Max）时左端露出一小截暗色，看起来像「没填满」；同时圆钮的行程也按 13px 算，满档时圆心落在 `宽-13`，24px 的钮会溢出轨道右端 11px。两端各留 13px 还有一个副作用：轨道比上面几行的文字还往外凸 3px。
- **改法**：轨道水平内边距 5px → 8px（与模型行 / 根面板行的 8px 对齐）；轨道内边距 `4px 13px` → `3px`；填充改为 `width: calc(9px + (100% - 18px) * ratio)`，左端固定在轨道内 3px，右端正好落在圆钮圆心；圆钮与刻度的行程统一为 `12px + (宽 - 24px) * ratio`；命中换算同步改成 `宽 - 24` / `- 12`。满档时填充右端 = 252、钮圆心 = 252、钮右缘 = 轨道右缘（264），零溢出。
- **焦点描边**：`:focus-visible` 的 3px 光环只在键盘聚焦时出现；`pointerdown` 会打上 `data-pointer="true"` 把它压掉，按方向键时再撤掉标记，键盘用户照常看得见焦点。
- 自测（复刻台 `round-28/29/30/31/32.mjs`，轨道宽 264，刻度 12 / 92 / 172 / 252）：
  - 满档：填充左 3、右 252，钮心 252，钮完整在轨道内（`knobInside: true`）；
  - 拉到 Off：填充左 3、右 12，钮心 12，钮贴着左端但不越界；
  - High（2/3）：钮心 172，与第 3 个刻度重合；
  - 鼠标拖动后 `data-pointer="true"`、`box-shadow` 只剩 1px 内描边（无外圈）；键盘操作后恢复 3px 光环。
- 备注：复刻台里 `getBoundingClientRect()` 读不到过渡中的中间值（后台渲染器不产帧，CSS transition 会冻在起点），量几何前要先注入 `transition: none`；真机有帧，动画正常。

## 0.0.13 — 2026-11-22

滑轨接管推理等级之后，上面那一行「推理等级」改成**只读标签**，那个只有五条文字选项的子面板不再出现。

- **为什么**：0.0.12 上线后，改推理等级有两条路——拖动滑轨，或点「推理等级 >」进子面板再挑一条。两条路通向同一件事，还留着旧入口只会让人以为「这里还有别的设置」。
- **改法**：滑轨存在时给那一行加 `data-dmk-effort="locked"`、`aria-disabled="true"`、`tabindex="-1"`，撤掉 `> `箭头（`> svg { display: none }`），并在捕获阶段吞掉它的 click / Enter。滑轨不出现时（模型没有推理等级、或档位不足 2 个）这些全部撤掉，原生入口原样恢复。
- **不是删掉那一行**：它是滑轨的标题（「推理等级 ─ Max」），删了滑轨就没有上下文；只去掉可交互性，排版与宽度不变。
- 自测（复刻台 `round-23/24/25/26.mjs`）：
  - 打开根面板 → `data-dmk-effort=locked`、`aria-disabled=true`、`tabindex=-1`、箭头 `display:none`；
  - 点这一行 → 仍是 `pane=root`、页面上只有 1 个面板（子面板没出现）；
  - 键盘 `Enter` 落在这行 → 同样不打开子面板；
  - 滑轨拖动 `Off / High / Max / Off` 四次提交全部生效，关闭重开滑轨仍在；
  - 把当前模型换成没有 `reasoning` 的模型 → 滑轨消失、行恢复 `tabindex=0` 与箭头，点它又能打开原生子面板（兜底没坏）。

## 0.0.12 — 2026-11-22

在根面板「推理等级」行下方加一条推理等级滑轨（厚胶囊轨道 + 圆钮 + 档位刻度），拖动或键盘直接改档，面板不关。

- **为什么**：原来改推理等级要点「推理等级 >」进子面板，再从四条文字里挑一条——两层跳转只为改一个连续量。滑轨把「看到当前档 → 换一档」压成一次拖动。
- **数据从哪来**：根面板只有当前档的文本（`span.cellValue`），档位列表只在用户打开子面板后才有 DOM。所以滑轨不刮 DOM，改为读浏览器端本来就有的服务：`uiSession.adapter.current` 拿会话 id → `modelDirectories.directoryFor(sessionId).store.getSnapshot()` 拿该模型 `reasoning.defaultEffort/efforts` 与当前 `reasoningEffort`。
- **提交**：拖动结束 / 按键后调 `directory.select({provider, model, reasoningEffort})`。走服务而不是点子面板的行，换来两件事：**不需要先打开子面板**、**改完面板不关**（组件只在它自己的 `settleSelection` 里关面板）。
- **只在模型真的提供推理等级时出现**：档位少于 2 个（含「没有 reasoning」）就不渲染滑轨，原生那一行保持原样。
- **样式全部走平台 token**：轨道底色 `color-mix(in srgb, currentColor 6%, transparent)`、填充用 `--dsw-alias-state-business-primary` 渐变、圆钮与刻度的对比色、`:focus-visible` 的焦点环都取自平台变量；`prefers-reduced-motion` 关过渡。
- 自测（复刻台 `round-21.mjs`，假 ctx 提供 `uiSession` + `modelDirectories`）：
  - 打开根面板：滑轨出现、`order:4` 排在推理等级行下方，`aria-valuenow=3`、`aria-valuetext=Max`、4 个刻度全亮；
  - 拖到最左 → `Off`，`select` 收到 `{provider:'magpie', model:'deepseek-v4.1-flash-cc', reasoningEffort:'off'}`；拖到 2/3 → `High`；键盘 `End` → `Max`、`Home` → `Off`；
  - 关闭面板后滑轨随之移除；把当前模型换成没有 `reasoning` 的模型再打开 → 滑轨不出现（原生行为）。
  - 修了一个自身回归：`ensureSurface` 早退时无条件 `detachRail`，导致根面板每帧被自己拆掉滑轨（扫描计数一度涨到 6 万+）；现在只在「面板里已经有模型列表」时才摘除。

## 0.0.11 — 2026-11-22

把根面板的「推理等级」挪到「启用智能体团队协作」下面。

- **为什么**：组件默认的次序是「模型 → 推理等级 →（插槽注入的）启用智能体团队协作」。模型和推理等级是同一件事的两个维度，会连着改；团队协作是另一类开关，夹在中间打断了这个顺序。
- **改法**：不改 DOM，只给根面板的三类行写 flex `order`——「模型」`1`、插槽注入的其余行（团队协作开关）`2`、「推理等级」`3`。选 flex `order` 而不是移动节点，是为了不碰 React 的节点顺序，也保留组件自己的 Tab 次序。
- 只在根面板生效；模型列表、推理等级面板不受影响。面板关闭或插件释放时清掉内联 `order`，不留残留。
- 自测（复刻台 `round-15.mjs`，在根面板里补一行 `role="menuitem"` 的团队协作行模拟真实结构）：
  - DOM 仍是 `模型 > 推理等级 > 启用智能体团队协作`；
  - 视觉变成 `模型 > 启用智能体团队协作 > 推理等级`，`order` 依次为 `1 / 3 / 2`；
  - 进入模型列表再返回，顺序仍正确；关闭面板后所有 `order` 都清空（`released: true`）。
- `round-10.mjs` 手风琴七项回归全过。

## 0.0.10 — 2026-11-22

修「展开 Magpie 时，另一个父供应商 `DeepSeek 账号` 的条目出现在它的模型列表里」。

- **根因**：0.0.7 为了给常驻条留位置，把「父条目行」的显示条件写成了「搜索时或**自己被展开时**隐藏」。展开 Magpie 时，只有 Magpie 自己的父条目行被隐藏，`DeepSeek 账号` 那一行仍按「未展开」的规则显示，于是留在列表里，夹在 Magpie 的模型中间。
- **改法**：父条目行只在**整个列表是折叠态**（没有任何供应商展开、且不在搜索）时显示；只要有供应商展开，所有父条目行一律隐藏，列表里只有该供应商的模型。模型行的显示条件不变。
- 自测（复刻台 `round-14.mjs`）：
  - 折叠态 → `DeepSeek 账号`、`Magpie` 两行，0 模型；
  - 展开 Magpie → 父条目行 **0 行**、5 个 Magpie 模型、常驻条 `Magpie`；
  - 改为展开 `DeepSeek 账号` → 父条目行 **0 行**、2 个模型、常驻条 `DeepSeek 账号`；
  - 再收起 → 两行父条目回来。
  - 断言 `noForeignCaption: true`，并检查展开的分组内部没有任何父条目行。
- `round-10.mjs` 手风琴回归同步复跑通过（T2 的 `captions` 也从 1 行变为 0 行，正是本次修复的预期变化）。
## 0.0.9 — 2026-11-22

修「根面板（模型 / 推理等级 / 开关）比模型列表窄一截」。0.0.8 只把**模型列表**固定在 261px，弹出的第一层根面板仍按自己的内容宽度显示，所以打开时先窄、点进模型才变宽。

- **改法**：把宽度从「模型列表自己的下限」提升为**整个选择器共用的一条宽度**。根面板、推理等级面板、模型列表面板读同一个值，`min-width` 与 `max-width` 同时钉住，三屏看起来是同一块面板。
- 默认宽度 288px（平台菜单自身的常规宽度）；真实内容更宽时按最宽的那一屏抬升，上限 `min(420, 窗口宽 − 24)`；窗口变窄不会被撑破。
- 宽度记在 `localStorage`（键 `dsh-model-deck:pane-floor`），这样即使在**本会话第一次打开**时，根面板也直接是正确宽度，不会先窄一下再被模型列表拉宽。
- 面板关闭时清掉内联的 `min/max-width`，不残留。
- 自测（复刻台）：`round-13.mjs` 清空存储后从零打开——根面板 288、模型 288、返回后根面板 288，`panelClipped: false`、`clippedChildren: []`、`sameWidth: true`；`round-12.mjs` 四屏宽度全部 288、`rootMatchesModel: true`；`round-10.mjs` 手风琴七项回归全过。
## 0.0.8 — 2026-11-22

修「折叠态面板窄、展开态面板宽」的宽度跳变。折叠后只剩两行父条目，面板按内容宽度收窄；一点开某个提供方，长模型名把面板撑宽，看起来就是面板忽宽忽窄。

- **改法**：面板宽度取「所有分组都展开、且子行带 19px 缩进」时的自然宽度作为下限（`menu.style.minWidth`），只算一次；折叠、展开、切换提供方、搜索都保持在同一个宽度。
- 测量时先把父条目行藏起来、把所有分组和缩进还原成最宽形态，量完立刻复原，用户看不到中间态。
- 宽度上限取 `max(240, window.innerWidth - 24)`，窗口变窄时不会撑破面板；窗口尺寸变化后重新测量。
- 关闭面板（`forget`）时清掉 `minWidth`，不留内联残留。
- 自测（复刻台 `round-11.mjs`）：折叠 261px、展开宽供应商 261px、再折叠 261px、展开窄供应商 261px、搜索 261px，`sameWidth: true`；`round-10.mjs` 手风琴七项回归全过。
## 0.0.7 — 2026-11-22

修「展开后父条目被模型行盖住时点不到、一点就穿透选中下面的模型」。0.0.6 的坐标拦截在真实组件上没有生效，这一版换掉做法，而不是继续加固。

- **根因**：0.0.5 / 0.0.6 把父条目行塞进它自己的分组内部吸顶，它必然压在自己的模型行上。浏览器把这一下点击记到哪一行由绘制与命中顺序决定，插件说了不算；捕获阶段按坐标拦截也不可靠。
- **改法**：不再让任何东西压住模型行。展开时父条目被移出滚动列表，挂进面板内容列、紧贴列表上沿，成为一条常驻条；模型只在它下方的滚动区里滚，滚到条的下边缘就被裁掉。
- **结果**：点条 = 折叠该提供方，面板保持打开；收起后回到顶部条目列表，再点父条目又能展开。条右侧显示「收起」，点整条都生效。
- 展开 / 收起时列表滚回顶部，避免收起后还停在原来滚过的位置。
- 自测（复刻台 `round-10.mjs`）：① 折叠态 2 条父条目、无条、0 模型；② 展开后条可见、`title = Magpie`、在滚动区外、5 行模型、分组标题隐藏；③ 补到 23 行再滚（`scrollTop 490`），条的 rect 前后都是 `607–641`，条下沿正好是列表上沿 `641`，`elementFromPoint` 命中的是条；④ 点条 → 折叠、`pane` 仍是 `model`、模型命中计数 0；⑤ 再点父条目 → 重新展开；⑥ 搜索 → 条隐藏、两组平铺 23 行；⑦ 点返回 → 回到根面板。
## 0.0.6 — 2026-11-21

修「展开后父条目行盖住模型时点不动、或者点了会选中压在下面的那个模型」的交互 bug。

- **按位置判定，而不是信事件目标**：展开状态下，只要 `pointerdown` 的坐标落在父条目行的矩形里，就一律算「点父条目」——捕获阶段 `preventDefault + stopPropagation` 并折叠，同时把紧随其后的 `click` 也吞掉（500ms 窗口）。这样不管底下压着哪一行模型、浏览器把事件记到谁头上，都不可能误选模型。
- **双保险**：同一个守卫既挂在列表视口（`[role="menu"]`）上，也挂在面板外壳（`[data-menu-material]`）上；点击若落在视口之外的壳层（材质/遮罩层），那条路不经过视口，照样能被认出来。
- **收起后能立刻再点开**：如果折叠让父条目行滚出了视口，`scrollIntoView({block:'nearest'})` 把它带回可视区；焦点移动改用 `focus({preventScroll:true})`，点父条目不再让列表跳动。
- 自测（复刻台 `round-09.mjs`）：①点在父条目行上 → 折叠，模型零命中（`captured 0 / delivered 0`）；②点父条目下方真正的模型行 → 正常投递（`captured 1 / delivered 1`）且保持展开；③再点父条目 → 收起；④点在面板外壳材质层、但坐标在父条目行矩形内 → 同样折叠（`pointerDownCancelled: true`）。

## 0.0.5 — 2026-11-21

把「点父条目换成单独一页」改成**手风琴式展开**：父条目原地弹开它自己的模型，展开的那一行吸在列表顶部，模型从它下面滚过去。

- **行为变化**：点父条目不再替换整片列表，而是在它下面直接展开该提供方的模型（分组标题隐藏，模型行右侧缩进 19px）；再点一次收起。同时只展开一个提供方，点另一个会自动换过去。
- **父条目置顶**：展开时父条目行被放进该提供方分组内部（`position: sticky; top: 0; z-index: 2`），吸在滚动视口顶部，读到本组最后一行才随组一起离开；填充色用平台自己的 `--dsw-alias-menu-group-header-fill`（和原生 sticky 分组标题同一支 token），所以模型是**从它下面滚过去，而不是盖住它**。
- **返回行精简成一条**：手风琴不再有「退回父条目列表」这一层，返回行固定是「← 返回」（回「模型 / 推理等级」根面板），仍钉在搜索框下面、不参与滚动。
- **动画副作用修复**：展开时给分组 190ms 纯淡入。原先动画结束后仍挂在元素上，整段子树留在合成层里显得偏淡；现在 `animationend` 与实际时长 +150ms 的兜底定时器都会把它摘掉（窗口不可见时动画可能停在第一帧，兜底保证不会一直透明）。
- **搜索不变**：有搜索词时退回平铺，父条目行隐藏、分组标题恢复；清空后回到手风琴。
- 自测：顶层 2 个父条目、0 行模型；展开 `Magpie` 后该分组可见、标题隐藏、父条目行 `position: sticky` / `top: 0` / `z-index: 2` / 填充 token 就位、子行缩进 19px；补 18 行后滚到底（`scrollTop = 565`），父条目行 top 仍等于滚动视口 top（`stuck = true`），`elementFromPoint` 命中的是它自己（未被覆盖）；收起后行回到列表、分组隐藏；搜索到 25 行平铺；清空恢复手风琴；「← 返回」仍能回到根面板。

## 0.0.4 — 2026-11-21

让返回行在每一层都出现，并且始终钉在搜索框下面。

- **新增**：父条目列表（顶层）也有一条返回行，位于搜索框正下方、不随列表滚动；内容随层级变化——provider 内是「← 全部提供方」（回父条目列表），顶层是「← 返回」（回「模型 / 推理等级」根面板）。
- **实现**：「← 返回」不自己重画根面板，而是把一次 `Escape` 键事件交给组件本身——`ModelSelect.tsx` 的 `onRootKeyDown` 本来就是「先退出钻取面板、再关面板」，`back('model')` 会切回根面板并把键盘交还给对应行。合成事件经组件自己的 React 子树冒泡，和它真实的键盘路径一致。
- 搜索过滤时返回行同样可见（不再隐藏）；从 provider 内点返回会先清空搜索词，再回到父条目列表，避免「回到顶层但列表还是平铺」的错位。
- 顶层新增返回行时也走同一套 190ms 淡入，和钻取切换的过渡一致。
- 自测：顶层返回称号「← 返回」且可见；点击后组件收到 Escape（`defaultPrevented = true`）并切回根面板，注入节点无残留；重新打开面板仍正确折叠；provider 内称号「← 全部提供方」；搜索时 7 行平铺且返回行仍在；点击后搜索词清空并回到父条目列表。

## 0.0.3 — 2026-11-21

修「往下滚动时『← 全部提供方』被滚走」。

- **原因**：返回行插在滚动视口（`[role="menu"]` 的 `.groups`）内部，跟着列表一起滚。
- **改法**：返回行改挂到面板的内容列（滚动视口的父元素），排在列表正上方，本身不参与滚动；未钻取时仍 `display: none`。
- 没有新增任何样式，只是位置变化。
- 自测：填充 25 行模型后滚动 `scrollTop = 600`，返回行 `getBoundingClientRect().top` 前后不变；点返回仍回父条目列表。

## 0.0.2 — 2026-11-21

修掉点「模型」时的一帧闪烁，并给视图切换加了过渡。

- **闪烁修复（bug）**：折叠原来挂在 `setTimeout(..., 60)` 上，React 提交后到定时器触发之间会画出一帧完整平铺列表，于是看到「先父+子、再瞬间缩成父条目」。现在折叠直接在 `MutationObserver` 回调里同步执行（微任务，早于下一帧绘制），平铺列表不会再被画出来。
- **过渡动画**：父条目出现 170ms `dmk-deck-in`（淡入 + 上移 4px），返回行与钻取后的提供方列表 190ms `dmk-deck-fade`（纯淡入；提供方容器里有 `position: sticky` 的标题，避免 transform 破坏吸顶）。`prefers-reduced-motion: reduce` 时全部关闭。
- **清理**：面板关闭后从观察集合里移除（`menu.isConnected` 判定），不再随开关次数累积节点引用。
- **选择器放宽**：面板锚点不再依赖 `[role="group"]`，改由「内部存在 `[role="menu"]` 且至少有 2 个带模型行的分组」判定，DSH 改 role 时不会静默失效。

## 0.0.1 — 2026-11-21

首个版本。

- 按 provider 把平铺的模型列表折成父条目（名称 + 模型数量）。
- 点父条目进入该 provider 的子模型列表，顶部有「← 全部提供方」返回行。
- 搜索框有内容时自动退回平铺；清空后回到之前所在层级。
- 只有一个 provider 时不折叠。
- 父条目 / 返回行均为真实模型行的克隆，不引入新样式。
