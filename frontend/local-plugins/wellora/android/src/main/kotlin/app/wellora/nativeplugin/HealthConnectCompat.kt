package app.wellora.nativeplugin

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.BodyFatRecord
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.LeanBodyMassRecord
import androidx.health.connect.client.records.RestingHeartRateRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import kotlinx.coroutines.runBlocking
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

/**
 * Health Connect for Android 13 and older (Android 9+), through Google's Health Connect app from Play Store.
 * Android 14+ has it built in and is read by HealthConnectReader instead.
 * Blocking calls: run off the main thread.
 */
object HealthConnectCompat {
    private const val PROVIDER = "com.google.android.apps.healthdata"

    val readPermissions: Set<String> = setOf(
        HealthPermission.getReadPermission(StepsRecord::class),
        HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class),
        HealthPermission.getReadPermission(DistanceRecord::class),
        HealthPermission.getReadPermission(RestingHeartRateRecord::class),
        HealthPermission.getReadPermission(SleepSessionRecord::class),
        HealthPermission.getReadPermission(WeightRecord::class),
        HealthPermission.getReadPermission(BodyFatRecord::class),
        HealthPermission.getReadPermission(LeanBodyMassRecord::class),
        HealthPermission.getReadPermission(ExerciseSessionRecord::class),
        HealthPermission.getReadPermission(HeartRateRecord::class),
    )

    /** "available" | "update_required" (app installed but too old, or needs enabling) | "unavailable" (not installed) */
    @JvmStatic
    fun status(ctx: Context): String = try {
        when (HealthConnectClient.getSdkStatus(ctx, PROVIDER)) {
            HealthConnectClient.SDK_AVAILABLE -> "available"
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "update_required"
            else -> "unavailable"
        }
    } catch (e: Exception) { "unavailable" }

    @JvmStatic
    fun hasAllPermissions(ctx: Context): Boolean = grantedPermissions(ctx).containsAll(readPermissions)

    @JvmStatic
    fun hasAnyPermission(ctx: Context): Boolean = grantedPermissions(ctx).any { it in readPermissions }

    @JvmStatic
    fun grantedPermissions(ctx: Context): Set<String> = try {
        runBlocking { HealthConnectClient.getOrCreate(ctx).permissionController.getGrantedPermissions() }
    } catch (e: Exception) { emptySet() }

    /** The system screen that asks for the read permissions (launch it for a result, then call grantedPermissions). */
    @JvmStatic
    fun permissionIntent(ctx: Context): Intent =
        PermissionController.createRequestPermissionResultContract().createIntent(ctx, readPermissions)

    /** Opens the Play Store page of the Health Connect app (to install or update it). */
    @JvmStatic
    fun installIntent(): Intent = Intent(
        Intent.ACTION_VIEW,
        Uri.parse("market://details?id=$PROVIDER&url=healthconnect%3A%2F%2Fonboarding")
    ).setPackage("com.android.vending").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

    private fun label(type: Int): String = when (type) {
        ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING, ExerciseSessionRecord.EXERCISE_TYPE_WEIGHTLIFTING -> "Strength Training"
        ExerciseSessionRecord.EXERCISE_TYPE_RUNNING -> "Running"
        ExerciseSessionRecord.EXERCISE_TYPE_WALKING -> "Walking"
        ExerciseSessionRecord.EXERCISE_TYPE_BIKING -> "Cycling"
        ExerciseSessionRecord.EXERCISE_TYPE_YOGA -> "Yoga"
        ExerciseSessionRecord.EXERCISE_TYPE_HIGH_INTENSITY_INTERVAL_TRAINING -> "HIIT"
        else -> "Workout"
    }

    /** One day's summary in the same shape the other readers return. Metrics without permission are left out. */
    @JvmStatic
    fun read(ctx: Context, dateStr: String?): JSObject {
        val client = HealthConnectClient.getOrCreate(ctx)
        val zone = ZoneId.systemDefault()
        val day = if (dateStr.isNullOrEmpty()) LocalDate.now(zone) else LocalDate.parse(dateStr)
        val start = day.atStartOfDay(zone).toInstant()
        var end = day.plusDays(1).atStartOfDay(zone).toInstant()
        if (end.isAfter(Instant.now())) end = Instant.now()
        val origins = linkedSetOf<String>()

        fun <T : Any> metric(range: TimeRangeFilter, m: androidx.health.connect.client.aggregate.AggregateMetric<T>): T? = try {
            val r = runBlocking { client.aggregate(AggregateRequest(setOf(m), range)) }
            r.dataOrigins.forEach { origins.add(it.packageName) }
            r[m]
        } catch (e: Exception) { null } // a denied permission means "no data" for that metric, not a failed sync

        val today = TimeRangeFilter.between(start, end)
        val out = JSObject()
        out.put("device_name", "Health Connect")
        out.put("device_model", "Health Connect")
        out.put("is_apple_watch", false)
        out.put("source", "health_connect")
        out.put("workouts", JSArray())
        out.put("gym_detected", false)

        out.put("steps", metric(today, StepsRecord.COUNT_TOTAL) ?: 0L)
        metric(today, ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL)?.let { out.put("active_calories", Math.round(it.inKilocalories)) } ?: out.put("active_calories", 0)
        metric(today, DistanceRecord.DISTANCE_TOTAL)?.let { out.put("distance_km", Math.round(it.inMeters / 10.0) / 100.0) } ?: out.put("distance_km", 0)
        metric(today, RestingHeartRateRecord.BPM_AVG)?.let { if (it > 0) out.put("resting_heart_rate", it) }

        // Sleep: the night that ended on this day (previous 18:00 to this day's 18:00)
        val night = TimeRangeFilter.between(
            day.minusDays(1).atTime(18, 0).atZone(zone).toInstant(),
            day.atTime(18, 0).atZone(zone).toInstant()
        )
        metric(night, SleepSessionRecord.SLEEP_DURATION_TOTAL)?.let {
            val hours = Math.round(it.toMillis() / 360000.0) / 10.0
            if (hours > 0) out.put("sleep_hours", hours)
        }

        // Latest weight in the last 30 days
        try {
            val now = Instant.now()
            val w = runBlocking {
                client.readRecords(ReadRecordsRequest(WeightRecord::class, TimeRangeFilter.between(now.minusSeconds(30L * 86400), now))).records
            }.maxByOrNull { it.time }
            if (w != null) {
                out.put("weight_kg", Math.round(w.weight.inKilograms * 10.0) / 10.0)
                out.put("weight_source", "Health Connect")
            }
        } catch (e: Exception) { /* no weight permission */ }

        // Body composition from a smart scale's app, same 30 days
        val month = Instant.now().let { TimeRangeFilter.between(it.minusSeconds(30L * 86400), it) }
        try {
            runBlocking { client.readRecords(ReadRecordsRequest(BodyFatRecord::class, month)).records }.maxByOrNull { it.time }
                ?.percentage?.value?.takeIf { it > 0 }?.let { out.put("body_fat_pct", Math.round(it * 10.0) / 10.0) }
        } catch (e: Exception) { /* no body fat permission */ }
        try {
            runBlocking { client.readRecords(ReadRecordsRequest(LeanBodyMassRecord::class, month)).records }.maxByOrNull { it.time }
                ?.mass?.inKilograms?.takeIf { it > 0 }?.let { out.put("lean_mass_kg", Math.round(it * 10.0) / 10.0) }
        } catch (e: Exception) { /* no lean mass permission */ }

        // Exercise sessions (Hevy, Fitbit, Samsung Health...), newest first, in the iOS workout shape
        try {
            val sessions = runBlocking {
                client.readRecords(ReadRecordsRequest(ExerciseSessionRecord::class, today)).records
            }.sortedByDescending { it.startTime }
            val workouts = JSArray()
            for (s in sessions) {
                val span = TimeRangeFilter.between(s.startTime, s.endTime)
                val sec = s.endTime.epochSecond - s.startTime.epochSecond
                val pkg = s.metadata.dataOrigin.packageName
                origins.add(pkg)
                val w = JSObject()
                w.put("id", s.metadata.id)
                w.put("label", s.title?.takeIf { it.isNotBlank() } ?: label(s.exerciseType))
                w.put("duration_sec", sec)
                w.put("duration_min", Math.round(sec / 60.0))
                w.put("start_time", s.startTime.toString())
                w.put("end_time", s.endTime.toString())
                w.put("source", if (pkg.contains("hevy")) "Hevy" else "Health Connect")
                w.put("hr_series", JSArray())
                metric(span, ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL)?.let { w.put("active_kcal", Math.floor(it.inKilocalories).toLong()) }
                metric(span, HeartRateRecord.BPM_AVG)?.let { w.put("avg_hr", it) }
                metric(span, HeartRateRecord.BPM_MAX)?.let { w.put("peak_hr", it) }
                workouts.put(w)
            }
            out.put("workouts", workouts)
            out.put("gym_detected", workouts.length() > 0)
        } catch (e: Exception) { /* no exercise permission */ }

        val arr = JSArray()
        origins.forEach { arr.put(it) }
        out.put("origin_packages", arr)

        // Name the watch that wrote recent heart rate or steps, when its app records which device it was
        val week = TimeRangeFilter.between(Instant.now().minusSeconds(7L * 86400), Instant.now())
        val watch = try {
            runBlocking {
                client.readRecords(ReadRecordsRequest(HeartRateRecord::class, week, ascendingOrder = false, pageSize = 100)).records.map { it.metadata.device } +
                    client.readRecords(ReadRecordsRequest(StepsRecord::class, week, ascendingOrder = false, pageSize = 100)).records.map { it.metadata.device }
            }.firstOrNull { it?.type == androidx.health.connect.client.records.metadata.Device.TYPE_WATCH }
        } catch (e: Exception) { null }
        if (watch != null) {
            val name = "${watch.manufacturer ?: ""} ${watch.model ?: ""}".trim().ifEmpty { "Watch" }
            out.put("device_name", name)
            out.put("device_model", name)
            out.put("is_watch", true)
        }
        return out
    }
}
