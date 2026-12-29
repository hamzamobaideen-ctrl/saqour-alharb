package com.saqouralharb.game;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;
import java.io.IOException;
import java.util.concurrent.Callable;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;

/**
 * The game in a full-screen web view. Its files ship inside the app, so it opens at once and without a network. They are
 * served under the game's own web address: the account, the online rooms and the page's own update mechanism (its service
 * worker, which is asked before these files) work exactly as they do on the website.
 */
public class MainActivity extends Activity {
    static final String HOST = "hamzamobaideen-ctrl.github.io", ROOT = "/saqour-alharb/";
    private WebView web;
    private long lastBack;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 33)
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        if (tooOld()) return;
        open();
    }

    @SuppressLint({"SetJavaScriptEnabled", "JavascriptInterface"})
    private void open() {
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(10, 15, 24));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setLongClickable(false);
        web.setOnLongClickListener(v -> true);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); // only the game itself is ever loaded here
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " SaqourAlharb/" + BuildConfig.VERSION_NAME);
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true);
        web.addJavascriptInterface(new Phone(), "FalconApp");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new Client());
        setContentView(web);
        fullScreen();
        web.loadUrl("https://" + HOST + ROOT);
    }

    /** The page needs import maps (Chromium 89). */
    private boolean tooOld() {
        PackageInfo p = WebView.getCurrentWebViewPackage();
        if (p == null || p.versionName == null) return false;
        int major;
        try {
            major = Integer.parseInt(p.versionName.split("\\.")[0]);
        } catch (NumberFormatException e) {
            return false;
        }
        if (major >= 89) return false;
        new AlertDialog.Builder(this).setMessage(R.string.old_webview).setCancelable(false)
            .setPositiveButton(R.string.update, (d, w) -> {
                show(Uri.parse("https://play.google.com/store/apps/details?id=" + p.packageName));
                finish();
            }).show();
        return true;
    }

    private static boolean isGame(Uri u) {
        return "https".equals(u.getScheme()) && HOST.equals(u.getHost()) && u.getPath() != null
            && (u.getPath().equals(ROOT) || u.getPath().equals(ROOT + "index.html"));
    }

    private void show(Uri u) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE));
        } catch (ActivityNotFoundException ignored) {
        }
    }

    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (isGame(r.getUrl())) return false;
            if ("https".equals(r.getUrl().getScheme()) && r.hasGesture()) show(r.getUrl());
            return true;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            String p = u.getPath();
            if (!"GET".equals(r.getMethod()) || !HOST.equals(u.getHost()) || p == null || !p.startsWith(ROOT)) return null;
            String f = p.substring(ROOT.length());
            if (f.isEmpty()) f = "index.html";
            if (f.equals("sw.js") || f.contains("..")) return null;
            try {
                String t = type(f);
                boolean text = t.startsWith("text/") || t.startsWith("application/");
                return new WebResourceResponse(t, text ? "utf-8" : null, getAssets().open("site/" + f));
            } catch (IOException e) {
                return null;
            }
        }

        /** Heavy scenes can make a small phone stop the page: start it again instead of closing the app. */
        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            v.destroy();
            web = null;
            recreate();
            return true;
        }
    }

    private static String type(String f) {
        switch (f.substring(f.lastIndexOf('.') + 1)) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "json": return "application/json";
            case "webmanifest": return "application/manifest+json";
            case "jpg": return "image/jpeg";
            case "png": return "image/png";
            case "webp": return "image/webp";
            default: return "application/octet-stream";
        }
    }

    /** What the page may ask of the phone: the clipboard (account code, room link) and the share sheet. */
    private class Phone {
        @JavascriptInterface
        public void copy(String t) {
            runOnUiThread(() -> {
                getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText(getString(R.string.app_name), t));
                if (Build.VERSION.SDK_INT < 33) Toast.makeText(MainActivity.this, R.string.copied, Toast.LENGTH_SHORT).show();
            });
        }

        @JavascriptInterface
        public String paste() {
            Callable<String> read = () -> {
                ClipData c = getSystemService(ClipboardManager.class).getPrimaryClip();
                CharSequence t = c == null || c.getItemCount() == 0 ? null : c.getItemAt(0).coerceToText(MainActivity.this);
                return t == null ? "" : t.subSequence(0, Math.min(t.length(), 200)).toString();
            };
            FutureTask<String> f = new FutureTask<>(read);
            runOnUiThread(f);
            try {
                return f.get(2, TimeUnit.SECONDS);
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public void share(String t) {
            runOnUiThread(() -> startActivity(Intent.createChooser(
                new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t), null)));
        }
    }

    /** Back closes a dialog or pauses a flight; from the hangar a second press leaves. */
    private void back() {
        if (web == null) {
            finish();
            return;
        }
        web.evaluateJavascript("globalThis.falconBack?falconBack():0", r -> {
            if ("1".equals(r)) return;
            long now = SystemClock.elapsedRealtime();
            if (now - lastBack < 2500) {
                finish();
                return;
            }
            lastBack = now;
            Toast.makeText(this, R.string.press_again, Toast.LENGTH_SHORT).show();
        });
    }

    /** Android 12 and older; newer ones use the callback registered in onCreate. */
    @Override
    @SuppressLint("GestureBackNavigation")
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        back();
    }

    @SuppressWarnings("deprecation")
    private void fullScreen() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean has) {
        super.onWindowFocusChanged(has);
        if (has) fullScreen();
    }

    @Override
    protected void onPause() {
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onDestroy() {
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
