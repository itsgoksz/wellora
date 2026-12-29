package app.wellora.nativeplugin;

import android.animation.ObjectAnimator;
import android.app.Activity;
import android.app.Dialog;
import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.animation.DecelerateInterpolator;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import androidx.core.graphics.PathParser;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * A real Android bottom sheet drawn from the same description the iOS sheet uses:
 * { light, title, groups: [[ { id, symbol, title, sub, trailing, style: "primary", static } ]] }.
 * Rows report taps through the listener as { type: "action", id }, and { type: "close" } for the X, the scrim and Back.
 */
public class NativeActionSheet {
    public interface Listener { void onEvent(String type, String id); }

    private Dialog dialog;

    public void dismiss() {
        if (dialog != null) { try { dialog.dismiss(); } catch (Exception ignored) { } dialog = null; }
    }

    // Material icon outlines (24x24 viewBox) for the SF symbol names the page uses
    private static String iconPath(String sym) {
        if (sym == null) return "";
        switch (sym) {
            case "drop.fill": return "M12,2c-5.33,4.55 -8,8.48 -8,11.8 0,4.98 3.8,8.2 8,8.2s8,-3.22 8,-8.2c0,-3.32 -2.67,-7.25 -8,-11.8z";
            case "magnifyingglass": return "M15.5,14h-0.79l-0.28,-0.27C15.41,12.59 16,11.11 16,9.5 16,5.91 13.09,3 9.5,3S3,5.91 3,9.5 5.91,16 9.5,16c1.61,0 3.09,-0.59 4.23,-1.57l0.27,0.28v0.79l5,4.99L20.49,19l-4.99,-5zM9.5,14C7.01,14 5,11.99 5,9.5S7.01,5 9.5,5 14,7.01 14,9.5 11.99,14 9.5,14z";
            case "barcode.viewfinder": return "M9.5,6.5v3h-3v-3h3M11,5H5v6h6V5zM9.5,14.5v3h-3v-3h3M11,13H5v6h6v-6zM17.5,6.5v3h-3v-3h3M19,5h-6v6h6V5zM13,13h1.5v1.5H13V13zM14.5,14.5H16V16h-1.5v-1.5zM16,13h1.5v1.5H16V13zM13,16h1.5v1.5H13V16zM14.5,17.5H16V19h-1.5v-1.5zM16,16h1.5v1.5H16V16zM17.5,14.5H19V16h-1.5v-1.5zM17.5,17.5H19V19h-1.5v-1.5zM22,7h-2V4h-3V2h5V7zM22,22h-5v-2h3v-3h2V22zM2,22v-5h2v3h3v2H2zM2,2h5v2H4v3H2V2z";
            case "mic.fill": return "M12,14c1.66,0 3,-1.34 3,-3V5c0,-1.66 -1.34,-3 -3,-3S9,3.34 9,5v6c0,1.66 1.34,3 3,3zM17.3,11c0,3 -2.54,5.1 -5.3,5.1S6.7,14 6.7,11H5c0,3.41 2.72,6.23 6,6.72V21h2v-3.28c3.28,-0.48 6,-3.3 6,-6.72h-1.7z";
            case "camera.fill": return "M9,2L7.17,4H4c-1.1,0 -2,0.9 -2,2v12c0,1.1 0.9,2 2,2h16c1.1,0 2,-0.9 2,-2V6c0,-1.1 -0.9,-2 -2,-2h-3.17L15,2H9zM12,17c-2.76,0 -5,-2.24 -5,-5s2.24,-5 5,-5 5,2.24 5,5 -2.24,5 -5,5zM12,9a3,3 0,1 0,0.001 0z";
            case "photo.badge.plus": return "M19,7v2.99s-1.99,0.01 -2,0V7h-3s0.01,-1.99 0,-2h3V2h2v3h3v2h-3zM16,11V8h-3V5H5c-1.1,0 -2,0.9 -2,2v12c0,1.1 0.9,2 2,2h12c1.1,0 2,-0.9 2,-2v-8h-3zM5,19l3,-4 2,3 3,-4 4,5H5z";
            case "camera.viewfinder": return "M17,1.01L7,1c-1.1,0 -2,0.9 -2,2v18c0,1.1 0.9,2 2,2h10c1.1,0 2,-0.9 2,-2V3c0,-1.1 -0.9,-1.99 -2,-1.99zM17,19H7V5h10v14z";
            case "photo.on.rectangle": return "M22,16V4c0,-1.1 -0.9,-2 -2,-2H8c-1.1,0 -2,0.9 -2,2v12c0,1.1 0.9,2 2,2h12c1.1,0 2,-0.9 2,-2zM11,12l2.03,2.71L16,11l4,5H8l3,-4zM2,6v14c0,1.1 0.9,2 2,2h14v-2H4V6H2z";
            case "close": return "M19,6.41L17.59,5 12,10.59 6.41,5 5,6.41 10.59,12 5,17.59 6.41,19 12,13.41 17.59,19 19,17.59 13.41,12z";
            case "crop": return "M17,15h2V7c0,-1.1 -0.9,-2 -2,-2H9v2h8v8zM7,17V1H5v4H1v2h4v10c0,1.1 0.9,2 2,2h10v4h2v-4h4v-2H7z";
            default: return "M12,2a10,10 0,1 0,0.001 0z";
        }
    }

