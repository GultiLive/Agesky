package com.tepanti.agesky;

import static org.junit.Assert.*;

import org.junit.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;

public class PlanTest {
    private static final ZoneId JUBA = ZoneId.of("Africa/Juba"), NY = ZoneId.of("America/New_York");
    private static final long D = LocalDate.of(2027, 3, 14).toEpochDay();
    private final Plan p = Plan.parse("{\"hour\":9,\"channel\":\"c\",\"items\":[{\"d\":" + D + ",\"title\":\"A\",\"text\":\"t\",\"page\":\"person-x\"},{\"d\":" + D + ",\"title\":\"B\"},{\"d\":" + (D + 5)
            + ",\"title\":\"C\"}],\"widget\":{\"d\":" + D + ",\"rows\":[[\"28\",\"years\",\"n\",\"\"],[\"29\",\"years\",\"n\",\"o\"]]}}");

    private static long at(int day, int h, ZoneId z) {
        return LocalDateTime.of(2027, 3, day, h, 0).atZone(z).toInstant().toEpochMilli();
    }

    @Test
    public void picksTheNextDay() {
        assertEquals(at(14, 9, JUBA), p.next(LocalDateTime.of(2027, 3, 1, 12, 0), JUBA));
        assertEquals(at(14, 9, JUBA), p.next(LocalDateTime.of(2027, 3, 14, 8, 59), JUBA));
        assertEquals(at(19, 9, JUBA), p.next(LocalDateTime.of(2027, 3, 14, 9, 0), JUBA));
        assertEquals(-1, p.next(LocalDateTime.of(2027, 3, 19, 9, 0), JUBA));
        assertEquals(at(14, 9, NY), p.next(LocalDateTime.of(2027, 3, 13, 23, 0), NY)); // clocks change that night
    }

    @Test
    public void listsOneDay() {
        assertEquals(2, p.on(D).size());
        assertEquals("person-x", p.on(D).get(0).page);
        assertEquals("age", p.on(D).get(1).page);
        assertEquals(0, p.on(D + 1).size());
    }

    @Test
    public void widgetRows() {
        assertEquals("29", p.row(D + 1)[0]);
        assertNull(p.row(D + 2));
        assertNull(p.row(D - 1));
        assertNull(Plan.parse("{\"items\":[],\"widget\":null}").row(D));
        assertNull(Plan.parse("broken"));
    }

    @Test
    public void readsTheForecast() throws Exception {
        String j = "{\"properties\":{\"timeseries\":[" + step("2027-03-14T08:00:00Z", 10, "fog") + "," + step("2027-03-14T09:00:00Z", 21.5, "rain") + "," + step("2027-03-14T10:00:00Z", 3, "snow") + "]}}";
        String r = Weather.parse(j, Instant.parse("2027-03-14T09:30:00Z"));
        assertTrue(r, r.contains("21.5") && r.contains("rain"));
    }

    private static String step(String t, double temp, String s) {
        return "{\"time\":\"" + t + "\",\"data\":{\"instant\":{\"details\":{\"air_temperature\":" + temp + "}},\"next_1_hours\":{\"summary\":{\"symbol_code\":\"" + s + "\"}}}}";
    }
}
