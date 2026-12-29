package app.wellora.nativeplugin;

import android.app.Activity;
import android.app.Dialog;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Full-screen native cropper: drag a corner/edge to resize, drag inside to move. Touch targets are 44dp+. */
public class NativeCropper {
    public interface Result { void done(Bitmap cropped, boolean cancelled); }

    public static void show(final Activity act, final Bitmap bmp, final Result cb) {
        final Dialog d = new Dialog(act, android.R.style.Theme_Black_NoTitleBar_Fullscreen);
        d.requestWindowFeature(Window.FEATURE_NO_TITLE);
        d.setCancelable(false);
        final float dp = act.getResources().getDisplayMetrics().density;

        FrameLayout root = new FrameLayout(act);
        root.setBackgroundColor(Color.BLACK);
        final CropView cv = new CropView(act, bmp);
        root.addView(cv, new FrameLayout.LayoutParams(-1, -1));

        LinearLayout head = new LinearLayout(act);
        head.setOrientation(LinearLayout.VERTICAL);
        head.setPadding((int) (20 * dp), (int) (48 * dp), (int) (20 * dp), 0);
        TextView t = new TextView(act); t.setText("Crop to your order"); t.setTextColor(Color.WHITE); t.setTextSize(24); t.setTypeface(null, 1);
        TextView s = new TextView(act); s.setText("Drag the edges so only the order you ate is inside the box."); s.setTextColor(Color.parseColor("#9d9da8")); s.setTextSize(14);
        head.addView(t); head.addView(s);
        root.addView(head, new FrameLayout.LayoutParams(-1, -2, Gravity.TOP));

        LinearLayout bar = new LinearLayout(act);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setPadding((int) (20 * dp), 0, (int) (20 * dp), (int) (28 * dp));
        final TextView cancel = pill(act, "Cancel", Color.parseColor("#26ffffff"), dp);
        final TextView use = pill(act, "Use whole screenshot", Color.parseColor("#5C38CC"), dp);
        LinearLayout.LayoutParams lc = new LinearLayout.LayoutParams(-2, (int) (54 * dp));
        LinearLayout.LayoutParams lu = new LinearLayout.LayoutParams(0, (int) (54 * dp), 1f);
        lu.leftMargin = (int) (12 * dp);
        bar.addView(cancel, lc); bar.addView(use, lu);
        root.addView(bar, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));

        cv.onChange = full -> use.setText(full ? "Use whole screenshot" : "Use this crop");
        cancel.setOnClickListener(v -> { d.dismiss(); cb.done(null, true); });
        use.setOnClickListener(v -> { d.dismiss(); cb.done(cv.cropped(), false); });

