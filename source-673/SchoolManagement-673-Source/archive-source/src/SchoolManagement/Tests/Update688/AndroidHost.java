package school.qa;
import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebView;
public class AndroidHost extends Activity {
 public void onCreate(Bundle state){
  super.onCreate(state);
  WebView web=new WebView(this);
  web.getSettings().setJavaScriptEnabled(true);
  web.getSettings().setDomStorageEnabled(true);
  web.setWebViewClient(new android.webkit.WebViewClient());
  web.setWebChromeClient(new android.webkit.WebChromeClient());
  setContentView(web);
  web.loadUrl("http://127.0.0.1:8688/");
 }
}
