param()
$ErrorActionPreference = 'Stop'
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$assetsDir = Join-Path $PSScriptRoot 'Assets'
$bundlePath = Join-Path $assetsDir 'site.bundle.zip'
$fingerprintPath = Join-Path $assetsDir 'site.bundle.sha256'
$tempBundle = Join-Path $assetsDir 'site.bundle.tmp.zip'
$previousBundle = Join-Path $assetsDir 'site.bundle.previous.zip'
$sourcePaths = @('index.html','css','js','images') | ForEach-Object { Join-Path $projectRoot $_ }

function Get-Sha256([string]$Text) {
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        $bytes = [System.Text.Encoding]::UTF8.GetBytes($Text)
        return ([BitConverter]::ToString($sha.ComputeHash($bytes))).Replace('-', '').ToLowerInvariant()
    } finally { $sha.Dispose() }
}
function Test-Bundle([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return $false }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = $null
    try {
        $zip = [System.IO.Compression.ZipFile]::OpenRead($Path)
        $names = @($zip.Entries | ForEach-Object { $_.FullName.Replace('\','/') })
        return ($names -contains 'index.html' -and $names -contains 'css/style.css' -and $names -contains 'js/app.js' -and $names -contains 'images/escudo-crf.webp')
    } catch { return $false }
    finally { if ($zip) { $zip.Dispose() } }
}

try {
    Write-Host '[1/3] Verificando se os arquivos do site mudaram...'
    $manifest = New-Object System.Collections.Generic.List[string]
    foreach ($source in $sourcePaths) {
        if (-not (Test-Path -LiteralPath $source)) { throw "Arquivo/pasta obrigatório ausente: $source" }
        $item = Get-Item -LiteralPath $source
        $files = @()
        if ($item.PSIsContainer) { $files = @(Get-ChildItem -LiteralPath $source -File -Recurse) } else { $files = @($item) }
        foreach ($file in $files) {
            $relative = $file.FullName.Substring($projectRoot.Length + 1).Replace('\','/')
            $fileHash = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
            $manifest.Add($relative + '|' + $fileHash)
        }
    }
    $manifestArray = [string[]]@($manifest)
    [Array]::Sort($manifestArray, [StringComparer]::Ordinal)
    $manifestText = [String]::Join("`n", $manifestArray)
    $fingerprint = Get-Sha256 $manifestText
    $previousFingerprint = ''
    if (Test-Path -LiteralPath $fingerprintPath) { $previousFingerprint = (Get-Content -LiteralPath $fingerprintPath -Raw).Trim() }

    if ($fingerprint -eq $previousFingerprint -and (Test-Bundle $bundlePath)) {
        Write-Host 'Site sem alterações: pacote interno preservado. Compactação ignorada.' -ForegroundColor Green
    } else {
        Write-Host '[2/3] Mudanças detectadas. Gerando pacote temporário do site...'
        if (Test-Path -LiteralPath $tempBundle) { Remove-Item -LiteralPath $tempBundle -Force }
        Compress-Archive -Path $sourcePaths -DestinationPath $tempBundle -CompressionLevel Optimal -Force
        if (-not (Test-Bundle $tempBundle)) { throw 'O pacote temporário não passou na verificação de integridade. O pacote anterior foi preservado.' }

        $hadPrevious = Test-Path -LiteralPath $bundlePath
        if (Test-Path -LiteralPath $previousBundle) { Remove-Item -LiteralPath $previousBundle -Force }
        if ($hadPrevious) { Move-Item -LiteralPath $bundlePath -Destination $previousBundle -Force }
        try {
            Move-Item -LiteralPath $tempBundle -Destination $bundlePath -Force
            if (-not (Test-Bundle $bundlePath)) { throw 'A verificação do pacote instalado falhou.' }
            $fingerprintTemp = $fingerprintPath + '.tmp'
            Set-Content -LiteralPath $fingerprintTemp -Value $fingerprint -Encoding ASCII
            Move-Item -LiteralPath $fingerprintTemp -Destination $fingerprintPath -Force
            Write-Host 'Pacote atualizado e validado. A cópia anterior foi mantida como recuperação.' -ForegroundColor Green
        } catch {
            if (Test-Path -LiteralPath $bundlePath) { Remove-Item -LiteralPath $bundlePath -Force }
            if ($hadPrevious -and (Test-Path -LiteralPath $previousBundle)) { Move-Item -LiteralPath $previousBundle -Destination $bundlePath -Force }
            throw
        }
    }
    if (Test-Path -LiteralPath $tempBundle) { Remove-Item -LiteralPath $tempBundle -Force }
    Write-Host '[3/3] Pacote interno pronto para a compilação do aplicativo Windows.' -ForegroundColor Cyan
    exit 0
} catch {
    Write-Host ('Falha ao atualizar o pacote do site: ' + $_.Exception.Message) -ForegroundColor Red
    if (Test-Path -LiteralPath $tempBundle) { Remove-Item -LiteralPath $tempBundle -Force -ErrorAction SilentlyContinue }
    exit 1
}
