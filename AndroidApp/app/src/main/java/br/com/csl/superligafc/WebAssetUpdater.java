package br.com.csl.superligafc;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/** Atualizador dos arquivos Web da CRF. */
public final class WebAssetUpdater {
    private static final String TAG = "CRF-WebUpdater";
    private static final String MANIFEST_URL =
            "https://github.com/McQueen6742/SuperLiga-FC/releases/latest/download/crf-android-update.json";
    private static final String ARCHIVE_BASE =
            "https://github.com/McQueen6742/SuperLiga-FC/releases/download/";
    private static final String PREFS_NAME = "crf_web_updates";
    private static final String KEY_ACTIVE_VERSION = "active_web_version";
    private static final String KEY_PENDING_VERSION = "pending_web_version";
    private static final String KEY_LAST_CHECK = "last_check_ms";
    private static final long CHECK_INTERVAL_MS = 12L * 60L * 60L * 1000L;
    private static final long MAX_MANIFEST_BYTES = 512L * 1024L;
    private static final long MAX_ARCHIVE_BYTES = 80L * 1024L * 1024L;
    private static final long MAX_EXPANDED_BYTES = 160L * 1024L * 1024L;
    private static final int MAX_ENTRIES = 4000;
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();
    private static final Handler MAIN_HANDLER = new Handler(Looper.getMainLooper());

    private WebAssetUpdater() { }

    /** Promove um pacote verificado e retorna a raiz privada a ser mapeada em /assets/. */
    public static File activatePending(Context context) {
        Context app = context.getApplicationContext();
        SharedPreferences prefs = app.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        File versionsRoot = getVersionsRoot(app);
        String pending = prefs.getString(KEY_PENDING_VERSION, "");

        if (isVersion(pending)) {
            File pendingRoot = new File(versionsRoot, pending);
            if (hasRequiredFiles(pendingRoot)) {
                prefs.edit().putString(KEY_ACTIVE_VERSION, pending).remove(KEY_PENDING_VERSION).apply();
            } else {
                prefs.edit().remove(KEY_PENDING_VERSION).apply();
            }
        }

        String active = prefs.getString(KEY_ACTIVE_VERSION, "");
        if (!isVersion(active)) {
            active = BuildConfig.VERSION_NAME;
            prefs.edit().putString(KEY_ACTIVE_VERSION, active).apply();
        }

        File activeRoot = new File(versionsRoot, active);
        if (hasRequiredFiles(activeRoot)) return activeRoot;

        if (compareVersions(BuildConfig.VERSION_NAME, active) > 0) {
            prefs.edit().putString(KEY_ACTIVE_VERSION, BuildConfig.VERSION_NAME).apply();
        }
        return null;
    }

    /** Agenda a consulta em segundo plano, no máximo uma vez a cada 12 horas. */
    public static void checkForUpdates(Context context) {
        Context app = context.getApplicationContext();
        SharedPreferences prefs = app.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        long now = System.currentTimeMillis();
        long lastCheck = prefs.getLong(KEY_LAST_CHECK, 0L);
        if (now - lastCheck < CHECK_INTERVAL_MS) return;
        prefs.edit().putLong(KEY_LAST_CHECK, now).apply();

        EXECUTOR.execute(() -> {
            try {
                if (downloadUpdateIfAvailable(app)) {
                    MAIN_HANDLER.post(() -> Toast.makeText(app,
                            "Atualização da CRF baixada. Ela será aplicada na próxima abertura.",
                            Toast.LENGTH_LONG).show());
                }
            } catch (Exception ex) {
                Log.w(TAG, "Atualização indisponível; usando os arquivos locais.", ex);
            }
        });
    }

