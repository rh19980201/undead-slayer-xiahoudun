# 《幽冥三国》新增素材目录

本次新增原创 SVG 素材，统一采用暗黑三国、幽冥灵火与旧金属风格。所有素材均为透明背景矢量图，适合网页/PWA 横屏游戏缩放显示。

## 小兵 / 敌军

| 文件 | 用途 |
|---|---|
| `/assets/units/undead-infantry.svg` | 亡灵步兵 |
| `/assets/units/skeleton-archer.svg` | 骷髅弓箭手 |
| `/assets/units/ghost-spearman.svg` | 幽魂枪兵 |
| `/assets/units/armored-undead.svg` | 重甲亡灵 |

## 技能图标

| 文件 | 用途 |
|---|---|
| `/assets/skills/sword-aura.svg` | 剑气斩 |
| `/assets/skills/thunder-seal.svg` | 九天神雷 |
| `/assets/skills/fire-dragon.svg` | 炎龙灭世 |
| `/assets/skills/frost-domain.svg` | 万里冰封 |
| `/assets/skills/blood-ritual.svg` | 血神降临 |
| `/assets/skills/ghost-army.svg` | 百鬼夜行 |
| `/assets/skills/whirlwind-blade.svg` | 烈焰旋风 / 旋风刀刃 |

## 使用方式

HTML:
```html
<img src="/assets/units/undead-infantry.svg" alt="亡灵步兵">
<img src="/assets/skills/thunder-seal.svg" alt="九天神雷">
```

JavaScript:
```js
const enemyArt = '/assets/units/skeleton-archer.svg';
const skillIcon = '/assets/skills/fire-dragon.svg';
```

## 注意

这些文件是角色/技能的静态图标素材，不包含逐帧行走、攻击、受击动画。游戏运行时可先用于敌军展示、技能栏、图鉴和升级三选一界面；后续可再补充完整 Sprite Sheet 与战斗特效序列。
