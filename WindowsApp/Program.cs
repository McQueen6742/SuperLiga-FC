using System;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Globalization;
using System.Reflection;
using System.Threading.Tasks;
using System.Text;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Velopack;
using Velopack.Sources;
using Microsoft.Web.WebView2.WinForms;

namespace SuperLigaFC.WindowsApp;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        // Deve ser a primeira chamada: trata os hooks de instalação/atualização do Velopack.
        VelopackApp.Build().Run();
        ApplicationConfiguration.Initialize();
        Application.Run(new MainForm());
    }
}

internal sealed class MainForm : Form
{
    private readonly WebView2 browser = new() { Dock = DockStyle.Fill };
    private bool initialized;
    private bool allowClose;

    public MainForm()
    {
        Text = "CRF — Confederação Reinaldo de Futebol";
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(980, 680);
        Size = new Size(1440, 920);
        BackColor = Color.FromArgb(9, 9, 13);
        Icon = LoadApplicationIcon();
        Controls.Add(browser);
        Shown += async (_, _) =>
        {
            await InitializeBrowserAsync();
            if (!allowClose && !IsDisposed)
                _ = CheckForUpdatesAsync();
        };
        FormClosing += ConfirmClose;
    }

    private static Icon LoadApplicationIcon()
    {
        try
        {
            using Stream? stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("SuperLigaFC.Assets.superliga.ico");
            return stream is not null ? new Icon(stream) : SystemIcons.Application;
        }
        catch { return SystemIcons.Application; }
    }