    private static boolean downloadUpdateIfAvailable(Context context) throws Exception {
        JSONObject manifest = new JSONObject(readUrl(MANIFEST_URL, MAX_MANIFEST_BYTES));
        if (manifest.optInt("schema", 0) != 1) throw new IllegalArgumentException("Manifesto desconhecido.");

        String version = manifest.optString("version", "");
        String minNative = manifest.optString("minNativeVersion", "");
        String archiveUrl = manifest.optString("archiveUrl", "");
        String expectedHash = manifest.optString("sha256", "").toLowerCase(Locale.ROOT);
        long expectedSize = manifest.optLong("sizeBytes", -1L);

        if (!isVersion(version) || !isVersion(minNative)) throw new IllegalArgumentException("Versão inválida no manifesto.");
        if (compareVersions(BuildConfig.VERSION_NAME, minNative) < 0) {
            Log.i(TAG, "A atualização Web exige APK nativo " + minNative + " ou superior.");
            return false;
        }
        URL asset = new URL(archiveUrl);
        String expectedPath = "/McQueen6742/SuperLiga-FC/releases/download/";
        if (!"https".equalsIgnoreCase(asset.getProtocol())
                || !"github.com".equalsIgnoreCase(asset.getHost())
                || !asset.getPath().startsWith(expectedPath)
                || !asset.getPath().matches("/McQueen6742/SuperLiga-FC/releases/download/v[0-9.]+/CRF-Android-Web-[0-9.]+\\.zip")) {
            throw new IllegalArgumentException("Pacote fora da publicação oficial da CRF.");
        }
        if (!expectedHash.matches("[a-f0-9]{64}") || expectedSize <= 0 || expectedSize > MAX_ARCHIVE_BYTES) {
            throw new IllegalArgumentException("Integridade ou tamanho inválido no manifesto.");
        }

        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String activeVersion = prefs.getString(KEY_ACTIVE_VERSION, BuildConfig.VERSION_NAME);
        if (!isVersion(activeVersion)) activeVersion = BuildConfig.VERSION_NAME;
        if (compareVersions(version, activeVersion) <= 0) return false;

        File versionsRoot = getVersionsRoot(context);
        if (!versionsRoot.exists() && !versionsRoot.mkdirs()) throw new IllegalStateException("Armazenamento privado indisponível.");
        File finalDirectory = new File(versionsRoot, version);
        if (hasRequiredFiles(finalDirectory)) {
            prefs.edit().putString(KEY_PENDING_VERSION, version).apply();
            return true;
        }

        File archive = new File(context.getCacheDir(), "crf-web-update.tmp.zip");
        File staging = new File(versionsRoot, ".staging-" + version);
        deleteRecursively(staging);
        if (archive.exists() && !archive.delete()) throw new IllegalStateException("Não foi possível limpar o temporário.");

        try {
            downloadFile(archiveUrl, archive, expectedSize);
            if (archive.length() != expectedSize) throw new IllegalArgumentException("Tamanho diferente do manifesto.");
            if (!sha256(archive).equals(expectedHash)) throw new IllegalArgumentException("Falha na validação SHA-256.");

            if (!staging.mkdirs()) throw new IllegalStateException("Não foi possível criar a pasta temporária.");
            extractSafely(archive, staging);
            if (!hasRequiredFiles(staging)) throw new IllegalArgumentException("Arquivos essenciais ausentes no pacote.");

            if (finalDirectory.exists()) deleteRecursively(finalDirectory);
            if (!staging.renameTo(finalDirectory)) throw new IllegalStateException("Não foi possível finalizar a atualização.");
            prefs.edit().putString(KEY_PENDING_VERSION, version).apply();
            return true;
        } finally {
            if (archive.exists()) archive.delete();
            if (staging.exists()) deleteRecursively(staging);
        }
    }

    private static String readUrl(String address, long maximumBytes) throws Exception {
        HttpURLConnection connection = openConnection(address);
        try {
            int status = connection.getResponseCode();
            if (status != HttpURLConnection.HTTP_OK) throw new IllegalStateException("Manifesto HTTP " + status);
            try (InputStream input = connection.getInputStream()) {
                return new String(readLimited(input, maximumBytes), StandardCharsets.UTF_8);
            }
        } finally {
            connection.disconnect();
        }
    }

    private static HttpURLConnection openConnection(String address) throws Exception {
        URL url = new URL(address);
        if (!"https".equalsIgnoreCase(url.getProtocol())) throw new IllegalArgumentException("Somente HTTPS é permitido.");
        HttpURLConnection connection = (HttpURLConnection) url.openConnection();
        connection.setInstanceFollowRedirects(true);
        connection.setConnectTimeout(15000);
        connection.setReadTimeout(45000);
        connection.setRequestProperty("User-Agent", "CRF-Android-WebUpdater/1.0");
        connection.setRequestProperty("Accept", "application/json, application/octet-stream");
        return connection;
    }

