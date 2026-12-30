# 亡灵杀手：夏侯惇（Undead Slayer · PixelFX Roguelite）

一款致敬《亡灵杀手：夏侯惇》（*Undead Slayer*）手感的 **2.5D 像素风动作肉鸽网页游戏**。  
战斗特效直接由开源项目 **[patch-gg/pixelfx](https://github.com/patch-gg/pixelfx)**（244 种纯代码像素特效，MIT 协议）实时驱动，零外部贴图资源，打开浏览器即可畅玩！

---

## 核心特色

- **47 款精选纯代码像素特效实时合成**：刀光斩击、双刃十字、旋风斩、重劈裂地、烈焰火环、天降陨星、霜寒新星、极冰地刺、雷霆万钧、奔雷连锁、破阵黑洞、幽魂髑髅、冥爪拘魂、神罚天雷、黑白斩帧、格挡弹反火花、魂玉拾取等，通过自定义三国水墨配色板实时重染色。
- **内置「特效工坊（PixelFX Lab）」**：主界面一键进入，可点击画布任意位置测试全部已集成的 `pixelfx` 特效，并支持实时切换配色、镜像翻转与夏侯惇参考站位。
- **动作手感（FSM + 输入缓冲 + 顿帧 + 瞬闪弹反）**：
  - 优先取消链：`瞬闪 > 绝技 > 蓄力重劈 > 三段普攻 > 移动`
  - `0.16s` 输入缓冲 + 命中顿帧（Hitstop）+ 方向震屏 + 残影拖尾 + 敌方红圈前摇预警
  - **攻击令牌池（Attack Token）**：同时最多 3 名小怪发起进攻，配合软分离斥力，避免叠成一团瞬间秒杀
- **双操作模式**：
  - **键鼠动作模式**：`WASD` / 方向键移动，鼠标左键或 `J` 三段连斩（长按蓄力重劈），`空格` / `Shift` / 右键 瞬闪弹反，`Q` / `E` / `R` 释放绝技，`F` 切换自动普攻。
  - **经典单指模式**：按住拖拽控制走位，靠近自动连斩，双击瞬闪，长按原地蓄力重劈（致敬原版手游操控）。
- **深度肉鸽构筑（18 词条 + 4 流派羁绊）**：
  - 炎狱（Fire）、寒霜（Ice）、天雷（Lightning）、幽冥霸王（Shadow & Blade）四大流派
  - 凑齐双流派各 2 项词条自动激活羁绊：
    - **冰火融爆**（火 + 冰）：命中冰缓灼烧目标触发高能融爆
    - **雷炎天罚**（火 + 雷）：暴击额外降下金色天罚
    - **雷影瞬杀**（雷 + 冥）：完美瞬闪触发黑白斩帧与破阵突刺反击
    - **冰霜冥域**（冰 + 冥）：击杀召唤冥爪拘魂定身周边敌军
- **三幕战役 + 无尽炼狱 + 局外魂玉养成**：
  - 第一幕「长坂鬼蜮」→ Boss **亡灵华雄**
  - 第二幕「虎牢焦土」→ Boss **妖道张角**
  - 第三幕「赤壁冥渊」→ Boss **魔神吕布**（双形态狂暴）
  - 胜利后可继续挑战**无尽炼狱**，魂玉（`localStorage` 持久化）可在「魂玉营地」永久强化攻击、气血、暴击、速度与拾取范围。
- **程序化 Web Audio 音效**：刀剑破风、金属弹反、雷鸣爆破、五声宫商角徵羽升级磬音，无需下载任何音频文件。

---

## 本地运行与构建

```bash
git clone https://github.com/rh19980201/undead-slayer-xiahoudun.git
cd undead-slayer-xiahoudun

# npm 10/11 直接运行: npm install
# npm 12+ 需要显式允许 git 依赖:
npm install --allow-git=root

npm run dev      # 启动本地开发服 (http://127.0.0.1:4173)
npm run build    # 构建生产包到 dist/
npm run preview  # 本地预览构建产物
```

---

## 在线部署（GitHub Pages）

仓库已包含 `.github/workflows/deploy.yml`。推送到 `main` 分支后，在 GitHub 仓库的 **Settings → Pages → Build and deployment** 中选择 **Source: GitHub Actions** 即可自动构建并发布到：

`https://rh19980201.github.io/undead-slayer-xiahoudun/`

---

## 项目结构

```text
src/
├── audio/sfx.js          # Web Audio 程序化战斗音效
├── data/
│   ├── blessings.js      # 18 个肉鸽词条与 4 种流派羁绊
│   ├── meta.js           # 魂玉营地永久强化与 localStorage 存档
│   └── stages.js         # 敌人配置、3 大 Boss 与三幕波次表
├── game/
│   ├── engine.js         # 核心战斗引擎、FSM、AI、令牌池与渲染管线
│   └── eventBus.js       # 同步战斗事件总线（onHit/onCrit/onDodge/onKill...）
├── render/
│   ├── arena.js          # 暗黑水墨三国战场离线缓存与火盆光晕
│   └── sprites.js        # 夏侯惇 / 7 种亡灵小怪 / 3 位 Boss 像素精灵烘焙
├── styles/main.css       # 水墨青铜朱砂主题界面与响应式布局
├── ui/
│   ├── hud.js            # 主界面、HUD、三选一弹窗、营地与结算页
│   └── vfxLab.js         # 内置 PixelFX 特效工坊
└── vfx/
    ├── catalog.js        # 47 款 patch-gg/pixelfx 特效注册表与配色板
    └── fxManager.js      # 双帧（back/front）pixelfx 离屏合成与池上限管理
```

---

## 致谢与许可

本项目代码基于 **MIT License** 开源。

- 战斗视觉特效引擎与素材来自 **[patch-gg/pixelfx](https://github.com/patch-gg/pixelfx)**（MIT License），及其所引用的 **Hugo Duprez / Sprite Fusion** 开源像素特效（详见 [NOTICE.md](NOTICE.md)）。
- 仅作为学习与技术致敬项目，不含任何原版游戏资产。
