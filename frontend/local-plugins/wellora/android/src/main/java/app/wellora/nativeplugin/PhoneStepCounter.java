package app.wellora.nativeplugin;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.SystemClock;

import org.json.JSONObject;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/**
 * Steps from the phone's own hardware step counter (TYPE_STEP_COUNTER). It works on every Android version, including
 * Android 12 and older where Health Connect is not built in, and it keeps counting while Wellora is closed.
 *
 * The sensor only reports a running total since the phone last booted, so a day's steps are the difference between two
 * readings. An hourly alarm records a reading so the day's baseline is close to midnight even if the app was not opened.
 */
final class PhoneStepCounter {
    private PhoneStepCounter() {}

    private static final String PREFS = "wellora_phone_steps";
    private static final long REBOOT_SLACK_MS = 120_000;

    static boolean hasSensor(Context ctx) {
        SensorManager sm = (SensorManager) ctx.getSystemService(Context.SENSOR_SERVICE);
        return sm != null && sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) != null;
    }

    /** One reading of the running total, or -1 when there is no sensor or no permission. Blocking: call off the main thread. */
    static long readCounter(Context ctx, long timeoutMs) {
        final SensorManager sm = (SensorManager) ctx.getSystemService(Context.SENSOR_SERVICE);
        if (sm == null) return -1;
        Sensor sensor = sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
        if (sensor == null) return -1;
        final long[] value = { -1 };
        final CountDownLatch latch = new CountDownLatch(1);
        SensorEventListener l = new SensorEventListener() {
            @Override public void onSensorChanged(SensorEvent e) {
                if (e.values != null && e.values.length > 0) { value[0] = (long) e.values[0]; latch.countDown(); }
            }
            @Override public void onAccuracyChanged(Sensor s, int accuracy) {}
        };
        try {
            if (!sm.registerListener(l, sensor, SensorManager.SENSOR_DELAY_UI)) return -1;
            latch.await(timeoutMs, TimeUnit.MILLISECONDS);
        } catch (SecurityException | InterruptedException e) {
            return -1; // permission missing or interrupted
        } finally {
            sm.unregisterListener(l);
        }
        return value[0];
    }

    // While Wellora is on screen, one listener stays registered so the count follows every step (a one-shot read per
    // poll can come back empty or late, which is what left the counter stuck at zero while walking).
    private static volatile long liveCounter = -1;
    private static volatile long liveAt = 0;
    private static SensorEventListener liveListener;
    private static SensorManager liveManager;
    private static long lastLiveSave = 0;

    /** Called after a reading has been saved, so the notification can follow the walk. */
    private static volatile Runnable onReading;

    static void setOnReading(Runnable r) { onReading = r; }

    static synchronized void startLive(final Context ctx) {
        if (liveListener == null) register(ctx);
    }

    /**
     * Registers a fresh listener and only then drops the old one, so the sensor is never left without one. Some phones
     * (Xiaomi among them) stop feeding a listener once the app is swiped away, while still reporting it as registered.
     */
    static synchronized void restartLive(final Context ctx) {
        SensorEventListener old = liveListener;
        SensorManager oldManager = liveManager;
        if (register(ctx) && old != null) oldManager.unregisterListener(old);
    }

    private static boolean register(final Context ctx) {
        final Context app = ctx.getApplicationContext();
        SensorManager sm = (SensorManager) app.getSystemService(Context.SENSOR_SERVICE);
        if (sm == null) return false;
        Sensor sensor = sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
        if (sensor == null) return false;
        SensorEventListener l = new SensorEventListener() {
            @Override public void onSensorChanged(SensorEvent e) {
                if (e.values == null || e.values.length == 0) return;
                liveCounter = (long) e.values[0];
                liveAt = SystemClock.elapsedRealtime();
                long now = liveAt;
                if (now - lastLiveSave > 5000) {
                    lastLiveSave = now;
                    sample(app, liveCounter);
                    Runnable r = onReading;
                    if (r != null) r.run();
                }
            }
            @Override public void onAccuracyChanged(Sensor s, int accuracy) {}
        };
        try {
            if (sm.registerListener(l, sensor, SensorManager.SENSOR_DELAY_FASTEST, 0)) { liveListener = l; liveManager = sm; return true; }
        } catch (SecurityException ignored) { /* permission not granted yet */ }
        return false;
    }

    static synchronized void stopLive() {
        if (liveListener != null && liveManager != null) liveManager.unregisterListener(liveListener);
        liveListener = null; liveManager = null;
    }

    private static long bootTimeMs() {
        return System.currentTimeMillis() - SystemClock.elapsedRealtime();
    }

    /** Folds one reading into today's record. Returns today's steps so far, or -1 without a reading. */
    static long sample(Context ctx, long counter) { return sample(ctx, counter, false); }

    /** exactMidnight: the reading was taken right at the start of a new day, so it is that day's exact baseline. */
    static synchronized long sample(Context ctx, long counter, boolean exactMidnight) {
        if (counter < 0) return -1;
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        ZoneId zone = ZoneId.systemDefault();
        LocalDate today = LocalDate.now(zone);
        String key = "day_" + today;
        long dayStartMs = today.atStartOfDay(zone).toInstant().toEpochMilli();
        long boot = bootTimeMs();
        try {
            String raw = sp.getString(key, null);
            JSONObject s;
            if (raw == null) {
                s = new JSONObject();
                // Phone restarted today: the counter began at zero after midnight, so all of it is today's.
                long base = counter;
                if (boot >= dayStartMs) base = 0;
                else if (!exactMidnight) {
                    // The app was not running at midnight. The sensor kept counting anyway, so start from the last reading we
                    // saw late yesterday (same boot) instead of from now, otherwise everything walked while closed is lost.
                    long lc = sp.getLong("latest_c", -1), la = sp.getLong("latest_at", 0), lb = sp.getLong("latest_boot", 0);
                    boolean sameBoot = Math.abs(lb - boot) <= REBOOT_SLACK_MS;
                    if (lc >= 0 && sameBoot && lc <= counter && la >= dayStartMs - 10L * 3600_000L && la < dayStartMs) base = lc;
                }
                s.put("base", base);
                s.put("carry", 0);
                s.put("boot", boot);
            } else {
                s = new JSONObject(raw);
                if (Math.abs(boot - s.getLong("boot")) > REBOOT_SLACK_MS || counter < s.getLong("last")) {
                    // Restarted since the last reading: bank what was counted before, start from zero again.
                    s.put("carry", s.getLong("carry") + Math.max(0, s.getLong("last") - s.getLong("base")));
                    s.put("base", 0);
                    s.put("boot", boot);
                }
            }
            s.put("last", counter);
            sp.edit().putString(key, s.toString()).putLong("latest_c", counter).putLong("latest_at", System.currentTimeMillis()).putLong("latest_boot", boot).apply();
            return s.getLong("carry") + Math.max(0, counter - s.getLong("base"));
        } catch (Exception e) {
            return -1;
        }
    }

    /** When the sensor was last read (clock time), or 0 if never. */
    static long lastReadingAt(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getLong("latest_at", 0);
    }

    /** Today's steps as last recorded, without touching the sensor. -1 when nothing is recorded yet. */
    static long recordedToday(Context ctx) {
        String raw = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("day_" + LocalDate.now(ZoneId.systemDefault()), null);
        if (raw == null) return -1;
        try { JSONObject s = new JSONObject(raw); return s.getLong("carry") + Math.max(0, s.getLong("last") - s.getLong("base")); } catch (Exception e) { return -1; }
    }

    /** Steps for a day: a fresh reading for today, whatever was recorded for an earlier day. -1 when unknown. */
    static long steps(Context ctx, String dateStr) {
        ZoneId zone = ZoneId.systemDefault();
        LocalDate today = LocalDate.now(zone);
        LocalDate day = (dateStr == null || dateStr.isEmpty()) ? today : LocalDate.parse(dateStr);
        if (day.equals(today)) {
            long c = (liveCounter >= 0 && SystemClock.elapsedRealtime() - liveAt < 15000) ? liveCounter : readCounter(ctx, 2500);
            long n = sample(ctx, c);
            if (n >= 0) return n;
            // no fresh reading: show what was recorded earlier today rather than dropping to zero
            String raw0 = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("day_" + day, null);
            if (raw0 == null) return -1;
            try { JSONObject s0 = new JSONObject(raw0); return s0.getLong("carry") + Math.max(0, s0.getLong("last") - s0.getLong("base")); } catch (Exception e) { return -1; }
        }
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String raw = sp.getString("day_" + day, null);
        if (raw == null) return 0;
        try {
            JSONObject s = new JSONObject(raw);
            return s.getLong("carry") + Math.max(0, s.getLong("last") - s.getLong("base"));
        } catch (Exception e) {
            return 0;
        }
    }

    /** Hourly reading in the background, so the day's baseline sits near midnight. Safe to call repeatedly. */
    static void scheduleSnapshots(Context ctx) {
        try {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent i = new Intent(ctx, StepSnapshotReceiver.class);
            PendingIntent pi = PendingIntent.getBroadcast(ctx, 7301, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            long at = System.currentTimeMillis() + 30 * 60_000L;
            // one-shot that works in Doze; the receiver re-arms it each time it fires (setInexactRepeating is deferred a lot by MIUI)
            if (android.os.Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            else am.set(AlarmManager.RTC_WAKEUP, at, pi);
        } catch (Exception ignored) { /* a missed snapshot only makes the day's start less exact */ }
    }
}
