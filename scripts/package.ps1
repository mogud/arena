$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
New-Item -ItemType Directory -Force -Path dist | Out-Null

function Get-ArenaDigest([string]$Path) {
    $sha = [Security.Cryptography.SHA256]::Create()
    $stream = [IO.File]::OpenRead((Resolve-Path -LiteralPath $Path).Path)
    try {
        return [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-', '').ToLowerInvariant()
    } finally {
        $stream.Dispose()
        $sha.Dispose()
    }
}

Copy-Item -LiteralPath .lin/bin/LinArena.exe -Destination dist/LinArena.exe -Force
$archive = 'dist/LinArena-windows-x64.zip'
if (-not ('System.IO.Compression.ZipArchive' -as [type])) {
    [void][Reflection.Assembly]::Load('System.IO.Compression, Version=4.0.0.0, Culture=neutral, PublicKeyToken=b77a5c561934e089')
}
$dest = [IO.File]::Create((Join-Path $PWD $archive))
try {
    $zip = [IO.Compression.ZipArchive]::new($dest, [IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($file in @('dist/LinArena.exe', 'scripts/Start-LAN.cmd', 'docs/Start.txt')) {
            $source = Get-Item -LiteralPath $file
            $entry = $zip.CreateEntry($source.Name, [IO.Compression.CompressionLevel]::Optimal)
            $entry.LastWriteTime = [DateTimeOffset]::new(2026, 12, 16, 0, 0, 0, [TimeSpan]::Zero)
            $output = $entry.Open()
            try {
                $inputStream = $source.OpenRead()
                try { $inputStream.CopyTo($output) } finally { $inputStream.Dispose() }
            } finally { $output.Dispose() }
        }
    } finally { $zip.Dispose() }
} finally { $dest.Dispose() }
$hash = Get-ArenaDigest $archive
[IO.File]::WriteAllText("$PWD/$archive.sha256", "$hash  $(Split-Path -Leaf $archive)`n", [Text.UTF8Encoding]::new($false))
Write-Output "$archive  SHA-256 $hash"
$env:ARENA_BIN = 'dist/LinArena.exe'
node tests/net/server.mjs
if ($LASTEXITCODE -ne 0) { throw 'Packaged server test failed.' }