    private async Task InitializeBrowserAsync()
    {
        if (initialized) return;
        initialized = true;

        try
        {
            string appRoot = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "CSL", "SuperLigaFC");
            string siteRoot = Path.Combine(appRoot, "wwwroot");
            string profileRoot = Path.Combine(appRoot, "WebView2Profile");
            Directory.CreateDirectory(appRoot);
            // O perfil WebView2 e os dados ficam fora da pasta versionada do Velopack.
            // O site só é extraído novamente quando o fingerprint do pacote muda.
            ExtractSiteBundleIfChanged(siteRoot);

            var environment = await CoreWebView2Environment.CreateAsync(null, profileRoot);
            await browser.EnsureCoreWebView2Async(environment);
            await browser.CoreWebView2.AddScriptToExecuteOnDocumentCreatedAsync(
                "window.CSLNativeApp = Object.freeze({ platform: 'windows', isNativeApp: true });");
            browser.CoreWebView2.NavigationStarting += (_, e) =>
            {
                if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out var target) ||
                    !string.Equals(target.Host, "superliga.local", StringComparison.OrdinalIgnoreCase))
                {
                    e.Cancel = true;
                }
            };

            browser.CoreWebView2.Settings.AreDevToolsEnabled = false;
            browser.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
            browser.CoreWebView2.Settings.IsStatusBarEnabled = false;
            browser.CoreWebView2.Settings.IsZoomControlEnabled = true;

            browser.CoreWebView2.SetVirtualHostNameToFolderMapping(
                "superliga.local", siteRoot, CoreWebView2HostResourceAccessKind.Allow);

            browser.CoreWebView2.DownloadStarting += (_, e) =>
            {
                try
                {
                    using var dialog = new SaveFileDialog
                    {
                        Title = "Salvar backup da CRF",
                        FileName = string.IsNullOrWhiteSpace(Path.GetFileName(e.ResultFilePath))
                            ? "superliga-fc-backup.json"
                            : Path.GetFileName(e.ResultFilePath),
                        Filter = "Arquivo de backup JSON (*.json)|*.json|Todos os arquivos (*.*)|*.*",
                        AddExtension = true,
                        DefaultExt = "json"
                    };
                    if (dialog.ShowDialog(this) == DialogResult.OK)
                    {
                        e.ResultFilePath = dialog.FileName;
                    }
                    else
                    {
                        e.Cancel = true;
                    }
                }
                catch { e.Cancel = true; }
            };

            browser.Source = new Uri("https://superliga.local/index.html");
        }
        catch (Exception ex)
        {
            string message = "Não foi possível iniciar a interface da CRF.\n\n" + ex.Message +
                "\n\nVerifique se o Microsoft Edge WebView2 Runtime está instalado.\n" +
                "Página oficial: https://developer.microsoft.com/microsoft-edge/webview2/";
            MessageBox.Show(this, message, "CRF — Inicialização", MessageBoxButtons.OK, MessageBoxIcon.Error);
            allowClose = true;
            Close();
        }
    }

    private async Task CheckForUpdatesAsync()
    {
        string appRoot = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "CSL", "SuperLigaFC");
        string lastCheckPath = Path.Combine(appRoot, "update-check.utc");

        try
        {
            Directory.CreateDirectory(appRoot);
            if (File.Exists(lastCheckPath) &&
                DateTime.TryParse(File.ReadAllText(lastCheckPath), CultureInfo.InvariantCulture,
                    DateTimeStyles.RoundtripKind, out DateTime lastCheck) &&
                DateTime.UtcNow - lastCheck.ToUniversalTime() < TimeSpan.FromHours(12))
            {
                return;
            }

            var source = new GithubSource(
                "https://github.com/McQueen6742/SuperLiga-FC",
                accessToken: null,
                prerelease: false);
            var manager = new UpdateManager(source);
            if (!manager.IsInstalled) return;

            var update = await manager.CheckForUpdatesAsync();

            if (update is null)
            {
                File.WriteAllText(lastCheckPath, DateTime.UtcNow.ToString("O", CultureInfo.InvariantCulture));
                return;
            }

            await manager.DownloadUpdatesAsync(update);
            File.WriteAllText(lastCheckPath, DateTime.UtcNow.ToString("O", CultureInfo.InvariantCulture));

            if (IsDisposed || !Visible) return;

            var answer = MessageBox.Show(
                this,
                "Uma atualização da CRF foi baixada e está pronta.\n\n" +
                "Deseja reiniciar agora para concluir a instalação?\n" +
                "Se escolher Não, a atualização será aplicada automaticamente na próxima vez que abrir a CRF.",
                "CRF — Atualização pronta",
                MessageBoxButtons.YesNo,
                MessageBoxIcon.Information);

            if (answer == DialogResult.Yes)
            {
                allowClose = true;
                manager.ApplyUpdatesAndRestart(update);
            }
        }
        catch (Exception ex)
        {
            // Uma falha de internet/consulta nunca deve impedir a abertura da CRF.
            try
            {
                string logDirectory = Path.Combine(appRoot, "Logs");
                Directory.CreateDirectory(logDirectory);
                File.AppendAllText(
                    Path.Combine(logDirectory, "updates.log"),
                    $"[{DateTime.Now:O}] {ex.GetType().Name}: {ex.Message}{Environment.NewLine}");
            }
            catch { }
        }
    }

    private void ConfirmClose(object? sender, FormClosingEventArgs e)
    {
        if (allowClose) return;
        using var dialog = new ExitConfirmDialog();
        if (dialog.ShowDialog(this) != DialogResult.Yes)
        {
            e.Cancel = true;
            return;
        }
        allowClose = true;
    }

    private static void ExtractSiteBundleIfChanged(string destination)
    {
        var assembly = Assembly.GetExecutingAssembly();
        using Stream fingerprintStream = assembly.GetManifestResourceStream("SuperLigaFC.Assets.site.bundle.sha256")
            ?? throw new InvalidOperationException("Fingerprint do pacote interno do site não encontrado.");
        using var fingerprintReader = new StreamReader(fingerprintStream, Encoding.ASCII);
        string expectedFingerprint = fingerprintReader.ReadToEnd().Trim();
        if (expectedFingerprint.Length != 64 || expectedFingerprint.Any(c => !Uri.IsHexDigit(c)))
            throw new InvalidDataException("Fingerprint do pacote interno do site inválido.");

        string markerPath = Path.Combine(destination, ".crf-site-bundle.sha256");
        if (File.Exists(Path.Combine(destination, "index.html")) && File.Exists(markerPath))
        {
            try
            {
                if (string.Equals(File.ReadAllText(markerPath).Trim(), expectedFingerprint,
                    StringComparison.OrdinalIgnoreCase))
                    return;
            }
            catch { /* Um marcador ilegível faz o pacote ser reconstruído. */ }
        }

        string parent = Path.GetDirectoryName(Path.GetFullPath(destination))!;
        Directory.CreateDirectory(parent);
        string staging = destination + ".staging-" + Guid.NewGuid().ToString("N");
        string backup = destination + ".backup-" + Guid.NewGuid().ToString("N");
        Directory.CreateDirectory(staging);
        bool oldDirectoryMoved = false;
        bool newDirectoryInstalled = false;

        try
        {
            using Stream bundle = assembly.GetManifestResourceStream("SuperLigaFC.Assets.site.bundle.zip")
                ?? throw new InvalidOperationException("Pacote interno do site não encontrado.");
            using var archive = new ZipArchive(bundle, ZipArchiveMode.Read);

            string root = Path.GetFullPath(staging) + Path.DirectorySeparatorChar;
            foreach (var entry in archive.Entries)
            {
                if (string.IsNullOrWhiteSpace(entry.Name)) continue;
                string target = Path.GetFullPath(Path.Combine(staging,
                    entry.FullName.Replace('/', Path.DirectorySeparatorChar)));
                if (!target.StartsWith(root, StringComparison.OrdinalIgnoreCase))
                    throw new InvalidDataException("O pacote do site contém um caminho inválido.");
                Directory.CreateDirectory(Path.GetDirectoryName(target)!);
                using var input = entry.Open();
                using var output = File.Create(target);
                input.CopyTo(output);
            }

            if (!File.Exists(Path.Combine(staging, "index.html")))
                throw new InvalidDataException("O pacote do site não contém index.html.");
            File.WriteAllText(Path.Combine(staging, ".crf-site-bundle.sha256"),
                expectedFingerprint + Environment.NewLine, Encoding.ASCII);

            if (Directory.Exists(destination))
            {
                Directory.Move(destination, backup);
                oldDirectoryMoved = true;
            }

            Directory.Move(staging, destination);
            newDirectoryInstalled = true;
            if (oldDirectoryMoved)
            {
                try { Directory.Delete(backup, recursive: true); } catch { }
                oldDirectoryMoved = false;
            }
        }
        catch
        {
            if (newDirectoryInstalled && Directory.Exists(destination))
                Directory.Delete(destination, recursive: true);
            if (oldDirectoryMoved && Directory.Exists(backup) && !Directory.Exists(destination))
                Directory.Move(backup, destination);
            throw;
        }
        finally
        {
            if (Directory.Exists(staging)) Directory.Delete(staging, recursive: true);
            if (Directory.Exists(backup) && Directory.Exists(destination))
            {
                try { Directory.Delete(backup, recursive: true); } catch { }
            }
        }
    }

}


