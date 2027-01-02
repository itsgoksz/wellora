package app.wellora.nativeplugin;

import android.content.Context;
import android.health.connect.AggregateRecordsRequest;
import android.health.connect.AggregateRecordsResponse;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.ReadRecordsRequestUsingFilters;
import android.health.connect.ReadRecordsResponse;
import android.health.connect.TimeInstantRangeFilter;
import android.health.connect.datatypes.ActiveCaloriesBurnedRecord;
import android.health.connect.datatypes.BodyFatRecord;
import android.health.connect.datatypes.Device;
import android.health.connect.datatypes.DistanceRecord;
import android.health.connect.datatypes.ExerciseSessionRecord;
import android.health.connect.datatypes.ExerciseSessionType;
import android.health.connect.datatypes.HeartRateRecord;
import android.health.connect.datatypes.InstantRecord;
import android.health.connect.datatypes.LeanBodyMassRecord;
import android.health.connect.datatypes.RestingHeartRateRecord;
import android.health.connect.datatypes.SleepSessionRecord;
import android.health.connect.datatypes.StepsRecord;
import android.health.connect.datatypes.WeightRecord;
import android.os.OutcomeReceiver;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;

import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/** Reads one day of activity from Health Connect (framework API, Android 14+). Blocking: call off the main thread. */
final class HealthConnectReader {
    private HealthConnectReader() {}

    /** Package names of the apps that wrote the data read in this call (Fitbit, Samsung Health, Mi Fitness...). */
    private static final Set<String> ORIGINS = ConcurrentHashMap.newKeySet();

    static JSObject read(Context ctx, String dateStr) throws Exception {
        HealthConnectManager mgr = (HealthConnectManager) ctx.getSystemService(Context.HEALTHCONNECT_SERVICE);
        if (mgr == null) throw new Exception("Health Connect is not available on this device");

        ZoneId zone = ZoneId.systemDefault();
        LocalDate day = (dateStr != null && !dateStr.isEmpty()) ? LocalDate.parse(dateStr) : LocalDate.now(zone);
        Instant start = day.atStartOfDay(zone).toInstant();
        Instant end = day.plusDays(1).atStartOfDay(zone).toInstant();
        if (end.isAfter(Instant.now())) end = Instant.now();
        TimeInstantRangeFilter today = new TimeInstantRangeFilter.Builder().setStartTime(start).setEndTime(end).build();

        ORIGINS.clear();
        JSObject out = new JSObject();
        out.put("device_name", "Health Connect");
        out.put("device_model", "Health Connect");
        out.put("is_apple_watch", false);
        out.put("source", "health_connect");
        out.put("workouts", new JSArray());
        out.put("gym_detected", false);

        Long steps = aggLong(mgr, today, StepsRecord.STEPS_COUNT_TOTAL);
        out.put("steps", steps == null ? 0 : steps);

        android.health.connect.datatypes.units.Energy kcal = aggregate(mgr, today, ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL);
        out.put("active_calories", kcal == null ? 0 : Math.round(kcal.getInCalories() / 1000.0));

        android.health.connect.datatypes.units.Length dist = aggregate(mgr, today, DistanceRecord.DISTANCE_TOTAL);
        out.put("distance_km", dist == null ? 0 : Math.round(dist.getInMeters() / 10.0) / 100.0);

        Long rhr = aggLong(mgr, today, RestingHeartRateRecord.BPM_AVG);
        if (rhr != null && rhr > 0) out.put("resting_heart_rate", rhr);

        // Sleep: the night that ended on this day (previous 18:00 → this day's 18:00).
        Instant sleepStart = day.minusDays(1).atTime(18, 0).atZone(zone).toInstant();
        Instant sleepEnd = day.atTime(18, 0).atZone(zone).toInstant();
        TimeInstantRangeFilter night = new TimeInstantRangeFilter.Builder().setStartTime(sleepStart).setEndTime(sleepEnd).build();
        Long sleepMs = aggLong(mgr, night, SleepSessionRecord.SLEEP_DURATION_TOTAL);
        if (sleepMs != null && sleepMs > 0) out.put("sleep_hours", Math.round(sleepMs / 360000.0) / 10.0);

        // Latest weight and body composition (from a smart scale's app) in the last 30 days.
        TimeInstantRangeFilter month = new TimeInstantRangeFilter.Builder()
            .setStartTime(Instant.now().minusSeconds(30L * 86400)).setEndTime(Instant.now()).build();
        WeightRecord latest = latest(mgr, WeightRecord.class, month);
        if (latest != null) {
            out.put("weight_kg", Math.round((latest.getWeight().getInGrams() / 1000.0) * 10.0) / 10.0);
            out.put("weight_source", "Health Connect");
        }
        BodyFatRecord fat = latest(mgr, BodyFatRecord.class, month);
        if (fat != null && fat.getPercentage().getValue() > 0) out.put("body_fat_pct", Math.round(fat.getPercentage().getValue() * 10.0) / 10.0);
        LeanBodyMassRecord lean = latest(mgr, LeanBodyMassRecord.class, month);
        if (lean != null && lean.getMass().getInGrams() > 0) out.put("lean_mass_kg", Math.round(lean.getMass().getInGrams() / 100.0) / 10.0);
        JSArray workouts = workouts(mgr, today);
        out.put("workouts", workouts);
        out.put("gym_detected", workouts.length() > 0);

        JSArray origins = new JSArray();
        for (String pkg : ORIGINS) origins.put(pkg);
        out.put("origin_packages", origins);
        putWatch(mgr, out);
        return out;
    }

