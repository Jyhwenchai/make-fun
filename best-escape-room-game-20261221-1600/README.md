# The Thirteenth Chime

午夜，钟表匠的工坊落锁。第一声钟响后，你还有十二分钟检查房间、解开三道门锁并推门离开。

## 本地运行

在仓库根目录用支持直接执行 TypeScript 的 Node.js 运行 `node serve.ts`，浏览器打开 [本地游戏](http://localhost:8080/)。也可以用任意静态服务器托管 `game/`。全部图像、字体和脚本都随游戏提供，无需安装依赖或构建。游戏界面使用英文。

## 操作

- 点击场景检查物件。在底部选中物品后，点击目标或另一件物品。再次点击可取消选择。
- 点击符号轮、星座环或旁边的箭头旋转。右键可反向旋转。键盘锁支持数字键、Backspace 和 Enter。
- Tab 切换焦点，Enter 操作，左右方向键可旋转已聚焦的转轮。
- J 查看已记录的线索。H 请求提示，开局等待 18 秒，此后每次新提示冷却 25 秒。同一环节至多三层，重复查看第三层不重复计分。
- Esc 关闭面板或暂停，R 请求重开，M 切换声音。首次交互后启用合成音效。
- 零提示为 S，1–2 次为 A，3 次及以上为 B。输入错误可以立即重试。

## 验证与截图

用 `node tests/game.test.mjs` 运行逻辑测试。用 `MAKEFUN_OUTPUT_DIR=$(mktemp -d) node main.ts` 在临时目录试打包。

| 游戏画面 | 本地入口 | 成品 |
| --- | --- | --- |
| 门锁与工坊 | [cover](http://localhost:8080/?shot=cover&seed=1) | [1-cover.jpg](screenshots/1-cover.jpg) |
| 标题 | [title](http://localhost:8080/?shot=title&seed=1) | [2-title.jpg](screenshots/2-title.jpg) |
| 保险柜与画作 | [safe](http://localhost:8080/?shot=safe&seed=1) | [3-safe.jpg](screenshots/3-safe.jpg) |
| 逃出结算 | [escape](http://localhost:8080/?shot=escape&seed=1) | [4-escape.jpg](screenshots/4-escape.jpg) |

`game/src/shots.js` 使用游戏操作回放到指定时刻。等待 `canvas[data-ready="true"]` 出现即可直接捕获画布。首次有效输入后可以从该状态继续。素材和字体说明见 [ART.md](ART.md)。