    private static class Icon extends View {
        private final Path path; private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        Icon(Context c, String sym, int color) {
            super(c);
            Path raw = PathParser.createPathFromPathData(iconPath(sym));
            path = raw != null ? raw : new Path();
            p.setColor(color);
        }
        @Override protected void onDraw(Canvas cv) {
            float s = Math.min(getWidth(), getHeight()) / 24f;
            cv.save(); cv.translate((getWidth() - 24 * s) / 2f, (getHeight() - 24 * s) / 2f); cv.scale(s, s);
            p.setStyle(Paint.Style.FILL); cv.drawPath(path, p); cv.restore();
        }
    }

    public void show(final Activity act, final JSONObject vm, final Listener l) {
        dismiss();
        final boolean light = vm.optBoolean("light", false);
        final float dp = act.getResources().getDisplayMetrics().density;
        final int ink = light ? Color.parseColor("#17171C") : Color.WHITE;
        final int sub = light ? Color.parseColor("#6B6B76") : Color.parseColor("#A0A0AB");
        final int cardBg = light ? Color.parseColor("#0F000000") : Color.parseColor("#12FFFFFF");
        final int chipBg = light ? Color.parseColor("#14000000") : Color.parseColor("#1AFFFFFF");
        final int sheetBg = light ? Color.parseColor("#F3F3F6") : Color.parseColor("#E60E0E10");

        final Dialog d = new Dialog(act, android.R.style.Theme_Translucent_NoTitleBar);
        d.requestWindowFeature(Window.FEATURE_NO_TITLE);
        Window w = d.getWindow();
        w.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        w.setStatusBarColor(Color.TRANSPARENT); w.setNavigationBarColor(Color.TRANSPARENT);
        WindowCompat.setDecorFitsSystemWindows(w, false);

        final FrameLayout root = new FrameLayout(act);
        root.setBackgroundColor(Color.argb(115, 0, 0, 0));
        root.setOnClickListener(v -> l.onEvent("close", null));

        final LinearLayout sheet = new LinearLayout(act);
        sheet.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable sbg = new GradientDrawable(); sbg.setColor(sheetBg);
        sbg.setCornerRadii(new float[]{28 * dp, 28 * dp, 28 * dp, 28 * dp, 0, 0, 0, 0});
        sheet.setBackground(sbg);
        sheet.setClickable(true); // swallow taps so they do not reach the scrim
        final int pad = (int) (16 * dp);
        sheet.setPadding(pad, (int) (10 * dp), pad, pad);

        View handle = new View(act); GradientDrawable hg = new GradientDrawable(); hg.setColor(sub); hg.setAlpha(110); hg.setCornerRadius(3 * dp); handle.setBackground(hg);
        LinearLayout.LayoutParams hp = new LinearLayout.LayoutParams((int) (36 * dp), (int) (4 * dp)); hp.gravity = Gravity.CENTER_HORIZONTAL; hp.bottomMargin = (int) (10 * dp);
        sheet.addView(handle, hp);

        LinearLayout head = new LinearLayout(act); head.setGravity(Gravity.CENTER_VERTICAL);
        TextView title = new TextView(act); title.setText(vm.optString("title")); title.setTextColor(ink); title.setTextSize(22); title.setTypeface(null, 1);
        head.addView(title, new LinearLayout.LayoutParams(0, -2, 1f));
        FrameLayout closeBtn = new FrameLayout(act);
        GradientDrawable cg = new GradientDrawable(); cg.setShape(GradientDrawable.OVAL); cg.setColor(chipBg); closeBtn.setBackground(cg);
        Icon x = new Icon(act, "close", ink);
        closeBtn.addView(x, new FrameLayout.LayoutParams((int) (18 * dp), (int) (18 * dp), Gravity.CENTER));
        closeBtn.setOnClickListener(v -> { v.performHapticFeedback(HapticFeedbackConstants.CONTEXT_CLICK); l.onEvent("close", null); });
        head.addView(closeBtn, new LinearLayout.LayoutParams((int) (40 * dp), (int) (40 * dp)));
        LinearLayout.LayoutParams hl = new LinearLayout.LayoutParams(-1, -2); hl.bottomMargin = (int) (12 * dp);
        sheet.addView(head, hl);

        LinearLayout body = new LinearLayout(act); body.setOrientation(LinearLayout.VERTICAL);
        JSONArray groups = vm.optJSONArray("groups");
        for (int gi = 0; groups != null && gi < groups.length(); gi++) {
            JSONArray rows = groups.optJSONArray(gi);
            LinearLayout card = new LinearLayout(act); card.setOrientation(LinearLayout.VERTICAL);
            GradientDrawable cgd = new GradientDrawable(); cgd.setColor(cardBg); cgd.setCornerRadius(20 * dp); card.setBackground(cgd);
            card.setClipToOutline(true);
            for (int ri = 0; rows != null && ri < rows.length(); ri++) {
                JSONObject row = rows.optJSONObject(ri);
                if (ri > 0) { View dv = new View(act); dv.setBackgroundColor(light ? Color.parseColor("#1A000000") : Color.parseColor("#1AFFFFFF")); LinearLayout.LayoutParams dl = new LinearLayout.LayoutParams(-1, Math.max(1, (int) dp)); dl.leftMargin = (int) (66 * dp); card.addView(dv, dl); }
                card.addView(rowView(act, row, l, ink, sub, chipBg, dp), new LinearLayout.LayoutParams(-1, -2));
            }
            LinearLayout.LayoutParams gl = new LinearLayout.LayoutParams(-1, -2); gl.bottomMargin = (int) (12 * dp);
            body.addView(card, gl);
        }
        ScrollView sv = new ScrollView(act); sv.setOverScrollMode(View.OVER_SCROLL_NEVER); sv.addView(body);
        sheet.addView(sv, new LinearLayout.LayoutParams(-1, -2));

        FrameLayout.LayoutParams sp = new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM);
        root.addView(sheet, sp);
        // keep the sheet's content clear of the gesture/navigation bar
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            int nb = insets.getInsets(WindowInsetsCompat.Type.systemBars()).bottom;
            sheet.setPadding(pad, (int) (10 * dp), pad, pad + nb);
            return insets;
        });

        d.setContentView(root);
        d.setOnCancelListener(di -> l.onEvent("close", null));
        d.show();
        dialog = d;
        sheet.post(() -> {
            sheet.setTranslationY(sheet.getHeight());
            ObjectAnimator a = ObjectAnimator.ofFloat(sheet, "translationY", sheet.getHeight(), 0f);
            a.setDuration(260); a.setInterpolator(new DecelerateInterpolator(2f)); a.start();
        });
    }

    private View rowView(Context c, JSONObject row, final Listener l, int ink, int sub, int chipBg, float dp) {
        final String id = row.optString("id");
        if ("primary".equals(row.optString("style"))) {
            TextView t = new TextView(c); t.setText(row.optString("title")); t.setTextColor(Color.WHITE); t.setTextSize(17); t.setTypeface(null, 1); t.setGravity(Gravity.CENTER);
            t.setPadding(0, (int) (17 * dp), 0, (int) (17 * dp));
            GradientDrawable g = new GradientDrawable(); g.setColor(Color.parseColor("#5C38CC")); g.setCornerRadius(100 * dp);
            t.setBackground(new RippleDrawable(ColorStateList.valueOf(Color.argb(60, 255, 255, 255)), g, null));
            t.setOnClickListener(v -> { v.performHapticFeedback((android.os.Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.CONTEXT_CLICK)); l.onEvent("action", id); });
            return t;
        }
        LinearLayout h = new LinearLayout(c); h.setGravity(Gravity.CENTER_VERTICAL); h.setPadding((int) (16 * dp), (int) (10 * dp), (int) (16 * dp), (int) (10 * dp));
        FrameLayout chip = new FrameLayout(c);
        GradientDrawable cg = new GradientDrawable(); cg.setColor(chipBg); cg.setCornerRadius(11 * dp); chip.setBackground(cg);
        int tint = "water".equals(row.optString("tint")) ? Color.parseColor("#22B8E8") : ink;
        chip.addView(new Icon(c, row.optString("symbol"), tint), new FrameLayout.LayoutParams((int) (22 * dp), (int) (22 * dp), Gravity.CENTER));
        h.addView(chip, new LinearLayout.LayoutParams((int) (36 * dp), (int) (36 * dp)));
        LinearLayout texts = new LinearLayout(c); texts.setOrientation(LinearLayout.VERTICAL);
        TextView t = new TextView(c); t.setText(row.optString("title")); t.setTextColor(ink); t.setTextSize(16); t.setTypeface(null, 1);
        TextView s = new TextView(c); s.setText(row.optString("sub")); s.setTextColor(sub); s.setTextSize(13);
        texts.addView(t); texts.addView(s);
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(0, -2, 1f); tp.leftMargin = (int) (14 * dp);
        h.addView(texts, tp);
        String trailing = row.optString("trailing", "");
        if (!trailing.isEmpty()) { TextView tr = new TextView(c); tr.setText(trailing); tr.setTextColor(sub); tr.setTextSize(14); h.addView(tr); }
        else if (!row.optBoolean("static", false)) { TextView ch = new TextView(c); ch.setText("›"); ch.setTextColor(sub); ch.setTextSize(22); h.addView(ch); }
        if (!row.optBoolean("static", false)) {
            h.setBackground(new RippleDrawable(ColorStateList.valueOf(Color.argb(40, 128, 128, 140)), null, new android.graphics.drawable.ColorDrawable(Color.WHITE)));
            h.setClickable(true);
            h.setOnClickListener(v -> { v.performHapticFeedback(HapticFeedbackConstants.CONTEXT_CLICK); l.onEvent("action", id); });
        }
        return h;
    }
}
