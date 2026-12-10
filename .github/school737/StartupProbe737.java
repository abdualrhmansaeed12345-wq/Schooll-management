package school.qa.startupprobe737;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.graphics.Bitmap;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.FileReader;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONTokener;

/** Diagnostic reader only. No application HTML, login state or readiness edits. */
public final class StartupProbe737 extends Instrumentation {
    private static final long LIMIT_MS = 150000L;
    private File output;
    @Override public void onCreate(Bundle args) { super.onCreate(args); start(); }

    private WebView webView(View view) {
        if (view instanceof WebView) return (WebView)view;
        if (view instanceof ViewGroup) {
            ViewGroup group = (ViewGroup)view;
            for (int i = 0; i < group.getChildCount(); i++) {
                WebView found = webView(group.getChildAt(i));
                if (found != null) return found;
            }
        }
        return null;
    }

    private String generation() {
        File file = new File(getTargetContext().getFilesDir(), "native-startup-phases327.jsonl");
        String result = "";
        if (!file.isFile() || file.length() > 8L * 1024 * 1024) return result;
        try (BufferedReader reader = new BufferedReader(new FileReader(file))) {
            String line;
            while ((line = reader.readLine()) != null) {
                String next = new JSONObject(line).optString("generation", "");
                if (next.matches("[a-f0-9]{32}")) result = next;
            }
        } catch (Exception ignored) { return ""; }
        return result;
    }

    private static String publicUrl(String value) {
        if (value == null) return "";
        if (value.startsWith("data:")) return "data:[" + value.length() + " characters]";
        String clean = value.split("[?#]", 2)[0];
        return clean.length() <= 240 ? clean : clean.substring(0, 240);
    }

    private JSONObject sample(Activity activity, long start, long deadline) throws Exception {
        JSONObject row = new JSONObject();
        row.put("elapsedMs", SystemClock.elapsedRealtime() - start);
        AtomicReference<WebView> selected = new AtomicReference<>();
        runOnMainSync(() -> selected.set(webView(activity.getWindow().getDecorView())));
        WebView view = selected.get();
        row.put("webViewFound", view != null);
        if (view == null) return row;
        String expected = generation();
        String script = "(function(){var expected=" + JSONObject.quote(expected) + ";" +
            "var u=String(location.href||'');return JSON.stringify({" +
            "url:u.indexOf('data:')===0?'data:['+u.length+' characters]':u.split(/[?#]/)[0].slice(0,240)," +
            "readyState:String(document.readyState||'')," +
            "expectedGenerationAvailable:expected.length>0," +
            "generationPresent:typeof window.__schoolUiGeneration313==='string'&&window.__schoolUiGeneration313.length>0," +
            "generationEqual:expected.length>0&&window.__schoolUiGeneration313===expected," +
            "headLength:document.head?document.head.innerHTML.length:0," +
            "bodyLength:document.body?document.body.innerHTML.length:0," +
            "documentLength:document.documentElement?document.documentElement.outerHTML.length:0," +
            "scriptCount:document.scripts.length," +
            "loginPanelPresent:!!document.getElementById('spLoginPanel')," +
            "schoolLoginType:typeof window.SchoolLogin," +
            "entryPresentationType:typeof window.SchoolEntryPresentation731," +
            "entryState:window.SchoolEntryPresentation731?String(window.SchoolEntryPresentation731.state||'').slice(0,40):''," +
            "startupFailureCode:window.__schoolStartupFailure723?String(window.__schoolStartupFailure723.code||'').slice(0,80):''" +
            "});})()";
        AtomicReference<String> answer = new AtomicReference<>();
        CountDownLatch ready = new CountDownLatch(1);
        runOnMainSync(() -> {
            try {
                row.put("nativeUrl", publicUrl(view.getUrl()));
                row.put("javaScriptEnabled", view.getSettings().getJavaScriptEnabled());
                row.put("webViewVisibility", view.getVisibility());
                row.put("webViewWidth", view.getWidth());
                row.put("webViewHeight", view.getHeight());
                view.evaluateJavascript(script, value -> { answer.set(value); ready.countDown(); });
            } catch (Exception error) {
                answer.set("null"); ready.countDown();
            }
        });
        boolean returned = ready.await(Math.max(1, Math.min(5000, deadline - SystemClock.elapsedRealtime())), TimeUnit.MILLISECONDS);
        row.put("evaluateReturned", returned);
        if (returned && answer.get() != null) {
            Object decoded = new JSONTokener(answer.get()).nextValue();
            if (decoded instanceof String) row.put("document", new JSONObject((String)decoded));
            else row.put("document", JSONObject.NULL);
        }
        return row;
    }

    private void save(JSONObject report) throws Exception {
        try (FileOutputStream stream = new FileOutputStream(new File(output, "observations737.json"))) {
            stream.write(report.toString(2).getBytes(StandardCharsets.UTF_8));
        }
    }

    private void screenshot(String name) throws Exception {
        Bitmap image = getUiAutomation().takeScreenshot();
        if (image == null) return;
        try (FileOutputStream stream = new FileOutputStream(new File(output, name))) {
            image.compress(Bitmap.CompressFormat.PNG, 100, stream);
        } finally { image.recycle(); }
    }

    @Override public void onStart() {
        long start = SystemClock.elapsedRealtime(), deadline = start + LIMIT_MS;
        JSONObject report = new JSONObject();
        JSONArray samples = new JSONArray();
        int result = Activity.RESULT_CANCELED;
        try {
            output = new File(getTargetContext().getCacheDir(), "startup-probe737");
            if (!output.mkdir()) throw new IllegalStateException("Diagnostic output already exists");
            report.put("diagnosticOnly", true); report.put("acceptedRelease", false);
            report.put("applicationModified", false); report.put("observationBudgetMs", LIMIT_MS);
            report.put("observationCompleted", false); report.put("stage", "launching-activity");
            report.put("samples", samples);
            // Keep evidence even if Android's synchronous activity/looper API hangs.
            save(report);
            Intent intent = getTargetContext().getPackageManager().getLaunchIntentForPackage("com.alhumairi.schoolmanagement");
            if (intent == null) throw new IllegalStateException("Launch activity unavailable");
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            Activity activity = startActivitySync(intent);
            report.put("stage", "sampling"); save(report);
            boolean captured = false;
            while (SystemClock.elapsedRealtime() < deadline) {
                JSONObject row = sample(activity, start, deadline);
                samples.put(row); save(report);
                Bundle update = new Bundle(); update.putString("probe737", row.toString()); sendStatus(0, update);
                if (!captured && row.optBoolean("webViewFound")) { screenshot("startup737.png"); captured = true; }
                JSONObject document = row.optJSONObject("document");
                if (document != null && document.optBoolean("generationEqual") && "ready".equals(document.optString("entryState")) && samples.length() >= 2) break;
                long remaining = deadline - SystemClock.elapsedRealtime();
                if (remaining <= 0) break;
                SystemClock.sleep(Math.min(10000, remaining));
            }
            screenshot("final737.png");
            report.put("observationCompleted", true);
            report.put("stage", "observed");
            result = Activity.RESULT_OK;
        } catch (Exception error) {
            try { report.put("observationCompleted", false); report.put("errorType", error.getClass().getSimpleName()); }
            catch (Exception ignored) { }
        } finally {
            try { report.put("elapsedMs", SystemClock.elapsedRealtime() - start); if (output != null) save(report); }
            catch (Exception ignored) { }
            Bundle summary = new Bundle(); summary.putString("diagnosticOnly", "true"); summary.putString("acceptedRelease", "false");
            finish(result, summary);
        }
    }
}
