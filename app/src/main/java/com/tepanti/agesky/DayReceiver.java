package com.tepanti.agesky;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Reminder time, phone restarted, clock or time zone changed, or app updated. */
public final class DayReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        Reminders.update(c, false);
        AgeWidget.refresh(c);
    }
}