    private static byte[] readLimited(InputStream input, long maximumBytes) throws Exception {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] buffer = new byte[16384];
        long total = 0;
        int count;
        while ((count = input.read(buffer)) != -1) {
            total += count;
            if (total > maximumBytes) throw new IllegalArgumentException("Resposta maior que o limite permitido.");
            output.write(buffer, 0, count);
        }
        return output.toByteArray();
    }

    private static void downloadFile(String address, File destination, long expectedSize) throws Exception {
        HttpURLConnection connection = openConnection(address);
        try {
            connection.setRequestProperty("Accept", "application/octet-stream");
            int status = connection.getResponseCode();
            if (status != HttpURLConnection.HTTP_OK) throw new IllegalStateException("Pacote HTTP " + status);
            long announced = connection.getContentLengthLong();
            if (announced > MAX_ARCHIVE_BYTES || (announced > 0 && announced != expectedSize)) {
                throw new IllegalArgumentException("Tamanho anunciado inválido.");
            }
            try (InputStream input = connection.getInputStream();
                 FileOutputStream output = new FileOutputStream(destination)) {
                byte[] buffer = new byte[32768];
                long total = 0;
                int count;
                while ((count = input.read(buffer)) != -1) {
                    total += count;
                    if (total > MAX_ARCHIVE_BYTES || total > expectedSize) {
                        throw new IllegalArgumentException("Download excedeu o limite.");
                    }
                    output.write(buffer, 0, count);
                }
                output.flush();
            }
        } finally {
            connection.disconnect();
        }
    }

    private static String sha256(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream input = new FileInputStream(file)) {
            byte[] buffer = new byte[32768];
            int count;
            while ((count = input.read(buffer)) != -1) digest.update(buffer, 0, count);
        }
        StringBuilder result = new StringBuilder(64);
        for (byte value : digest.digest()) result.append(String.format(Locale.ROOT, "%02x", value & 0xff));
        return result.toString();
    }

    private static void extractSafely(File archive, File destination) throws Exception {
        String rootPath = destination.getCanonicalPath() + File.separator;
        long expandedBytes = 0;
        int entries = 0;
        try (ZipInputStream zip = new ZipInputStream(new FileInputStream(archive))) {
            ZipEntry entry;
            byte[] buffer = new byte[16384];
            while ((entry = zip.getNextEntry()) != null) {
                entries++;
                if (entries > MAX_ENTRIES) throw new IllegalArgumentException("Arquivos demais no pacote.");
                String name = entry.getName();
                if (name == null || name.isEmpty() || name.startsWith("/") || name.contains("\\") || name.matches("^[A-Za-z]:.*")) {
                    throw new IllegalArgumentException("Caminho inválido no pacote.");
                }
                File outputFile = new File(destination, name);
                String canonical = outputFile.getCanonicalPath();
                if (!canonical.startsWith(rootPath)) throw new IllegalArgumentException("Caminho fora da pasta de atualização.");

                if (entry.isDirectory()) {
                    if (!outputFile.exists() && !outputFile.mkdirs()) throw new IllegalStateException("Não foi possível criar uma pasta.");
                } else {
                    File parent = outputFile.getParentFile();
                    if (parent != null && !parent.exists() && !parent.mkdirs()) throw new IllegalStateException("Pasta do pacote indisponível.");
                    try (FileOutputStream output = new FileOutputStream(outputFile)) {
                        int count;
                        while ((count = zip.read(buffer)) != -1) {
                            expandedBytes += count;
                            if (expandedBytes > MAX_EXPANDED_BYTES) throw new IllegalArgumentException("Pacote expandido acima do limite.");
                            output.write(buffer, 0, count);
                        }
                        output.flush();
                    }
                }
                zip.closeEntry();
            }
        }
    }

    private static boolean hasRequiredFiles(File root) {
        if (root == null || !root.isDirectory()) return false;
        return new File(root, "www/index.html").isFile()
                && new File(root, "www/js/app.js").isFile()
                && new File(root, "www/js/logic.js").isFile()
                && new File(root, "www/css/style.css").isFile();
    }

    private static File getVersionsRoot(Context context) {
        return new File(context.getFilesDir(), "crf_web_versions");
    }

    private static boolean isVersion(String value) {
        return value != null && value.matches("[0-9]+(\\.[0-9]+){1,3}");
    }

    private static int compareVersions(String left, String right) {
        String[] a = left.split("\\.");
        String[] b = right.split("\\.");
        int count = Math.max(a.length, b.length);
        for (int i = 0; i < count; i++) {
            long av = i < a.length ? Long.parseLong(a[i]) : 0L;
            long bv = i < b.length ? Long.parseLong(b[i]) : 0L;
            if (av < bv) return -1;
            if (av > bv) return 1;
        }
        return 0;
    }

    private static void deleteRecursively(File file) {
        if (file == null || !file.exists()) return;
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children != null) for (File child : children) deleteRecursively(child);
        }
        if (!file.delete()) Log.w(TAG, "Temporário não removido: " + file.getName());
    }
}
