package com.tepanti.agesky;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.NotificationManager;
import android.appwidget.AppWidgetManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.CalendarContract;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.View;
import android.view.ViewTreeObserver;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.core.content.FileProvider;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

/** The app's one screen. Every page is inside the app (assets/www), so it works without internet. */
public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net"; // reserved by Google for this, never reaches the network
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int ASK_NOTIFY = 11, ASK_LOCATION = 12, PICK_FILE = 21, SAVE_FILE = 22;

    private final Handler ui = new Handler(Looper.getMainLooper());
    private FrameLayout root;
    private WebView web;
    private volatile boolean ready;
    private volatile String insets = "0,0";
    private volatile String page = "";
    private ValueCallback<Uri[]> picking;
    private byte[] saving;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setTheme(R.style.App);
        root = new FrameLayout(this);
        root.setBackgroundColor(Reminders.prefs(this).getInt("bg", 0xFF241330));
        root.setOnApplyWindowInsetsListener((v, in) -> {
            onInsets(in);
            return in;
        });
        setContentView(root);
        edgeToEdge(); // after setContentView, which applies the theme's values again
        openWeb(getIntent());
        holdSplash();
        if (BuildConfig.DEBUG && "widget".equals(getIntent().getStringExtra("look"))) showWidget();
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void openWeb(Intent from) {
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.addJavascriptInterface(new Bridge(), "AgeSkyNative");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true);
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        page = page(from);
        String query = BuildConfig.DEBUG && from != null && from.getStringExtra("query") != null ? "?" + from.getStringExtra("query") : "";
        web.loadUrl(HOME + query + (page.isEmpty() || page.startsWith("person-") ? "" : "#" + page));
    }

    /** Which page a notification asked for. Only plain names are accepted. */
    private static String page(Intent i) {
        String p = i == null ? null : i.getStringExtra("page");
        return p != null && p.matches("[a-z0-9-]{1,40}") ? p : "";
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        String p = page(i);
        if (p.startsWith("person-")) js("AgeSkyApp.person('" + p.substring(7) + "')");
        else if (!p.isEmpty()) js("AgeSkyApp.page('" + p + "')");
    }

    /** Test builds only: the widget at its usual size, so automatic checks can photograph it. */
    private void showWidget() {
        float d = getResources().getDisplayMetrics().density;
        FrameLayout.LayoutParams at = new FrameLayout.LayoutParams(Math.round(340 * d), Math.round(130 * d));
        at.leftMargin = Math.round(20 * d);
        at.topMargin = Math.round(260 * d);
        ui.postDelayed(() -> root.addView(AgeWidget.build(this).apply(this, root), at), 4000);
    }

    // ---------- edges of the screen ----------
    @SuppressWarnings("deprecation")
    private void edgeToEdge() {
        Window w = getWindow();
        w.setStatusBarColor(Color.TRANSPARENT);
        w.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 29) w.setNavigationBarContrastEnforced(false);
        if (Build.VERSION.SDK_INT >= 30) w.setDecorFitsSystemWindows(false);
        else w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @SuppressWarnings("deprecation")
    private void onInsets(WindowInsets in) {
        int top, bottom, left = 0, right = 0, keyboard;
        if (Build.VERSION.SDK_INT >= 30) {
            android.graphics.Insets b = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            top = b.top;
            bottom = b.bottom;
            left = b.left;
            right = b.right;
            keyboard = in.getInsets(WindowInsets.Type.ime()).bottom;
        } else {
            top = in.getSystemWindowInsetTop();
            bottom = in.getStableInsetBottom();
            keyboard = in.getSystemWindowInsetBottom() > bottom ? in.getSystemWindowInsetBottom() : 0;
        }
        root.setPadding(left, 0, right, keyboard);
        float d = getResources().getDisplayMetrics().density;
        insets = Math.round(top / d) + "," + (keyboard > 0 ? 0 : Math.round(bottom / d));
        js("window.AgeSkyApp&&AgeSkyApp.insets('" + insets + "')");
    }

    @SuppressWarnings("deprecation")
    private void bars(boolean darkIcons, int background) {
        root.setBackgroundColor(background);
        Reminders.prefs(this).edit().putInt("bg", background).apply();
        View d = getWindow().getDecorView();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = d.getWindowInsetsController();
            int both = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if (c != null) c.setSystemBarsAppearance(darkIcons ? both : 0, both);
        } else {
            int both = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR, f = d.getSystemUiVisibility();
            d.setSystemUiVisibility(darkIcons ? f | both : f & ~both);
        }
    }

    /** The opening picture stays until the page is drawn, two seconds at most. */
    private void holdSplash() {
        ui.postDelayed(() -> ready = true, 2000);
        root.getViewTreeObserver().addOnPreDrawListener(new ViewTreeObserver.OnPreDrawListener() {
            @Override
            public boolean onPreDraw() {
                if (ready) root.getViewTreeObserver().removeOnPreDrawListener(this);
                return ready;
            }
        });
    }

    // ---------- coming and going ----------
    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        js("window.AgeSkyApp&&AgeSkyApp.refresh()");
        Reminders.update(this, true);
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
        AgeWidget.refresh(this);
    }

    @Override
    protected void onDestroy() {
        root.removeAllViews();
        web.destroy();
        super.onDestroy();
    }

    private void back() {
        web.evaluateJavascript("!!(window.AgeSkyApp&&AgeSkyApp.back())", r -> {
            if (!"true".equals(r)) finish();
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        back();
    }

    private void js(String code) {
        ui.post(() -> {
            if (web != null) web.evaluateJavascript(code, null);
        });
    }

    private boolean open(Intent i) {
        try {
            startActivity(i);
            return true;
        } catch (ActivityNotFoundException | SecurityException e) {
            return false;
        }
    }

    // ---------- pages ----------
    private final class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String p = u.getPath();
            if (p == null || p.equals("/")) p = "/index.html";
            if (p.equals("/api/weather")) return weather(u);
            if (!p.contains("..")) {
                try {
                    return new WebResourceResponse(mime(p), "utf-8", 200, "OK", Collections.singletonMap("Cache-Control", "no-cache"), getAssets().open("www" + p));
                } catch (IOException ignored) {
                }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }

        private WebResourceResponse weather(Uri u) {
            try {
                String j = Weather.get(Double.parseDouble(String.valueOf(u.getQueryParameter("lat"))), Double.parseDouble(String.valueOf(u.getQueryParameter("lon"))));
                return new WebResourceResponse("application/json", "utf-8", 200, "OK", Collections.singletonMap("Cache-Control", "no-store"), new ByteArrayInputStream(j.getBytes(StandardCharsets.UTF_8)));
            } catch (IOException | JSONException | RuntimeException e) {
                return new WebResourceResponse("application/json", "utf-8", 502, "Bad Gateway", Collections.emptyMap(), new ByteArrayInputStream("{}".getBytes(StandardCharsets.UTF_8)));
            }
        }

        private String mime(String p) {
            if (p.endsWith(".html")) return "text/html";
            if (p.endsWith(".css")) return "text/css";
            if (p.endsWith(".js")) return "text/javascript";
            if (p.endsWith(".woff2")) return "font/woff2";
            return "application/octet-stream";
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (HOST.equals(u.getHost())) return false;
            if ("https".equals(u.getScheme()) || "mailto".equals(u.getScheme())) open(new Intent(Intent.ACTION_VIEW, u));
            return true;
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            root.removeAllViews();
            v.destroy();
            openWeb(null);
            return true;
        }
    }

    private final class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> done, FileChooserParams p) {
            if (picking != null) picking.onReceiveValue(null);
            picking = done;
            try {
                startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), PICK_FILE);
            } catch (ActivityNotFoundException e) {
                picking = null;
                return false;
            }
            return true;
        }

        @Override
        public boolean onCreateWindow(WebView v, boolean dialog, boolean gesture, android.os.Message m) {
            return false;
        }
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        Uri u = result == RESULT_OK && data != null ? data.getData() : null;
        if (code == PICK_FILE && picking != null) {
            picking.onReceiveValue(u == null ? null : new Uri[]{u});
            picking = null;
        } else if (code == SAVE_FILE && saving != null) {
            byte[] b = saving;
            saving = null;
            if (u != null) js("AgeSkyApp.saved(" + write(u, b) + ")");
        }
    }

    private boolean write(Uri u, byte[] b) {
        try (OutputStream out = getContentResolver().openOutputStream(u, "wt")) {
            if (out == null) return false;
            out.write(b);
            return true;
        } catch (IOException | SecurityException e) {
            return false;
        }
    }

    // ---------- permissions ----------
    @Override
    public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        super.onRequestPermissionsResult(code, names, results);
        boolean yes = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
        if (code == ASK_LOCATION) {
            if (yes) locate();
            else js("AgeSkyApp.located(null,1)");
        } else if (code == ASK_NOTIFY) {
            // After two refusals Android stops asking, so the settings page is the only way.
            if (!yes && !shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS) && Reminders.prefs(this).getBoolean("refused", false)) notificationSettings();
            Reminders.prefs(this).edit().putBoolean("refused", !yes).apply();
            js("AgeSkyApp.refresh()");
        }
    }

    private void notificationSettings() {
        open(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
    }

    private boolean canNotify() {
        return getSystemService(NotificationManager.class).areNotificationsEnabled()
                && (Build.VERSION.SDK_INT < 33 || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED);
    }

    @SuppressLint("MissingPermission")
    @SuppressWarnings("deprecation")
    private void locate() {
        LocationManager lm = getSystemService(LocationManager.class);
        List<String> on = lm.getProviders(true);
        String provider = Build.VERSION.SDK_INT >= 31 && on.contains(LocationManager.FUSED_PROVIDER) ? LocationManager.FUSED_PROVIDER
                : on.contains(LocationManager.NETWORK_PROVIDER) ? LocationManager.NETWORK_PROVIDER : null;
        Location best = null;
        for (String p : on) {
            try {
                Location l = lm.getLastKnownLocation(p);
                if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
            } catch (SecurityException ignored) {
            }
        }
        if (provider == null || best != null && System.currentTimeMillis() - best.getTime() < 6 * 3600000L) {
            located(best);
            return;
        }
        final Location old = best;
        final boolean[] done = {false};
        LocationListener found = l -> {
            if (!done[0]) {
                done[0] = true;
                located(l != null ? l : old);
            }
        };
        ui.postDelayed(() -> {
            if (!done[0]) {
                done[0] = true;
                located(old);
            }
        }, 12000);
        if (Build.VERSION.SDK_INT >= 30) lm.getCurrentLocation(provider, null, getMainExecutor(), found::onLocationChanged);
        else lm.requestSingleUpdate(provider, new OldListener(found), Looper.getMainLooper());
    }

    /** Before Android 11 the other callbacks had no default body and would crash if missing. */
    private static final class OldListener implements LocationListener {
        private final LocationListener to;

        OldListener(LocationListener to) {
            this.to = to;
        }

        @Override
        public void onLocationChanged(Location l) {
            to.onLocationChanged(l);
        }

        @Override
        public void onStatusChanged(String p, int s, Bundle b) {
        }

        @Override
        public void onProviderEnabled(String p) {
        }

        @Override
        public void onProviderDisabled(String p) {
        }
    }

    private void located(Location l) {
        js(l == null ? "AgeSkyApp.located(null,2)" : String.format(Locale.US, "AgeSkyApp.located({lat:%.1f,lon:%.1f},0)", l.getLatitude(), l.getLongitude()));
    }

    // ---------- what the page may ask for ----------
    private final class Bridge {
        @JavascriptInterface
        public boolean debug() {
            return BuildConfig.DEBUG;
        }

        @JavascriptInterface
        public String insets() {
            return insets;
        }

        @JavascriptInterface
        public String page() {
            return page;
        }

        @JavascriptInterface
        public void ready() {
            ui.post(() -> ready = true);
        }

        @JavascriptInterface
        public String state() {
            JSONObject o = new JSONObject();
            try {
                o.put("notify", canNotify());
                o.put("widget", getSystemService(AppWidgetManager.class).isRequestPinAppWidgetSupported());
                o.put("version", BuildConfig.VERSION_NAME);
            } catch (JSONException ignored) {
            }
            return o.toString();
        }

        @JavascriptInterface
        public void plan(String json) {
            if (json == null || json.length() > 400000) return;
            Reminders.prefs(MainActivity.this).edit().putString("plan", json).commit();
            Reminders.update(MainActivity.this, true);
            AgeWidget.refresh(MainActivity.this);
        }

        @JavascriptInterface
        public void askNotify() {
            ui.post(() -> {
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, ASK_NOTIFY);
                else notificationSettings();
            });
        }

        @JavascriptInterface
        public void addWidget() {
            ui.post(() -> {
                AppWidgetManager m = getSystemService(AppWidgetManager.class);
                if (m.isRequestPinAppWidgetSupported()) m.requestPinAppWidget(new ComponentName(MainActivity.this, AgeWidget.class), null, null);
            });
        }

        @JavascriptInterface
        public void bars(boolean darkIcons, int rgb) {
            ui.post(() -> MainActivity.this.bars(darkIcons, 0xFF000000 | rgb));
        }

        @JavascriptInterface
        public void copy(String text) {
            ui.post(() -> getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("AgeSky", text)));
        }

        @JavascriptInterface
        public void shareText(String text) {
            ui.post(() -> open(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null)));
        }

        @JavascriptInterface
        public void shareImage(String base64) {
            try {
                File dir = new File(getCacheDir(), "share"), f = new File(dir, "my-age.png");
                if (!dir.isDirectory() && !dir.mkdirs()) return;
                try (FileOutputStream out = new FileOutputStream(f)) {
                    out.write(Base64.decode(base64, Base64.DEFAULT));
                }
                Uri u = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);
                Intent i = new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                i.setClipData(ClipData.newRawUri(null, u));
                ui.post(() -> open(Intent.createChooser(i, null)));
            } catch (IOException | IllegalArgumentException ignored) {
            }
        }

        /** Pictures go to the gallery; other files go where the user chooses. */
        @JavascriptInterface
        public void save(String name, String type, String base64) {
            byte[] b;
            try {
                b = Base64.decode(base64, Base64.DEFAULT);
            } catch (IllegalArgumentException e) {
                return;
            }
            String safe = name.replaceAll("[^A-Za-z0-9._-]", "-");
            if (type.startsWith("image/") && Build.VERSION.SDK_INT >= 29) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, safe);
                v.put(MediaStore.MediaColumns.MIME_TYPE, type);
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/AgeSky");
                Uri u = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                js("AgeSkyApp.saved(" + (u != null && write(u, b)) + ")");
                return;
            }
            ui.post(() -> {
                saving = b;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, safe), SAVE_FILE);
                } catch (ActivityNotFoundException e) {
                    saving = null;
                }
            });
        }

        @JavascriptInterface
        public void calendar(String title, int y, int m, int d, String rule) {
            long at = LocalDate.of(y, m, d).atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli();
            Intent i = new Intent(Intent.ACTION_INSERT).setData(CalendarContract.Events.CONTENT_URI)
                    .putExtra(CalendarContract.Events.TITLE, title)
                    .putExtra(CalendarContract.EXTRA_EVENT_ALL_DAY, true)
                    .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, at)
                    .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, at + 86400000L)
                    .putExtra(CalendarContract.Events.AVAILABILITY, CalendarContract.Events.AVAILABILITY_FREE);
            if (!rule.isEmpty()) i.putExtra(CalendarContract.Events.RRULE, rule);
            ui.post(() -> open(i));
        }

        @JavascriptInterface
        public void locate() {
            ui.post(() -> {
                if (checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) MainActivity.this.locate();
                else requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION}, ASK_LOCATION);
            });
        }
    }
}
