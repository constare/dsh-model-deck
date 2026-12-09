# 002 · Gradient（渐变）

内置第二套皮肤，状态：**已登记，待皮肤加载器接入**。它保存的是 DSH「推理等级」滑轨外观，基于 V0.0.19 的几何与配色，色阶逻辑由 V0.0.20 的 `client.js` 提供。

## 外观

- 轨道：30px 高，内边距 3px，连续光谱（中性灰 → 蓝 → 紫 → 绿 → 琥珀 → 红）
- 色阶：色阶数 = 模型档位数（V0.0.20 逻辑）；未达到的档位不染色
- 圆钮：24px 白色实心圆，拖动时 1:1 跟手，松手吸附到最近档位
- 光晕：圆钮光晕取当前档位颜色

## 实现来源

- `gradient.css`：V0.0.19 滑轨样式的完整快照（来自 `client.js` 的 `EFFORT_CSS`）
- `02-dsh-model-deck\client.js`：`EFFORT_CSS`、`spectrumCss(count)`、`levelColor(index, count)`、`glowColor(ratio, count)`
- 当前安装版本：V0.0.22（星球滑块，含圆钮定位修复）；`gradient.css` 是独立的渐变皮肤快照，待皮肤加载器接入

## 接入

1. 皮肤加载器实现后，按 `skin.json` 的 `id` 识别本皮肤。
2. 渐变皮肤不需要额外贴图；加载时复用 `client.js` 现有的光谱逻辑即可。
3. 未经用户确认，不改 `client.js`、不装真机。
