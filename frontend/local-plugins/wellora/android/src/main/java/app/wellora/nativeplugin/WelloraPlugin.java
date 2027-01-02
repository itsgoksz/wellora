package app.wellora.nativeplugin;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Rect;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

import android.os.Build;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Android side of the "Wellora" native plugin. Only OCR is implemented here (the HealthKit / Apple Watch /
 * Sign in with Apple methods are iOS-only); calls to those still reject as "not implemented" on Android.
 */
@CapacitorPlugin(
    name = "Wellora",
    permissions = {
        @Permission(alias = "health", strings = {
            "android.permission.health.READ_STEPS",
            "android.permission.health.READ_ACTIVE_CALORIES_BURNED",
            "android.permission.health.READ_DISTANCE",
            "android.permission.health.READ_RESTING_HEART_RATE",
            "android.permission.health.READ_SLEEP",
            "android.permission.health.READ_WEIGHT",
            "android.permission.health.READ_BODY_FAT",
            "android.permission.health.READ_LEAN_BODY_MASS",
            "android.permission.health.READ_EXERCISE",
            "android.permission.health.READ_HEART_RATE"
        }),
        // Physical activity access: needed to read the phone's own step counter (Android 10 and newer)
        @Permission(alias = "activity", strings = { "android.permission.ACTIVITY_RECOGNITION" })
    }
)
public class WelloraPlugin extends Plugin {

    private static final int MAX_DIMENSION = 3000;

    private NativeActionSheet actionSheet;

    /** Saves the widget look chosen in Settings. photo: a data URL to use, "" to remove, absent to leave alone. */
    @PluginMethod
    public void setWidgetStyle(final PluginCall call) {
        final String config = call.getString("config", "{}");
        final String photo = call.getString("photo");
        new Thread(() -> {
            try {
                getContext().getSharedPreferences(WidgetArt.PREFS, android.content.Context.MODE_PRIVATE).edit().putString("config", config).commit();
                if (photo != null) {
                    java.io.File f = new java.io.File(getContext().getFilesDir(), WidgetArt.PHOTO);
                    if (photo.isEmpty()) f.delete();
                    else try (java.io.FileOutputStream out = new java.io.FileOutputStream(f)) {
                        out.write(Base64.decode(photo.substring(photo.indexOf(',') + 1), Base64.DEFAULT));
                    }
                }
                StepWidgetProvider.push(getContext());
                MealsWidgetProvider.push(getContext());
                call.resolve();
            } catch (Exception e) {
                call.reject("Could not save the widget style");
            }
        }).start();
    }

    /** Today's logged meals for the meals widget. */
    @PluginMethod
    public void setWidgetMeals(final PluginCall call) {
        MealsWidgetProvider.save(getContext(), call.getString("state", "{}"));
        call.resolve();
    }

    /** Android's own haptic effects (crisp and consistent across phones, and they follow the system touch-feedback setting). */
    @PluginMethod
    public void haptic(final PluginCall call) {
        final String t = call.getString("type", "light");
        if (getActivity() == null) { call.resolve(); return; }
        getActivity().runOnUiThread(() -> {
            try {
                int sdk = android.os.Build.VERSION.SDK_INT;
                int k;
                switch (t) {
                    case "heavy": k = android.view.HapticFeedbackConstants.LONG_PRESS; break;
                    case "medium": k = android.view.HapticFeedbackConstants.CONTEXT_CLICK; break;
                    case "success": k = sdk >= 30 ? android.view.HapticFeedbackConstants.CONFIRM : android.view.HapticFeedbackConstants.CONTEXT_CLICK; break;
                    case "error": k = sdk >= 30 ? android.view.HapticFeedbackConstants.REJECT : android.view.HapticFeedbackConstants.LONG_PRESS; break;
                    case "selection": k = sdk >= 34 ? android.view.HapticFeedbackConstants.SEGMENT_FREQUENT_TICK : android.view.HapticFeedbackConstants.CLOCK_TICK; break;
                    default: k = sdk >= 27 ? android.view.HapticFeedbackConstants.KEYBOARD_TAP : android.view.HapticFeedbackConstants.VIRTUAL_KEY;
                }
                getBridge().getWebView().performHapticFeedback(k);
            } catch (Exception ignored) { /* haptics are a nicety */ }
        });
        call.resolve();
    }

