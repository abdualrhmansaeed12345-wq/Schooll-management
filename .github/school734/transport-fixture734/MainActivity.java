package com.schoolqa.adbtransport734;

import android.app.Activity;
import android.os.Bundle;
import android.util.Log;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

/** A public, synthetic screen. It does not contain the school application. */
public final class MainActivity extends Activity {
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        TextView title = new TextView(this);
        title.setText("Transport fixture 734 — شاشة اختبار عامة");
        layout.addView(title);
        EditText input = new EditText(this);
        input.setHint("Public diagnostic field");
        input.setSingleLine(true);
        layout.addView(input);
        WebView web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(false);
        web.getSettings().setBlockNetworkLoads(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setDomStorageEnabled(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                Log.i("TransportFixture734", "public-page-ready");
            }
        });
        layout.addView(web, new LinearLayout.LayoutParams(-1, 0, 1));
        setContentView(layout);
        web.loadData("<!doctype html><html lang='ar' dir='rtl'><meta charset='utf-8'>"
            + "<h1>اختبار الاتصال</h1><p>محتوى عام تجريبي فقط</p>"
            + "<table><tr><th>رقم</th><th>نص</th></tr>"
            + "<tr><td>1</td><td>صف تجريبي</td></tr></table></html>",
            "text/html; charset=utf-8", "UTF-8");
        Log.i("TransportFixture734", "public-activity-created");
    }
}
