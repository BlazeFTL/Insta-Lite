package com.blazeftl.instalite;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.*;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.os.SystemClock;
import android.view.MotionEvent;
import android.view.View;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import androidx.webkit.*;
import java.io.*;
import java.util.*;
import org.json.JSONObject;

public class Main extends Activity {
  private static final String HOME = "https://www.instagram.com/";
  private FrameLayout root;
  private WebView web;
  private View full;
  private ValueCallback<Uri[]> files;
  private String js = "";
  private long lastTap;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    try (InputStream in = getAssets().open("inject.js")) {
      js = new Scanner(in, "UTF-8").useDelimiter("\\A").next();
    } catch (IOException ignored) {}
    root = new FrameLayout(this);
    web = new WebView(this);
    root.addView(web);
    setContentView(root);
    setup();
    if (b == null || web.restoreState(b) == null) open(getIntent());
  }

  private void open(Intent i) {
    Uri u = i.getData();
    web.loadUrl(u != null && internal(u) ? u.toString() : HOME);
  }

  private static boolean internal(Uri u) {
    String h = u.getHost();
    return "https".equals(u.getScheme()) && h != null && !h.equals("l.instagram.com")
        && h.matches("(.*\\.)?(instagram|facebook)\\.com");
  }

  private static WebResourceResponse block(WebResourceRequest r) {
    Uri u = r.getUrl();
    String h = u.getHost(), p = u.getPath();
    if (h == null || p == null || !h.matches("(.*\\.)?(instagram|facebook)\\.com")) return null;
    if (!(p.startsWith("/ajax/bz") || p.startsWith("/ajax/qm") || p.startsWith("/logging_client_events"))) return null;
    Map<String, String> head = new HashMap<>();
    head.put("Access-Control-Allow-Origin", "https://www.instagram.com");
    head.put("Access-Control-Allow-Credentials", "true");
    return new WebResourceResponse("text/plain", "utf-8", 200, "OK", head, new ByteArrayInputStream(new byte[0]));
  }

  private void setup() {
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setDatabaseEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setUserAgentString(WebSettings.getDefaultUserAgent(this).replace("; wv", "").replace("Version/4.0 ", ""));
    if (WebViewFeature.isFeatureSupported(WebViewFeature.USER_AGENT_METADATA)) {
      UserAgentMetadata m = WebSettingsCompat.getUserAgentMetadata(s);
      List<UserAgentMetadata.BrandVersion> brands = new ArrayList<>();
      for (UserAgentMetadata.BrandVersion v : m.getBrandVersionList())
        brands.add(v.getBrand().equals("Android WebView")
            ? new UserAgentMetadata.BrandVersion.Builder(v).setBrand("Google Chrome").build() : v);
      WebSettingsCompat.setUserAgentMetadata(s, new UserAgentMetadata.Builder(m).setBrandVersionList(brands).build());
    }
    if (WebViewFeature.isFeatureSupported(WebViewFeature.REQUESTED_WITH_HEADER_ALLOW_LIST))
      WebSettingsCompat.setRequestedWithHeaderOriginAllowList(s, Collections.emptySet());

    CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
    web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);

    ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest r) { return block(r); }
    });

    if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))
      WebViewCompat.addWebMessageListener(web, "ftlSave", Collections.singleton("https://*.instagram.com"),
          (v, msg, origin, main, reply) -> { if (main) save(msg.getData()); });

    boolean early = WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT);
    if (early) WebViewCompat.addDocumentStartJavaScript(web, js, Collections.singleton("https://*.instagram.com"));

    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return block(r); }
      @Override public void onPageStarted(WebView v, String url, Bitmap icon) {
        if (!early) v.evaluateJavascript(js, null);
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        if (internal(u)) return false;
        if ("https".equals(u.getScheme()) || "http".equals(u.getScheme())) {
          try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException ignored) {}
        }
        return true;
      }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
        root.removeView(v);
        v.destroy();
        web = null;
        recreate();
        return true;
      }
    });

    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (files != null) files.onReceiveValue(null);
        files = cb;
        Intent i = new Intent(Intent.ACTION_GET_CONTENT).setType("*/*")
            .putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"image/*", "video/*"})
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
        startActivityForResult(i, 1);
        return true;
      }
      @Override public void onShowCustomView(View view, CustomViewCallback cb) {
        full = view;
        root.addView(view);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
      }
      @Override public void onHideCustomView() {
        root.removeView(full);
        full = null;
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
      }
    });
  }

  private void save(String data) {
    try {
      JSONObject o = new JSONObject(data);
      Uri u = Uri.parse(o.getString("url"));
      String h = u.getHost();
      if (!"https".equals(u.getScheme()) || h == null || !h.matches("(.*\\.)?(fbcdn\\.net|cdninstagram\\.com)")) return;
      String user = clean(o.getString("user"));
      DownloadManager.Request r = new DownloadManager.Request(u)
          .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
          .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, "Insta Lite/" + user + "/" + clean(o.getString("name")));
      ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(r);
      Toast.makeText(this, "Saving to Download/Insta Lite/" + user, Toast.LENGTH_SHORT).show();
    } catch (Exception e) {
      Toast.makeText(this, "Download failed: " + e.getMessage(), Toast.LENGTH_LONG).show();
    }
  }

  private static String clean(String s) {
    s = s.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").replaceAll("^\\.+", "");
    return s.isEmpty() ? "instagram" : s;
  }

  @Override protected void onActivityResult(int req, int res, Intent d) {
    if (req != 1 || files == null) return;
    Uri[] out = null;
    if (res == RESULT_OK && d != null) {
      ClipData c = d.getClipData();
      if (c != null) {
        out = new Uri[c.getItemCount()];
        for (int i = 0; i < out.length; i++) out[i] = c.getItemAt(i).getUri();
      } else if (d.getData() != null) out = new Uri[]{d.getData()};
    }
    files.onReceiveValue(out);
    files = null;
  }

  @Override public void onBackPressed() {
    if (full != null) web.evaluateJavascript("document.exitFullscreen()", null);
    else web.evaluateJavascript("window.__ftlSheet?window.__ftlSheet():0", r -> {
      if (web == null) return;
      float top = 0;
      try { top = Float.parseFloat(r); } catch (NumberFormatException ignored) {}
      if (top < 0) return;
      long now = SystemClock.uptimeMillis();
      if (top > 0 && now - lastTap > 2000) {
        lastTap = now;
        tap(web.getWidth() / 2f, top * web.getHeight() / 2);
      } else if (web.canGoBack()) web.goBack();
      else moveTaskToBack(true);
    });
  }

  private void tap(float x, float y) {
    long t = SystemClock.uptimeMillis();
    for (int i = 0; i < 2; i++) {
      MotionEvent e = MotionEvent.obtain(t, t + i * 40, i == 0 ? MotionEvent.ACTION_DOWN : MotionEvent.ACTION_UP, x, y, 0);
      web.dispatchTouchEvent(e);
      e.recycle();
    }
  }

  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); if (i.getData() != null) open(i); }
  @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); if (web != null) web.saveState(b); }
  @Override protected void onResume() { super.onResume(); if (web != null) { web.onResume(); web.resumeTimers(); } }
  @Override protected void onPause() {
    if (web != null) { web.onPause(); web.pauseTimers(); }
    CookieManager.getInstance().flush();
    super.onPause();
  }
}
