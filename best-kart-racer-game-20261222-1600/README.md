# Dune Dash GP

在夕阳峡谷和七名车手跑完三圈。游戏使用 1280 × 800 Canvas，画面、字形和音效全部由本地代码生成。浏览器运行游戏无需安装包、构建或访问外部服务。

用支持直接执行 TypeScript 的 Node.js 22.18+ 或 24 运行 `node serve.ts`，打开 [本地赛道](http://127.0.0.1:8080/)。

## 操作

| 按键 | 动作 |
| --- | --- |
| ↑ / W，↓ / S | 油门、刹车 |
| ← → / A D | 左右转向 |
| Shift / 空格 | 转向时按住漂移，松开释放加速 |
| E / Enter | 使用道具 |
| P / Esc | 暂停、继续或关闭弹窗 |
| R | 打开重开确认，默认选中取消 |
| M | 切换静音 |
| 方向键 / Enter | 切换并确认菜单选项，按钮也可以直接点击 |
| H | 从标题打开玩法 |

顺着弯道漂移充能更快。速度表旁的箭头从蓝色升到橙色、紫色。橙色箭头垫立即加速。看到 SHORTCUT 后，沿黄色分道线右侧切入，松开转向回到窄道中央。裂缝行程缩短约 30%，擦墙会大幅减速。

后排更容易拿到辣椒火箭或磁力星。火箭会加速并暂时防滑，磁力星追赶并牵制前车。领跑时可以在后方留下皂滑陷阱，或用泡泡盾抵挡一次陷阱或撞墙。声音在首次按键或点击后开启。

## 本地验证

- `node tests/game.test.mjs` 运行七项确定性逻辑测试。
- `MAKEFUN_OUTPUT_DIR=/tmp/dune-dash-output node main.ts` 将静态游戏、四张截图和 dossier 写入输出目录。请使用空目录。
- `shots.json` 列出定格状态。可在本地地址后添加 `?shot=cover&seed=1`、`?shot=grid&seed=1`、`?shot=shortcut&seed=1` 或 `?shot=finish&seed=1`。截图和比赛走同一个渲染入口。
- 选用已装有 Playwright 和 Chromium 的环境运行 `node tools/capture.mjs --play`，脚本会启动临时静态服务，截取四张 JPEG 并测试到再来一局。可用 `CHROME_PATH` 指定浏览器可执行文件。
- 无法启动浏览器时，可用本地已有的 `canvas` 3.x 包运行 `node tools/capture.mjs --canvas`。运行 `node --experimental-vm-modules tools/playtest.mjs` 可在进程内通过静态服务处理器加载所有模块，模拟输入、时钟与音频节点，实际绘制到 Canvas。
