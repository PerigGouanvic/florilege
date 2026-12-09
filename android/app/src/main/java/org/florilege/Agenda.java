package org.florilege;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.ContentObserver;
import android.database.Cursor;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.provider.CalendarContract;
import org.json.JSONArray;
import org.json.JSONObject;

// L'agenda du téléphone, lu par Florilège (permission « Agenda ») : tous les
// agendas synchronisés sur le téléphone, sans lien ni connecteur. La page en
// fait des cartes posées à leur heure (agenda.js). L'agenda fait foi :
// Florilège ne l'écrit jamais lui-même ; pour y mettre une fleur, il ouvre le
// formulaire d'ajout de l'agenda, déjà rempli, et la personne valide.
final class Agenda {
    private Agenda() {}

    static final String PERMISSION = android.Manifest.permission.READ_CALENDAR;

    static boolean permis(Context c) {
        return c.checkSelfPermission(PERMISSION) == PackageManager.PERMISSION_GRANTED;
    }

    // Les fois où un événement a lieu entre debut et fin (les répétitions
    // dépliées, une par fois), en JSON pour la page.
    static String lire(Context c, long debut, long fin) {
        JSONArray a = new JSONArray();
        if (!permis(c)) return a.toString();
        Uri.Builder b = CalendarContract.Instances.CONTENT_URI.buildUpon();
        ContentUris.appendId(b, debut);
        ContentUris.appendId(b, fin);
        String[] champs = {
                CalendarContract.Instances.EVENT_ID, CalendarContract.Instances.BEGIN, CalendarContract.Instances.END,
                CalendarContract.Instances.TITLE, CalendarContract.Instances.ALL_DAY, CalendarContract.Instances.EVENT_LOCATION,
                CalendarContract.Instances.DESCRIPTION, CalendarContract.Instances.CALENDAR_DISPLAY_NAME,
                CalendarContract.Instances.STATUS, CalendarContract.Instances.CALENDAR_ID,
        };
        java.util.Set<Long> choisis = choisis(c);
        if (choisis == null || choisis.isEmpty()) return a.toString();   // aucun agenda choisi : rien
        ContentResolver r = c.getContentResolver();
        try (Cursor k = r.query(b.build(), champs, null, null, CalendarContract.Instances.BEGIN + " ASC")) {
            if (k == null) return a.toString();
            while (k.moveToNext()) {
                if (k.getInt(8) == CalendarContract.Instances.STATUS_CANCELED) continue;
                if (!choisis.contains(k.getLong(9))) continue;
                long id = k.getLong(0), d = k.getLong(1), f = k.getLong(2);
                boolean journee = k.getInt(4) == 1;
                JSONObject o = new JSONObject();
                o.put("id", id + "-" + d);
                o.put("titre", texte(k, 3));
                // une journée entière est donnée en UTC : on la ramène au minuit du téléphone
                o.put("debut", journee ? minuitLocal(d) : d);
                o.put("fin", journee ? minuitLocal(f) : f);
                o.put("journee", journee);
                o.put("lieu", texte(k, 5));
                o.put("description", texte(k, 6));
                o.put("agenda", texte(k, 7));
                o.put("agendaId", k.getLong(9));
                o.put("invites", invites(r, id));
                a.put(o);
            }
        } catch (Exception e) { /* agenda illisible : ce qu'on a */ }
        return a.toString();
    }

    // Les agendas du téléphone (tous les comptes synchronisés), pour choisir
    // lesquels entrent dans l'espace : { id, nom, compte, couleur, choisi }.
    static String agendas(Context c) {
        JSONArray a = new JSONArray();
        if (!permis(c)) return a.toString();
        java.util.Set<Long> choisis = choisis(c);
        String[] champs = { CalendarContract.Calendars._ID, CalendarContract.Calendars.CALENDAR_DISPLAY_NAME,
                CalendarContract.Calendars.ACCOUNT_NAME, CalendarContract.Calendars.CALENDAR_COLOR };
        try (Cursor k = c.getContentResolver().query(CalendarContract.Calendars.CONTENT_URI, champs, null, null,
                CalendarContract.Calendars.ACCOUNT_NAME + " ASC")) {
            while (k != null && k.moveToNext()) {
                JSONObject o = new JSONObject();
                o.put("id", k.getLong(0));
                o.put("nom", texte(k, 1));
                o.put("compte", texte(k, 2));
                o.put("couleur", String.format("#%06X", 0xFFFFFF & k.getInt(3)));
                o.put("choisi", choisis != null && choisis.contains(k.getLong(0)));
                a.put(o);
            }
        } catch (Exception e) { /* rien */ }
        return a.toString();
    }

    // Le choix de la personne, gardé ici pour que la pastille le suive aussi.
    static void choisir(Context c, String json) {
        try {
            JSONArray a = new JSONArray(json);
            StringBuilder b = new StringBuilder();
            for (int k = 0; k < a.length(); k++) b.append(k > 0 ? "," : "").append(a.getLong(k));
            c.getSharedPreferences("agenda", Context.MODE_PRIVATE).edit().putString("choisis", b.toString()).apply();
        } catch (Exception e) { /* rien */ }
    }

    // null : jamais choisi
    static java.util.Set<Long> choisis(Context c) {
        String s = c.getSharedPreferences("agenda", Context.MODE_PRIVATE).getString("choisis", null);
        if (s == null) return null;
        java.util.Set<Long> r = new java.util.HashSet<>();
        for (String x : s.split(",")) try { if (!x.isEmpty()) r.add(Long.parseLong(x)); } catch (Exception e) { }
        return r;
    }

    static String texte(Cursor k, int i) { String s = k.getString(i); return s == null ? "" : s; }

