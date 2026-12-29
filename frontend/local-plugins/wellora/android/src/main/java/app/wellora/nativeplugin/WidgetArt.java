package app.wellora.nativeplugin;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;

import org.json.JSONObject;

import java.io.File;
import java.text.NumberFormat;

/**
 * Draws the step widget as one picture, so gradients, a progress ring and the user's own photo are all possible.
 * The colours mirror WidgetStudio.jsx.
 */
final class WidgetArt {
    static final String PREFS = "wellora_widget";
    static final String PHOTO = "widget_photo.jpg";

    private WidgetArt() {}

    static JSONObject config(Context ctx) {
        try { return new JSONObject(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("config", "{}")); }
        catch (Exception e) { return new JSONObject(); }
    }

    /** A widget edited on the home screen keeps its own settings; the others follow the app. */
    static JSONObject configFor(Context ctx, int id) {
        String own = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("config_" + id, null);
        if (own != null) {
            try { return new JSONObject(own); } catch (Exception ignored) { /* fall back to the app's */ }
        }
        return config(ctx);
    }

    static File photoFile(Context ctx, int id) {
        File own = new File(ctx.getFilesDir(), "widget_photo_" + id + ".jpg");
        return own.exists() ? own : new File(ctx.getFilesDir(), PHOTO);
    }

    /** The text colour the look ends up with, for the edit button drawn on top. */
    static int ink(JSONObject cfg) {
        String text = cfg.optString("text", "auto");
        if (text.equals("light")) return Color.WHITE;
        if (text.equals("dark")) return 0xFF1B1630;
        String theme = cfg.optString("theme", "midnight");
        return theme.equals("light") || theme.equals("white") ? 0xFF1B1630 : Color.WHITE;
    }

    /** Paints the chosen background and returns the accent colour that goes with it. */
    static int background(Canvas c, JSONObject cfg, File photoFile, int w, int h, float radius) {
        String theme = cfg.optString("theme", "midnight");
        int from = 0xFF1C1933, to = 0xFF08070F, accent = 0xFFA78BFA;
        switch (theme) {
            case "violet": from = 0xFF8B5CF6; to = 0xFF3B0F8C; accent = Color.WHITE; break;
            case "ocean": from = 0xFF0EA5E9; to = 0xFF0B2A6B; accent = 0xFFA5F3FC; break;
            case "sunset": from = 0xFFFB7185; to = 0xFF6D1F7E; accent = 0xFFFFE4B5; break;
            case "forest": from = 0xFF10B981; to = 0xFF053B2E; accent = 0xFFD1FAE5; break;
            case "light": from = Color.WHITE; to = 0xFFE9E4F8; accent = 0xFF7C3AED; break;
            case "white": from = Color.WHITE; to = Color.WHITE; accent = 0xFF111111; break;
            case "black": from = Color.BLACK; to = Color.BLACK; accent = Color.WHITE; break;
            case "custom":
                try {
                    from = Color.parseColor(cfg.optString("color", "#334155"));
                    to = Color.rgb((int) (Color.red(from) * .4f), (int) (Color.green(from) * .4f), (int) (Color.blue(from) * .4f));
                    accent = Color.WHITE;
                } catch (IllegalArgumentException ignored) { /* keep midnight */ }
                break;
            default: break;
        }

        Path clip = new Path();
        clip.addRoundRect(new RectF(0, 0, w, h), radius, radius, Path.Direction.CW);
        c.clipPath(clip);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);

