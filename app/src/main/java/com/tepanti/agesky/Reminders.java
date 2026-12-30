package com.tepanti.agesky;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;

/** Shows the day's reminders once and wakes up again for the next day that has any. */
final class Reminders {
    static final String FIRE = "com.tepanti.agesky.FIRE";
    private static final String CHANNEL = "birthdays";

    private Reminders() {
    }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("agesky", Context.MODE_PRIVATE);
    }

    static Plan plan(Context c) {
        return Plan.parse(prefs(c).getString("plan", null));
    }

    /** quiet: the user is looking at the app, so today's news needs no notification. */
    static void update(Context c, boolean quiet) {
        Plan p = plan(c);
        if (p == null) return;
        channel(c, p.channel);
        LocalDateTime now = LocalDateTime.now();
        long today = now.toLocalDate().toEpochDay();
        if (p.due(now) && prefs(c).getLong("shown", -1) < today) {
            prefs(c).edit().putLong("shown", today).commit();
            if (!quiet) {
                int n = 0;
                for (Plan.Item i : p.on(today)) show(c, i, (int) (today % 100000) * 10 + n++ % 10);
            }
        }
        PendingIntent pi = PendingIntent.getBroadcast(c, 1, new Intent(c, DayReceiver.class).setAction(FIRE), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        AlarmManager am = c.getSystemService(AlarmManager.class);
        am.cancel(pi);
        long at = p.next(now, ZoneId.systemDefault());
        if (at > 0) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
    }

    private static void channel(Context c, String name) {
        NotificationChannel ch = new NotificationChannel(CHANNEL, name, NotificationManager.IMPORTANCE_HIGH);
        c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
    }

    private static void show(Context c, Plan.Item i, int id) {
        Intent open = new Intent(c, MainActivity.class).putExtra("page", i.page).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Notification n = new Notification.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat)
                .setColor(0xFFB03A6B)
                .setContentTitle(i.title)
                .setContentText(i.text)
                .setStyle(new Notification.BigTextStyle().bigText(i.text))
                .setCategory(Notification.CATEGORY_REMINDER)
                .setAutoCancel(true)
                .setTimeoutAfter(Duration.between(LocalDateTime.now(), LocalDate.now().plusDays(1).atStartOfDay()).toMillis()) // gone by tomorrow
                .setContentIntent(PendingIntent.getActivity(c, id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE))
                .build();
        c.getSystemService(NotificationManager.class).notify(id, n);
    }
}
