# Lin 0.10.0 问题记录

本项目使用官方发布版，未修改编译器、运行时或标准库。复现程序与正常构建分开，避免已知崩溃干扰游戏测试。

## LA-01　跨模块构造时嵌套结构体的默认值丢失

**状态**　可复现，游戏已绕过。首次出现于房间主动离开和掉线保留期结束时的飞船清空操作。

[类型定义](../tests/repro/nested/model/types.lin) 给 `Pilot.input` 指定 `Input{}`，其中 `x` 默认为 3。
[调用方](../tests/repro/nested/main.lin) 中，`Control()` 通过定义模块的工厂构造，`Actual()` 从外部直接构造 `model.Pilot{}`。两者都应返回 3。

在 Windows x64 上用仓库根目录的 PowerShell 运行。第一组命令会触发独立复现程序崩溃。

```powershell
just setup
.lin/bin/lin build tests/repro/nested -o .lin/bin/repro.exe
.lin/bin/repro.exe
$LASTEXITCODE

.lin/bin/lin build tests/repro/nested --target wasm32-none -o .lin/tmp/repro.wasm
node -e "WebAssembly.instantiate(require('fs').readFileSync('.lin/tmp/repro.wasm'),{}).then(({instance:{exports:e}})=>console.log(e.Actual(),e.Control(),e.Actual()))"

.lin/bin/lin build tests/repro/nested --target js -o .lin/tmp/repro.mjs
node .lin/tmp/repro.mjs
```

| 后端 | 实测 |
| --- | --- |
| x86_64-windows | 先打印 3，再以 `0xC0000005`（-1073741819）退出。原项目调试时在构造内层字段的位置观察到从空地址复制。 |
| x86_64-linux | 同一源码交叉编译为 Linux x64 可执行文件，在 WSL Ubuntu 24.04 先打印 3，然后收到 SIGSEGV，退出码 139。 |
| wasm32-none | 新实例依次得到 `0n 3n 3n`，同一函数的结果受调用顺序影响。 |
| js | 直接运行生成的模块，打印 3 和 1，退出码 1。生成的 Actual 中能看到从未初始化的栈区复制 16 字节。 |

**绕过**　用 [game.Remove](../src/game/world.lin) 在类型定义的模块内构造 `Ship{}`。浏览器创建游戏也经由 `game.New`。运行 `node tests/net/server.mjs` 验证实际离开和重连路径。
