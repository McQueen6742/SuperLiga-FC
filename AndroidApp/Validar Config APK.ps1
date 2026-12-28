param([Parameter(Mandatory=$true)][string]$ConfigPath)
$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $ConfigPath)) {
    Write-Host 'ERRO: js\sync-config.js não foi encontrado.' -ForegroundColor Red
    exit 1
}

$conteudo = [System.IO.File]::ReadAllText([System.IO.Path]::GetFullPath($ConfigPath))
$urlMatch = [regex]::Match($conteudo, 'SUPABASE_URL\s*:\s*["''](?<value>https://[a-z0-9-]+\.supabase\.co)["'']', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
$keyMatch = [regex]::Match($conteudo, 'SUPABASE_ANON_KEY\s*:\s*["''](?<value>[^"'']+)["'']')
if (-not $urlMatch.Success -or -not $keyMatch.Success) {
    Write-Host 'ERRO: URL ou chave Publishable ausente na configuração.' -ForegroundColor Red
    exit 1
}

$url = $urlMatch.Groups['value'].Value.Trim()
$key = $keyMatch.Groups['value'].Value.Trim()
if ($url -ne 'https://myujsclnwkkkiodttyun.supabase.co') {
    Write-Host 'ERRO: a URL não corresponde ao projeto Supabase da CSL.' -ForegroundColor Red
    exit 1
}
if (-not $key.StartsWith('sb_publishable_') -or $key -match 'COLE_|SEU-PROJETO|sb_secret_') {
    Write-Host 'ERRO: use a chave Publishable do projeto CSL. Não use Secret/service_role.' -ForegroundColor Red
    exit 1
}

Write-Host 'Configuração local validada: URL do projeto CSL + chave Publishable presente.' -ForegroundColor Green
Write-Host ('Tamanho da chave: ' + $key.Length + ' caracteres. O valor não será exibido.')

# Confirma a chave na própria API antes de gastar tempo compilando o APK.
try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $healthUrl = $url.TrimEnd('/') + '/auth/v1/health'
    $response = Invoke-WebRequest -Uri $healthUrl -Method Get -Headers @{ apikey = $key; Accept = 'application/json' } -UseBasicParsing -TimeoutSec 20
    if ($response.StatusCode -lt 200 -or $response.StatusCode -ge 300) {
        throw ('A API respondeu HTTP ' + $response.StatusCode)
    }
    Write-Host 'Supabase respondeu ao teste de saúde e aceitou a chave Publishable.' -ForegroundColor Green
} catch {
    $statusCode = $null
    try { $statusCode = [int]$_.Exception.Response.StatusCode } catch {}
    if ($statusCode -eq 401 -or $_.Exception.Message -match 'Invalid API key') {
        Write-Host 'ERRO: o Supabase rejeitou a Publishable key antes da compilação. Não gere/instale este APK.' -ForegroundColor Red
    } else {
        Write-Host ('ERRO: não foi possível validar a chave com o Supabase: ' + $_.Exception.Message) -ForegroundColor Red
    }
    exit 1
}
exit 0
