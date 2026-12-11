package org.florilege;

import android.webkit.WebSettings;
import android.webkit.WebView;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

// Lire une adresse pour la page (Perig, 11 déc. : « on appuie Flora sur le titre d'une
// vidéo ; cela appelle la transcription et les infos ») : une page n'a pas le droit de
// lire un autre site, l'application le fait pour elle et lui rend le texte tel quel. La
// page en fait ce qu'elle veut (youtube.js) : si YouTube change, la page se corrige sans
// réinstaller l'application.
//
// GET de toute adresse https (sans cookies, en suivant les redirections) ; POST en JSON
// seulement vers l'API de YouTube. En-têtes permis : ceux que YouTube demande, la langue.
// Réponse : window.florilegeChercher(id, { statut, url, texte }) (statut 0 : pas de
// réponse, hors ligne ; -1 : refusé).
final class Chercheur {
    static final int MAX = 4 * 1024 * 1024;   // octets lus au plus
    static final String[] ENTETES = {"User-Agent", "Content-Type", "Accept-Language", "X-YouTube-Client-Name", "X-YouTube-Client-Version"};
    static final ExecutorService fil = Executors.newFixedThreadPool(3);

    static void chercher(WebView vue, String id, String adresse, String corps, String entetes) {
        final String ua = WebSettings.getDefaultUserAgent(vue.getContext());
        fil.execute(() -> {
            String rep;
            try { rep = lire(ua, adresse, corps, entetes).toString(); }
            catch (Exception e) { rep = "{\"statut\":0}"; }
            final String js = "window.florilegeChercher && window.florilegeChercher(" + JSONObject.quote(id) + "," + rep + ")";
            vue.post(() -> vue.evaluateJavascript(js, null));
        });
    }

    static boolean postPermis(URL u) {
        return "https".equals(u.getProtocol()) && "www.youtube.com".equals(u.getHost())
                && u.getPath() != null && u.getPath().startsWith("/youtubei/");
    }

    static JSONObject lire(String ua, String adresse, String corps, String entetes) throws Exception {
        JSONObject o = new JSONObject();
        o.put("statut", 0);
        URL u = new URL(adresse);
        boolean post = corps != null && !corps.isEmpty();
        if (!"https".equals(u.getProtocol()) || (post && !postPermis(u))) { o.put("statut", -1); return o; }
        JSONObject e = entetes == null || entetes.isEmpty() ? new JSONObject() : new JSONObject(entetes);
        for (int saut = 0; saut < 6; saut++) {
            HttpURLConnection k = (HttpURLConnection) u.openConnection();
            k.setInstanceFollowRedirects(false);
            k.setConnectTimeout(15000);
            k.setReadTimeout(30000);
            k.setRequestProperty("User-Agent", ua);
            k.setRequestProperty("Accept-Language", "fr-CA,fr;q=0.9,en;q=0.8");
            for (String n : ENTETES) if (e.has(n)) k.setRequestProperty(n, e.getString(n));
            if (post) {
                byte[] b = corps.getBytes(StandardCharsets.UTF_8);
                k.setRequestMethod("POST");
                k.setDoOutput(true);
                k.setFixedLengthStreamingMode(b.length);
                try (OutputStream s = k.getOutputStream()) { s.write(b); }
            }
            int code = k.getResponseCode();
            if (code >= 300 && code < 400 && !post) {
                String suite = k.getHeaderField("Location");
                k.disconnect();
                if (suite == null) { o.put("statut", code); return o; }
                u = new URL(u, suite);
                if (!"https".equals(u.getProtocol())) { o.put("statut", -1); return o; }
                continue;
            }
            o.put("statut", code);
            o.put("url", u.toString());
            String type = k.getContentType() == null ? "" : k.getContentType();
            byte[] b = new byte[0];
            InputStream i = null;
            try { i = code >= 400 ? k.getErrorStream() : k.getInputStream(); if (i != null) b = lireAuPlus(i, MAX); }
            finally { if (i != null) try { i.close(); } catch (Exception x) { /* rien */ } k.disconnect(); }
            o.put("texte", new String(b, jeu(type)));
            return o;
        }
        return o;
    }

    static byte[] lireAuPlus(InputStream i, int max) throws Exception {
        ByteArrayOutputStream s = new ByteArrayOutputStream();
        byte[] t = new byte[32 * 1024];
        for (int n; s.size() < max && (n = i.read(t, 0, Math.min(t.length, max - s.size()))) > 0; ) s.write(t, 0, n);
        return s.toByteArray();
    }

    // le jeu de caractères de l'en-tête, sinon UTF-8 (YouTube et les API : UTF-8)
    static Charset jeu(String type) {
        Matcher m = Pattern.compile("charset=[\"']?([\\w.:-]+)", Pattern.CASE_INSENSITIVE).matcher(type);
        try { if (m.find()) return Charset.forName(m.group(1)); } catch (Exception e) { /* inconnu */ }
        return StandardCharsets.UTF_8;
    }
}