internal sealed class ExitConfirmDialog : Form
{
    public ExitConfirmDialog()
    {
        Text = "Sair da conta CRF";
        FormBorderStyle = FormBorderStyle.FixedDialog;
        StartPosition = FormStartPosition.CenterParent;
        ClientSize = new Size(500, 265);
        MaximizeBox = false;
        MinimizeBox = false;
        ShowInTaskbar = false;
        BackColor = Color.FromArgb(9, 9, 13);
        ForeColor = Color.White;
        Font = new Font("Segoe UI", 10F);

        var accent = new Panel { Dock = DockStyle.Top, Height = 6, BackColor = Color.FromArgb(233, 189, 119) };
        Controls.Add(accent);
        var seal = new Label { Text = "CRF", ForeColor = Color.FromArgb(233, 189, 119), Font = new Font("Segoe UI", 22F, FontStyle.Bold), AutoSize = true, Location = new Point(28, 30) };
        Controls.Add(seal);
        var heading = new Label { Text = "Deseja mesmo fechar o aplicativo?", ForeColor = Color.White, Font = new Font("Segoe UI", 16F, FontStyle.Bold), AutoSize = true, Location = new Point(30, 91) };
        Controls.Add(heading);
        var detail = new Label { Text = "Sua sessão e os resultados salvos serão preservados.\nVocê poderá voltar quando quiser.", ForeColor = Color.FromArgb(190, 190, 191), Font = new Font("Segoe UI", 9.5F), AutoSize = true, Location = new Point(32, 135) };
        Controls.Add(detail);

        var stay = new Button { Text = "Continuar no aplicativo", DialogResult = DialogResult.Cancel, FlatStyle = FlatStyle.Flat, BackColor = Color.FromArgb(28, 10, 16), ForeColor = Color.White, Size = new Size(190, 42), Location = new Point(30, 198), Cursor = Cursors.Hand };
        stay.FlatAppearance.BorderColor = Color.FromArgb(193, 26, 43);
        Controls.Add(stay);
        var close = new Button { Text = "Fechar aplicativo", DialogResult = DialogResult.Yes, FlatStyle = FlatStyle.Flat, BackColor = Color.FromArgb(233, 189, 119), ForeColor = Color.FromArgb(9, 9, 13), Font = new Font("Segoe UI", 9.5F, FontStyle.Bold), Size = new Size(170, 42), Location = new Point(288, 198), Cursor = Cursors.Hand };
        close.FlatAppearance.BorderSize = 0;
        Controls.Add(close);
        AcceptButton = stay;
        CancelButton = stay;
    }
}
