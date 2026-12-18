<div align="center">
  <img src="assets/screenshots/01-skins.png" width="100%" alt="星球滑块、青花瓷、凝霜极光、透明水晶四款皮肤下的推理等级滑轨，左半深色、右半浅色" />
</div>

# dsh-model-deck

把模型选择器折成「一个提供方一行」，把推理等级换成一根能拖着走的滑轨，滑轨有 24 款皮肤。

> Provider-grouped model picker with a draggable reasoning-level rail and 24 skins for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness).

[![GitHub stars](https://img.shields.io/github/stars/constare/dsh-model-deck?logo=github)](https://github.com/constare/dsh-model-deck) [![npm](https://img.shields.io/npm/v/dsh-model-deck)](https://www.npmjs.com/package/dsh-model-deck) ![version](https://img.shields.io/badge/version-0.0.119-blue) ![license](https://img.shields.io/badge/license-MIT-green) ![DSH](https://img.shields.io/badge/DSH-%3E%3D0.3.0--rc.1%20%3C0.4.0-8b5cf6)

维护者 / Maintainer：GitHub [@constare](https://github.com/constare) · npm [~constare](https://www.npmjs.com/~constare) · 仓库 [constare/dsh-model-deck](https://github.com/constare/dsh-model-deck) · 包页 [npmjs.com/package/dsh-model-deck](https://www.npmjs.com/package/dsh-model-deck)

## 装上以后

- **模型菜单**不再是几十行的平铺列表：一个提供方一行，点开才列出它自己的模型，顶部留一行「返回」。
- **推理等级**从下拉框变成一根滑轨：拖、点轨道、按方向键都能改，档位多的时候刻度自动变密。
- **皮肤** 24 款，青花瓷、极光、像素猫、彩虹泡泡都有。模型菜单里就写着当前用的是哪一款，点它能直接在菜单里翻皮肤、搜索、换肤；设置页里还能逐款预览、导入你自己写的 CSS，或者让它每次启动 DSH 时自己换一款。
- **语言**：设置 → 其他设置 → 更多设置 → 语言，右侧是自然宽度的下拉按钮（文案按内容收缩，chevron 在按钮内），可选「跟随DSH / 中文 / English」。默认「跟随DSH」= 跟随 **DSH 当前语言**：DSH 为中文时显示中文，DSH 为英文时显示 English，DSH 为日 / 法 / 德等其它语言时也显示 English；手动选中文或 English 则不管 DSH 是什么语言都固定显示。选择会被记住（`localStorage` 的 `dsh-model-deck:language`），升级插件不会丢。
- **主题**：设置 → 滑块设置 → 主题。目前只提供「默认」主题（版式 + 静态皮肤卡片），滑块皮肤独立设置：主题页 Hero 预览的滑块可以拖动（模拟实机；模型 / 皮肤 / 团队开关等行只是展示，不能点），拖动 / 键盘调整时「推理等级」这一行会跟着滑轨实时显示当前档位（只改预览，不改真实会话）；两处预览滑轨和「皮肤」行会实时跟随你当前选的皮肤（透明水晶显示为「默认」，其它皮肤按名字显示），并跟随 DSH 深浅色；总开关开着主题一直是「当前主题 · 使用中」，点「查看皮肤 →」直达皮肤页。主题卡片按两列排列（一行可放两个主题）。
- 皮肤只换模型菜单里那根滑轨的样子，DSH 其它界面不动；深色和浅色主题都跟着走。

## 安装

**插件市场**：DSH 设置 → 插件 → 插件市场，搜 `dsh-model-deck`，点安装。

**命令行**（`<profile>` 桌面端填 `desktop`，Web 端填 `web`）：

```bash
dsh plugin --profile <profile> add dsh-model-deck
```

包发在 npm 上，也可以直接从 GitHub 装：

```bash
dsh plugin --profile <profile> add github:constare/dsh-model-deck
```

**本地目录**：DSH 设置 → 插件 → 添加插件，选解压后的文件夹。

装完要**完全退出 DSH（连托盘图标一起退）再启动**——插件的前端代码只在启动时加载一次。

需要 DSH `>=0.3.0-rc.1 <0.4.0`（带 Web 客户端；0.3.0-rc.3 实测）和 Node.js 20 以上。没有构建步骤，没有运行时依赖。

## 更新

市场里「插件 → 已安装」会标出「有新版本」，点「立即更新」；也可以用「全部更新」一次升完。命令行重跑一遍上面的 `add`（或写 `dsh plugin --profile <profile> add dsh-model-deck@latest`）效果一样。刚发布不到一天的版本市场会先按住，点「立即更新」可以立刻装。

更新只换插件本体：你自己导入的皮肤放在 `<DSH_HOME>/dsh-model-deck/skins/`，更新和卸载都不会删除这个目录，重新安装后会自动读回；随机模式、皮肤池和界面语言存在浏览器 `localStorage`，也不会被动。只有你在界面里点「删除」，或手动删掉 `<DSH_HOME>/dsh-model-deck/skins/<id>/` 这个子文件夹，皮肤才会消失。

## 卸载

```bash
dsh plugin --profile <profile> remove dsh-model-deck
```

重启 DSH 后生效。导入的皮肤还留在 `<DSH_HOME>/dsh-model-deck/skins/`，重新安装插件后会自动读回；不要了在界面里删除，或直接删掉对应的 `<id>/` 子文件夹。

## 皮肤

内置 24 款。`native`（极简）、`amethyst`、`rose` 写在 `client.js` 里，其余 21 款是 `skins/` 下的独立文件夹，每个由一个 `skin.json` 和一段 CSS 组成（星球那款另外带了贴图）——想自己写皮肤，照着改一个就行。

<details>
<summary>全部 24 款</summary>

| 名称 | id | 分类 | 样子 |
| --- | --- | --- | --- |
| 极简 | `native` | 基础 | 宿主原样，不加装饰 |
| 渐变 | `gradient` | 基础 | 七段光谱，只填到当前档位 |
| 星球滑块 | `planet` | 星球 | 贴图星球当滑块，海洋填充；九档九颗星 |
| 极光星云 | `nebula` | 星球 | 深空星云，紫粉和青色缓慢流动 |
| 光子环 | `photon` | 星球 | 近黑底上一圈暖白光环，一道亮弧绕着跑 |
| 全息镭射 | `holo` | 光效 | 银色基底加流动彩虹膜，滑块是转动的色环 |
| 极光 | `aurora` | 光效 | 深空里的绿紫极光幕 |
| 极光丝绸 | `silk` | 光效 | 梅紫丝绸，高光里有极光在流 |
| 棱镜 | `prism` | 光效 | 白色棱镜切出七色光带 |
| 镭射碎钻 | `shard` | 光效 | 黑玻璃上 32 片碎钻，右半蔚蓝，斜向扫光 |
| 镭射碎钻-紫晶 | `amethyst` | 光效 | 碎钻配色换成紫晶 |
| 镭射碎钻-玫红 | `rose` | 光效 | 碎钻配色换成玫红 |
| 凝霜极光 | `frost` | 光效 | 磨砂玻璃轨道，冷青紫极光幕，玻璃珠滑块 |
| 像素彩虹猫 | `nyan` | 像素 | 8-bit 猫拖着六色彩虹尾巴 |
| 像素彩虹糖 | `candy` | 像素 | 糖果色像素条 |
| 像素云朵 | `cloud` | 像素 | 蓝天和飘动的像素云 |
| 彩虹泡泡 | `bubbles` | 像素 | 粉紫泡泡往上飘，撞到边就破 |
| 彩绘玻璃 | `glass` | 玻璃 | 饱和色的铅条花窗 |
| 蛋白石 | `opal` | 玻璃 | 乳灰底上二十来点变彩 |
| 盐湖结晶 | `salt` | 玻璃 | 白色龟裂盐壳，凹陷处是淡青卤水 |
| 青花瓷 | `porcelain` | 玻璃 | 白釉轨道，钴蓝釉下青花波浪横向漂移 |
| 透明水晶 | `crystal` | 玻璃 | 几乎全透明的玻璃管，填充是棱镜色散 |
| 虹彩贝母 | `nacre` | 玻璃 | 珍珠白贝母轨道，虹彩填充缓慢流动 |
| 月光石 | `moonstone` | 玻璃 | 乳白月光石轨道，蓝色月光效应缓慢漂移 |

</details>

### 自己写皮肤

一个文件夹，一个 `skin.json`，一段 CSS：

```
<DSH_HOME>/dsh-model-deck/skins/<id>/
  skin.json   { "id": "my-skin", "name": "我的皮肤", "style": "skin.css" }
  skin.css    规则写在 .dmk-effort[data-dmk-skin="user-my-skin"] 下面
```

在设置页「导入」页签里选文件夹或 `.zip` 导入。导入的 CSS 会先过一遍检查：不许 `@import`、不许远程 `url()`、不许 `expression()` 和 `javascript:`、不许改 `html` / `body` / `:root` / `*`。id 只能用小写字母、数字和连字符。

## 已知限制

- 插件画在宿主 DOM 上，认的是结构锚点（`[data-menu-material][style*="--dsh-model-anchor"]`、`button[role="menuitem"]`、`[role="menuitemradio"]`）。宿主把模型菜单改了结构，折叠会退回宿主原生的平铺列表，不会把菜单弄坏。
- 展开的提供方不会记住，每次打开菜单都从折叠状态开始。
- 宽度由根面板和模型面板共用，默认 300px，上限 420px。
- 打开皮肤文件夹由宿主进程完成，只在桌面端可用，远程浏览器会话里不行。
- 重启入口：Windows 依赖桌面端装好的重启脚本；macOS 使用原生 helper 自动退出并重开（无需额外安装，日志在 `~/.dsh/dsh-model-deck/restart.log`）。其它环境点「重启」只会提示手动重启，不会发请求。
- 语言切换覆盖本插件自己的界面、内置皮肤名称 / 描述、菜单与弹窗；DSH 宿主的模型名、侧栏和设置框架等自带文字仍跟随 DSH 自己的语言。根模型菜单的「模型 / 推理等级 / 智能体团队协作」行标签会按插件语言本地化（Model / Effort / Agent teamwork）。

插件市场展示的 3 张截图在 [`screenshots.json`](screenshots.json) 里声明。


## 支持

这个插件免费、MIT 开源，没有广告、没有账号、不收费也不会收费。

如果它刚好合你的用，可以[在爱发电上支持我](https://afdian.com/a/constare)—— 支持新的皮肤和修复bug。

不方便花钱也没关系：给个 star、转发一下、或者遇到问题报个 issue，都是支持。

另外您的star,就是我最大更新的动力,万分感谢.

## 许可证

代码 MIT，见 [LICENSE](LICENSE)。`skins/001-planet-slider/assets` 里的星球贴图来自 [Solar System Scope](https://www.solarsystemscope.com/textures/)，CC BY 4.0；其余皮肤全部是纯 CSS，运行时不下任何外部资源。

安全漏洞请按 [SECURITY.md](SECURITY.md) 私下报告。

---

**English.** `dsh-model-deck` folds the DSH model picker into one row per provider and turns the reasoning-level control into a draggable rail with 24 built-in skins, plus your own CSS skins, a random-skin mode and a settings page for all of it. Install it from DSH settings → Plugins → market, or run `dsh plugin --profile <profile> add dsh-model-deck`, then restart DSH. Update from the market's installed list or by re-running the same command. Your imported skins live outside the plugin package under `<DSH_HOME>/dsh-model-deck/skins/`, so updates and uninstalls keep them and a reinstall picks them up automatically; they disappear only when you delete them in the UI or remove their folder. Imported settings are never touched. MIT, with planet textures under CC BY 4.0.
