package com.tepanti.agesky;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Locale;

/** Current weather from MET Norway (CC BY 4.0), for a place rounded to about 10 km. */
final class Weather {
    private Weather() {
    }

    static String get(double lat, double lon) throws IOException, JSONException {
        if (Double.isNaN(lat) || Double.isNaN(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new IOException("place");
        URL u = new URL(String.format(Locale.US, "https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=%.1f&lon=%.1f", lat, lon));
        HttpURLConnection h = (HttpURLConnection) u.openConnection();
        h.setConnectTimeout(8000);
        h.setReadTimeout(12000);
        h.setRequestProperty("User-Agent", "AgeSky/" + BuildConfig.VERSION_NAME + " github.com/GultiLive/Agesky");
        try {
            if (h.getResponseCode() / 100 != 2) throw new IOException("status " + h.getResponseCode());
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            try (InputStream in = h.getInputStream()) {
                for (int n; (n = in.read(b)) > 0 && out.size() < 4_000_000; ) out.write(b, 0, n);
            }
            return parse(out.toString(StandardCharsets.UTF_8.name()), Instant.now());
        } finally {
            h.disconnect();
        }
    }

    static String parse(String json, Instant now) throws JSONException {
        JSONArray a = new JSONObject(json).getJSONObject("properties").getJSONArray("timeseries");
        JSONObject best = a.getJSONObject(0);
        for (int i = 0; i < a.length(); i++) {
            JSONObject x = a.getJSONObject(i);
            if (Instant.parse(x.getString("time")).isAfter(now)) break;
            best = x;
        }
        JSONObject d = best.getJSONObject("data");
        JSONObject n = d.has("next_1_hours") ? d.getJSONObject("next_1_hours") : d.getJSONObject("next_6_hours");
        return new JSONObject().put("temp", d.getJSONObject("instant").getJSONObject("details").getDouble("air_temperature"))
                .put("symbol", n.getJSONObject("summary").getString("symbol_code")).toString();
    }
}