    static long minuitLocal(long utc) {
        java.util.Calendar u = java.util.Calendar.getInstance(java.util.TimeZone.getTimeZone("UTC"));
        u.setTimeInMillis(utc);
        java.util.Calendar l = java.util.Calendar.getInstance();
        l.clear();
        l.set(u.get(java.util.Calendar.YEAR), u.get(java.util.Calendar.MONTH), u.get(java.util.Calendar.DAY_OF_MONTH));
        return l.getTimeInMillis();
    }

    static JSONArray invites(ContentResolver r, long evenement) {
        JSONArray a = new JSONArray();
        String[] champs = { CalendarContract.Attendees.ATTENDEE_NAME, CalendarContract.Attendees.ATTENDEE_EMAIL };
        try (Cursor k = CalendarContract.Attendees.query(r, evenement, champs)) {
            while (k != null && k.moveToNext()) {
                String nom = k.getString(0);
                if (nom == null || nom.isEmpty()) nom = k.getString(1);   // sans nom : l'adresse
                if (nom != null && !nom.isEmpty()) a.put(nom);
            }
        } catch (Exception e) { /* rien */ }
        return a;
    }

    // Prévenir quand l'agenda change (un événement ajouté, déplacé, supprimé).
    // Android appelle souvent plusieurs fois d'affilée : on attend un instant.
    static ContentObserver observer(Context c, Runnable quoi) {
        Handler h = new Handler(Looper.getMainLooper());
        Runnable unique = quoi;
        ContentObserver o = new ContentObserver(h) {
            @Override public void onChange(boolean soi) {
                h.removeCallbacks(unique);
                h.postDelayed(unique, 800);
            }
        };
        try { c.getContentResolver().registerContentObserver(CalendarContract.Events.CONTENT_URI, true, o); }
        catch (Exception e) { return null; }
        return o;
    }

    static void oublier(Context c, ContentObserver o) {
        if (o != null) try { c.getContentResolver().unregisterContentObserver(o); } catch (Exception e) { /* rien */ }
    }

    // Les événements à venir apparus depuis la dernière fois (pour la pastille de
    // Flora, par-dessus l'agenda) : les numéros d'événements ne font que croître.
    // La toute première fois, on retient seulement où l'on en est.
    static JSONArray arrives(Context c) {
        JSONArray a = new JSONArray();
        if (!permis(c)) return a;
        SharedPreferences p = c.getSharedPreferences("agenda", Context.MODE_PRIVATE);
        long dernier = p.getLong("dernier", -1), plusGrand = dernier, maintenant = System.currentTimeMillis();
        String[] champs = { CalendarContract.Events._ID, CalendarContract.Events.TITLE, CalendarContract.Events.DTSTART, CalendarContract.Events.ALL_DAY, CalendarContract.Events.CALENDAR_ID };
        java.util.Set<Long> choisis = choisis(c);
        try (Cursor k = c.getContentResolver().query(CalendarContract.Events.CONTENT_URI, champs,
                CalendarContract.Events._ID + " > ? AND " + CalendarContract.Events.DELETED + " = 0",
                new String[]{ Long.toString(Math.max(dernier, 0)) }, CalendarContract.Events._ID + " ASC")) {
            while (k != null && k.moveToNext()) {
                long id = k.getLong(0);
                plusGrand = Math.max(plusGrand, id);
                if (dernier < 0) continue;
                if (choisis == null || !choisis.contains(k.getLong(4))) continue;   // un agenda qu'on n'a pas choisi
                long d = k.getLong(2);
                if (d < maintenant - 864e5) continue;   // un événement passé (ou une synchronisation ancienne)
                JSONObject o = new JSONObject();
                o.put("titre", texte(k, 1));
                o.put("debut", k.getInt(3) == 1 ? minuitLocal(d) : d);
                o.put("journee", k.getInt(3) == 1);
                a.put(o);
            }
        } catch (Exception e) { return a; }
        p.edit().putLong("dernier", plusGrand).apply();
        return a;
    }

    // Ce que dit la pastille quand un événement arrive : une seule bulle, brève.
    static String phrase(JSONArray a) {
        try {
            if (a.length() == 0) return null;
            if (a.length() > 1) return a.length() + " événements plantés dans l'avenir";
            JSONObject o = a.getJSONObject(0);
            java.util.Locale fr = java.util.Locale.CANADA_FRENCH;
            java.util.Date d = new java.util.Date(o.getLong("debut"));
            String jour = new java.text.SimpleDateFormat("EEEE d MMMM", fr).format(d);
            String quand = o.optBoolean("journee") ? jour
                    : jour + ", " + new java.text.SimpleDateFormat("H 'h' mm", fr).format(d).replace(" h 00", " h");
            String titre = o.optString("titre");
            return "Planté " + quand + (titre.isEmpty() ? "" : " : « " + titre + " »");
        } catch (Exception e) { return null; }
    }

    // Une fleur vers l'agenda : le formulaire d'ajout, déjà rempli (aucune
    // permission d'écrire : c'est l'agenda qui écrit, quand la personne valide).
    static void ajouter(Activity a, String json) {
        try {
            JSONObject o = new JSONObject(json);
            Intent i = new Intent(Intent.ACTION_INSERT).setData(CalendarContract.Events.CONTENT_URI)
                    .putExtra(CalendarContract.Events.TITLE, o.optString("titre"))
                    .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, o.getLong("debut"))
                    .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, o.optLong("fin", o.getLong("debut") + 3600_000L))
                    .putExtra(CalendarContract.Events.DESCRIPTION, o.optString("description"));
            a.startActivity(i);
        } catch (Exception e) { /* pas d'agenda sur le téléphone */ }
    }
}