    /** Native bottom sheet. Events go to the page as "actionSheet" listeners: { type: "action", id } / { type: "close" }. */
    @PluginMethod
    public void presentActionSheet(final PluginCall call) {
        final com.getcapacitor.JSObject vmObj = call.getObject("vm");
        if (vmObj == null || getActivity() == null) { JSObject r = new JSObject(); r.put("ok", false); call.resolve(r); return; }
        getActivity().runOnUiThread(() -> {
            try {
                if (actionSheet == null) actionSheet = new NativeActionSheet();
                actionSheet.show(getActivity(), new org.json.JSONObject(vmObj.toString()), (type, id) -> {
                    JSObject e = new JSObject(); e.put("type", type); if (id != null) e.put("id", id);
                    notifyListeners("actionSheet", e);
                });
                JSObject r = new JSObject(); r.put("ok", true); call.resolve(r);
            } catch (Exception ex) { JSObject r = new JSObject(); r.put("ok", false); call.resolve(r); }
        });
    }

    @PluginMethod
    public void dismissActionSheet(final PluginCall call) {
        if (getActivity() != null) getActivity().runOnUiThread(() -> { if (actionSheet != null) actionSheet.dismiss(); });
        call.resolve();
    }

    /** Opens the phone's own "let this app run in the background" screens (Xiaomi autostart first, else battery settings). */
    @PluginMethod
    public void openBackgroundSettings(final PluginCall call) {
        android.content.Context c = getContext();
        String[][] tries = {
            { "com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity" },
            { "com.miui.powerkeeper", "com.miui.powerkeeper.ui.HiddenAppsConfigActivity" },
        };
        boolean opened = false;
        for (String[] t : tries) {
            try {
                android.content.Intent i = new android.content.Intent();
                i.setClassName(t[0], t[1]);
                if (t[1].contains("HiddenApps")) { i.putExtra("package_name", c.getPackageName()); i.putExtra("package_label", "Wellora"); }
                i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
                c.startActivity(i); opened = true; break;
            } catch (Exception ignored) { /* not a Xiaomi phone, or the screen moved */ }
        }
        if (!opened) {
            try {
                android.content.Intent i = new android.content.Intent(android.provider.Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
                c.startActivity(i); opened = true;
            } catch (Exception ignored) { /* fall through */ }
        }
        if (!opened) {
            try {
                android.content.Intent i = new android.content.Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:" + c.getPackageName()));
                i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
                c.startActivity(i); opened = true;
            } catch (Exception ignored) { /* nothing more to try */ }
        }
        JSObject r = new JSObject(); r.put("ok", opened); call.resolve(r);
    }

    /** Native screenshot cropper. Resolves { ok, cancelled, base64? } (PNG of the chosen area). */
    @PluginMethod
    public void cropImage(final PluginCall call) {
        String b64 = call.getString("base64");
        if (b64 == null) { JSObject r = new JSObject(); r.put("ok", false); call.resolve(r); return; }
        int comma = b64.indexOf(',');
        if (comma >= 0) b64 = b64.substring(comma + 1);
        byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
        final Bitmap bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
        if (bmp == null) { JSObject r = new JSObject(); r.put("ok", false); call.resolve(r); return; }
        getActivity().runOnUiThread(() -> NativeCropper.show(getActivity(), bmp, (out, cancelled) -> {
            JSObject r = new JSObject(); r.put("ok", true); r.put("cancelled", cancelled);
            if (!cancelled && out != null) {
                java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream();
                out.compress(Bitmap.CompressFormat.PNG, 100, bos);
                r.put("base64", Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP));
            }
            call.resolve(r);
        }));
    }

