set windows-shell := ["powershell.exe", "-NoLogo", "-NoProfile", "-Command"]

version := "0.20.0"
sha256 := "aadd114754b9a4cc74491051e3ff1cb8df685349fdfebe84eabafe90a978ae88"
ext := if os() == "windows" { ".exe" } else { "" }
local_lin := "./.lin/bin/lin" + ext
lin := if path_exists(local_lin) == "true" { local_lin } else { "lin" }

default:
    @just --list

# 安装官方 Windows x64 工具链到本项目，不改系统 PATH
[windows]
setup:
    @$ErrorActionPreference = 'Stop'; \
    $pkg = 'lin-{{version}}-windows-x86_64'; \
    $zip = ".lin/tmp/$pkg.zip"; $stage = ".lin/tmp/sdk/$pkg"; \
    New-Item -ItemType Directory -Force -Path .lin/bin,.lin/tmp/sdk | Out-Null; \
    $sha = [System.Security.Cryptography.SHA256]::Create(); \
    $digest = { [BitConverter]::ToString($sha.ComputeHash([IO.File]::ReadAllBytes((Resolve-Path -LiteralPath $zip).Path))).Replace('-', '') }; \
    if (!(Test-Path -LiteralPath $zip) -or (& $digest) -ne '{{sha256}}') { \
        $url = "https://github.com/linlang-dev/lin/releases/download/{{version}}/$pkg.zip"; \
        curl.exe -fSL --retry 2 -o $zip $url; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } \
    }; \
    if ((& $digest) -ne '{{sha256}}') { throw 'Lin release SHA-256 mismatch' }; \
    $sha.Dispose(); tar.exe -xf $zip -C .lin/tmp/sdk; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; \
    foreach ($dir in @('core', 'std', 'runtime')) { Copy-Item -LiteralPath "$stage/$dir" -Destination .lin -Recurse -Force }; \
    Copy-Item -LiteralPath "$stage/bin/lin.exe" -Destination .lin/bin/lin.exe -Force; \
    & './.lin/bin/lin.exe' version

[unix]
setup:
    sh scripts/setup.sh


# 页面用 Lin 的 WebAssembly 和 JavaScript 两个后端
web:
    {{lin}} build src/client --target wasm32-none -o web/site/build/engine.wasm
    {{lin}} build src/bridge --target js -o web/site/build/controls.mjs

# 原生服务器内嵌整个静态客户端
build: web
    {{lin}} build -o .lin/bin/LinArena{{ext}}

run *args: build
    ./.lin/bin/LinArena{{ext}} {{args}}

lan: build
    ./.lin/bin/LinArena{{ext}} --lan

fmt:
    {{lin}} fmt -w src tools tests/repro web/assets.lin

check: web
    {{lin}} fmt --check src tools tests/repro web/assets.lin
    {{lin}} check --deny-warnings
    {{lin}} check src/client --deny-warnings
    {{lin}} check src/bridge --deny-warnings
    {{lin}} check tools/fixture.lin --deny-warnings

test-core: web
    {{lin}} run tests/repro/nested
    {{lin}} run tests/repro/nested --target js
    {{lin}} build tests/repro/nested --target wasm32-none -o .lin/tmp/nested.wasm
    node tests/nested.mjs
    {{lin}} test src/game --no-cache
    {{lin}} test src/game --target wasm32-wasi --no-cache
    {{lin}} test src/protocol --no-cache
    {{lin}} run tools/fixture.lin
    node tests/parity.mjs

test: build test-core
    node tests/net/server.mjs

load clients="32" seconds="15": build
    node tests/net/load.mjs {{clients}} {{seconds}}

verify: check test

# 浏览器测试专用，发布物无 Node 依赖
qa:
    npm install --prefix .lin/qa --ignore-scripts --no-audit --no-fund playwright-core@1.66.0 jsqr@1.4.0

browser: build
    node tests/qr.mjs
    node tests/browser-local.mjs
    node tests/browser-net.mjs

[windows]
package: verify
    powershell.exe -NoProfile -File scripts/package.ps1