    /** Names the watch that wrote recent heart rate or steps, when its app records which device it was. */
    private static void putWatch(HealthConnectManager mgr, JSObject out) {
        TimeInstantRangeFilter week = new TimeInstantRangeFilter.Builder()
            .setStartTime(Instant.now().minusSeconds(7L * 86400)).setEndTime(Instant.now()).build();
        String name = watchName(mgr, HeartRateRecord.class, week);
        if (name == null) name = watchName(mgr, StepsRecord.class, week);
        if (name == null) return;
        out.put("device_name", name);
        out.put("device_model", name);
        out.put("is_watch", true);
    }

    private static <T extends android.health.connect.datatypes.Record> String watchName(
            HealthConnectManager mgr, Class<T> type, TimeInstantRangeFilter f) {
        try {
            ReadRecordsRequestUsingFilters<T> req = new ReadRecordsRequestUsingFilters.Builder<>(type)
                .setTimeRangeFilter(f).setAscending(false).setPageSize(100).build();
            final AtomicReference<ReadRecordsResponse<T>> res = new AtomicReference<>();
            final CountDownLatch latch = new CountDownLatch(1);
            mgr.readRecords(req, Executors.newSingleThreadExecutor(), new OutcomeReceiver<ReadRecordsResponse<T>, HealthConnectException>() {
                @Override public void onResult(ReadRecordsResponse<T> r) { res.set(r); latch.countDown(); }
                @Override public void onError(HealthConnectException e) { latch.countDown(); }
            });
            if (!latch.await(8, TimeUnit.SECONDS) || res.get() == null) return null;
            for (T record : res.get().getRecords()) {
                Device d = record.getMetadata().getDevice();
                if (d == null || d.getType() != Device.DEVICE_TYPE_WATCH) continue;
                String maker = d.getManufacturer() == null ? "" : d.getManufacturer();
                String model = d.getModel() == null ? "" : d.getModel();
                String name = (maker + " " + model).trim();
                return name.isEmpty() ? "Watch" : name;
            }
        } catch (Exception ignored) { /* no permission for this record type */ }
        return null;
    }

    /** The day's exercise sessions (Hevy, Fitbit, Samsung Health...), newest first, in the iOS workout shape. */
    private static JSArray workouts(HealthConnectManager mgr, TimeInstantRangeFilter f) {
        JSArray arr = new JSArray();
        try {
            ReadRecordsRequestUsingFilters<ExerciseSessionRecord> req =
                new ReadRecordsRequestUsingFilters.Builder<>(ExerciseSessionRecord.class).setTimeRangeFilter(f).build();
            final AtomicReference<ReadRecordsResponse<ExerciseSessionRecord>> res = new AtomicReference<>();
            final CountDownLatch latch = new CountDownLatch(1);
            mgr.readRecords(req, Executors.newSingleThreadExecutor(), new OutcomeReceiver<ReadRecordsResponse<ExerciseSessionRecord>, HealthConnectException>() {
                @Override public void onResult(ReadRecordsResponse<ExerciseSessionRecord> r) { res.set(r); latch.countDown(); }
                @Override public void onError(HealthConnectException e) { latch.countDown(); }
            });
            if (!latch.await(8, TimeUnit.SECONDS) || res.get() == null) return arr;
            java.util.List<ExerciseSessionRecord> list = new java.util.ArrayList<>(res.get().getRecords());
            list.sort((a, b) -> b.getStartTime().compareTo(a.getStartTime()));
            for (ExerciseSessionRecord s : list) {
                TimeInstantRangeFilter span = new TimeInstantRangeFilter.Builder().setStartTime(s.getStartTime()).setEndTime(s.getEndTime()).build();
                long sec = s.getEndTime().getEpochSecond() - s.getStartTime().getEpochSecond();
                String pkg = s.getMetadata().getDataOrigin().getPackageName();
                ORIGINS.add(pkg);
                JSObject w = new JSObject();
                w.put("id", s.getMetadata().getId());
                w.put("label", s.getTitle() != null && s.getTitle().length() > 0 ? s.getTitle().toString() : label(s.getExerciseType()));
                w.put("duration_sec", sec);
                w.put("duration_min", Math.round(sec / 60.0));
                w.put("start_time", s.getStartTime().toString());
                w.put("end_time", s.getEndTime().toString());
                w.put("source", pkg.contains("hevy") ? "Hevy" : "Health Connect");
                w.put("hr_series", new JSArray());
                try {
                    android.health.connect.datatypes.units.Energy e = aggregate(mgr, span, ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL);
                    if (e != null) w.put("active_kcal", (long) Math.floor(e.getInCalories() / 1000.0));
                    Long avg = aggregate(mgr, span, HeartRateRecord.BPM_AVG);
                    if (avg != null && avg > 0) w.put("avg_hr", avg);
                    Long max = aggregate(mgr, span, HeartRateRecord.BPM_MAX);
                    if (max != null && max > 0) w.put("peak_hr", max);
                } catch (Exception ignored) { /* calories and heart rate are optional */ }
                arr.put(w);
            }
        } catch (Exception ignored) { /* no exercise permission */ }
        return arr;
    }

