# 《英灵突围 3D / HERO RUSH 3D》V7.0

明亮卡通魔幻风 **真 3D 骨骼动画单手动作割草冒险** 手游。使用 **Three.js WebGL** 实时渲染 **15 个经优化打包的 CC0 1.0 KayKit 3D 角色与场景模型**（`public/assets/models.cwp`，单文件原子压缩仅 **1.93 MB**），支持 **浏览器/PWA 在线直玩**（手机竖屏全屏，桌面自动居中手机画框）与 **签名离线 Android APK**（零联网权限、零账号登录、100% 本地存档）。

- **在线试玩（GitHub Pages / 竖屏 PWA）**：https://rh19980201.github.io/undead-slayer-xiahoudun/
- **离线 Android APK 下载（Releases）**：https://github.com/rh19980201/undead-slayer-xiahoudun/releases/tag/v7.0.0
- **开源仓库**：https://github.com/rh19980201/undead-slayer-xiahoudun

## V7.0 核心亮点

- **单文件原子模型包，彻底杜绝丢怪黑屏**：将 15 个 GLB 打包为单文件 `models.cwp`（gzip + `fflate` 解压），带真实进度条与 4 次重试机制；修正 `sw.js` 防止网络异常时把 `index.html` 当作模型返回。
- **共享 82/82 骨骼跑步与死亡动画**：为全部 5 名英雄注入流畅 `Running_A`、`Walking_A`、`Death_A` 骨骼动画，配合程序化阳光石板贴图与柔和阴影圆盘。
- **一秒上手、爽快割草**：
  - **单指拖动移动 + 自动索敌攻击**：屏幕右下角仅保留 **`翻滚`** 与 **`大招`** 两颗高光立体按钮。
  - **3D 伙伴小队系统**：升级三选一可招募另外 4 名真实 3D 英雄并肩奔跑作战并升星（`★1 → ★3`）。
  - **6 大炫酷 3D 技能**：旋风圣斧、九霄落雷、陨炎爆轰、寒冰新星、穿云箭雨、圣光护盾。
  - **互动火药桶、黄金宝箱与红圈首领战**：5 大阳光/奇幻主题章节（`01 晨曦圣堡` → `05 星穹神殿`）+ 无尽模式。
- **永久养成与离线存档**：6 项永久天赋、5 名英雄解锁升级、`HR7:` Base64 存档码备份恢复。

## 桌面键盘快捷键

- `W/A/S/D` 或方向键：移动
- `Space`：翻滚闪避
- `E` / `Q`：释放大招
- `P` / `Esc`：暂停 / 继续

## 本地开发与打包

```bash
npm install
npm run dev              # 启动本地开发服务
npm run build            # 构建网页 / PWA 产物
./scripts/build-apk.sh   # 构建并签名零权限离线竖屏 APK
```

## 开源许可与致谢

- 项目代码遵循 [MIT License](./LICENSE)。
- 3D 模型来自 [KayKit Game Assets](https://kaylousberg.com/)（CC0 1.0），3D 引擎为 [Three.js](https://threejs.org/)（MIT），解压库为 [fflate](https://github.com/101arrowz/fflate)（MIT），详见 [NOTICE.md](./NOTICE.md)。
