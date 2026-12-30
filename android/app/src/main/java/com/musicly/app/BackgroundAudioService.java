package com.musicly.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Android Foreground Service with native MediaSession + Notification.MediaStyle
 * showing album art, title/artist, Previous / Play-Pause / Next buttons, and
 * an interactive song progress seekbar on the notification shade & lock screen.
 */
public class BackgroundAudioService extends Service {

    public interface MediaActionListener {
        void onMediaAction(String action, double value);
    }

    public static final String ACTION_UPDATE_STATE = "com.musicly.app.ACTION_UPDATE_STATE";
    public static final String ACTION_PLAY_PAUSE = "com.musicly.app.ACTION_PLAY_PAUSE";
    public static final String ACTION_NEXT = "com.musicly.app.ACTION_NEXT";
    public static final String ACTION_PREV = "com.musicly.app.ACTION_PREV";

    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_ARTIST = "artist";
    public static final String EXTRA_COVER_URL = "coverUrl";
    public static final String EXTRA_IS_PLAYING = "isPlaying";
    public static final String EXTRA_POSITION_MS = "positionMs";
    public static final String EXTRA_DURATION_MS = "durationMs";

    private static final String CHANNEL_ID = "musicly_playback_channel";
    private static final int NOTIFICATION_ID = 1001;

    private static volatile MediaActionListener actionListener;

    private PowerManager.WakeLock wakeLock;
    private WifiManager.WifiLock wifiLock;
    private MediaSession mediaSession;
    private final ExecutorService artworkExecutor = Executors.newSingleThreadExecutor();

    private String currentTitle = "Musicly";
    private String currentArtist = "Background playback active";
    private String currentCoverUrl = "";
    private Bitmap currentArtwork = null;
    private boolean isPlaying = false;
    private long positionMs = 0L;
    private long durationMs = 0L;

    public static void setMediaActionListener(MediaActionListener listener) {
        actionListener = listener;
    }