        Bitmap photo = null;
        if (theme.equals("photo")) {
            if (photoFile.exists()) photo = BitmapFactory.decodeFile(photoFile.getPath());
        }
        int alpha = Math.round(255 * Math.max(0, Math.min(100, cfg.optInt("opacity", 100))) / 100f);
        p.setAlpha(alpha);
        if (photo != null) {
            float scale = Math.max(w / (float) photo.getWidth(), h / (float) photo.getHeight());
            int sw = Math.round(w / scale), sh = Math.round(h / scale);
            int sx = (photo.getWidth() - sw) / 2, sy = (photo.getHeight() - sh) / 2;
            c.drawBitmap(photo, new Rect(sx, sy, sx + sw, sy + sh), new Rect(0, 0, w, h), p);
            p.setAlpha(alpha);
            p.setShader(new LinearGradient(0, 0, 0, h, 0x40000000, 0xC0000000, Shader.TileMode.CLAMP));
            accent = Color.WHITE;
        } else {
            p.setShader(new LinearGradient(0, 0, w, h, from, to, Shader.TileMode.CLAMP));
        }
        c.drawRect(0, 0, w, h, p);
        p.setShader(null);
        p.setAlpha(255);
        int ink = ink(cfg);
        try {
            String chosen = cfg.optString("accent", "");
            if (!chosen.isEmpty()) accent = Color.parseColor(chosen);
            else if (accent == Color.WHITE && ink != Color.WHITE) accent = ink;
        } catch (IllegalArgumentException ignored) { /* keep the theme's */ }
        return accent;
    }

    static Bitmap draw(Context ctx, JSONObject cfg, File photoFile, int w, int h, float radius, long steps, boolean ready) {
        String style = cfg.optString("style", "ring");
        int goal = Math.max(1000, cfg.optInt("goal", 6000));
        Bitmap out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(out);
        int accent = background(c, cfg, photoFile, w, h, radius);
        int ink = ink(cfg);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);

        float u = Math.min(w, h) / 160f;
        float progress = ready ? Math.min(1f, steps / (float) goal) : 0;
        NumberFormat nf = NumberFormat.getIntegerInstance();
        String count = ready ? nf.format(steps) : "--";
        String of = ready ? "of " + nf.format(goal) : "Open Wellora";
        int soft = (ink & 0x00FFFFFF) | 0xA0000000;
        int track = (ink & 0x00FFFFFF) | 0x2A000000;
        Typeface bold = Typeface.create("sans-serif", Typeface.BOLD);
        Typeface medium = Typeface.create("sans-serif-medium", Typeface.NORMAL);

        if (style.equals("bar")) {
            float pad = 18 * u;
            text(c, "STEPS", pad, pad + 10 * u, 11 * u, accent, bold, Paint.Align.LEFT, w, .18f);
            text(c, count, pad, h - pad - 36 * u, 42 * u, ink, bold, Paint.Align.LEFT, w - 2 * pad, -.02f);
            p.setStyle(Paint.Style.FILL);
            p.setColor(track);
            c.drawRoundRect(pad, h - pad - 24 * u, w - pad, h - pad - 17 * u, 4 * u, 4 * u, p);
            if (progress > 0) {
                p.setColor(accent);
                c.drawRoundRect(pad, h - pad - 24 * u, pad + Math.max(7 * u, (w - 2 * pad) * progress), h - pad - 17 * u, 4 * u, 4 * u, p);
            }
            text(c, of, pad, h - pad, 11 * u, soft, medium, Paint.Align.LEFT, w - 2 * pad, 0);
        } else if (style.equals("minimal")) {
            float cx = w / 2f, cy = h / 2f;
            text(c, count, cx, cy + 6 * u, 50 * u, ink, Typeface.create("sans-serif-light", Typeface.NORMAL), Paint.Align.CENTER, w - 24 * u, -.03f);
            p.setColor(accent);
            c.drawRoundRect(cx - 12 * u, cy + 19 * u, cx + 12 * u, cy + 22 * u, 2 * u, 2 * u, p);
            text(c, ready ? "steps today" : of, cx, cy + 40 * u, 12 * u, soft, medium, Paint.Align.CENTER, w - 24 * u, 0);
        } else {
            boolean wide = w > h * 1.5f;
            float r = Math.min(w, h) * .5f - 18 * u;
            float cx = wide ? 18 * u + r : w / 2f, cy = h / 2f;
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(11 * u);
            p.setStrokeCap(Paint.Cap.ROUND);
            p.setColor(track);
            c.drawCircle(cx, cy, r, p);
            p.setColor(accent);
            if (progress > 0) c.drawArc(cx - r, cy - r, cx + r, cy + r, -90, 360 * progress, false, p);
            text(c, count, cx, cy + 6 * u, 31 * u, ink, bold, Paint.Align.CENTER, r * 1.55f, -.02f);
            text(c, "STEPS", cx, cy + 24 * u, 9 * u, soft, medium, Paint.Align.CENTER, r * 1.5f, .2f);
            if (wide) {
                float x = cx + r + 24 * u;
                text(c, ready ? Math.round(progress * 100) + "%" : "--", x, cy, 34 * u, ink, bold, Paint.Align.LEFT, w - x - 14 * u, -.02f);
                text(c, of, x, cy + 22 * u, 12 * u, soft, medium, Paint.Align.LEFT, w - x - 14 * u, 0);
            }
        }
        return out;
    }

    /** One line of text, shrunk when it would not fit. */
    private static void text(Canvas c, String s, float x, float y, float size, int color, Typeface face, Paint.Align align, float maxWidth, float spacing) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
        p.setColor(color);
        p.setTypeface(face);
        p.setTextAlign(align);
        p.setTextSize(size);
        p.setLetterSpacing(spacing);
        float width = p.measureText(s);
        if (width > maxWidth && maxWidth > 0) p.setTextSize(size * maxWidth / width);
        c.drawText(s, x, y, p);
    }
}
