package app.wellora.nativeplugin;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.ImageDecoder;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.text.NumberFormat;
import java.util.ArrayList;
import java.util.List;
import java.util.function.IntConsumer;

/** Edits one widget, opened from the widget itself (its pencil, or the launcher's long-press "edit"). */
public class WidgetConfigActivity extends Activity {
    private static final int PICK_PHOTO = 41;
    private int id = AppWidgetManager.INVALID_APPWIDGET_ID;
    private JSONObject cfg;
    private ImageView preview;
    private TextView goalLabel;
    private File draft;
    private final List<Runnable> refreshers = new ArrayList<>();

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setResult(RESULT_CANCELED);
        id = getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        if (id == AppWidgetManager.INVALID_APPWIDGET_ID) { finish(); return; }
        try { cfg = new JSONObject(WidgetArt.configFor(this, id).toString()); } catch (JSONException e) { cfg = new JSONObject(); }
        draft = new File(getCacheDir(), "widget_draft_" + id + ".jpg");
        if (state == null) draft.delete();
        else try { cfg = new JSONObject(state.getString("cfg", cfg.toString())); } catch (JSONException ignored) { /* keep saved */ }
        build();
        redraw();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (cfg != null) out.putString("cfg", cfg.toString());
    }

    private void build() {
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(dp(20), dp(16), dp(20), dp(24));

        label(page, "Edit this widget", 22);
        preview = new ImageView(this);
        LinearLayout.LayoutParams pl = new LinearLayout.LayoutParams(dp(180), dp(180));
        pl.gravity = Gravity.CENTER_HORIZONTAL;
        pl.topMargin = dp(12);
        page.addView(preview, pl);

        label(page, "Background", 14);
        String[] themes = {"midnight", "violet", "ocean", "sunset", "forest", "light", "white", "black"};
        int[] colors = {0xFF1C1933, 0xFF8B5CF6, 0xFF0EA5E9, 0xFFFB7185, 0xFF10B981, 0xFFE9E4F8, 0xFFFFFFFF, 0xFF000000};
        LinearLayout swatches = row(page);
        for (int i = 0; i < themes.length; i++) {
            final String t = themes[i];
            swatch(swatches, colors[i], t, () -> put("theme", t), () -> t.equals(cfg.optString("theme", "midnight")));
        }
        LinearLayout photoRow = row(page);
        button(photoRow, "My photo", () -> {
            Intent pick = new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE);
            try { startActivityForResult(pick, PICK_PHOTO); }
            catch (Exception e) { Toast.makeText(this, "No app can pick a photo", Toast.LENGTH_SHORT).show(); }
        }, () -> "photo".equals(cfg.optString("theme")));

        label(page, "Or any colour", 14);
        hue(page, h -> { put("color", hex(Color.HSVToColor(new float[]{h, .65f, .55f}))); put("theme", "custom"); });

        label(page, "Ring and bar colour", 14);
        LinearLayout accents = row(page);
        String[] tones = {"", "#ffffff", "#111111", "#a78bfa", "#3b82f6", "#2dd4bf", "#4ade80", "#facc15", "#fb923c", "#f87171", "#f472b6"};
        for (String tone : tones) {
            swatch(accents, tone.isEmpty() ? 0x00000000 : Color.parseColor(tone), tone.isEmpty() ? "Auto" : tone,
                    () -> put("accent", tone), () -> tone.equals(cfg.optString("accent", "")));
        }

        label(page, "Text", 14);
        choices(page, "text", "auto", new String[]{"auto", "light", "dark"}, new String[]{"Auto", "Light", "Dark"});

        label(page, "Style", 14);
        choices(page, "style", "ring", new String[]{"ring", "bar", "minimal"}, new String[]{"Ring", "Bar", "Minimal"});

        label(page, "Background strength (lower shows your wallpaper)", 14);
        SeekBar opacity = new SeekBar(this);
        opacity.setMax(100);
        opacity.setProgress(cfg.optInt("opacity", 100));
        opacity.setContentDescription("Background strength");
        opacity.setOnSeekBarChangeListener(onChange(v -> put("opacity", v)));
        page.addView(opacity);

        label(page, "Step goal", 14);
        LinearLayout goal = row(page);
        button(goal, "−", () -> put("goal", Math.max(1000, cfg.optInt("goal", 6000) - 500)), () -> false);
        goalLabel = new TextView(this);
        goalLabel.setTextColor(Color.WHITE);
        goalLabel.setTextSize(18);
        goalLabel.setGravity(Gravity.CENTER);
        goal.addView(goalLabel, new LinearLayout.LayoutParams(dp(100), dp(48)));
        button(goal, "+", () -> put("goal", Math.min(50000, cfg.optInt("goal", 6000) + 500)), () -> false);

        LinearLayout actions = row(page);
        ((LinearLayout.LayoutParams) ((View) actions.getParent()).getLayoutParams()).topMargin = dp(20);
        button(actions, "Save", this::save, () -> true);
        button(actions, "Use app setting", this::reset, () -> false);

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(0xFF0D0B16);
        scroll.setFitsSystemWindows(true);
        scroll.addView(page);
        setContentView(scroll);
    }

    private void put(String key, Object value) {
        try { cfg.put(key, value); } catch (JSONException ignored) { /* only strings and ints */ }
        redraw();
    }

    private void redraw() {
        int px = Math.min(480, dp(180));
        boolean ready = StepService.allowed(this) && PhoneStepCounter.hasSensor(this);
        long steps = ready ? Math.max(0, PhoneStepCounter.recordedToday(this)) : 4280;
        File photo = draft.exists() ? draft : WidgetArt.photoFile(this, id);
        preview.setImageBitmap(WidgetArt.draw(this, cfg, photo, px, px, px * .15f, steps, true));
        goalLabel.setText(NumberFormat.getIntegerInstance().format(cfg.optInt("goal", 6000)));
        for (Runnable r : refreshers) r.run();
    }

    private void save() {
        if (draft.exists() && "photo".equals(cfg.optString("theme"))) {
            try (InputStream in = new FileInputStream(draft); OutputStream out = new FileOutputStream(new File(getFilesDir(), "widget_photo_" + id + ".jpg"))) {
                byte[] buffer = new byte[16384];
                for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
            } catch (Exception e) {
                Toast.makeText(this, "Could not save the photo", Toast.LENGTH_SHORT).show();
                return;
            }
        }
        getSharedPreferences(WidgetArt.PREFS, Context.MODE_PRIVATE).edit().putString("config_" + id, cfg.toString()).commit();
        done();
    }

    private void reset() {
        getSharedPreferences(WidgetArt.PREFS, Context.MODE_PRIVATE).edit().remove("config_" + id).commit();
        new File(getFilesDir(), "widget_photo_" + id + ".jpg").delete();
        done();
    }

    private void done() {
        draft.delete();
        StepWidgetProvider.push(this);
        setResult(RESULT_OK, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id));
        finish();
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request != PICK_PHOTO || result != RESULT_OK || data == null || data.getData() == null) return;
        try {
            Bitmap picked = decode(data.getData());
            int side = Math.min(picked.getWidth(), picked.getHeight());
            Bitmap square = Bitmap.createBitmap(picked, (picked.getWidth() - side) / 2, (picked.getHeight() - side) / 2, side, side);
            try (OutputStream out = new FileOutputStream(draft)) {
                Bitmap.createScaledBitmap(square, Math.min(700, side), Math.min(700, side), true).compress(Bitmap.CompressFormat.JPEG, 85, out);
            }
            put("theme", "photo");
        } catch (Exception e) {
            Toast.makeText(this, "Could not open that photo", Toast.LENGTH_SHORT).show();
        }
    }

    private Bitmap decode(Uri uri) throws Exception {
        if (Build.VERSION.SDK_INT >= 28) { // also turns sideways camera photos the right way up
            return ImageDecoder.decodeBitmap(ImageDecoder.createSource(getContentResolver(), uri), (decoder, info, source) -> {
                decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                int small = Math.min(info.getSize().getWidth(), info.getSize().getHeight());
                decoder.setTargetSampleSize(Math.max(1, small / 700));
            });
        }
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        try (InputStream in = getContentResolver().openInputStream(uri)) { BitmapFactory.decodeStream(in, null, o); }
        o.inSampleSize = Math.max(1, Math.min(o.outWidth, o.outHeight) / 700);
        o.inJustDecodeBounds = false;
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            Bitmap b = BitmapFactory.decodeStream(in, null, o);
            if (b == null) throw new IllegalStateException("not an image");
            return b;
        }
    }

    // ── small view helpers ──

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private static String hex(int color) { return String.format("#%06x", color & 0xFFFFFF); }

    private void label(LinearLayout page, String text, int size) {
        TextView t = new TextView(this);
        t.setText(text);
        t.setTextSize(size);
        t.setTextColor(size > 16 ? Color.WHITE : 0xFFB6B0C8);
        t.setPadding(0, dp(16), 0, dp(8));
        page.addView(t);
    }

    private LinearLayout row(LinearLayout page) {
        HorizontalScrollView scroll = new HorizontalScrollView(this);
        scroll.setHorizontalScrollBarEnabled(false);
        LinearLayout row = new LinearLayout(this);
        scroll.addView(row);
        page.addView(scroll, new LinearLayout.LayoutParams(-1, -2));
        return row;
    }

    private void swatch(LinearLayout row, int color, String name, Runnable pick, java.util.function.BooleanSupplier on) {
        TextView dot = new TextView(this);
        if (color == 0) { dot.setText("A"); dot.setTextColor(Color.WHITE); dot.setGravity(Gravity.CENTER); }
        dot.setContentDescription(name);
        dot.setOnClickListener(v -> pick.run());
        LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(dp(40), dp(40));
        l.rightMargin = dp(8);
        row.addView(dot, l);
        refreshers.add(() -> {
            GradientDrawable d = new GradientDrawable();
            d.setShape(GradientDrawable.OVAL);
            d.setColor(color);
            d.setStroke(dp(on.getAsBoolean() ? 3 : 1), on.getAsBoolean() ? 0xFFA78BFA : 0x55FFFFFF);
            dot.setBackground(d);
        });
    }

    private void button(LinearLayout row, String text, Runnable tap, java.util.function.BooleanSupplier on) {
        Button b = new Button(this);
        b.setText(text);
        b.setAllCaps(false);
        b.setTextColor(Color.WHITE);
        b.setOnClickListener(v -> tap.run());
        LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(-2, dp(44));
        l.rightMargin = dp(8);
        row.addView(b, l);
        refreshers.add(() -> {
            GradientDrawable d = new GradientDrawable();
            d.setCornerRadius(dp(22));
            d.setColor(on.getAsBoolean() ? 0xFF7C3AED : 0x22FFFFFF);
            b.setBackground(d);
            b.setPadding(dp(18), 0, dp(18), 0);
        });
    }

    private void choices(LinearLayout page, String key, String fallback, String[] values, String[] names) {
        LinearLayout row = row(page);
        for (int i = 0; i < values.length; i++) {
            final String v = values[i];
            button(row, names[i], () -> put(key, v), () -> v.equals(cfg.optString(key, fallback)));
        }
    }

    private void hue(LinearLayout page, IntConsumer pick) {
        SeekBar bar = new SeekBar(this);
        bar.setMax(359);
        int[] spectrum = new int[7];
        for (int i = 0; i < 7; i++) spectrum[i] = Color.HSVToColor(new float[]{i * 60 % 360, .8f, .9f});
        GradientDrawable track = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, spectrum);
        track.setCornerRadius(dp(6));
        track.setSize(0, dp(12));
        bar.setProgressDrawable(track);
        bar.setContentDescription("Custom background colour");
        bar.setOnSeekBarChangeListener(onChange(pick));
        page.addView(bar);
    }

    private static SeekBar.OnSeekBarChangeListener onChange(IntConsumer pick) {
        return new SeekBar.OnSeekBarChangeListener() {
            @Override public void onProgressChanged(SeekBar bar, int value, boolean fromUser) { if (fromUser) pick.accept(value); }
            @Override public void onStartTrackingTouch(SeekBar bar) {}
            @Override public void onStopTrackingTouch(SeekBar bar) {}
        };
    }
}