    private static String label(int type) {
        if (type == ExerciseSessionType.EXERCISE_SESSION_TYPE_STRENGTH_TRAINING
            || type == ExerciseSessionType.EXERCISE_SESSION_TYPE_WEIGHTLIFTING) return "Strength Training";
        if (type == ExerciseSessionType.EXERCISE_SESSION_TYPE_RUNNING) return "Running";
        if (type == ExerciseSessionType.EXERCISE_SESSION_TYPE_WALKING) return "Walking";
        if (type == ExerciseSessionType.EXERCISE_SESSION_TYPE_BIKING) return "Cycling";
        if (type == ExerciseSessionType.EXERCISE_SESSION_TYPE_YOGA) return "Yoga";
        if (type == ExerciseSessionType.EXERCISE_SESSION_TYPE_HIGH_INTENSITY_INTERVAL_TRAINING) return "HIIT";
        return "Workout";
    }

    private static Long aggLong(HealthConnectManager mgr, TimeInstantRangeFilter f,
                                android.health.connect.datatypes.AggregationType<Long> type) throws Exception {
        return aggregate(mgr, f, type);
    }

    private static <T> T aggregate(HealthConnectManager mgr, TimeInstantRangeFilter f,
                                   android.health.connect.datatypes.AggregationType<T> type) throws Exception {
        AggregateRecordsRequest<T> req = new AggregateRecordsRequest.Builder<T>(f).addAggregationType(type).build();
        final AtomicReference<AggregateRecordsResponse<T>> res = new AtomicReference<>();
        final AtomicReference<Exception> err = new AtomicReference<>();
        final CountDownLatch latch = new CountDownLatch(1);
        mgr.aggregate(req, Executors.newSingleThreadExecutor(), new OutcomeReceiver<AggregateRecordsResponse<T>, HealthConnectException>() {
            @Override public void onResult(AggregateRecordsResponse<T> r) { res.set(r); latch.countDown(); }
            @Override public void onError(HealthConnectException e) { err.set(e); latch.countDown(); }
        });
        if (!latch.await(8, TimeUnit.SECONDS)) throw new Exception("timed out");
        // A denied permission surfaces as an error: treat that metric as "no data" rather than failing the whole sync.
        if (err.get() != null || res.get() == null) return null;
        try {
            for (android.health.connect.datatypes.DataOrigin o : res.get().getDataOrigins(type)) ORIGINS.add(o.getPackageName());
        } catch (Exception ignored) { /* origin info is optional */ }
        return res.get().get(type);
    }

    /** The newest record of one kind, or null when there is none or it may not be read. */
    private static <T extends InstantRecord> T latest(HealthConnectManager mgr, Class<T> type, TimeInstantRangeFilter f) throws Exception {
        ReadRecordsRequestUsingFilters<T> req = new ReadRecordsRequestUsingFilters.Builder<>(type).setTimeRangeFilter(f).build();
        final AtomicReference<ReadRecordsResponse<T>> res = new AtomicReference<>();
        final CountDownLatch latch = new CountDownLatch(1);
        try {
            mgr.readRecords(req, Executors.newSingleThreadExecutor(), new OutcomeReceiver<ReadRecordsResponse<T>, HealthConnectException>() {
                @Override public void onResult(ReadRecordsResponse<T> r) { res.set(r); latch.countDown(); }
                @Override public void onError(HealthConnectException e) { latch.countDown(); }
            });
        } catch (SecurityException e) { return null; }
        if (!latch.await(8, TimeUnit.SECONDS) || res.get() == null) return null;
        T best = null;
        for (T r : res.get().getRecords()) {
            if (best == null || r.getTime().isAfter(best.getTime())) best = r;
        }
        return best;
    }
}
