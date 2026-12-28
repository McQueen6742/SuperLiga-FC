param(
  [Parameter(Mandatory=$true)][string]$ApkPath,
  [Parameter(Mandatory=$true)][string]$SourceConfig
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Get-ConfigValues([string]$content) {
    $url = [regex]::Match($content, 'SUPABASE_URL\s*:\s*["''](?<value>[^"'']+)["'']').Groups['value'].Value.Trim()
    $key = [regex]::Match($content, 'SUPABASE_ANON_KEY\s*:\s*["''](?<value>[^"'']+)["'']').Groups['value'].Value.Trim()
    if (-not $url -or -not $key) { throw 'Configuração ausente ou inválida.' }
    return @{ Url = $url; Key = $key }
}

$apkFull = [System.IO.Path]::GetFullPath($ApkPath)
$configFull = [System.IO.Path]::GetFullPath($SourceConfig)
if (-not (Test-Path -LiteralPath $apkFull)) { throw 'APK final não encontrado.' }
$src = Get-ConfigValues ([System.IO.File]::ReadAllText($configFull))
$zip = [System.IO.Compression.ZipFile]::OpenRead($apkFull)
try {
    $entry = $zip.GetEntry('assets/www/js/sync-config.js')
    if ($null -eq $entry) { throw 'O APK não contém assets/www/js/sync-config.js.' }
    $reader = New-Object System.IO.StreamReader($entry.Open())
    try { $inside = Get-ConfigValues $reader.ReadToEnd() } finally { $reader.Dispose() }
    if ($src.Url -ne $inside.Url -or $src.Key -cne $inside.Key) {
        throw 'A configuração dentro do APK não corresponde à configuração validada da pasta do projeto.'
    }
    foreach ($required in @('assets/www/index.html','assets/www/js/cloud-sync.js','assets/www/js/app.js','assets/www/js/logic.js')) {
        if ($null -eq $zip.GetEntry($required)) { throw ('Arquivo ausente no APK: ' + $required) }
    }
} finally { $zip.Dispose() }

Write-Host 'APK verificado: os arquivos principais estão presentes.' -ForegroundColor Green
Write-Host 'A URL e a chave Publishable dentro do APK correspondem exatamente à configuração validada.' -ForegroundColor Green
Write-Host 'O valor da chave não foi exibido.'
