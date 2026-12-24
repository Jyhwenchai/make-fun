# Emberfall Vale

一款开源的浏览器开放世界小游戏：在黄昏山谷中自由探索，点亮五座灯塔并赶在夜幕降临前返回村庄。本项目以 MIT 许可证开源（见 [LICENSE](LICENSE)），欢迎学习、使用、修改与二次开发。

运行 `node serve.ts` 后打开 [本地游戏](http://localhost:8080/)。开发服务器和打包脚本使用能直接运行 TypeScript 的 Node.js。游戏本身是 `game/` 下的静态文件，用浏览器加载同目录资源即可。没有构建步骤、远程资源或运行时依赖。

## 玩法

从村庄出发，在三分钟内点亮五座灯塔并走回村庄。沿金色光点找到与灯塔同名的火种，走近自动收集。收集顺序自由，可以同时携带多枚不同的火种。到塔前按 E 消耗对应火种。如果缺少火种，按 E 可追踪它的位置。

| 操作 | 键盘或鼠标 |
| --- | --- |
| 开始、结算后再玩 | Enter 或点击按钮 |
| 阅读玩法 | 在标题或暂停画面按 H |
| 移动、疾跑 | WASD 或方向键，按住 Shift 疾跑 |
| 灯塔、遗迹宝箱 | E 或点击互动提示 |
| 查看地图、选择追踪目标 | Tab 或点击右下角小地图，然后点击未点亮的灯塔 |
| 暂停、返回 | P 或 Esc |
| 重开 | R，按 Enter 确认或 Esc 取消 |
| 静音 | M 或点击扬声器 |

松林有狼，湖畔的浅蓝色路段提供保护。点亮第三座塔或经过约 85 秒后，狼群也会在其他地区出现。点亮越多，狼越多、速度越快。篝火能驱狼、回血和加快体力恢复。蓝色星屑徽章可以回满体力，遗迹宝箱提供 22 秒护盾。体力耗尽后，恢复到 28 以上才能再次疾跑。计时归零或生命耗尽会失败。

收集至少 8 枚徽章且在 153 秒内回村可得 S。其余通关中，收集至少 4 枚徽章或用时低于 117 秒可得 A，否则为 B。

## 文件

| 路径 | 用途 |
| --- | --- |
| `game/index.html`、`game/src/main.js` | 1280×800 画布、资源加载、固定步长循环 |
| `game/src/config.js`、`random.js`、`world.js`、`input.js` | 参数、种子、状态切换与输入 |
| `game/src/terrain.js`、`ground.js`、`scenery.js`、`projection.js` | 4480×3000 地图、地表、景物、投影及路线 |
| `game/src/player.js`、`wolves.js`、`quests.js`、`audio.js` | 角色、追击、任务、WebAudio 环境声与音效 |
| `game/src/render.js`、`art.js`、`scene.js`、`light.js` | 场景渲染、图集、光照和粒子 |
| `game/src/ui.js`、`menus.js`、`hud.js`、`minimap.js` | 按钮、结算、计数与大小地图 |
| `game/assets/`、[ART.md](ART.md) | 四张原创 PNG 图集与背景，附内置 image_gen 提示词 |
| `game/src/shots.js`、`shots.json`、`screenshots/` | 游戏定格状态、查询参数和四张 JPEG |
| `main.ts`、`vendor/` | 本地打包与截图辅助脚本 |

## 验证

- `node tests/game.test.mjs` 检查任务、路线、狼群、计时、胜负、评级、重开与全收集通关。
- `node tests/audio.test.mjs` 用模拟 AudioContext 检查首次启动、各事件的调度和静音。
- `node tests/entry.mjs` 用 Node Canvas 和模拟 DOM 事件驱动实际入口完成整局。
- `node tests/capture.mjs` 按 `shots.json` 用同一渲染器生成四张 JPEG。后两项需要本机已有的 `canvas` 模块，也可用 `VALE_CANVAS` 指定模块路径。

浏览器也能直接打开 `?shot=cover&seed=1`、`?shot=start&seed=1`、`?shot=night&seed=1` 和 `?shot=end&seed=1`。等待画布的 `data-ready` 变为 `true` 后即可截图。

背景使用实时合成的风声、湖水、火焰与夜虫。脚步、拾取、钟声、狼嚎、受伤和胜利号角均由 WebAudio 合成。当前离线包未包含单独的音乐曲目。

## 开源许可

本项目为开源项目，采用 [MIT License](LICENSE)。你可以在保留版权与许可声明的前提下自由使用、复制、修改、合并、发布与分发本项目的代码和素材。
