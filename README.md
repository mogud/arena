# Lin Arena · 星环竞技场

用 [Lin 0.10.0](https://github.com/mogud/lin/releases/tag/0.10.0) 编写的实时多人太空竞技游戏。驾驶飞船穿过陨石带，收集星晶、延续连击，在 90 秒内争夺榜首。

**[浏览器试玩](https://mogud.github.io/arena/)　·　[下载 Windows x64 便携包](https://github.com/mogud/arena/releases/latest/download/LinArena-windows-x64.zip)　·　[版本与校验文件](https://github.com/mogud/arena/releases/latest)**

[![Lin Arena 启动画面](docs/screens/hangar.png)](https://mogud.github.io/arena/)

## 开一局

| 玩法 | 怎么开始 |
| --- | --- |
| 在线页面试玩 | 打开 [Pages](https://mogud.github.io/arena/)，选涂装，点「开始游戏」。浏览器本地运行 Lin WASM，可调整机器人数量和难度。 |
| 一台电脑体验联机 | 解压 Windows 包，双击 `LinArena.exe`。在另一个浏览器窗口打开控制台的 Play 地址，加入同一间房或观战。 |
| 同一局域网多人玩 | 房主在可信网络中打开 `Start-LAN.cmd`。在「切换房间」里选房间，复制邀请链接或点「扫码」。其他人用手机或电脑浏览器加入即可。 |
| 已有 WSS 服务器 | 在 Pages 的「联机大厅」里展开服务器设置，输入自己的 `wss://` 地址。 |

Pages 提供静态试玩，没有常驻的公网游戏服务器。Windows 包内含原生 Lin 服务器和完整浏览器客户端，无需安装 Lin 或 Node.js。玩完后关闭服务器控制台即可。Host 地址包含本次启动的房主管理密钥，请勿分享。

![飞船加速、星晶、排名和战场雷达](docs/screens/game.png)

## 飞行技巧

- **键盘**用 WASD 或方向键转向，按住空格或 Shift 加速。按 Esc 打开菜单，M 切换音效，L 展开排名。
- **鼠标**按住左键朝指针飞行，右键加速。**触屏**用左手拖动转向，右手按住加速。标准布局手柄可使用左摇杆和 A 键。
- 金、蓝、紫三种星晶值 10、25、50 分。连续拾取的间隔不超过 2.8 秒，第 4 枚起得分翻倍，第 7 枚起得分变为 3 倍。每 30 秒的最后 7 秒进入星潮，得分再翻倍。
- 撞击陨石会扣 15 分、打断连击并短暂失控。电量耗尽后需要恢复到三分之一才能再次加速。
- 在大厅选择「观战」查看全景，左右方向键切换跟随对象。最近一局自动保存在当前浏览器，可导出 `.arena` 录像，支持拖动进度和 0.5× 至 2× 回放。

## 观察 Lin 服务器

在房主页面打开「运行监控」，选择一间房，把机器人从 0 加到 16。再从第二个浏览器加入。玩家会替换一个机器人，监控会显示人数、活跃协程、房间帧耗时、下发流量、驻留内存和 GC 存活对象。四间房独立运行，掉线保留席位 15 秒。联机比赛不会随某个玩家打开菜单而暂停。

![两名玩家和一名观战者连接时的服务器监控](docs/screens/monitor.png)

| 代码 | 用途 |
| --- | --- |
| [src/game](src/game) | 原生与 WASM 共享固定步长模拟、机器人、得分、碰撞和状态编码 |
| [src/server](src/server) · [src/protocol](src/protocol) | Lin 原生 TCP、HTTP、WebSocket、`spawn`、`Channel` 和 `select` |
| [src/host](src/host) · [src/observability](src/observability) | 系统随机数、启动浏览器、网络地址、Lin 调度器和进程指标 |
| [src/client](src/client) | 编译为 WASM，负责本地模拟、位置预测、平滑校正、排名和星云纹理 |
| [src/bridge](src/bridge) | 编译为 JavaScript，负责输入映射、重连节奏、镜头缩放和邀请二维码 |
| [web/site](web/site) | 手写 Canvas 画面、DOM、Web Audio、WebSocket 和录像存储。生成的 `build/` 不提交 |
| [web/assets.lin](web/assets.lin) | 使用 `@Embed` 将 Pages 的同一套静态文件嵌入原生程序 |

## 从源码构建

开发环境使用 [just](https://github.com/casey/just)、Windows x64 或 Linux x64。测试另需 Node.js 24 或更新版本，浏览器验收使用 Chrome 或 Chromium。

```sh
just setup       # 下载并校验官方 Lin 工具链，安装到项目的 .lin 目录
just run         # 启动本机服务器，默认端口 8787
just lan         # 允许局域网连接，监听所有 IPv4 接口
just web         # 生成 web/site/build/engine.wasm 和 controls.mjs
just build       # 构建内嵌网页的原生服务器
just package     # Windows 下生成 dist/LinArena-windows-x64.zip 和 SHA-256
```

可以直接执行 `.lin/bin/LinArena.exe --no-open --port 0 --bots 8`。Linux 省略 `.exe`。指定端口 0 时由系统分配端口。局域网版本采用明文 HTTP 和 WebSocket，仅推荐在可信网络上使用。

## 验证

```sh
just verify                  # 格式、类型、游戏规则、握手、原生与 WASM 一致性及联机
just qa                      # 在 .lin/qa 安装浏览器和 QR 测试依赖
just browser                 # 本地练习、双浏览器联机、触控、重连、管理和录像
node tests/net/grace.mjs     # 等待并验证真实的 15 秒席位保留期
just load 64 100             # 64 个 WebSocket 客户端，运行 100 秒
node tests/browser-round.mjs https://mogud.github.io/arena/
```

固定输入测试逐字节对比 3,010 帧，包括一整局、结算和下一局开头。在开发机 Windows x64 的一次回环测试中，64 个客户端分布在四个房间，100 秒共收到 127,857 帧，往返延迟 P95 为 1.25 ms，进程工作集采样峰值为 28.2 MiB。此结果只反映该次同机测试，不代表公网延迟或容量上限。

更多细节见 [架构与协议](docs/architecture.md)、[Lin 问题与最小复现](docs/lin-issues.md) 和 [Windows 使用说明](docs/Start.txt)。
