package com.blazeftl.instalite;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.*;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.Toast;
import androidx.webkit.*;
import java.io.*;
import java.util.*;
import org.json.JSONObject;

public class Main extends Activity {
  private static final String HOME = "https://www.instagram.com/";
  private FrameLayout root;
  private WebView web, post, next;
  private boolean touched;
  private long left;
  private View full, spin;
  private ValueCallback<Uri[]> files;
  private String js = "", lastUrl;
  private long lastTap;
  private boolean pending, shown;
  private int base;
  private final Runnable reveal = this::reveal, show = this::show, cancel = this::cancel;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    try (InputStream in = getAssets().open("inject.js")) {
      js = new Scanner(in, "UTF-8").useDelimiter("\\A").next();
    } catch (IOException ignored) {}
    ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest r) { return block(r); }
    });
    root = new FrameLayout(this);
    web = create("");
    root.addView(web);
    spin = new ProgressBar(this);
    spin.setVisibility(View.GONE);
    root.addView(spin, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
    setContentView(root);
    if (b != null) Toast.makeText(this, "InstaLite was restarted by Android", Toast.LENGTH_LONG).show();
    String saved = b == null ? null : b.getString("url");
    if (saved != null) web.loadUrl(saved);
    else if (b == null || web.restoreState(b) == null) open(getIntent());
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
    if (!(p.startsWith("/ajax/bz") || p.startsWith("/ajax/qm") || p.startsWith("/logging_client_events")
        || p.startsWith("/instagram/login_sync"))) return null;
    Map<String, String> head = new HashMap<>();
    head.put("Access-Control-Allow-Origin", "https://www.instagram.com");
    head.put("Access-Control-Allow-Credentials", "true");
    return new WebResourceResponse("text/plain", "utf-8", 200, "OK", head, new ByteArrayInputStream(new byte[0]));
  }

  private WebView create(String flag) {
    WebView w = new WebView(this);
    WebSettings s = w.getSettings();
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

    CookieManager.getInstance().setAcceptThirdPartyCookies(w, true);
    w.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
    w.setOverScrollMode(View.OVER_SCROLL_NEVER);
    boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    w.setBackgroundColor(night ? Color.BLACK : Color.WHITE);

    String script = flag + js;
    w.setOnTouchListener((v, e) -> { if (v == web) touched = true; return false; });
    if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))
      WebViewCompat.addWebMessageListener(w, "ftlSave", Collections.singleton("https://*.instagram.com"),
          (v, msg, origin, main, reply) -> { if (main) message(v, msg.getData()); });

    boolean early = WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT);
    if (early) WebViewCompat.addDocumentStartJavaScript(w, script, Collections.singleton("https://*.instagram.com"));

    w.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return block(r); }
      @Override public void onPageStarted(WebView v, String url, Bitmap icon) {
        if (!early) v.evaluateJavascript(script, null);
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
        boolean main = v == web;
        if (main) lastUrl = v.getUrl();
        root.removeView(v);
        v.destroy();
        if (main) {
          web = null;
          recreate();
        } else if (v == post) {
          post = null;
          drop();
        } else if (v == next) next = null;
        return true;
      }
    });

    w.setWebChromeClient(new WebChromeClient() {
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
    return w;
  }

  private void message(WebView v, String data) {
    try {
      JSONObject o = new JSONObject(data);
      if (o.has("open")) { if (v == web) openPost(o.getString("open")); }
      else if (o.has("ready")) { if (v == post) reveal(); else if (v == next) swap(); }
      else if (o.has("back")) onBackPressed();
      else save(o);
    } catch (Exception e) {
      Toast.makeText(this, "Error: " + e.getMessage(), Toast.LENGTH_LONG).show();
    }
  }

  private void openPost(String url) {
    Uri u = Uri.parse(url);
    if (!internal(u) || pending || shown) return;
    pending = true;
    spin.setVisibility(View.VISIBLE);
    spin.bringToFront();
    post = create("window.__ftlPage=1;\n");
    root.addView(post, 0);
    post.loadUrl(url);
    root.postDelayed(reveal, 10000);
  }

  private void reveal() {
    root.removeCallbacks(reveal);
    if (!pending || post == null) return;
    post.postVisualStateCallback(0, new WebView.VisualStateCallback() {
      @Override public void onComplete(long id) { show(); }
    });
    root.postDelayed(show, 500);
  }

  private void show() {
    root.removeCallbacks(show);
    if (!pending || post == null) return;
    pending = false;
    shown = true;
    spin.setVisibility(View.GONE);
    post.bringToFront();
    base = post.copyBackForwardList().getCurrentIndex();
  }

  private void drop() {
    root.removeCallbacks(reveal);
    root.removeCallbacks(show);
    pending = shown = false;
    spin.setVisibility(View.GONE);
    if (post != null) {
      WebView old = post;
      post = null;
      root.removeView(old);
      root.post(old::destroy);
    }
    if (web != null) web.bringToFront();
  }

  private boolean atHome() {
    String url = web == null ? null : web.getUrl();
    return url != null && "/".equals(Uri.parse(url).getPath());
  }

  private void refresh() {
    if (next != null || shown || pending || full != null || !atHome() || web.getScrollY() > 0) return;
    touched = false;
    next = create("window.__ftlNext=1;\n");
    root.addView(next, 0);
    next.loadUrl(HOME);
    root.postDelayed(cancel, 15000);
  }

  private void swap() {
    if (touched || shown || pending || full != null || !atHome()) {
      cancel();
      return;
    }
    root.removeCallbacks(cancel);
    WebView old = web;
    web = next;
    next = null;
    web.bringToFront();
    root.removeView(old);
    root.post(old::destroy);
  }

  private void cancel() {
    root.removeCallbacks(cancel);
    if (next == null) return;
    WebView n = next;
    next = null;
    root.removeView(n);
    root.post(n::destroy);
  }

  private void save(JSONObject o) throws Exception {
    Uri u = Uri.parse(o.getString("url"));
    String h = u.getHost();
    if (!"https".equals(u.getScheme()) || h == null || !h.matches("(.*\\.)?(fbcdn\\.net|cdninstagram\\.com)")) return;
    String user = clean(o.getString("user"));
    DownloadManager.Request r = new DownloadManager.Request(u)
        .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
        .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, "Insta Lite/" + user + "/" + clean(o.getString("name")));
    ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(r);
    Toast.makeText(this, "Saving to Download/Insta Lite/" + user, Toast.LENGTH_SHORT).show();
  }

  private static String clean(String s) {
    s = s.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").replaceAll("^\\.+", "");
    return s.isEmpty() ? "instagram" : s;
  }

  @Override protected void onActivityResult(int req, int res, Intent d) {
    left = 0;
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
    WebView v = shown ? post : web;
    if (v == null) return;
    if (full != null) v.evaluateJavascript("document.exitFullscreen()", null);
    else if (pending) drop();
    else v.evaluateJavascript("window.__ftlSheet?window.__ftlSheet():0", r -> {
      if (v != web && v != post) return;
      float top = 0;
      try { top = Float.parseFloat(r); } catch (NumberFormatException ignored) {}
      if (top < 0) return;
      long now = SystemClock.uptimeMillis();
      if (top > 0 && now - lastTap > 2000) {
        lastTap = now;
        tap(v, v.getWidth() / 2f, top * v.getHeight() / 2);
      } else if (v == post) {
        if (v.copyBackForwardList().getCurrentIndex() > base) v.goBack();
        else drop();
      } else if (v.canGoBack()) v.goBack();
      else moveTaskToBack(true);
    });
  }

  private void tap(WebView v, float x, float y) {
    long t = SystemClock.uptimeMillis();
    for (int i = 0; i < 2; i++) {
      MotionEvent e = MotionEvent.obtain(t, t + i * 40, i == 0 ? MotionEvent.ACTION_DOWN : MotionEvent.ACTION_UP, x, y, 0);
      v.dispatchTouchEvent(e);
      e.recycle();
    }
  }

  @Override protected void onNewIntent(Intent i) {
    super.onNewIntent(i);
    if (i.getData() == null) return;
    drop();
    open(i);
  }

  @Override protected void onSaveInstanceState(Bundle b) {
    super.onSaveInstanceState(b);
    if (web != null) web.saveState(b);
    else if (lastUrl != null) b.putString("url", lastUrl);
  }

  @Override protected void onResume() {
    super.onResume();
    try { startForegroundService(new Intent(this, KeepAlive.class)); } catch (IllegalStateException ignored) {}
    if (web != null) { web.onResume(); web.resumeTimers(); }
    if (post != null && (shown || pending)) post.onResume();
    if (left > 0 && SystemClock.elapsedRealtime() - left > 30000) refresh();
  }

  @Override protected void onPause() {
    cancel();
    left = SystemClock.elapsedRealtime();
    if (post != null) post.onPause();
    if (web != null) { web.onPause(); web.pauseTimers(); }
    CookieManager.getInstance().flush();
    super.onPause();
  }

  @Override protected void onDestroy() {
    if (isFinishing()) stopService(new Intent(this, KeepAlive.class));
    super.onDestroy();
  }
}
