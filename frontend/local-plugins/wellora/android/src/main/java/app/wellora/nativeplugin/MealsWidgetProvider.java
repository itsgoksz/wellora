package app.wellora.nativeplugin;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.net.Uri;
import android.os.Bundle;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Home-screen widget: today's three main meals, each one tap from being logged. The app writes the numbers. */
public class MealsWidgetProvider extends AppWidgetProvider {
    private static final String[] SLOTS = {"breakfast", "lunch", "dinner"};
    private static final int[] CELLS = {R.id.widget_meals_breakfast, R.id.widget_meals_lunch, R.id.widget_meals_dinner};
    private static final int[] NAMES = {R.id.widget_meals_breakfast_name, R.id.widget_meals_lunch_name, R.id.widget_meals_dinner_name};
    private static final int[] VALUES = {R.id.widget_meals_breakfast_value, R.id.widget_meals_lunch_value, R.id.widget_meals_dinner_value};

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) { push(context); }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) { push(context); }

    static void save(Context ctx, String state) {
        ctx.getSharedPreferences(WidgetArt.PREFS, Context.MODE_PRIVATE).edit().putString("meals", state).apply();
        push(ctx);
    }

    static void push(Context ctx) {
        AppWidgetManager manager = AppWidgetManager.getInstance(ctx);
        if (manager == null) return;
        int[] ids = manager.getAppWidgetIds(new ComponentName(ctx, MealsWidgetProvider.class));
        if (ids.length == 0) return;

        JSONObject state;
        try { state = new JSONObject(ctx.getSharedPreferences(WidgetArt.PREFS, Context.MODE_PRIVATE).getString("meals", "{}")); }
        catch (Exception e) { state = new JSONObject(); }
        // numbers from another day mean nothing has been logged yet today
        boolean today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()).equals(state.optString("date"));
        JSONObject slots = today ? state.optJSONObject("slots") : null;
        NumberFormat nf = NumberFormat.getIntegerInstance();
        String total = nf.format(today ? state.optInt("total") : 0) + " of " + nf.format(state.optInt("goal", 2000)) + " kcal";

        JSONObject cfg = WidgetArt.config(ctx);
        int ink = WidgetArt.ink(cfg);
        float density = ctx.getResources().getDisplayMetrics().density;
        for (int id : ids) {
            Bundle o = manager.getAppWidgetOptions(id);
            int wDp = Math.max(180, o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 300));
            int hDp = Math.max(90, o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 130));
            float scale = Math.min(density, 640f / Math.max(wDp, hDp));
            Bitmap art = Bitmap.createBitmap(Math.round(wDp * scale), Math.round(hDp * scale), Bitmap.Config.ARGB_8888);
            int accent = WidgetArt.background(new Canvas(art), cfg, new java.io.File(ctx.getFilesDir(), WidgetArt.PHOTO), art.getWidth(), art.getHeight(), 24 * scale);

            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_meals);
            v.setImageViewBitmap(R.id.widget_meals_art, art);
            v.setTextViewText(R.id.widget_meals_total, total);
            v.setTextColor(R.id.widget_meals_total, ink);
            v.setOnClickPendingIntent(R.id.widget_meals_root, open(ctx, null, 20));
            for (int i = 0; i < SLOTS.length; i++) {
                boolean logged = slots != null && slots.has(SLOTS[i]);
                v.setTextViewText(VALUES[i], logged ? nf.format(slots.optInt(SLOTS[i])) : "+ Log");
                v.setTextColor(VALUES[i], logged ? ink : accent);
                v.setTextColor(NAMES[i], (ink & 0x00FFFFFF) | 0xB3000000);
                v.setOnClickPendingIntent(CELLS[i], open(ctx, SLOTS[i], 21 + i));
            }
            manager.updateAppWidget(id, v);
        }
    }

    /** Opens the app on logging that meal; without a meal it just opens the app. */
    private static PendingIntent open(Context ctx, String slot, int code) {
        Intent i = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        if (i == null) i = new Intent();
        if (slot != null) i = new Intent(Intent.ACTION_VIEW, Uri.parse("app.wellora.ios://log?slot=" + slot)).setComponent(i.getComponent()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(ctx, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