        d.setContentView(root);
        d.getWindow().setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        d.getWindow().addFlags(WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS);
        d.show();
    }

    private static TextView pill(Context c, String text, int color, float dp) {
        TextView v = new TextView(c);
        v.setText(text); v.setTextColor(Color.WHITE); v.setTextSize(16); v.setTypeface(null, 1);
        v.setGravity(Gravity.CENTER); v.setPadding((int) (24 * dp), 0, (int) (24 * dp), 0);
        GradientDrawable g = new GradientDrawable(); g.setColor(color); g.setCornerRadius(100 * dp); v.setBackground(g);
        return v;
    }

    static class CropView extends View {
        interface Change { void on(boolean full); }
        Change onChange;
        private final Bitmap bmp;
        private final RectF img = new RectF();   // where the bitmap is drawn
        private final RectF box = new RectF();   // crop box (view coords)
        private final Paint dim = new Paint(), line = new Paint(Paint.ANTI_ALIAS_FLAG), dot = new Paint(Paint.ANTI_ALIAS_FLAG), ring = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final float dp, slop, min;
        private boolean init;
        private int mode; // 0 none, 1 move, 2 resize
        private boolean gl, gr, gt, gb;
        private float lx, ly;

        CropView(Context c, Bitmap b) {
            super(c);
            bmp = b; dp = c.getResources().getDisplayMetrics().density; slop = 30 * dp; min = 56 * dp;
            dim.setColor(Color.argb(158, 0, 0, 0));
            line.setStyle(Paint.Style.STROKE); line.setStrokeWidth(2 * dp); line.setColor(Color.parseColor("#C2B3FF"));
            dot.setColor(Color.parseColor("#C2B3FF")); ring.setStyle(Paint.Style.STROKE); ring.setStrokeWidth(3 * dp); ring.setColor(Color.parseColor("#1A1233"));
        }

        @Override protected void onSizeChanged(int w, int h, int ow, int oh) {
            float top = 130 * dp, bottom = 110 * dp, side = 20 * dp;
            float aw = w - 2 * side, ah = Math.max(100 * dp, h - top - bottom);
            float s = Math.min(aw / bmp.getWidth(), ah / bmp.getHeight());
            float iw = bmp.getWidth() * s, ih = bmp.getHeight() * s;
            RectF n = new RectF(w / 2f - iw / 2, top + (ah - ih) / 2, w / 2f + iw / 2, top + (ah - ih) / 2 + ih);
            if (!init) { box.set(n); init = true; }
            else if (img.width() > 0) {
                float kx = n.width() / img.width(), ky = n.height() / img.height();
                box.set(n.left + (box.left - img.left) * kx, n.top + (box.top - img.top) * ky, n.left + (box.right - img.left) * kx, n.top + (box.bottom - img.top) * ky);
            }
            img.set(n);
        }

        private boolean full() { return box.width() >= img.width() - 1 && box.height() >= img.height() - 1; }

        @Override protected void onDraw(Canvas c) {
            c.drawBitmap(bmp, null, img, null);
            Path p = new Path(); p.setFillType(Path.FillType.EVEN_ODD);
            p.addRect(0, 0, getWidth(), getHeight(), Path.Direction.CW); p.addRect(box, Path.Direction.CW);
            c.drawPath(p, dim);
            c.drawRect(box, line);
            float[] xs = { box.left, box.centerX(), box.right }, ys = { box.top, box.centerY(), box.bottom };
            int[][] pts = { {0,0},{1,0},{2,0},{2,1},{2,2},{1,2},{0,2},{0,1} };
            for (int[] q : pts) { c.drawCircle(xs[q[0]], ys[q[1]], 11 * dp, dot); c.drawCircle(xs[q[0]], ys[q[1]], 11 * dp, ring); }
            if (onChange != null) onChange.on(full());
        }

        @Override public boolean onTouchEvent(MotionEvent e) {
            float x = e.getX(), y = e.getY();
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN: {
                    boolean nl = Math.abs(x - box.left) < slop, nr = Math.abs(x - box.right) < slop, nt = Math.abs(y - box.top) < slop, nb = Math.abs(y - box.bottom) < slop;
                    boolean inX = x > box.left - slop && x < box.right + slop, inY = y > box.top - slop && y < box.bottom + slop;
                    gl = gr = gt = gb = false; mode = 0;
                    if ((nl || nr) && (nt || nb)) { gl = nl; gr = nr && !nl; gt = nt; gb = nb && !nt; mode = 2; }
                    else if (nl && inY) { gl = true; mode = 2; }
                    else if (nr && inY) { gr = true; mode = 2; }
                    else if (nt && inX) { gt = true; mode = 2; }
                    else if (nb && inX) { gb = true; mode = 2; }
                    else if (box.contains(x, y)) mode = 1;
                    lx = x; ly = y;
                    getParent().requestDisallowInterceptTouchEvent(true);
                    return true;
                }
                case MotionEvent.ACTION_MOVE: {
                    float dx = x - lx, dy = y - ly; lx = x; ly = y;
                    if (mode == 1) {
                        float w = box.width(), h = box.height();
                        float l = Math.min(Math.max(img.left, box.left + dx), img.right - w);
                        float t = Math.min(Math.max(img.top, box.top + dy), img.bottom - h);
                        box.set(l, t, l + w, t + h);
                    } else if (mode == 2) {
                        if (gl) box.left = Math.min(Math.max(img.left, box.left + dx), box.right - min);
                        if (gr) box.right = Math.max(Math.min(img.right, box.right + dx), box.left + min);
                        if (gt) box.top = Math.min(Math.max(img.top, box.top + dy), box.bottom - min);
                        if (gb) box.bottom = Math.max(Math.min(img.bottom, box.bottom + dy), box.top + min);
                    }
                    invalidate();
                    return true;
                }
                default: mode = 0; return true;
            }
        }

        Bitmap cropped() {
            if (full()) return bmp;
            float k = bmp.getWidth() / img.width();
            int l = Math.max(0, Math.round((box.left - img.left) * k)), t = Math.max(0, Math.round((box.top - img.top) * k));
            int w = Math.min(bmp.getWidth() - l, Math.round(box.width() * k)), h = Math.min(bmp.getHeight() - t, Math.round(box.height() * k));
            return Bitmap.createBitmap(bmp, l, t, Math.max(1, w), Math.max(1, h));
        }
    }
}
