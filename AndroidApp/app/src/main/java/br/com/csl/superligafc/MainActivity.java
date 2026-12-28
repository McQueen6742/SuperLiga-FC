package br.com.csl.superligafc;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Build;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.Toast;

import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Aplicativo Android oficial da CRF.
 * A interface é carregada exclusivamente dos arquivos locais empacotados no APK.
 */
public final class MainActivity extends Activity {
    private static final String APP_HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://appassets.androidplatform.net/assets/www/index.html";
    private static final int REQUEST_IMPORT_BACKUP = 2401;
    private static final int REQUEST_EXPORT_BACKUP = 2402;
    private static final int REQUEST_EXPORT_RECOVERY = 2403;

    private WebView webView;
    private ProgressBar progressBar;
    private ValueCallback<Uri[]> pendingFileCallback;
    private String pendingBackupJson;
    private String pendingBackupName;
    private String pendingRecoveryJson;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        configureSystemBars();
        buildScreen();
        configureWebView();

        boolean restored = savedInstanceState != null && webView.restoreState(savedInstanceState) != null;
        if (!restored) {
            webView.loadUrl(START_URL);
        }

        // A atualização Web é baixada em segundo plano e ativada na próxima abertura.
        WebAssetUpdater.checkForUpdates(this);
    }

    private void configureSystemBars() {
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(true);
        }
        window.setStatusBarColor(Color.rgb(9, 9, 13));
        window.setNavigationBarColor(Color.rgb(9, 9, 13));
        window.getDecorView().setSystemUiVisibility(0);
    }

    private void buildScreen() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.rgb(9, 9, 13));
        root.setClipToPadding(false);

        progressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progressBar.setMax(100);
        progressBar.setProgress(0);
        progressBar.setIndeterminate(false);
        progressBar.setProgressTintList(android.content.res.ColorStateList.valueOf(Color.rgb(234, 100, 113)));
        progressBar.setBackgroundTintList(android.content.res.ColorStateList.valueOf(Color.rgb(25, 10, 15)));
        root.addView(progressBar, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(3)));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(9, 9, 13));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);
        webView.setSaveEnabled(true);
        root.addView(webView, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        setContentView(root);
    }

    private void configureWebView() {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        // O painel usa DOM Storage/localStorage; Web SQL não é necessário.
        settings.setLoadsImagesAutomatically(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setTextZoom(100);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        File downloadedWebRoot = WebAssetUpdater.activatePending(this);
        WebViewAssetLoader.Builder assetLoaderBuilder = new WebViewAssetLoader.Builder();
        if (downloadedWebRoot != null) {
            assetLoaderBuilder.addPathHandler("/assets/",
                    new WebViewAssetLoader.InternalStoragePathHandler(this, downloadedWebRoot));
        } else {
            assetLoaderBuilder.addPathHandler("/assets/",
                    new WebViewAssetLoader.AssetsPathHandler(this));
        }
        final WebViewAssetLoader assetLoader = assetLoaderBuilder.build();

        webView.addJavascriptInterface(new AndroidBridge(), "Android");
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public android.webkit.WebResourceResponse shouldInterceptRequest(
                    WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (APP_HOST.equals(uri.getHost())) {
                    return false;
                }
                String scheme = uri.getScheme();
                if ("https".equalsIgnoreCase(scheme) || "http".equalsIgnoreCase(scheme)) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (ActivityNotFoundException ignored) {
                        Toast.makeText(MainActivity.this,
                                "Não há aplicativo para abrir este link.", Toast.LENGTH_SHORT).show();
                    }
                }
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                progressBar.setProgress(newProgress);
                progressBar.setVisibility(newProgress >= 100 ? View.GONE : View.VISIBLE);
            }

            @Override
            public boolean onShowFileChooser(WebView view,
                                             ValueCallback<Uri[]> filePathCallback,
                                             FileChooserParams fileChooserParams) {
                if (pendingFileCallback != null) {
                    pendingFileCallback.onReceiveValue(null);
                }
                pendingFileCallback = filePathCallback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                intent.putExtra(Intent.EXTRA_MIME_TYPES,
                        new String[]{"application/json", "text/json", "text/plain"});
                try {
                    startActivityForResult(intent, REQUEST_IMPORT_BACKUP);
                    return true;
                } catch (ActivityNotFoundException ex) {
                    pendingFileCallback = null;
                    filePathCallback.onReceiveValue(null);
                    Toast.makeText(MainActivity.this,
                            "Não foi possível abrir o seletor de arquivos.", Toast.LENGTH_LONG).show();
                    return false;
                }
            }
        });
    }

    public final class AndroidBridge {
        @JavascriptInterface
        public boolean isAndroidApp() {
            return true;
        }

        /** Cópia privada dos dados principais da competição; usada se o localStorage não existir após reinstalação. */
        @JavascriptInterface
        public String loadGameState() {
            return getSharedPreferences("game_state", MODE_PRIVATE).getString("state_json", "");
        }

        @JavascriptInterface
        public boolean saveGameState(String json) {
            if (json == null || json.isEmpty() || json.length() > 5_000_000) return false;
            try {
                org.json.JSONObject state = new org.json.JSONObject(json);
                if (!state.has("matches") || !state.has("season")) return false;
                // commit() permite ao JavaScript saber se a cópia privada foi persistida.
                return getSharedPreferences("game_state", MODE_PRIVATE).edit().putString("state_json", json).commit();
            } catch (Exception ignored) { return false; }
        }

        /** Sessão mínima guardada em preferências privadas e incluída no backup Android. */
        @JavascriptInterface
        public String loadAccountSession() {
            return getSharedPreferences("account_continuity", MODE_PRIVATE).getString("session_json", "");
        }

        @JavascriptInterface
        public void saveAccountSession(String json) {
            SharedPreferences prefs = getSharedPreferences("account_continuity", MODE_PRIVATE);
            if (json == null || json.trim().isEmpty()) {
                prefs.edit().remove("session_json").apply();
                return;
            }
            try {
                org.json.JSONObject source = new org.json.JSONObject(json);
                String refreshToken = source.optString("refresh_token", "");
                if (refreshToken.length() < 20 || refreshToken.length() > 8192) return;
                org.json.JSONObject saved = new org.json.JSONObject();
                saved.put("refresh_token", refreshToken);
                org.json.JSONObject user = source.optJSONObject("user");
                if (user != null) {
                    org.json.JSONObject basicUser = new org.json.JSONObject();
                    if (user.has("id")) basicUser.put("id", user.optString("id", ""));
                    if (user.has("email")) basicUser.put("email", user.optString("email", ""));
                    saved.put("user", basicUser);
                }
                prefs.edit().putString("session_json", saved.toString()).apply();
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public void saveAccountRecoveryFile(String json, String suggestedName) {
            if (json == null || json.isEmpty() || json.length() > 30000) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "O arquivo de recuperação está vazio ou é grande demais.", Toast.LENGTH_LONG).show());
                return;
            }
            try {
                org.json.JSONObject payload = new org.json.JSONObject(json);
                int recoveryVersion = payload.optInt("version", 0);
                boolean validV1 = recoveryVersion == 1 && payload.optJSONObject("session") != null &&
                        payload.optJSONObject("session").optString("refresh_token", "").length() >= 20;
                org.json.JSONObject encryption = payload.optJSONObject("encryption");
                boolean validV2 = recoveryVersion == 2 && encryption != null &&
                        "AES-GCM-256".equals(encryption.optString("algorithm")) &&
                        "PBKDF2-SHA256".equals(encryption.optString("kdf")) &&
                        encryption.optString("ciphertext", "").length() >= 32;
                if (!"superliga-fc-account-recovery".equals(payload.optString("format")) ||
                        (!validV1 && !validV2)) {
                    throw new IllegalArgumentException("Formato de recuperação inválido.");
                }
            } catch (Exception ex) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "Não foi possível validar o arquivo de recuperação.", Toast.LENGTH_LONG).show());
                return;
            }
            runOnUiThread(() -> beginRecoveryExport(json, suggestedName));
        }

        /** Chamado pelo painel para exportar o arquivo JSON pelo seletor de documentos do Android. */
        @JavascriptInterface
        public void saveBackup(String json, String suggestedName) {
            if (json == null || json.isEmpty() || json.length() > 5_000_000) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "O arquivo de backup está vazio ou é grande demais.", Toast.LENGTH_LONG).show());
                return;
            }
            runOnUiThread(() -> beginBackupExport(json, suggestedName));
        }
    }

    private void beginBackupExport(String json, String suggestedName) {
        pendingBackupJson = json;
        String name = (suggestedName == null || suggestedName.trim().isEmpty())
                ? "superliga-fc-2026-backup.json" : suggestedName.trim();
        name = name.replaceAll("[^A-Za-z0-9._-]", "_");
        if (!name.toLowerCase().endsWith(".json")) name += ".json";
        pendingBackupName = name;

        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, pendingBackupName);
        try {
            startActivityForResult(intent, REQUEST_EXPORT_BACKUP);
        } catch (ActivityNotFoundException ex) {
            pendingBackupJson = null;
            pendingBackupName = null;
            callJs("window.onAndroidBackupError && window.onAndroidBackupError()");
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);

        if (requestCode == REQUEST_IMPORT_BACKUP) {
            if (pendingFileCallback != null) {
                Uri[] result = resultCode == RESULT_OK && data != null && data.getData() != null
                        ? new Uri[]{data.getData()} : null;
                pendingFileCallback.onReceiveValue(result);
                pendingFileCallback = null;
            }
            return;
        }

        if (requestCode == REQUEST_EXPORT_BACKUP) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                writeBackup(data.getData());
            } else {
                pendingBackupJson = null;
                pendingBackupName = null;
                callJs("window.onAndroidBackupCancelled && window.onAndroidBackupCancelled()");
            }
            return;
        }

        if (requestCode == REQUEST_EXPORT_RECOVERY) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) writeRecoveryFile(data.getData());
            else pendingRecoveryJson = null;
        }
    }

    private void beginRecoveryExport(String json, String suggestedName) {
        pendingRecoveryJson = json;
        String name = (suggestedName == null || suggestedName.trim().isEmpty())
                ? "SuperLiga_FC_Recuperacao_Conta.slrec.json" : suggestedName.trim();
        name = name.replaceAll("[^A-Za-z0-9._-]", "_");
        if (!name.toLowerCase().endsWith(".json")) name += ".json";
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, name);
        try {
            startActivityForResult(intent, REQUEST_EXPORT_RECOVERY);
        } catch (ActivityNotFoundException ex) {
            pendingRecoveryJson = null;
            Toast.makeText(this, "Não foi possível abrir o seletor de arquivos.", Toast.LENGTH_LONG).show();
        }
    }

    private void writeRecoveryFile(Uri destination) {
        try (OutputStream output = getContentResolver().openOutputStream(destination, "w")) {
            if (output == null || pendingRecoveryJson == null) throw new IllegalStateException("Arquivo indisponível.");
            output.write(pendingRecoveryJson.getBytes(StandardCharsets.UTF_8));
            output.flush();
            pendingRecoveryJson = null;
            Toast.makeText(this, "Arquivo de recuperação salvo. Guarde-o em local privado.", Toast.LENGTH_LONG).show();
        } catch (Exception ex) {
            pendingRecoveryJson = null;
            Toast.makeText(this, "Não foi possível salvar o arquivo de recuperação.", Toast.LENGTH_LONG).show();
        }
    }

    private void writeBackup(Uri destination) {
        try (OutputStream output = getContentResolver().openOutputStream(destination, "w")) {
            if (output == null || pendingBackupJson == null) {
                throw new IllegalStateException("Não foi possível abrir o arquivo escolhido.");
            }
            output.write(pendingBackupJson.getBytes(StandardCharsets.UTF_8));
            output.flush();
            pendingBackupJson = null;
            pendingBackupName = null;
            callJs("window.onAndroidBackupSaved && window.onAndroidBackupSaved()");
        } catch (Exception ex) {
            pendingBackupJson = null;
            pendingBackupName = null;
            callJs("window.onAndroidBackupError && window.onAndroidBackupError()");
            Toast.makeText(this, "Não foi possível salvar o backup. Tente outro local.",
                    Toast.LENGTH_LONG).show();
        }
    }

    private void callJs(String script) {
        if (webView != null) {
            webView.post(() -> webView.evaluateJavascript(script, null));
        }
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    @Override
    protected void onPause() {
        if (webView != null) {
            webView.evaluateJavascript("window.SLCloudSync && window.SLCloudSync.pause && window.SLCloudSync.pause();", null);
            webView.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
            webView.evaluateJavascript("window.SLCloudSync && window.SLCloudSync.resume && window.SLCloudSync.resume();", null);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        if (webView != null) webView.saveState(outState);
        super.onSaveInstanceState(outState);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            new AlertDialog.Builder(this)
                    .setTitle("Sair da CRF?")
                    .setMessage("Deseja mesmo fechar o aplicativo? Sua sessão e os resultados salvos serão preservados.")
                    .setNegativeButton("Continuar no app", (dialog, which) -> dialog.dismiss())
                    .setPositiveButton("Sair", (dialog, which) -> finish())
                    .setCancelable(true)
                    .show();
        }
    }

    @Override
    protected void onDestroy() {
        if (pendingFileCallback != null) {
            pendingFileCallback.onReceiveValue(null);
            pendingFileCallback = null;
        }
        pendingRecoveryJson = null;
        if (webView != null) {
            webView.stopLoading();
            webView.removeJavascriptInterface("Android");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
