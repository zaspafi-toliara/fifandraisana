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
import android.provider.MediaStore;
import androidx.core.content.FileProvider;
import java.io.File;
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
    private static final int REQ_PHOTO = 4;          // camera app (take a photo)
    private static final int REQ_PHOTO_PERM = 5;     // camera permission before taking a photo

    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private PermissionRequest pendingPermission;
    private Uri photoUri;                            // where the camera app writes the photo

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
                // <input capture="user">: "take a photo" button → open the camera directly
                if (params.isCaptureEnabled()) {
                    if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                        requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_PHOTO_PERM);
                        return true;
                    }
                    if (openCamera()) return true;
                }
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

        /** E-ticket: the page sends a PNG picture (base64); it is shared to WhatsApp (target "whatsapp") or any app. */
        @JavascriptInterface
        public void shareImage(final String base64, final String text, final String target) {
            shareFile(base64, "image/png", "e-ticket.png", text, target);
        }

        /** Any file made by the page (e-ticket PDF or picture): base64 + type + name, sent to WhatsApp or any app. */
        @JavascriptInterface
        public void shareFile(final String base64, final String mime, final String name, final String text, final String target) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        File dir = new File(getCacheDir(), "shared");
                        if (!dir.exists()) dir.mkdirs();
                        String safe = (name == null || name.isEmpty()) ? "e-ticket" : name.replaceAll("[^A-Za-z0-9._-]", "_");
                        File f = new File(dir, safe);
                        java.io.FileOutputStream out = new java.io.FileOutputStream(f);
                        out.write(android.util.Base64.decode(base64, android.util.Base64.DEFAULT));
                        out.close();
                        Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);
                        Intent i = new Intent(Intent.ACTION_SEND);
                        i.setType(mime == null || mime.isEmpty() ? "application/octet-stream" : mime);
                        i.putExtra(Intent.EXTRA_STREAM, uri);
                        if (text != null && !text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
                        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        i.setClipData(android.content.ClipData.newRawUri(safe, uri));
                        if ("whatsapp".equals(target)) {
                            for (String pkg : new String[]{"com.whatsapp", "com.whatsapp.w4b"}) {
                                try { i.setPackage(pkg); startActivity(i); return; } catch (ActivityNotFoundException e) { /* try the next one */ }
                            }
                            i.setPackage(null);
                        }
                        startActivity(Intent.createChooser(i, "Alefaso ny e-ticket"));
                    } catch (Exception e) {
                        android.widget.Toast.makeText(MainActivity.this, "Tsy nety ny fizarana", android.widget.Toast.LENGTH_SHORT).show();
                    }
                }
            });
        }

        /** Version of this app (the page uses it to propose an update). */
        @JavascriptInterface
        public int appVersion() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (Exception e) { return 0; }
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

    /** Opens the phone's camera app; the photo is written to our cache folder and given to the page. */
    private boolean openCamera() {
        try {
            File dir = new File(getCacheDir(), "photos");
            if (!dir.exists()) dir.mkdirs();
            File f = new File(dir, "photo-" + System.currentTimeMillis() + ".jpg");
            photoUri = FileProvider.getUriForFile(this, getPackageName() + ".files", f);
            Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            i.putExtra(MediaStore.EXTRA_OUTPUT, photoUri);
            i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(android.content.ClipData.newRawUri("photo", photoUri));   // older Androids need this for the permission
            startActivityForResult(i, REQ_PHOTO);
            return true;
        } catch (Exception e) {
            photoUri = null;
            return false;
        }
    }

    /** Camera not available: fall back to the gallery. */
    private void openGallery() {
        try {
            Intent i = new Intent(Intent.ACTION_GET_CONTENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType("image/*");
            startActivityForResult(i, REQ_FILE);
        } catch (ActivityNotFoundException e) {
            if (fileCallback != null) { fileCallback.onReceiveValue(null); fileCallback = null; }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_PHOTO) {
            if (fileCallback != null) {
                fileCallback.onReceiveValue(resultCode == RESULT_OK && photoUri != null ? new Uri[]{photoUri} : null);
                fileCallback = null;
            }
            photoUri = null;
            return;
        }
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
        if (requestCode == REQ_PHOTO_PERM) {
            boolean ok = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
            if (!(ok && openCamera())) openGallery();   // refused: the member can still choose a picture
            return;
        }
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
