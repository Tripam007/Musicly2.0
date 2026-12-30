package com.musicly.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/**
 * Checks https://musicly2-0.vercel.app/apk-version.json on app launch.
 * When a newer native APK is available, downloads it via DownloadManager
 * and opens Android's in-place installer so users update without a browser.
 */
public class AppUpdater {

    private static final String VERSION_URL = "https://musicly2-0.vercel.app/apk-version.json";
    private static final String UPDATE_FILE_NAME = "Musicly-update.apk";

    private final Activity activity;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private long downloadId = -1L;
    private BroadcastReceiver downloadReceiver;

    public AppUpdater(Activity activity) {
        this.activity = activity;
    }

    public void checkForUpdate() {
        executor.execute(() -> {
            HttpURLConnection conn = null;
            try {
                URL url = new URL(VERSION_URL + "?t=" + System.currentTimeMillis());
                conn = (HttpURLConnection) url.openConnection();
                conn.setConnectTimeout(5000);
                conn.setReadTimeout(5000);
                conn.setUseCaches(false);
                if (conn.getResponseCode() != HttpURLConnection.HTTP_OK) return;

                StringBuilder sb = new StringBuilder();
                try (BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream()))) {
                    String line;
                    while ((line = reader.readLine()) != null) {
                        sb.append(line);
                    }
                }

                JSONObject json = new JSONObject(sb.toString());
                long latestCode = json.optLong("versionCode", 0);
                String latestName = json.optString("versionName", "");
                String apkUrl = json.optString("apkUrl", "");
                String notes = json.optString("notes", "A new version of Musicly is ready to install.");

                long currentCode = getCurrentVersionCode();
                if (latestCode > currentCode && !apkUrl.isEmpty()) {
                    activity.runOnUiThread(() -> showUpdateDialog(latestName, apkUrl, notes));
                }
            } catch (Exception ignored) {
                // Silent when offline or version manifest unavailable
            } finally {
                if (conn != null) conn.disconnect();
            }
        });
    }

    private long getCurrentVersionCode() {
        try {
            PackageInfo info = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                return info.getLongVersionCode();
            }
            return info.versionCode;
        } catch (Exception e) {
            return 0;
        }
    }

    private void showUpdateDialog(String versionName, String apkUrl, String notes) {
        if (activity.isFinishing() || activity.isDestroyed()) return;
        String title = versionName.isEmpty() ? "Update Available" : "Update Available (v" + versionName + ")";
        new AlertDialog.Builder(activity)
            .setTitle(title)
            .setMessage(notes)
            .setPositiveButton("Update", (dialog, which) -> startUpdate(apkUrl))
            .setNegativeButton("Later", null)
            .show();
    }

    private void startUpdate(String apkUrl) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                && !activity.getPackageManager().canRequestPackageInstalls()) {
            new AlertDialog.Builder(activity)
                .setTitle("Allow App Updates")
                .setMessage("Enable \"Allow from this source\" for Musicly so it can install updates directly.")
                .setPositiveButton("Open Settings", (d, w) -> {
                    Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
                    intent.setData(Uri.parse("package:" + activity.getPackageName()));
                    activity.startActivity(intent);
                })
                .setNegativeButton("Cancel", null)
                .show();
            return;
        }

        try {
            File dir = activity.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            if (dir != null) {
                File oldFile = new File(dir, UPDATE_FILE_NAME);
                if (oldFile.exists()) oldFile.delete();
            }

            DownloadManager.Request request = new DownloadManager.Request(Uri.parse(apkUrl))
                .setTitle("Musicly Update")
                .setDescription("Downloading latest version...")
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                .setAllowedOverMetered(true)
                .setAllowedOverRoaming(true)
                .setDestinationInExternalFilesDir(activity, Environment.DIRECTORY_DOWNLOADS, UPDATE_FILE_NAME);

            DownloadManager dm = (DownloadManager) activity.getSystemService(Context.DOWNLOAD_SERVICE);
            if (dm == null) return;

            registerDownloadReceiver();
            downloadId = dm.enqueue(request);
        } catch (Exception ignored) {
        }
    }

    private void registerDownloadReceiver() {
        unregisterReceiver();
        downloadReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                long id = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L);
                if (id == downloadId && downloadId != -1L) {
                    installDownloadedApk();
                }
            }
        };
        IntentFilter filter = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
        ContextCompat.registerReceiver(activity, downloadReceiver, filter, ContextCompat.RECEIVER_EXPORTED);
    }

    private void installDownloadedApk() {
        try {
            File dir = activity.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            if (dir == null) return;
            File apkFile = new File(dir, UPDATE_FILE_NAME);
            if (!apkFile.exists()) return;

            Uri uri = FileProvider.getUriForFile(
                activity,
                activity.getPackageName() + ".fileprovider",
                apkFile
            );
            Intent installIntent = new Intent(Intent.ACTION_VIEW);
            installIntent.setDataAndType(uri, "application/vnd.android.package-archive");
            installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.startActivity(installIntent);
        } catch (Exception ignored) {
        }
    }

    private void unregisterReceiver() {
        if (downloadReceiver != null) {
            try {
                activity.unregisterReceiver(downloadReceiver);
            } catch (Exception ignored) {
            }
            downloadReceiver = null;
        }
    }

    public void cleanup() {
        unregisterReceiver();
        executor.shutdownNow();
    }
}
