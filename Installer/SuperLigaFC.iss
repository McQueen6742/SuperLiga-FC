#define MyAppName "CRF — Confederação Reinaldo de Futebol"
#define MyAppVersion "2.8.0"
#define MyAppPublisher "Confederação Reinaldo de Futebol"
#define MyAppExeName "SuperLigaFC.exe"

[Setup]
AppId={{5E71D0C6-9E19-4A63-9E84-BCF0A91D1800}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={localappdata}\Programs\CRF
DefaultGroupName=CRF — Confederação Reinaldo de Futebol
UninstallDisplayName=CRF — Confederação Reinaldo de Futebol 2.8.0
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
WizardStyle=modern dynamic hidebevels
WizardSizePercent=110
WizardImageFile=wizard-image.bmp
WizardSmallImageFile=wizard-small.bmp
SetupIconFile=..\WindowsApp\Assets\superliga.ico
UninstallDisplayIcon={app}\SuperLigaFC.exe
OutputDir=Output
OutputBaseFilename=CRF-2.8.0-Instalador-Windows
Compression=lzma2/ultra64
SolidCompression=yes
SetupLogging=yes
CloseApplications=yes
RestartApplications=no

[Messages]
WelcomeLabel1=Bem-vindo à CRF!
WelcomeLabel2=Este assistente vai instalar a CRF 2.8.0 no seu computador.%n%nA instalação será feita no seu perfil do Windows e não exige permissões de administrador.
FinishedHeadingLabel=CRF instalada com sucesso!
FinishedLabel=A CRF está pronta para entrar em campo.%n%nO atalho foi criado conforme a opção escolhida. Clique em Concluir para abrir o aplicativo.

[Languages]
Name: "brazilianportuguese"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"

[Tasks]
Name: "desktopicon"; Description: "Criar atalho na Área de Trabalho"; GroupDescription: "Acesso rápido:"; Flags: checkedonce
Name: "startmenuicon"; Description: "Criar atalho no Menu Iniciar"; GroupDescription: "Acesso rápido:"; Flags: checkedonce

[Files]
Source: "..\WindowsApp\dist\SuperLigaFC.exe"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\CRF"; Filename: "{app}\{#MyAppExeName}"; Tasks: startmenuicon
Name: "{autodesktop}\CRF"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "Abrir CRF"; Flags: postinstall nowait skipifsilent
