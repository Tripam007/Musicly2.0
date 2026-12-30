package com.musicly.app;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static final int REQ_POST_NOTIFICATIONS = 4201;
    private AppUpdater appUpdater;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        BackgroundAudioService.setMediaActionListener((action, value) -> runOnUiThread(() -> {
            if (getBridge() != null && getBridge().getWebView() != null) {
                String js = "window.__musiclyNativeMediaAction && window.__musiclyNativeMediaAction("
                    + "'" + action + "', " + value + ");";
                getBridge().getWebView().evaluateJavascript(js, null);
            }
        }));

        // Request notification permission on Android 13+ so media controls stay visible
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(
                    this,
                    new String[]{Manifest.permission.POST_NOTIFICATIONS},
                    REQ_POST_NOTIFICATIONS
                );
            } else {
                startBackgroundAudioService();
            }
        } else {
            startBackgroundAudioService();
        }

        // Configure WebView for smooth 60fps rendering and uninterrupted background audio playback
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
            WebSettings settings = webView.getSettings();
            settings.setMediaPlaybackRequiresUserGesture(false);
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            settings.setCacheMode(WebSettings.LOAD_DEFAULT);
            webView.addJavascriptInterface(new MediaBridge(), "MusiclyMediaBridge");
        }

        // Check for newer native APK updates directly inside the app
        appUpdater = new AppUpdater(this);
        appUpdater.checkForUpdate();
    }

    private class MediaBridge {
        @JavascriptInterface
        public void updateState(String title, String artist, String coverUrl, boolean isPlaying, double positionSec, double durationSec) {
            try {
                Intent intent = new Intent(MainActivity.this, BackgroundAudioService.class);
                intent.setAction(BackgroundAudioService.ACTION_UPDATE_STATE);
                intent.putExtra(BackgroundAudioService.EXTRA_TITLE, title != null ? title : "Musicly");
                intent.putExtra(BackgroundAudioService.EXTRA_ARTIST, artist != null ? artist : "Musicly");
                intent.putExtra(BackgroundAudioService.EXTRA_COVER_URL, coverUrl != null ? coverUrl : "");
                intent.putExtra(BackgroundAudioService.EXTRA_IS_PLAYING, isPlaying);
                intent.putExtra(BackgroundAudioService.EXTRA_POSITION_MS, Math.max(0L, Math.round(positionSec * 1000.0)));
                intent.putExtra(BackgroundAudioService.EXTRA_DURATION_MS, Math.max(0L, Math.round(durationSec * 1000.0)));
                ContextCompat.startForegroundService(MainActivity.this, intent);
            } catch (Exception ignored) {
            }
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_POST_NOTIFICATIONS) {
            startBackgroundAudioService();
        }
    }

    private void startBackgroundAudioService() {
        try {
            Intent serviceIntent = new Intent(this, BackgroundAudioService.class);
            ContextCompat.startForegroundService(this, serviceIntent);
        } catch (Exception ignored) {
        }
    }

    private void keepWebViewAlive() {
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.onResume();
            webView.resumeTimers();
        }
    }

    @Override
    public void onPause() {
        super.onPause();
        keepWebViewAlive();
    }

    @Override
    public void onStop() {
        super.onStop();
        keepWebViewAlive();
    }

    @Override
    public void onDestroy() {
        if (appUpdater != null) {
            appUpdater.cleanup();
            appUpdater = null;
        }
        if (isFinishing()) {
            BackgroundAudioService.setMediaActionListener(null);
            try {
                if (getBridge() != null && getBridge().getWebView() instanceof BackgroundCapacitorWebView) {
                    ((BackgroundCapacitorWebView) getBridge().getWebView()).setAllowHidden(true);
                }
                stopService(new Intent(this, BackgroundAudioService.class));
            } catch (Exception ignored) {
            }
        }
        super.onDestroy();
    }
}
