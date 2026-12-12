package org.florilege;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

// Les sessions tenues ailleurs (docs/app/sessions.js) : ce que l'application
// note pour la page, gardé ici jusqu'à ce qu'elle le prenne (comme les partages).
//  - les passages dans un onglet d'IA (Liseuse.java) : l'adresse et le titre,
//    rien de la conversation ; dans une application d'IA, le titre seul ;
//  - les notifications des applications d'IA (Veilleur.java).
// Les hôtes et les applications sont les mêmes que dans sessions.js (un essai
// vérifie qu'ils concordent).
final class Sessions {
    private Sessions() { }

    static final String[] HOTES = {
        "claude.ai", "chatgpt.com", "chat.openai.com", "gemini.google.com", "perplexity.ai",
        "kagi.com", "assistant.kagi.com", "chat.deepseek.com", "chat.mistral.ai", "grok.com", "copilot.microsoft.com",
    };
    static final Set<String> APPLIS = new HashSet<>(Arrays.asList(
        "com.anthropic.claude", "com.openai.chatgpt", "com.google.android.apps.bard",
        "ai.perplexity.app.android", "com.kagi.search", "com.deepseek.chat",
        "ai.mistral.chat", "ai.x.grok", "com.microsoft.copilot"));
    // les navigateurs dont on sait lire la barre d'adresse (Liseuse.chercherAdresse)
    static final Set<String> NAVIGATEURS = new HashSet<>(Arrays.asList(
        "com.android.chrome", "com.chrome.beta", "com.chrome.dev", "com.chrome.canary", "org.chromium.chrome",
        "com.sec.android.app.sbrowser", "com.sec.android.app.sbrowser.beta",
        "org.mozilla.firefox", "org.mozilla.firefox_beta", "org.mozilla.fenix", "org.mozilla.focus",
        "com.brave.browser", "com.microsoft.emmx", "com.opera.browser", "com.opera.mini.native",
        "com.duckduckgo.mobile.android", "com.vivaldi.browser", "com.kiwibrowser.browser",
        "com.ecosia.android", "app.vanadium.browser"));

    static final int MAX_PASSAGES = 1000, MAX_NOTIFS = 200;

    // l'hôte d'une adresse est-il celui d'un service d'IA ?
    static boolean estIA(String adresse) {
        if (adresse == null) return false;
        try {
            String a = adresse.trim();
            if (!a.matches("^[a-zA-Z]+://.*")) a = "https://" + a;
            String h = new java.net.URL(a).getHost().toLowerCase(Locale.ROOT).replaceFirst("^(www|m)\\.", "");
            for (String x : HOTES) if (h.equals(x)) return true;
        } catch (Exception e) { }
        return false;
    }
    // un texte nomme-t-il un service d'IA (le site d'une notification de navigateur) ?
    static boolean nommeIA(String texte) {
        if (texte == null) return false;
        String t = texte.toLowerCase(Locale.ROOT);
        for (String x : HOTES) if (t.contains(x)) return true;
        return false;
    }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("florilege", Context.MODE_PRIVATE); }

    static synchronized void ajouter(Context c, String cle, JSONObject o, int max) {
        try {
            JSONArray a = new JSONArray(prefs(c).getString(cle, "[]"));
            a.put(o);
            if (a.length() > max) {
                JSONArray b = new JSONArray();
                for (int k = a.length() - max; k < a.length(); k++) b.put(a.get(k));
                a = b;
            }
            prefs(c).edit().putString(cle, a.toString()).apply();
        } catch (Exception e) { /* rien de gardé */ }
    }
    static synchronized String prendre(Context c, String cle) {
        String s = prefs(c).getString(cle, "[]");
        prefs(c).edit().remove(cle).apply();
        return s;
    }

    // paquet : le navigateur, où la page rouvrira la session (MainActivity.rouvrirSession)
    static void passage(Context c, String url, String titre, String navigateur, String paquet) {
        try {
            JSONObject o = new JSONObject();
            o.put("url", url);
            if (titre != null && !titre.isEmpty()) o.put("titre", court(titre));
            if (navigateur != null) o.put("navigateur", navigateur);
            if (paquet != null) o.put("paquet", paquet);
            o.put("t", System.currentTimeMillis());
            ajouter(c, "sessions", o, MAX_PASSAGES);
        } catch (Exception e) { }
    }
    // une conversation dans une application d'IA : pas d'adresse, le titre seul
    static void passageAppli(Context c, String appli, String titre) {
        try {
            JSONObject o = new JSONObject();
            o.put("appli", appli);
            o.put("titre", court(titre));
            o.put("t", System.currentTimeMillis());
            ajouter(c, "sessions", o, MAX_PASSAGES);
        } catch (Exception e) { }
    }
    // la photo d'une conversation (Liseuse.photoDeSession) : une seule en attente par adresse,
    // la plus récente (la page prend la dernière ; les photos ne poussent pas les passages dehors)
    static synchronized void photo(Context c, String url, String nom, long t) {
        try {
            JSONArray a = new JSONArray(prefs(c).getString("sessions", "[]")), b = new JSONArray();
            for (int k = 0; k < a.length(); k++) {
                JSONObject x = a.optJSONObject(k);
                if (x != null && x.has("photo") && url.equals(x.optString("url"))) continue;
                b.put(a.get(k));
            }
            JSONObject o = new JSONObject();
            o.put("url", url);
            o.put("photo", nom);
            o.put("t", t);
            b.put(o);
            JSONArray r = new JSONArray();
            for (int k = Math.max(0, b.length() - MAX_PASSAGES); k < b.length(); k++) r.put(b.get(k));
            prefs(c).edit().putString("sessions", r.toString()).apply();
        } catch (Exception e) { /* pas de photo */ }
    }
    static String court(String t) { return t.length() > 300 ? t.substring(0, 300) : t; }
}
