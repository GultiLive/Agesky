package com.tepanti.agesky;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

/** Reminders and widget text, prepared by the page in the user's language for the coming days. */
final class Plan {
    static final class Item {
        final long day;
        final String title, text, page;

        Item(long day, String title, String text, String page) {
            this.day = day;
            this.title = title;
            this.text = text;
            this.page = page;
        }
    }

    final int hour;
    final String channel, empty;
    final List<Item> items = new ArrayList<>();
    private final long widgetDay;
    private final JSONArray widget;

    private Plan(JSONObject o) throws JSONException {
        hour = Math.max(0, Math.min(23, o.optInt("hour", 9)));
        channel = o.optString("channel", "Birthday reminders");
        empty = o.optString("empty", "");
        JSONArray a = o.getJSONArray("items");
        for (int i = 0; i < a.length(); i++) {
            JSONObject x = a.getJSONObject(i);
            items.add(new Item(x.getLong("d"), x.getString("title"), x.optString("text"), x.optString("page", "age")));
        }
        JSONObject w = o.optJSONObject("widget");
        widgetDay = w == null ? 0 : w.getLong("d");
        widget = w == null ? null : w.getJSONArray("rows");
    }

    static Plan parse(String json) {
        if (json == null) return null;
        try {
            return new Plan(new JSONObject(json));
        } catch (JSONException e) {
            return null;
        }
    }

    List<Item> on(long day) {
        List<Item> out = new ArrayList<>();
        for (Item i : items) if (i.day == day) out.add(i);
        return out;
    }

    /** True once today's reminder time has come. */
    boolean due(LocalDateTime now) {
        return now.getHour() >= hour;
    }

    /** The next moment a reminder is needed, or -1. Today counts only while its time is still ahead. */
    long next(LocalDateTime now, ZoneId zone) {
        long today = now.toLocalDate().toEpochDay(), best = Long.MAX_VALUE;
        for (Item i : items) if (i.day < best && (i.day > today || i.day == today && !due(now))) best = i.day;
        return best == Long.MAX_VALUE ? -1 : LocalDate.ofEpochDay(best).atTime(hour, 0).atZone(zone).toInstant().toEpochMilli();
    }

    /** Big number, the rest of the age, next birthday, someone else's birthday. */
    String[] row(long day) {
        JSONArray r = widget == null ? null : widget.optJSONArray((int) (day - widgetDay));
        if (r == null || r.length() < 4) return null;
        return new String[]{r.optString(0), r.optString(1), r.optString(2), r.optString(3)};
    }
}
