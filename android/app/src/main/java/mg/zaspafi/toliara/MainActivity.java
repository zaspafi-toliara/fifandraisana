package mg.zaspafi.toliara;

import android.Manifest;
import android.annotation.SuppressLint;
import android.annotation.TargetApi;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * ZA SPaFi Toliara – members' app.
 * Opens the members' page of the website in a full-screen WebView.
 * The website itself (and its service worker) does the work, so every
 * update pushed to GitHub Pages appears in the app without a new APK.
 */
public class MainActivity extends Activity {

    // --- the website (change these if the site moves) ---
    static final String HOME = "https://zaspafi-toliara.github.io/fifandraisana/mpikambana.html";
    static final String HOST = "zaspafi-toliara.github.io";
    static final String PATH = "/fifandraisana/";
    static final String OFFLINE = "file:///android_asset/offline.html";

    private static final int REQ_FILE = 1;
    private static final int REQ_CAMERA = 2;
    private static final int REQ_NOTIF = 3;

    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private PermissionRequest pendingPermission;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // localStorage / sessionStorage (login, saved data)
        s.setDatabaseEnabled(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setUserAgentString(s.getUserAgentString() + " ZASPaFiApp/1");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return openOutside(Uri.parse(url));
            }

            @TargetApi(Build.VERSION_CODES.N)
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return openOutside(request.getUrl());
            }

            @Override
            public void onReceivedError(WebView view, int errorCode, String description, String failingUrl) {
                if (failingUrl != null && failingUrl.equals(view.getUrl())) view.loadUrl(OFFLINE);
            }

            @TargetApi(Build.VERSION_CODES.M)
            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) view.loadUrl(OFFLINE);
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            // <input type="file">: member photo
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try {
                    startActivityForResult(params.createIntent(), REQ_FILE);
                } catch (ActivityNotFoundException e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }

            // camera (QR scanner of the entry app) and microphone (Fianarana Solfa)
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        java.util.List<String> need = new java.util.ArrayList<>();
                        for (String r : request.getResources()) {
                            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)) need.add(Manifest.permission.CAMERA);
                            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) need.add(Manifest.permission.RECORD_AUDIO);
                        }
                        java.util.List<String> missing = new java.util.ArrayList<>();
                        if (Build.VERSION.SDK_INT >= 23) {
                            for (String p : need) if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) missing.add(p);
                        }
                        if (missing.isEmpty()) {
                            request.grant(request.getResources());
                        } else {
                            pendingPermission = request;
                            requestPermissions(missing.toArray(new String[0]), REQ_CAMERA);
                        }
                    }
                });
            }
        });

        // files the page offers for download: open them in the browser
        web.setDownloadListener((url, userAgent, contentDisposition, mimeType, length) -> openIntent(Uri.parse(url)));

        // notifications: channel, this phone's Firebase address, permission (Android 13+)
        Push.createChannel(this);
        Push.fetchToken(this);
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF);
        }
        // the members' page reads the Firebase address through window.ZAApp
        web.addJavascriptInterface(new Bridge(), "ZAApp");

        String fromNotification = ourUrl(getIntent().getStringExtra("url"));
        if (fromNotification != null) {
            web.loadUrl(fromNotification);
        } else if (savedInstanceState != null) {
            web.restoreState(savedInstanceState);
        } else {
            web.loadUrl(HOME);
        }
    }

    /** Tapping a notification while the app is already open. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        String url = ourUrl(intent.getStringExtra("url"));
        if (url != null) web.loadUrl(url);
        else if (intent.hasExtra("url") || intent.hasExtra("google.message_id")) web.loadUrl(HOME);
    }

    /** Only links to our own site are opened from a notification. */
    private String ourUrl(String url) {
        if (url == null || url.isEmpty()) return null;
        Uri u = Uri.parse(url);
        boolean ours = "https".equals(u.getScheme()) && HOST.equalsIgnoreCase(u.getHost())
                && u.getPath() != null && u.getPath().startsWith(PATH);
        return ours ? url : null;
    }

    /** Small bridge for the website (members.js). */
    private class Bridge {
        @JavascriptInterface
        public String pushToken() {
            String t = Push.token(MainActivity.this);
            if (t.isEmpty()) Push.fetchToken(MainActivity.this);
            return t;
        }

        @JavascriptInterface
        public String device() {
            return Build.MANUFACTURER + " " + Build.MODEL + " (Android " + Build.VERSION.RELEASE + ")";
        }
    }

    /** Pages of our site stay in the app; everything else (Facebook, phone, SMS…) opens outside. */
    private boolean openOutside(Uri uri) {
        String scheme = uri.getScheme() == null ? "" : uri.getScheme();
        if (scheme.equals("file")) return false;                       // offline page
        boolean ours = (scheme.equals("https") || scheme.equals("http"))
                && HOST.equalsIgnoreCase(uri.getHost())
                && uri.getPath() != null && uri.getPath().startsWith(PATH);
        if (ours) return false;
        openIntent(uri);
        return true;
    }

    private void openIntent(Uri uri) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException e) {
            // nothing can open it: ignore
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE) {
            if (fileCallback != null) {
                fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
                fileCallback = null;
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        if (requestCode == REQ_CAMERA && pendingPermission != null) {
            boolean all = results.length > 0;
            for (int r : results) if (r != PackageManager.PERMISSION_GRANTED) all = false;
            if (all) {
                pendingPermission.grant(pendingPermission.getResources());
            } else {
                pendingPermission.deny();
            }
            pendingPermission = null;
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    /** Phone back button: go back inside the page (closes panels, previous screen) before leaving the app. */
    @Override
    public void onBackPressed() {
        if (web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
