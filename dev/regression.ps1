# Compare the seven unchanged worlds with the original zip, in memory.
$ErrorActionPreference = 'Stop'
$OutputEncoding = [Text.Encoding]::UTF8
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path (Join-Path $PSScriptRoot '../Oblivion Line (Copy).zip')))
$original = @{}
try {
    foreach ($file in $archive.Entries) {
        if ($file.FullName -notmatch '^js/.+\.js$') { continue }
        $reader = [IO.StreamReader]::new($file.Open())
        try { $original[$file.Name] = $reader.ReadToEnd() } finally { $reader.Dispose() }
    }
} finally { $archive.Dispose() }
ConvertTo-Json -InputObject $original -Compress | node (Join-Path $PSScriptRoot 'regression.mjs')
exit $LASTEXITCODE
