[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[Windows.Forms.Application]::EnableVisualStyles()

$root = Split-Path -Parent $PSScriptRoot
$version = '2.9.2'
$buildScript = Join-Path $PSScriptRoot 'build-windows.bat'
$installScript = Join-Path $PSScriptRoot 'Install-CRF.ps1'
$iconPath = Join-Path $PSScriptRoot 'Assets\superliga.ico'
$defaultInstall = Join-Path $env:LOCALAPPDATA 'Programs\CRF'
$logPath = Join-Path $env:TEMP ('CRF-Install-' + [guid]::NewGuid().ToString('N') + '.log')
$errPath = "$logPath.err"

function Test-DotNetSdk8 {
    $dotnet = Get-Command dotnet -ErrorAction SilentlyContinue
    if (-not $dotnet) { return $false }
    $versions = & dotnet --list-sdks 2>$null
    return [bool](@($versions | Where-Object { $_ -match '^8\.' }).Count)
}

function Test-WebView2 {
    $candidates = @(
        (Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Microsoft\EdgeWebView\Application'),
        (Join-Path ([Environment]::GetFolderPath('ProgramFiles')) 'Microsoft\EdgeWebView\Application')
    )
    if (@($candidates | Where-Object { Test-Path -LiteralPath $_ }).Count -gt 0) { return $true }
    $key = 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F1E7E9B2-6D9B-4B92-9D6B-5C1D87C8D5D8}'
    return (Test-Path $key)
}

function New-Label($text, $x, $y, $width, $height, $size = 10, $color = '#E9E9EE', $bold = $false) {
    $label = New-Object Windows.Forms.Label
    $label.Text = $text
    $label.Location = [Drawing.Point]::new($x, $y)
    $label.Size = [Drawing.Size]::new($width, $height)
    $label.ForeColor = [Drawing.ColorTranslator]::FromHtml($color)
    $fontStyle = if ($bold) { [Drawing.FontStyle]::Bold } else { [Drawing.FontStyle]::Regular }
    $label.Font = [Drawing.Font]::new('Segoe UI', [single]$size, $fontStyle)
    $label
}

function New-Button($text, $x, $y, $width, $height, $primary = $false) {
    $button = New-Object Windows.Forms.Button
    $button.Text = $text
    $button.Location = [Drawing.Point]::new($x, $y)
    $button.Size = [Drawing.Size]::new($width, $height)
    $button.FlatStyle = [Windows.Forms.FlatStyle]::Flat
    $button.FlatAppearance.BorderSize = 0
    $button.BackColor = [Drawing.ColorTranslator]::FromHtml($(if ($primary) { '#D7193F' } else { '#25252E' }))
    $button.ForeColor = [Drawing.Color]::White
    $button.Font = [Drawing.Font]::new('Segoe UI', [single]9, [Drawing.FontStyle]::Bold)
    $button.Cursor = [Windows.Forms.Cursors]::Hand
    $button
}

$form = New-Object Windows.Forms.Form
$form.Text = "CRF $version — Assistente de instalação"
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedSingle'
$form.MaximizeBox = $false
$form.MinimizeBox = $true
$form.ClientSize = [Drawing.Size]::new(820, 560)
$form.BackColor = [Drawing.ColorTranslator]::FromHtml('#09090D')
$form.ForeColor = [Drawing.ColorTranslator]::FromHtml('#F4F4F6')
$form.Font = [Drawing.Font]::new('Segoe UI', [single]9)
$form.AutoScaleMode = [Windows.Forms.AutoScaleMode]::Dpi
if (Test-Path $iconPath) { $form.Icon = New-Object Drawing.Icon($iconPath) }

$sidebar = New-Object Windows.Forms.Panel
$sidebar.Location = [Drawing.Point]::new(0, 0)
$sidebar.Size = [Drawing.Size]::new(230, 560)
$sidebar.BackColor = [Drawing.ColorTranslator]::FromHtml('#111116')
$form.Controls.Add($sidebar)

$accent = New-Object Windows.Forms.Panel
$accent.Location = [Drawing.Point]::new(0, 0)
$accent.Size = [Drawing.Size]::new(230, 6)
$accent.BackColor = [Drawing.ColorTranslator]::FromHtml('#D7193F')
$sidebar.Controls.Add($accent)

$crest = New-Object Windows.Forms.PictureBox
$crest.Location = [Drawing.Point]::new(70, 58)
$crest.Size = [Drawing.Size]::new(90, 90)
$crest.SizeMode = [Windows.Forms.PictureBoxSizeMode]::Zoom
$crest.BackColor = [Drawing.Color]::Transparent
if ($form.Icon) { $crest.Image = $form.Icon.ToBitmap() }
$sidebar.Controls.Add($crest)

$sidebar.Controls.Add((New-Label 'CRF' 30 170 170 44 28 '#F3264B' $true))
$sidebar.Controls.Add((New-Label 'CONFEDERAÇÃO REINALDO' 30 213 180 23 8 '#F5F5F7' $true))
$sidebar.Controls.Add((New-Label 'DE FUTEBOL' 30 234 180 22 8 '#F5F5F7' $true))
$goldLine = New-Object Windows.Forms.Panel
$goldLine.Location = [Drawing.Point]::new(30, 279)
$goldLine.Size = [Drawing.Size]::new(166, 2)
$goldLine.BackColor = [Drawing.ColorTranslator]::FromHtml('#D8B45A')
$sidebar.Controls.Add($goldLine)
$sidebar.Controls.Add((New-Label 'ASSISTENTE DE INSTALAÇÃO' 30 296 175 22 8 '#D8B45A' $true))
$sidebar.Controls.Add((New-Label 'VERSÃO 2.9.2  •  WINDOWS 64 BITS' 30 324 180 35 8 '#9B9BA5' $false))
$sidebar.Controls.Add((New-Label "Uma instalação limpa,`nsem permissões de administrador." 30 388 178 55 9 '#B7B7C1' $false))
$sidebar.Controls.Add((New-Label 'UNIÃO  •  FUTEBOL' 30 506 170 20 8 '#D8B45A' $true))

$header = New-Object Windows.Forms.Panel
$header.Location = [Drawing.Point]::new(230, 0)
$header.Size = [Drawing.Size]::new(590, 76)
$header.BackColor = [Drawing.ColorTranslator]::FromHtml('#0E0E14')
$form.Controls.Add($header)
$header.Controls.Add((New-Label 'ASSISTENTE DE INSTALAÇÃO' 34 17 400 20 8 '#D8B45A' $true))
$header.Controls.Add((New-Label 'CRF para Windows' 34 36 420 30 16 '#FFFFFF' $true))

$content = New-Object Windows.Forms.Panel
$content.Location = [Drawing.Point]::new(230, 76)
$content.Size = [Drawing.Size]::new(590, 484)
$content.BackColor = [Drawing.ColorTranslator]::FromHtml('#09090D')
$form.Controls.Add($content)

$footer = New-Object Windows.Forms.Panel
$footer.Location = [Drawing.Point]::new(230, 490)
$footer.Size = [Drawing.Size]::new(590, 70)
$footer.BackColor = [Drawing.ColorTranslator]::FromHtml('#101016')
$form.Controls.Add($footer)

$state = [ordered]@{
    Page = 1
    DesktopShortcut = $true
    StartMenuShortcut = $true
    LaunchAfterInstall = $true
    InstallPath = $defaultInstall
    Process = $null
    Failed = $false
    Error = ''
    InstalledExe = $null
}

$backButton = New-Button 'Voltar' 34 17 100 36 $false
$nextButton = New-Button 'Continuar' 430 17 126 36 $true
$footer.Controls.Add($backButton)
$footer.Controls.Add($nextButton)
$backButton.Visible = $false

$script:desktopCheck = $null
$script:startMenuCheck = $null
$script:launchCheck = $null
$script:pathBox = $null
$script:progress = $null
$script:logBox = $null
$script:statusLabel = $null
$script:webViewWarning = $false
$script:installWarnings = @()

function Set-Page($number) {
    $state.Page = $number
    $content.Controls.Clear()
    $footer.Controls.Clear()
    $footer.Controls.Add($backButton)
    $footer.Controls.Add($nextButton)
    # Keep the navigation bar above the content panel so its buttons remain clickable.
    $footer.BringToFront()
    $nextButton.BringToFront()
    $backButton.Visible = ($number -gt 1 -and $number -lt 4)
    $nextButton.Visible = ($number -ne 3)

    switch ($number) {
        1 {
            $content.Controls.Add((New-Label 'Vamos colocar a CRF no seu Windows?' 34 35 520 36 19 '#FFFFFF' $true))
            $content.Controls.Add((New-Label 'A instalação fica no seu perfil do Windows e não precisa de acesso de administrador.' 34 77 510 42 10 '#B5B5C0' $false))
            $checkX = 34; $checkY = 148
            $sdkOk = Test-DotNetSdk8
            $webOk = Test-WebView2
            $items = @(
                @{ Title = 'Windows 64 bits'; Detail = $(if ([Environment]::Is64BitOperatingSystem) { 'Compatível com este pacote' } else { 'Este pacote exige Windows 64 bits' }); Good = [Environment]::Is64BitOperatingSystem },
                @{ Title = 'SDK .NET 8'; Detail = $(if ($sdkOk) { 'Encontrado — pronto para compilar' } else { 'Necessário para preparar o aplicativo' }); Good = $sdkOk },
                @{ Title = 'Microsoft Edge WebView2'; Detail = $(if ($webOk) { 'Runtime detectado' } else { 'Ainda não detectado — necessário para abrir a CRF' }); Good = $webOk }
            )
            foreach ($item in $items) {
                $card = New-Object Windows.Forms.Panel
                $card.Location = [Drawing.Point]::new($checkX, $checkY)
                $card.Size = [Drawing.Size]::new(510, 68)
                $card.BackColor = [Drawing.ColorTranslator]::FromHtml('#15151D')
                $content.Controls.Add($card)
                $status = New-Label $(if ($item.Good) { 'OK' } else { '!' }) 14 16 34 28 12 $(if ($item.Good) { '#48D597' } else { '#F0BC55' }) $true
                $card.Controls.Add($status)
                $card.Controls.Add((New-Label $item.Title 56 11 390 22 10 '#FFFFFF' $true))
                $card.Controls.Add((New-Label $item.Detail 56 34 420 22 8 '#A5A5B0' $false))
                $checkY += 79
            }
            # Keep this note inside the content area, above the fixed bottom navigation bar.
            $content.Controls.Add((New-Label 'O SDK .NET 8 é necessário para compilar o aplicativo neste pacote. O WebView2 é o componente que exibe a interface dentro do programa.' 34 380 510 34 8 '#888894' $false))
            $nextButton.Text = 'Continuar'
            $nextButton.Enabled = ([Environment]::Is64BitOperatingSystem -and $sdkOk)
            if (-not $sdkOk) {
                $openSdk = New-Button 'Baixar SDK .NET 8' 34 454 170 30 $false
                $openSdk.add_Click({ Start-Process 'https://dotnet.microsoft.com/pt-br/download/dotnet/8.0' })
                $content.Controls.Add($openSdk)
            }
            if (-not $webOk) {
                $openWeb = New-Button 'Baixar WebView2' 214 454 155 30 $false
                $openWeb.add_Click({ Start-Process 'https://developer.microsoft.com/microsoft-edge/webview2/' })
                $content.Controls.Add($openWeb)
            }
        }
        2 {
            $content.Controls.Add((New-Label 'Personalize sua instalação' 34 35 520 36 19 '#FFFFFF' $true))
            $content.Controls.Add((New-Label 'Escolha onde a CRF ficará e quais atalhos deseja criar.' 34 77 510 30 10 '#B5B5C0' $false))
            $content.Controls.Add((New-Label 'PASTA DE INSTALAÇÃO' 34 132 510 20 8 '#D8B45A' $true))
            $script:pathBox = New-Object Windows.Forms.TextBox
            $script:pathBox.Location = [Drawing.Point]::new(34, 158)
            $script:pathBox.Size = [Drawing.Size]::new(510, 32)
            $script:pathBox.Text = $state.InstallPath
            $script:pathBox.BackColor = [Drawing.ColorTranslator]::FromHtml('#17171F')
            $script:pathBox.ForeColor = [Drawing.Color]::White
            $script:pathBox.BorderStyle = [Windows.Forms.BorderStyle]::FixedSingle
            $script:pathBox.Font = [Drawing.Font]::new('Segoe UI', [single]9)
            $content.Controls.Add($script:pathBox)
            $script:desktopCheck = New-Object Windows.Forms.CheckBox
            $script:desktopCheck.Text = 'Criar atalho na Área de Trabalho'
            $script:desktopCheck.Location = [Drawing.Point]::new(34, 220)
            $script:desktopCheck.Size = [Drawing.Size]::new(510, 28)
            $script:desktopCheck.Checked = $state.DesktopShortcut
            $script:desktopCheck.ForeColor = [Drawing.Color]::White
            $script:desktopCheck.BackColor = [Drawing.Color]::Transparent
            $content.Controls.Add($script:desktopCheck)
            $script:startMenuCheck = New-Object Windows.Forms.CheckBox
            $script:startMenuCheck.Text = 'Criar atalho no Menu Iniciar'
            $script:startMenuCheck.Location = [Drawing.Point]::new(34, 258)
            $script:startMenuCheck.Size = [Drawing.Size]::new(510, 28)
            $script:startMenuCheck.Checked = $state.StartMenuShortcut
            $script:startMenuCheck.ForeColor = [Drawing.Color]::White
            $script:startMenuCheck.BackColor = [Drawing.Color]::Transparent
            $content.Controls.Add($script:startMenuCheck)
            $script:launchCheck = New-Object Windows.Forms.CheckBox
            $script:launchCheck.Text = 'Abrir a CRF ao concluir'
            $script:launchCheck.Location = [Drawing.Point]::new(34, 296)
            $script:launchCheck.Size = [Drawing.Size]::new(510, 28)
            $script:launchCheck.Checked = $state.LaunchAfterInstall
            $script:launchCheck.ForeColor = [Drawing.Color]::White
            $script:launchCheck.BackColor = [Drawing.Color]::Transparent
            $content.Controls.Add($script:launchCheck)
            $content.Controls.Add((New-Label 'Os atalhos podem ser alterados depois. A instalação não mexe nos dados da sua conta nem nos registros das competições.' 34 368 510 48 8 '#888894' $false))
            $nextButton.Text = 'Instalar CRF'
            $nextButton.Enabled = $true
        }
        3 {
            $content.Controls.Add((New-Label 'Preparando a CRF...' 34 35 520 36 19 '#FFFFFF' $true))
            $content.Controls.Add((New-Label 'Aguarde enquanto os arquivos do aplicativo são validados e compilados.' 34 77 510 30 10 '#B5B5C0' $false))
            $script:statusLabel = New-Label 'Iniciando o processo de instalação...' 34 132 510 24 9 '#D8B45A' $true
            $content.Controls.Add($script:statusLabel)
            $script:progress = New-Object Windows.Forms.ProgressBar
            $script:progress.Location = [Drawing.Point]::new(34, 166)
            $script:progress.Size = [Drawing.Size]::new(510, 12)
            $script:progress.Style = [Windows.Forms.ProgressBarStyle]::Marquee
            $script:progress.MarqueeAnimationSpeed = 24
            $content.Controls.Add($script:progress)
            $script:logBox = New-Object Windows.Forms.TextBox
            $script:logBox.Location = [Drawing.Point]::new(34, 198)
            $script:logBox.Size = [Drawing.Size]::new(510, 228)
            $script:logBox.Multiline = $true
            $script:logBox.ReadOnly = $true
            $script:logBox.ScrollBars = [Windows.Forms.ScrollBars]::Vertical
            $script:logBox.BackColor = [Drawing.ColorTranslator]::FromHtml('#050507')
            $script:logBox.ForeColor = [Drawing.ColorTranslator]::FromHtml('#D5D5DC')
            $script:logBox.Font = [Drawing.Font]::new('Consolas', [single]8)
            $content.Controls.Add($script:logBox)
            $nextButton.Visible = $false
            $backButton.Visible = $false
            $cancel = New-Button 'Fechar' 430 17 126 36 $false
            $cancel.Enabled = $false
            $footer.Controls.Add($cancel)
            $cancel.BringToFront()
        }
        4 {
            $content.Controls.Add((New-Label 'A CRF está pronta!' 34 48 520 42 22 '#FFFFFF' $true))
            $content.Controls.Add((New-Label 'A instalação terminou e os atalhos escolhidos foram criados.' 34 100 510 35 10 '#B5B5C0' $false))
            $successPanel = New-Object Windows.Forms.Panel
            $successPanel.Location = [Drawing.Point]::new(34, 160)
            $successPanel.Size = [Drawing.Size]::new(510, 112)
            $successPanel.BackColor = [Drawing.ColorTranslator]::FromHtml('#15151D')
            $content.Controls.Add($successPanel)
            $successPanel.Controls.Add((New-Label 'INSTALAÇÃO CONCLUÍDA' 18 18 460 23 9 '#48D597' $true))
            $successPanel.Controls.Add((New-Label $state.InstallPath 18 49 470 22 8 '#D5D5DC' $false))
            $successPanel.Controls.Add((New-Label 'Os atalhos foram criados conforme as opções selecionadas.' 18 75 470 20 8 '#9F9FAB' $false))
            if ($script:installWarnings -and $script:installWarnings.Count -gt 0) {
                $warnText = 'A CRF foi instalada, mas alguns atalhos não puderam ser criados automaticamente: ' + ($script:installWarnings -join ' ')
                $warn = New-Label $warnText 34 292 510 76 8 '#F0BC55' $false
                $content.Controls.Add($warn)
            }
            if ($script:webViewWarning) {
                $warn = New-Label 'Atenção: o WebView2 não foi detectado. Instale-o para abrir o aplicativo.' 34 378 510 35 9 '#F0BC55' $true
                $content.Controls.Add($warn)
                $webButton = New-Button 'Instalar WebView2' 34 420 170 34 $false
                $webButton.add_Click({ Start-Process 'https://developer.microsoft.com/microsoft-edge/webview2/' })
                $content.Controls.Add($webButton)
            }
            $nextButton.Text = 'Concluir'
            $nextButton.Visible = $true
            $backButton.Visible = $false
            $backButton.Enabled = $false
        }
        5 {
            $content.Controls.Add((New-Label 'Não foi possível instalar' 34 48 520 42 22 '#F3264B' $true))
            $content.Controls.Add((New-Label 'Confira a mensagem abaixo. Nenhum dado da CRF ou do Supabase foi alterado.' 34 100 510 42 10 '#B5B5C0' $false))
            $errorBox = New-Object Windows.Forms.TextBox
            $errorBox.Location = [Drawing.Point]::new(34, 165)
            $errorBox.Size = [Drawing.Size]::new(510, 210)
            $errorBox.Multiline = $true
            $errorBox.ReadOnly = $true
            $errorBox.ScrollBars = [Windows.Forms.ScrollBars]::Vertical
            $errorBox.Text = $state.Error
            $errorBox.BackColor = [Drawing.ColorTranslator]::FromHtml('#15151D')
            $errorBox.ForeColor = [Drawing.ColorTranslator]::FromHtml('#F2CDD3')
            $content.Controls.Add($errorBox)
            $nextButton.Text = 'Fechar'
            $backButton.Visible = $false
        }
    }
    $footer.BringToFront()
    if ($number -ne 3) { $nextButton.BringToFront() }
}

$backButton.add_Click({ if ($state.Page -eq 2) { Set-Page 1 } })
$nextButton.add_Click({
    if ($state.Page -eq 1) {
        Set-Page 2
    }
    elseif ($state.Page -eq 2) {
        $state.InstallPath = $script:pathBox.Text.Trim()
        $state.DesktopShortcut = $script:desktopCheck.Checked
        $state.StartMenuShortcut = $script:startMenuCheck.Checked
        $state.LaunchAfterInstall = $script:launchCheck.Checked
        if ([string]::IsNullOrWhiteSpace($state.InstallPath)) {
            [Windows.Forms.MessageBox]::Show('Informe uma pasta de instalação válida.', 'CRF', 'OK', 'Warning') | Out-Null
            return
        }
        Set-Page 3
        $form.Refresh()
        try {
            if (Test-Path $logPath) { Remove-Item $logPath -Force }
            if (Test-Path $errPath) { Remove-Item $errPath -Force }
            $quotedBuild = '"' + $buildScript + '"'
            $arguments = '/d /c call ' + $quotedBuild
            $env:CRF_NO_PAUSE = '1'
            $state.Process = Start-Process -FilePath $env:ComSpec -ArgumentList $arguments -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput $logPath -RedirectStandardError $errPath
            Remove-Item Env:CRF_NO_PAUSE -ErrorAction SilentlyContinue
            $timer.Start()
        }
        catch {
            $state.Error = $_.Exception.Message
            Set-Page 5
        }
    }
    elseif ($state.Page -eq 4 -or $state.Page -eq 5) {
        if ($state.Page -eq 4 -and $state.LaunchAfterInstall -and $state.InstalledExe -and (Test-Path $state.InstalledExe)) {
            Start-Process -FilePath $state.InstalledExe
        }
        $form.Close()
    }
})

$timer = New-Object Windows.Forms.Timer
$timer.Interval = 700
$timer.add_Tick({
    if (-not $state.Process) { return }
    try {
        if (Test-Path $logPath) { $script:logBox.Text = Get-Content -LiteralPath $logPath -Raw -ErrorAction SilentlyContinue; $script:logBox.SelectionStart = $script:logBox.TextLength; $script:logBox.ScrollToCaret() }
        if (Test-Path $errPath) {
            $stderr = Get-Content -LiteralPath $errPath -Raw -ErrorAction SilentlyContinue
            if ($stderr) { $script:logBox.AppendText("`r`n$stderr") }
        }
    } catch { }
    if ($state.Process.HasExited) {
        $timer.Stop()
        $state.Process.Refresh()
        $exitCode = $state.Process.ExitCode
        $buildLog = if (Test-Path -LiteralPath $logPath) { Get-Content -LiteralPath $logPath -Raw -Encoding UTF8 -ErrorAction SilentlyContinue } else { '' }
        $errorLog = if (Test-Path -LiteralPath $errPath) { Get-Content -LiteralPath $errPath -Raw -Encoding UTF8 -ErrorAction SilentlyContinue } else { '' }
        $exe = Join-Path $PSScriptRoot 'dist\SuperLigaFC.exe'
        $successMarker = $buildLog -match '\[\s*OK\s*\] Aplicativo CRF compilado com sucesso!'

        # A cópia para dist e a mensagem final são a confirmação do build. Em alguns
        # Windows, o processo intermediário cmd.exe pode devolver um código inconsistente.
        if (-not $successMarker -or -not (Test-Path -LiteralPath $exe -PathType Leaf)) {
            $state.Error = "Não foi possível confirmar a compilação (código de saída: $exitCode).`r`n$errorLog`r`n$buildLog"
            Set-Page 5
            return
        }

        try {
            # Executa o instalador no mesmo processo PowerShell. Isso evita a
            # conversao de tipos/argumentos ao repassar caminhos e Booleanos
            # pela linha de comando para um segundo powershell.exe.
            $installParams = @{
                ExecutablePath = [string]$exe
                InstallDirectory = [string]$state.InstallPath
                SkipDesktopShortcut = [bool](-not [bool]$state.DesktopShortcut)
                SkipStartMenuShortcut = [bool](-not [bool]$state.StartMenuShortcut)
            }
            $installOutput = @(& $installScript @installParams)
            $installText = ($installOutput | ForEach-Object { [string]$_ }) -join "`r`n"
            try { $installResult = $installText | ConvertFrom-Json -ErrorAction Stop }
            catch { throw "O instalador não conseguiu interpretar a confirmação da instalação.`r`n$installText" }
            if (-not $installResult.Success -or -not (Test-Path -LiteralPath $installResult.Executable -PathType Leaf)) {
                throw "O executável não foi confirmado na pasta de destino.`r`n$installText"
            }
            $state.InstalledExe = $installResult.Executable
            $script:webViewWarning = -not [bool]$installResult.WebView2Detected
            $script:installWarnings = @($installResult.Warnings)
            Set-Page 4
        }
        catch {
            $state.Error = $_.Exception.Message
            Set-Page 5
        }
    }
})

$form.add_FormClosing({
    if ($state.Page -eq 3 -and $state.Process -and -not $state.Process.HasExited) {
        $_.Cancel = $true
        [Windows.Forms.MessageBox]::Show('A compilação ainda está em andamento. Aguarde a conclusão para fechar o assistente.', 'CRF', 'OK', 'Information') | Out-Null
    }
})

Set-Page 1
[void]$form.ShowDialog()
if ($crest.Image) { $crest.Image.Dispose() }
if (Test-Path $logPath) { Remove-Item $logPath -Force -ErrorAction SilentlyContinue }
if (Test-Path $errPath) { Remove-Item $errPath -Force -ErrorAction SilentlyContinue }
