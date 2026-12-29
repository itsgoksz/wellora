package app.wellora.ios;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.WebView;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

/**
 * Edge-to-edge: the page draws behind the status bar and the gesture/navigation bar, like a native app. The system bar
 * sizes are handed to the page as --safe-area-inset-* (older WebViews report 0 for env(safe-area-inset-*)), and the
 * keyboard height pads the bottom so inputs stay visible.
 */
public class MainActivity extends BridgeActivity {
    private int top, bottom, left, right;
    private boolean haveInsets;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window w = getWindow();
        WindowCompat.setDecorFitsSystemWindows(w, false);
        w.setStatusBarColor(Color.TRANSPARENT);
        w.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 29) { w.setNavigationBarContrastEnforced(false); w.setStatusBarContrastEnforced(false); }

        final View decor = w.getDecorView();
        ViewCompat.setOnApplyWindowInsetsListener(decor, (v, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            top = bars.top; left = bars.left; right = bars.right; bottom = bars.bottom; haveInsets = true;
            // keyboard up: shrink the page by the keyboard so the focused field stays visible (the bar inset is inside it)
            boolean kb = insets.isVisible(WindowInsetsCompat.Type.ime()) && ime.bottom > 0;
            v.setPadding(0, 0, 0, kb ? ime.bottom : 0);
            push(kb ? 0 : bottom);
            return insets;
        });
        ViewCompat.requestApplyInsets(decor);

        getBridge().addWebViewListener(new WebViewListener() {
            @Override public void onPageCommitVisible(WebView view, String url) { if (haveInsets) push(bottom); }
        });
    }

    private void push(int bottomPx) {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        final float d = getResources().getDisplayMetrics().density;
        final String js = "try{var s=document.documentElement.style;"
            + "s.setProperty('--safe-area-inset-top','" + Math.round(top / d) + "px');"
            + "s.setProperty('--safe-area-inset-bottom','" + Math.round(bottomPx / d) + "px');"
            + "s.setProperty('--safe-area-inset-left','" + Math.round(left / d) + "px');"
            + "s.setProperty('--safe-area-inset-right','" + Math.round(right / d) + "px');}catch(e){}";
        runOnUiThread(() -> getBridge().getWebView().evaluateJavascript(js, null));
    }
}