    /**
     * On-device OCR for order screenshots (Google ML Kit). Resolves { text } with one line per visual row,
     * so an item name on the left and its price on the right come back as a single line.
     */
    @PluginMethod
    public void recognizeText(final PluginCall call) {
        String base64 = call.getString("base64");
        if (base64 == null || base64.isEmpty()) {
            call.reject("Missing image base64");
            return;
        }
        final String payload = base64.contains("base64,") ? base64.substring(base64.indexOf("base64,") + 7) : base64;

        // Decoding a big screenshot can take a moment: keep it off the UI thread.
        new Thread(() -> {
            Bitmap bitmap;
            try {
                byte[] bytes = Base64.decode(payload.trim(), Base64.DEFAULT);
                BitmapFactory.Options bounds = new BitmapFactory.Options();
                bounds.inJustDecodeBounds = true;
                BitmapFactory.decodeByteArray(bytes, 0, bytes.length, bounds);
                BitmapFactory.Options opts = new BitmapFactory.Options();
                int longest = Math.max(bounds.outWidth, bounds.outHeight);
                while (longest / (opts.inSampleSize == 0 ? 1 : opts.inSampleSize) > MAX_DIMENSION) {
                    opts.inSampleSize = opts.inSampleSize == 0 ? 2 : opts.inSampleSize * 2;
                }
                bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length, opts);
            } catch (Exception e) {
                call.reject("Invalid image data");
                return;
            }
            if (bitmap == null) {
                call.reject("Invalid image data");
                return;
            }

            final TextRecognizer recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
            recognizer.process(InputImage.fromBitmap(bitmap, 0))
                .addOnSuccessListener(result -> {
                    JSObject ret = new JSObject();
                    ret.put("text", groupIntoRows(result));
                    call.resolve(ret);
                    recognizer.close();
                })
                .addOnFailureListener(e -> {
                    call.reject("ML Kit text recognition failed: " + e.getMessage());
                    recognizer.close();
                });
        }).start();
    }

    // ───────────────────────── Steps and activity ─────────────────────────
    // Android 14+ has Health Connect built in. Android 13 and older do not, so there (and whenever Health Connect has
    // no steps) the phone's own step counter is used instead.

    @Override
    public void load() {
        super.load();
        PhoneStepCounter.scheduleSnapshots(getContext());
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (activityGranted()) { PhoneStepCounter.startLive(getContext()); StepService.start(getContext()); }
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        if (!StepService.running) PhoneStepCounter.stopLive(); // the service shares this listener
    }

    private boolean activityGranted() {
        return Build.VERSION.SDK_INT < 29 || getPermissionState("activity") == com.getcapacitor.PermissionState.GRANTED;
    }

    @PluginMethod
    public void requestHealthPermissions(final PluginCall call) {
        if (Build.VERSION.SDK_INT < 34) {
            if (Build.VERSION.SDK_INT >= 29 && !activityGranted()) requestPermissionForAlias("activity", call, "afterActivityPerm");
            else continueWithHealthConnectApp(call);
            return;
        }
        requestPermissionForAlias("health", call, "healthPermsCallback");
    }

    /** Allowing only some of the data is an answer too: it must not bring the question back. */
    private boolean anyHealthGranted() {
        for (String p : new String[] { "STEPS", "ACTIVE_CALORIES_BURNED", "DISTANCE", "RESTING_HEART_RATE", "SLEEP", "WEIGHT", "BODY_FAT", "LEAN_BODY_MASS", "EXERCISE", "HEART_RATE" }) {
            if (getContext().checkSelfPermission("android.permission.health.READ_" + p) == android.content.pm.PackageManager.PERMISSION_GRANTED) return true;
        }
        return false;
    }

    @PermissionCallback
    private void healthPermsCallback(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", anyHealthGranted());
        call.resolve(ret);
    }

    @PermissionCallback
    private void afterActivityPerm(PluginCall call) {
        if (activityGranted()) { PhoneStepCounter.startLive(getContext()); StepService.start(getContext()); }
        continueWithHealthConnectApp(call);
    }

    /** Android 13 and older: the step sensor is set up; now connect the Health Connect app too when it is installed. */
    private void continueWithHealthConnectApp(final PluginCall call) {
        new Thread(() -> {
            String status = HealthConnectCompat.status(getContext());
            if (status.equals("available") && !HealthConnectCompat.hasAllPermissions(getContext())) {
                getActivity().runOnUiThread(() -> startActivityForResult(call, HealthConnectCompat.permissionIntent(getContext()), "hcPermissionResult"));
                return;
            }
            JSObject ret = new JSObject();
            ret.put("granted", activityGranted() || HealthConnectCompat.hasAnyPermission(getContext()));
            ret.put("hc_status", status.equals("available") ? "connected" : status);
            call.resolve(ret);
        }).start();
    }

    @ActivityCallback
    private void hcPermissionResult(PluginCall call, ActivityResult result) {
        new Thread(() -> {
            JSObject ret = new JSObject();
            boolean hc = HealthConnectCompat.hasAnyPermission(getContext());
            ret.put("granted", activityGranted() || hc);
            ret.put("hc_status", hc ? "connected" : "not_granted");
            call.resolve(ret);
        }).start();
    }

    /** Android 13 and older: is the Health Connect app there? { supported, status: connected | not_granted | update_required | unavailable } */
    @PluginMethod
    public void getHealthConnectStatus(final PluginCall call) {
        final JSObject ret = new JSObject();
        if (Build.VERSION.SDK_INT >= 34) { ret.put("supported", true); ret.put("status", "builtin"); call.resolve(ret); return; }
        new Thread(() -> {
            String st = HealthConnectCompat.status(getContext());
            ret.put("supported", true);
            ret.put("status", st.equals("available") ? (HealthConnectCompat.hasAnyPermission(getContext()) ? "connected" : "not_granted") : st);
            call.resolve(ret);
        }).start();
    }

    /** Opens the Play Store page where Health Connect can be installed or updated. */
    @PluginMethod
    public void installHealthConnect(final PluginCall call) {
        try {
            getActivity().startActivity(HealthConnectCompat.installIntent());
        } catch (Exception e) {
            try {
                getActivity().startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW,
                    android.net.Uri.parse("https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata")));
            } catch (Exception e2) { call.reject("Could not open Google Play"); return; }
        }
        call.resolve();
    }

    /** The phone's own step counter: { supported, granted, steps }. Works on every Android version. */
    @PluginMethod
    public void getPhoneSteps(final PluginCall call) {
        final String dateStr = call.getString("date");
        final JSObject ret = new JSObject();
        ret.put("supported", PhoneStepCounter.hasSensor(getContext()));
        ret.put("granted", activityGranted());
        ret.put("steps", 0);
        if (!PhoneStepCounter.hasSensor(getContext()) || !activityGranted()) { call.resolve(ret); return; }
        new Thread(() -> {
            long n = PhoneStepCounter.steps(getContext(), dateStr);
            ret.put("steps", Math.max(0, n));
            call.resolve(ret);
        }).start();
    }

    @PluginMethod
    public void requestActivityPermission(final PluginCall call) {
        if (activityGranted()) { healthPermsCallback(call); return; }
        requestPermissionForAlias("activity", call, "activityPermsCallback");
    }

    @PermissionCallback
    private void activityPermsCallback(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", activityGranted());
        ret.put("supported", PhoneStepCounter.hasSensor(getContext()));
        call.resolve(ret);
    }

    /** Today's (or the given yyyy-MM-dd day's) activity summary, same shape the iOS plugin returns. */
    @PluginMethod
    public void getTodayWatchMetrics(final PluginCall call) {
        final String dateStr = call.getString("date");
        new Thread(() -> {
            JSObject out = null;
            String hcError = null;
            if (Build.VERSION.SDK_INT >= 34) {
                try {
                    out = HealthConnectReader.read(getContext(), dateStr);
                } catch (Exception e) {
                    hcError = "Health Connect: " + e.getMessage();
                }
            } else if (HealthConnectCompat.status(getContext()).equals("available") && HealthConnectCompat.hasAnyPermission(getContext())) {
                try {
                    out = HealthConnectCompat.read(getContext(), dateStr);
                } catch (Exception e) {
                    hcError = "Health Connect: " + e.getMessage();
                }
            }
            boolean needSensor = out == null || out.optLong("steps", 0) <= 0;
            if (needSensor && PhoneStepCounter.hasSensor(getContext()) && activityGranted()) {
                long n = PhoneStepCounter.steps(getContext(), dateStr);
                if (out == null && n >= 0) {
                    out = new JSObject();
                    out.put("device_name", "This phone");
                    out.put("device_model", "Phone sensors");
                    out.put("is_apple_watch", false);
                    out.put("source", "phone_pedometer");
                    out.put("workouts", new com.getcapacitor.JSArray());
                    out.put("gym_detected", false);
                    out.put("steps", n);
                } else if (out != null && n > 0) {
                    out.put("steps", n); // Health Connect had none: the phone counted them
                }
            }
            if (out != null) call.resolve(out);
            else call.reject(hcError != null ? hcError : "Step counting needs the Physical activity permission on this phone");
        }).start();
    }

    private static final class Piece {
        final String text;
        final Rect box;
        Piece(String text, Rect box) { this.text = text; this.box = box; }
    }

    /** Sort recognised lines top-to-bottom and merge boxes that share a row (item on the left, price on the right). */
    private static String groupIntoRows(Text result) {
        List<Piece> pieces = new ArrayList<>();
        for (Text.TextBlock block : result.getTextBlocks()) {
            for (Text.Line line : block.getLines()) {
                Rect box = line.getBoundingBox();
                if (box != null) pieces.add(new Piece(line.getText(), box));
            }
        }
        Collections.sort(pieces, (a, b) -> Integer.compare(a.box.centerY(), b.box.centerY()));

        List<List<Piece>> rows = new ArrayList<>();
        for (Piece p : pieces) {
            if (!rows.isEmpty()) {
                List<Piece> last = rows.get(rows.size() - 1);
                Piece ref = last.get(0);
                if (Math.abs(p.box.centerY() - ref.box.centerY()) < Math.max(p.box.height(), ref.box.height()) * 0.5) {
                    last.add(p);
                    continue;
                }
            }
            List<Piece> row = new ArrayList<>();
            row.add(p);
            rows.add(row);
        }

        StringBuilder out = new StringBuilder();
        for (List<Piece> row : rows) {
            Collections.sort(row, (a, b) -> Integer.compare(a.box.left, b.box.left));
            StringBuilder line = new StringBuilder();
            for (Piece p : row) {
                if (line.length() > 0) line.append("  ");
                line.append(p.text);
            }
            if (out.length() > 0) out.append('\n');
            out.append(line);
        }
        return out.toString();
    }
}
