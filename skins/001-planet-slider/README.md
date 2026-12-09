# 001 · Planet Slider

内置第一套皮肤，状态：**已接入 V0.0.22**（V0.0.21 基础上修复圆钮定位）。推理等级滑轨的圆钮显示 34px 自转星球；Default / Off 为 04 斜轴白色虚线空球，Low 为月球，High 为地球，Max 为太阳。

## 已定方案

- 档位：Default / Off / Low / High / Max（5 档；真实 8 档模型按标签映射）
- 月球：M4「侧光月面」程序化填充
- 地球：W3「碧蓝·晴日」海洋瓦片（`W3-base.png` + `W3-foam.png`）
- 太阳：T7「白热核心」岩浆瓦片（`T7-base.png` + `T7-glow.png` + `T7-shine.png`）
- Off：04 斜轴白色虚线空球 + 01 薄雾填充
- 换球：01 交叉淡入
- 填充边界特效：**不启用**；换材质直接切当前 `.fill`
- 转速：按档位驱动，不按真实天文周期

## 参考与素材

- 早期设计稿：离线 lab 页面（不随包分发）
- 源模板：离线 planet 模板（不随包分发）
- 生成脚本：`build_planet_lab.py` 与 `build_planet_client_assets.py`（离线运行，不随包分发）
- 当前实现资产：`assets/`（`moon-tex.jpg` / `earth-tex.jpg` / `sun-tex.jpg` / `moon-fill.png` / `earth-fill.png` / `sun-fill.png`），base64 已内联到 `client.js`
- 行星贴图授权：Solar System Scope，CC BY 4.0（发布时必须署名）