    private static void dispatchAction(String action, double value) {
        MediaActionListener listener = actionListener;
        if (listener != null) {
            listener.onMediaAction(action, value);
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
        acquireLocks();
        initMediaSession();
    }

    private void initMediaSession() {
        mediaSession = new MediaSession(this, "MusiclyMediaSession");
        mediaSession.setCallback(new MediaSession.Callback() {
            @Override
            public void onPlay() {
                isPlaying = true;
                updateSessionAndNotification();
                dispatchAction("play", 0);
            }

            @Override
            public void onPause() {
                isPlaying = false;
                updateSessionAndNotification();
                dispatchAction("pause", 0);
            }

            @Override
            public void onSkipToNext() {
                dispatchAction("next", 0);
            }

            @Override
            public void onSkipToPrevious() {
                dispatchAction("prev", 0);
            }

            @Override
            public void onSeekTo(long pos) {
                positionMs = Math.max(0L, pos);
                updatePlaybackState();
                dispatchAction("seek", positionMs / 1000.0);
            }
        });
        mediaSession.setActive(true);
        updateMediaMetadata();
        updatePlaybackState();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        acquireLocks();

        if (intent != null && intent.getAction() != null) {
            String action = intent.getAction();
            if (ACTION_PLAY_PAUSE.equals(action)) {
                isPlaying = !isPlaying;
                updateSessionAndNotification();
                dispatchAction(isPlaying ? "play" : "pause", 0);
                return START_STICKY;
            } else if (ACTION_NEXT.equals(action)) {
                dispatchAction("next", 0);
                return START_STICKY;
            } else if (ACTION_PREV.equals(action)) {
                dispatchAction("prev", 0);
                return START_STICKY;
            } else if (ACTION_UPDATE_STATE.equals(action)) {
                String title = intent.getStringExtra(EXTRA_TITLE);
                String artist = intent.getStringExtra(EXTRA_ARTIST);
                String coverUrl = intent.getStringExtra(EXTRA_COVER_URL);
                isPlaying = intent.getBooleanExtra(EXTRA_IS_PLAYING, isPlaying);
                positionMs = Math.max(0L, intent.getLongExtra(EXTRA_POSITION_MS, positionMs));
                durationMs = Math.max(0L, intent.getLongExtra(EXTRA_DURATION_MS, durationMs));

                if (title != null && !title.isEmpty()) currentTitle = title;
                if (artist != null && !artist.isEmpty()) currentArtist = artist;

                if (coverUrl != null && !coverUrl.equals(currentCoverUrl)) {
                    currentCoverUrl = coverUrl;
                    fetchArtworkAsync(coverUrl);
                }

                updateSessionAndNotification();
                return START_STICKY;
            }
        }

        // Initial startForeground call
        Notification notification = buildNotification();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            );
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }
        return START_STICKY;
    }

    private void fetchArtworkAsync(final String urlStr) {
        if (urlStr == null || urlStr.isEmpty() || !urlStr.startsWith("http")) {
            currentArtwork = null;
            return;
        }
        artworkExecutor.execute(() -> {
            HttpURLConnection conn = null;
            try {
                URL url = new URL(urlStr);
                conn = (HttpURLConnection) url.openConnection();
                conn.setConnectTimeout(5000);
                conn.setReadTimeout(5000);
                conn.setDoInput(true);
                conn.connect();
                try (InputStream is = conn.getInputStream()) {
                    Bitmap bmp = BitmapFactory.decodeStream(is);
                    if (bmp != null && urlStr.equals(currentCoverUrl)) {
                        currentArtwork = bmp;
                        updateSessionAndNotification();
                    }
                }
            } catch (Exception ignored) {
            } finally {
                if (conn != null) conn.disconnect();
            }
        });
    }

    private void updateSessionAndNotification() {
        updateMediaMetadata();
        updatePlaybackState();
        NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager != null) {
            try {
                manager.notify(NOTIFICATION_ID, buildNotification());
            } catch (Exception ignored) {
            }
        }
    }

    private void updateMediaMetadata() {
        if (mediaSession == null) return;
        MediaMetadata.Builder builder = new MediaMetadata.Builder()
            .putString(MediaMetadata.METADATA_KEY_TITLE, currentTitle)
            .putString(MediaMetadata.METADATA_KEY_ARTIST, currentArtist)
            .putLong(MediaMetadata.METADATA_KEY_DURATION, durationMs);
        if (currentArtwork != null) {
            builder.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, currentArtwork);
        }
        mediaSession.setMetadata(builder.build());
    }

    private void updatePlaybackState() {
        if (mediaSession == null) return;
        long actions = PlaybackState.ACTION_PLAY
            | PlaybackState.ACTION_PAUSE
            | PlaybackState.ACTION_PLAY_PAUSE
            | PlaybackState.ACTION_SKIP_TO_NEXT
            | PlaybackState.ACTION_SKIP_TO_PREVIOUS
            | PlaybackState.ACTION_SEEK_TO;
        int state = isPlaying ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED;
        float speed = isPlaying ? 1.0f : 0.0f;
        PlaybackState playbackState = new PlaybackState.Builder()
            .setActions(actions)
            .setState(state, positionMs, speed)
            .build();
        mediaSession.setPlaybackState(playbackState);
    }

    private PendingIntent serviceActionIntent(String action, int reqCode) {
        Intent intent = new Intent(this, BackgroundAudioService.class);
        intent.setAction(action);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getService(this, reqCode, intent, piFlags);
    }

    private Notification buildNotification() {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent contentIntent = PendingIntent.getActivity(this, 0, openIntent, piFlags);

        Notification.Action prevAction = new Notification.Action.Builder(
            R.drawable.ic_media_prev, "Previous", serviceActionIntent(ACTION_PREV, 10)
        ).build();

        Notification.Action playPauseAction = new Notification.Action.Builder(
            isPlaying ? R.drawable.ic_media_pause : R.drawable.ic_media_play,
            isPlaying ? "Pause" : "Play",
            serviceActionIntent(ACTION_PLAY_PAUSE, 11)
        ).build();

        Notification.Action nextAction = new Notification.Action.Builder(
            R.drawable.ic_media_next, "Next", serviceActionIntent(ACTION_NEXT, 12)
        ).build();

        Notification.MediaStyle mediaStyle = new Notification.MediaStyle()
            .setMediaSession(mediaSession != null ? mediaSession.getSessionToken() : null)
            .setShowActionsInCompactView(0, 1, 2);

        Notification.Builder builder = new Notification.Builder(this, CHANNEL_ID)
            .setContentTitle(currentTitle)
            .setContentText(currentArtist)
            .setSmallIcon(R.drawable.ic_media_note)
            .setContentIntent(contentIntent)
            .setOngoing(isPlaying)
            .setOnlyAlertOnce(true)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setCategory(Notification.CATEGORY_TRANSPORT)
            .setShowWhen(false)
            .addAction(prevAction)
            .addAction(playPauseAction)
            .addAction(nextAction)
            .setStyle(mediaStyle);

        if (currentArtwork != null) {
            builder.setLargeIcon(currentArtwork);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        }

        return builder.build();
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        releaseLocks();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
        stopSelf();
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        if (mediaSession != null) {
            mediaSession.setActive(false);
            mediaSession.release();
            mediaSession = null;
        }
        artworkExecutor.shutdownNow();
        releaseLocks();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Musicly Playback",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Musicly playback controls and progress bar");
            channel.setShowBadge(false);
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    private void acquireLocks() {
        try {
            if (wakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "musicly:bg_audio");
                    wakeLock.setReferenceCounted(false);
                }
            }
            if (wakeLock != null && !wakeLock.isHeld()) {
                wakeLock.acquire();
            }
        } catch (Exception ignored) {
        }

        try {
            if (wifiLock == null) {
                WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                if (wm != null) {
                    int mode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                        ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY
                        : WifiManager.WIFI_MODE_FULL_HIGH_PERF;
                    wifiLock = wm.createWifiLock(mode, "musicly:bg_wifi");
                    wifiLock.setReferenceCounted(false);
                }
            }
            if (wifiLock != null && !wifiLock.isHeld()) {
                wifiLock.acquire();
            }
        } catch (Exception ignored) {
        }
    }

    private void releaseLocks() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Exception ignored) {
        }
        wakeLock = null;

        try {
            if (wifiLock != null && wifiLock.isHeld()) {
                wifiLock.release();
            }
        } catch (Exception ignored) {
        }
        wifiLock = null;
    }
}
