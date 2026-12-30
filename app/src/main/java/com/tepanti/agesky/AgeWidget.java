package com.tepanti.agesky;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;

import java.time.LocalDateTime;

/** Home screen widget. Its sky changes with the time of day, like the app. */
public final class AgeWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        m.updateAppWidget(ids, build(c));
    }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        if (m == null) return;
        ComponentName me = new ComponentName(c, AgeWidget.class);
        if (m.getAppWidgetIds(me).length > 0) m.updateAppWidget(me, build(c));
    }

    private static int sky(int hour) {
        if (hour >= 5 && hour < 7) return R.drawable.widget_dawn;
        if (hour >= 7 && hour < 17) return R.drawable.widget_day;
        if (hour >= 17 && hour < 19) return R.drawable.widget_sunset;
        return R.drawable.widget_night;
    }

    static RemoteViews build(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        LocalDateTime now = LocalDateTime.now();
        Plan p = Reminders.plan(c);
        String[] r = p == null ? null : p.row(now.toLocalDate().toEpochDay());
        v.setInt(R.id.w_root, "setBackgroundResource", sky(now.getHour()));
        if (r == null) {
            v.setViewVisibility(R.id.w_big, View.GONE);
            v.setTextViewText(R.id.w_rest, "AgeSky");
            v.setTextViewText(R.id.w_next, p == null || p.empty.isEmpty() ? "Add your date of birth in AgeSky" : p.empty);
            v.setViewVisibility(R.id.w_other, View.GONE);
        } else {
            v.setViewVisibility(R.id.w_big, View.VISIBLE);
            v.setTextViewText(R.id.w_big, r[0]);
            v.setTextViewText(R.id.w_rest, r[1]);
            v.setTextViewText(R.id.w_next, r[2]);
            v.setTextViewText(R.id.w_other, r[3]);
            v.setViewVisibility(R.id.w_other, r[3].isEmpty() ? View.GONE : View.VISIBLE);
        }
        Intent open = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(c, 7, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        return v;
    }
}
