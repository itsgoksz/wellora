package app.wellora.nativeplugin;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

import java.text.NumberFormat;

/** Home-screen widget: today's steps from the phone's own counter. StepService pushes fresh numbers while it runs. */
public class StepWidgetProvider extends AppWidgetProvider {
    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, android.os.Bundle options) {
        push(context); // resized: redraw at the new shape
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        final PendingResult pending = goAsync();
        final Context app = context.getApplicationContext();
        new Thread(() -> {
            try {
                StepService.start(app);
                if (StepService.allowed(app)) PhoneStepCounter.sample(app, PhoneStepCounter.readCounter(app, 3000));
                push(app);
            } finally {
                pending.finish();
            }
        }).start();
    }

    @Override
    public void onDeleted(Context context, int[] ids) {
        for (int id : ids) {
            context.getSharedPreferences(WidgetArt.PREFS, Context.MODE_PRIVATE).edit().remove("config_" + id).apply();
            new java.io.File(context.getFilesDir(), "widget_photo_" + id + ".jpg").delete();
        }
    }

    /** Redraws every placed widget from the last recorded count. */
    static void push(Context ctx) {
        AppWidgetManager manager = AppWidgetManager.getInstance(ctx);
        if (manager == null) return;
        ComponentName me = new ComponentName(ctx, StepWidgetProvider.class);
        if (manager.getAppWidgetIds(me).length == 0) return;
        boolean ready = StepService.allowed(ctx) && PhoneStepCounter.hasSensor(ctx);
        long steps = Math.max(0, PhoneStepCounter.recordedToday(ctx));
        float density = ctx.getResources().getDisplayMetrics().density;
        Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        for (int id : manager.getAppWidgetIds(me)) {
            android.os.Bundle o = manager.getAppWidgetOptions(id);
            int wDp = Math.max(110, o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 160));
            int hDp = Math.max(110, o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 160));
            // widgets travel to the launcher as parcels, so keep the picture modest
            float scale = Math.min(density, 640f / Math.max(wDp, hDp));
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_steps);
            org.json.JSONObject cfg = WidgetArt.configFor(ctx, id);
            v.setImageViewBitmap(R.id.widget_steps_art, WidgetArt.draw(ctx, cfg, WidgetArt.photoFile(ctx, id), Math.round(wDp * scale), Math.round(hDp * scale), 24 * scale, steps, ready));
            v.setInt(R.id.widget_steps_edit, "setColorFilter", (WidgetArt.ink(cfg) & 0x00FFFFFF) | 0x99000000);
            // not every launcher offers "edit widget" on long press, so the widget carries its own button
            Intent edit = new Intent(ctx, WidgetConfigActivity.class)
                    .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
            v.setOnClickPendingIntent(R.id.widget_steps_edit, PendingIntent.getActivity(ctx, 1000 + id, edit, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            v.setContentDescription(R.id.widget_steps_art, ready ? NumberFormat.getIntegerInstance().format(steps) + " steps today" : "Open Wellora to start counting steps");
            if (open != null) v.setOnClickPendingIntent(R.id.widget_steps_root, PendingIntent.getActivity(ctx, 1, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            manager.updateAppWidget(id, v);
        }
    }
}
