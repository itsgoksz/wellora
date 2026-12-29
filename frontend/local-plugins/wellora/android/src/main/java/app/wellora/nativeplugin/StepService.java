package app.wellora.nativeplugin;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;

import java.text.NumberFormat;
import java.util.Date;

/**
 * Keeps one step-sensor listener registered after Wellora is swiped away. Many phones only count steps while some app is
 * listening, so without this the steps walked after the app is killed are never counted. Android requires a visible
 * notification for this. A "Force stop" from system settings still ends it until the app is opened again.
 */
public class StepService extends Service {
    private static final String CHANNEL = "wellora_steps";
    private static final int ID = 7302;
    private static final long REFRESH_MS = 30_000;

    static volatile boolean running = false;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable refresh = new Runnable() {
        @Override public void run() {
            PhoneStepCounter.restartLive(StepService.this);
            show();
            handler.postDelayed(this, REFRESH_MS);
        }
    };

    // The timer above sleeps with the phone, so also catch up the moment the screen is looked at.
    private final BroadcastReceiver screen = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            handler.removeCallbacks(refresh);
            handler.post(refresh);
        }
    };
    private boolean screenRegistered = false;

    private void show() {
        if (!running) return;
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(ID, notification());
        StepWidgetProvider.push(this);
    }

    static boolean allowed(Context ctx) {
        return Build.VERSION.SDK_INT < 29 || ctx.checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED;
    }

    static void start(Context ctx) {
        if (!PhoneStepCounter.hasSensor(ctx) || !allowed(ctx)) return;
        try {
            Intent i = new Intent(ctx, StepService.class);
            if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i); else ctx.startService(i);
        } catch (Exception ignored) {
            // Android 12+ can refuse a start from the background; the next app open starts it
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                NotificationChannel c = new NotificationChannel(CHANNEL, "Step counting", NotificationManager.IMPORTANCE_LOW);
                c.setShowBadge(false);
                if (nm != null) nm.createNotificationChannel(c);
            }
            if (Build.VERSION.SDK_INT >= 34) startForeground(ID, notification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH);
            else startForeground(ID, notification());
        } catch (Exception e) {
            stopSelf(); // permission withdrawn or start not allowed
            return START_NOT_STICKY;
        }
        running = true;
        PhoneStepCounter.setOnReading(() -> handler.post(this::show));
        if (!screenRegistered) {
            IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_ON);
            f.addAction(Intent.ACTION_USER_PRESENT);
            if (Build.VERSION.SDK_INT >= 33) registerReceiver(screen, f, Context.RECEIVER_NOT_EXPORTED); else registerReceiver(screen, f);
            screenRegistered = true;
        }
        handler.removeCallbacks(refresh);
        handler.post(refresh);
        return START_STICKY;
    }

    private Notification notification() {
        long steps = PhoneStepCounter.recordedToday(this);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        b.setSmallIcon(R.drawable.ic_stat_steps)
            .setContentTitle(steps < 0 ? "Counting your steps" : NumberFormat.getIntegerInstance().format(steps) + " steps today")
            .setContentText(status())
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setShowWhen(false);
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        if (open != null) b.setContentIntent(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        return b.build();
    }

    /** The time of the last sensor reading shows at a glance whether the phone is still letting Wellora count. */
    private String status() {
        long at = PhoneStepCounter.lastReadingAt(this);
        if (at <= 0) return "Waiting for your first steps";
        return "Last updated " + android.text.format.DateFormat.getTimeFormat(this).format(new Date(at));
    }

    /** Swiped away from the recent apps: listen afresh straight away. */
    @Override
    public void onTaskRemoved(Intent rootIntent) {
        handler.removeCallbacks(refresh);
        handler.postDelayed(refresh, 1000);
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        running = false;
        handler.removeCallbacks(refresh);
        PhoneStepCounter.setOnReading(null);
        if (screenRegistered) { unregisterReceiver(screen); screenRegistered = false; }
        PhoneStepCounter.stopLive();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}
