package com.musicly.app;

import android.content.Context;
import android.util.AttributeSet;
import android.view.View;
import com.getcapacitor.CapacitorWebView;

/**
 * Custom CapacitorWebView that keeps Chromium reporting VISIBLE when the app is
 * minimized or the screen is locked, so YouTube IFrame and Web Audio playback
 * continue uninterrupted in the background.
 */
public class BackgroundCapacitorWebView extends CapacitorWebView {

    private boolean allowHidden = false;

    public BackgroundCapacitorWebView(Context context, AttributeSet attrs) {
        super(context, attrs);
    }

    public void setAllowHidden(boolean allowHidden) {
        this.allowHidden = allowHidden;
    }

    @Override
    protected void onWindowVisibilityChanged(int visibility) {
        if (allowHidden) {
            super.onWindowVisibilityChanged(visibility);
        } else {
            super.onWindowVisibilityChanged(View.VISIBLE);
        }
    }
}
