package app.wellora.nativeplugin;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Wakes up hourly (and after a restart) to record a step-counter reading. */
public class StepSnapshotReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(final Context context, Intent intent) {
        final PendingResult pending = goAsync();
        final Context app = context.getApplicationContext();
        MealsWidgetProvider.push(app); // midnight empties it, and the meal it asks for follows the clock
        StepService.start(app); // after a reboot or update, or if the phone stopped it
        new Thread(() -> {
            try {
                String a = intent.getAction();
                boolean midnight = Intent.ACTION_DATE_CHANGED.equals(a);
                PhoneStepCounter.sample(app, PhoneStepCounter.readCounter(app, 3000), midnight);
                PhoneStepCounter.scheduleSnapshots(app); // keep the chain going (also after reboot, update, or a time change)
            } catch (Exception ignored) {
                // no permission or no sensor: nothing to record
            } finally {
                pending.finish();
            }
        }).start();
    }
}
