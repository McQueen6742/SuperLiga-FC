[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$ExecutablePath,

    [string]$InstallDirectory = (Join-Path $env:LOCALAPPDATA 'Programs\CRF'),

    [switch]$SkipDesktopShortcut,
    [switch]$SkipStartMenuShortcut
)

$ErrorActionPreference = 'Stop'

try {
    if (-not (Test-Path -LiteralPath $ExecutablePath -PathType Leaf)) {
        throw "Executável compilado não encontrado: $ExecutablePath"
    }

    if ([string]::IsNullOrWhiteSpace($InstallDirectory)) {
        throw 'A pasta de instalação está vazia.'
    }

    $source = (Resolve-Path -LiteralPath $ExecutablePath).Path
    $installDirectory = [IO.Path]::GetFullPath($InstallDirectory)
    $installedExe = Join-Path $installDirectory 'SuperLigaFC.exe'

    New-Item -ItemType Directory -Path $installDirectory -Force | Out-Null
    Copy-Item -LiteralPath $source -Destination $installedExe -Force

    if (-not (Test-Path -LiteralPath $installedExe -PathType Leaf)) {
        throw "O executável não apareceu na pasta de destino: $installedExe"
    }

    $createdShortcuts = [Collections.Generic.List[string]]::new()
    $warnings = [Collections.Generic.List[string]]::new()
    $shortcutTargets = [Collections.Generic.List[object]]::new()

    if (-not $SkipDesktopShortcut.IsPresent) {
        $desktop = [Environment]::GetFolderPath('Desktop')
        if ([string]::IsNullOrWhiteSpace($desktop)) {
            $warnings.Add('O Windows não informou a pasta da Área de Trabalho; o atalho não foi criado.')
        } else {
            $shortcutTargets.Add([pscustomobject]@{ Folder = $desktop; Name = 'CRF.lnk'; Description = 'CRF — Confederação Reinaldo de Futebol' })
        }
    }

    if (-not $SkipStartMenuShortcut.IsPresent) {
        $programs = [Environment]::GetFolderPath('Programs')
        if ([string]::IsNullOrWhiteSpace($programs)) {
            $warnings.Add('O Windows não informou a pasta do Menu Iniciar; o atalho não foi criado.')
        } else {
            $shortcutTargets.Add([pscustomobject]@{ Folder = (Join-Path $programs 'CRF'); Name = 'CRF.lnk'; Description = 'Abrir a CRF 2.9.2' })
        }
    }

    if ($shortcutTargets.Count -gt 0) {
        try {
            $shell = New-Object -ComObject WScript.Shell
            foreach ($target in $shortcutTargets) {
                try {
                    New-Item -ItemType Directory -Path $target.Folder -Force | Out-Null
                    $shortcutPath = Join-Path $target.Folder $target.Name
                    $shortcut = $shell.CreateShortcut($shortcutPath)
                    $shortcut.TargetPath = $installedExe
                    $shortcut.WorkingDirectory = $installDirectory
                    $shortcut.IconLocation = "$installedExe,0"
                    $shortcut.Description = $target.Description
                    $shortcut.Save()
                    if (Test-Path -LiteralPath $shortcutPath) { $createdShortcuts.Add($shortcutPath) }
                    else { $warnings.Add("O Windows não confirmou a criação do atalho: $shortcutPath") }
                }
                catch {
                    $warnings.Add("Não foi possível criar um atalho em '$($target.Folder)': $($_.Exception.Message)")
                }
            }
        }
        catch {
            $warnings.Add("O executável foi instalado, mas o Windows bloqueou a criação automática dos atalhos: $($_.Exception.Message)")
        }
    }

    $webViewCandidates = @()
    $programFilesX86 = [Environment]::GetFolderPath('ProgramFilesX86')
    $programFiles = [Environment]::GetFolderPath('ProgramFiles')
    if ($programFilesX86) { $webViewCandidates += Join-Path $programFilesX86 'Microsoft\EdgeWebView\Application' }
    if ($programFiles) { $webViewCandidates += Join-Path $programFiles 'Microsoft\EdgeWebView\Application' }
    $webViewInstalled = @($webViewCandidates | Where-Object { Test-Path -LiteralPath $_ }).Count -gt 0

    [pscustomobject]@{
        Success = $true
        Executable = $installedExe
        Shortcuts = @($createdShortcuts)
        Warnings = @($warnings)
        WebView2Detected = $webViewInstalled
    } | ConvertTo-Json -Compress
}
catch {
    # O script e executado pelo assistente no mesmo processo; nao use exit,
    # pois isso encerraria a interface inteira em caso de falha.
    throw
}
