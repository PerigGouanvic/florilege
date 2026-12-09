package org.florilege;

import android.webkit.WebSettings;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.Charset;

// L'aperçu d'un lien noté ou partagé, comme dans une messagerie (Perig, 9 déc.) :
// une page n'a pas le droit de lire un autre site, l'application le fait pour
// elle. Elle lit la page (sans cookies, en suivant les redirections), en ôte les
// scripts, les styles et les dessins, et la rend à la page, qui y prend le titre,
// la description et l'adresse de l'image (apercus.js). L'image est ensuite gardée
// comme celles des fleurs (Images.distante), et son nom rendu à la page.
//
// Réponses : window.florilegeApercu(adresse, { statut, url, type, html?, image? })
// (statut 0 : pas de réponse, hors ligne) et window.florilegeApercuImage(adresse, nom)
// (nom vide si l'image n'a pas pu être gardée).
final class Apercu {
    static final int MAX = 1536 * 1024;     // octets lus au plus
    static final int RENDU = 400 * 1024;    // caractères rendus à la page au plus

    static void lire(MainActivity a, String adresse, String page) {
        new Thread(() -> {
            String rep;
            try {
                JSONObject o = new JSONObject();
                o.put("statut", 0);
                lirePage(a, page, o);
                rep = o.toString();
            } catch (Exception e) { rep = "{\"statut\":0}"; }   // hors ligne, coupé en route : réessayé plus tard
            repondre(a, "window.florilegeApercu && window.florilegeApercu(" + JSONObject.quote(adresse) + "," + rep + ")");
        }).start();
    }

    static void image(MainActivity a, String adresse, String image) {
        new Thread(() -> {
            String nom = Images.distante(a, image);
            repondre(a, "window.florilegeApercuImage && window.florilegeApercuImage("
                    + JSONObject.quote(adresse) + "," + JSONObject.quote(nom == null ? "" : nom) + ")");
        }).start();
    }

    static void repondre(MainActivity a, String js) {
        a.runOnUiThread(() -> { if (a.vue != null) a.vue.evaluateJavascript(js, null); });
    }

    static void lirePage(MainActivity a, String page, JSONObject o) throws Exception {
        URL u = new URL(page);
        for (int saut = 0; saut < 8; saut++) {
            String proto = u.getProtocol();
            if (!"https".equals(proto) && !"http".equals(proto)) return;
            HttpURLConnection k = (HttpURLConnection) u.openConnection();
            k.setInstanceFollowRedirects(false);
            k.setConnectTimeout(15000);
            k.setReadTimeout(20000);
            k.setRequestProperty("User-Agent", WebSettings.getDefaultUserAgent(a));
            k.setRequestProperty("Accept", "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8");
            k.setRequestProperty("Accept-Language", "fr-CA,fr;q=0.9,en;q=0.8");
            int code = k.getResponseCode();
            if (code >= 300 && code < 400) {
                String suite = k.getHeaderField("Location");
                k.disconnect();
                if (suite == null) { o.put("statut", code); return; }
                u = new URL(u, suite);
                continue;
            }
            o.put("statut", code);
            o.put("url", u.toString());
            String type = k.getContentType() == null ? "" : k.getContentType();
            o.put("type", type);
            if (code != 200) { k.disconnect(); return; }
            String t = type.toLowerCase();
            if (t.startsWith("image/")) {   // le lien est une image : gardée telle quelle
                k.disconnect();
                String nom = Images.distante(a, u.toString());
                if (nom != null) o.put("image", nom);
                return;
            }
            if (!t.contains("html") && !t.isEmpty()) { k.disconnect(); return; }
            byte[] b;
            try (InputStream i = k.getInputStream()) { b = lireAuPlus(i, MAX); }
            k.disconnect();
            String h = new String(b, jeu(type, b));
            // Instagram met la légende dans un script de sa page à intégrer : on les y garde
            String hote = u.getHost() == null ? "" : u.getHost().toLowerCase();
            if (!hote.endsWith("instagram.com")) h = sans(h, "<script", "</script>", true);
            h = sans(h, "<style", "</style>", true);
            h = sans(h, "<svg", "</svg>", true);
            h = sans(h, "<!--", "-->", false);
            if (h.length() > RENDU) h = h.substring(0, RENDU);
            o.put("html", h);
            return;
        }
    }

    static byte[] lireAuPlus(InputStream i, int max) throws Exception {
        ByteArrayOutputStream s = new ByteArrayOutputStream();
        byte[] t = new byte[32 * 1024];
        for (int n; s.size() < max && (n = i.read(t, 0, Math.min(t.length, max - s.size()))) > 0; ) s.write(t, 0, n);
        return s.toByteArray();
    }

    // Le jeu de caractères : celui de l'en-tête, sinon celui de la page, sinon UTF-8.
    static Charset jeu(String type, byte[] b) {
        String nom = null;
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("charset=[\"']?([\\w.:-]+)", java.util.regex.Pattern.CASE_INSENSITIVE).matcher(type);
        if (m.find()) nom = m.group(1);
        else {
            String debut = new String(b, 0, Math.min(b.length, 4096), Charset.forName("ISO-8859-1"));
            m = java.util.regex.Pattern.compile("<meta[^>]+charset=[\"']?([\\w.:-]+)", java.util.regex.Pattern.CASE_INSENSITIVE).matcher(debut);
            if (m.find()) nom = m.group(1);
        }
        try { if (nom != null) return Charset.forName(nom); } catch (Exception e) { /* inconnu */ }
        return Charset.forName("UTF-8");
    }

    // Le texte sans ce qui va de `debut` à `fin` (balise : `debut` doit être suivi
    // d'une fin de nom, pour que <scripts> ne soit pas pris pour <script).
    static String sans(String h, String debut, String fin, boolean balise) {
        StringBuilder s = new StringBuilder(h.length());
        int i = 0;
        while (true) {
            int a = chercher(h, debut, i);
            if (a < 0) { s.append(h, i, h.length()); break; }
            int apres = a + debut.length();
            if (balise && apres < h.length() && Character.isLetterOrDigit(h.charAt(apres))) {
                s.append(h, i, apres);
                i = apres;
                continue;
            }
            s.append(h, i, a);
            int b = chercher(h, fin, apres);
            if (b < 0) break;   // jamais fermé : le reste tombe
            i = b + fin.length();
        }
        return s.toString();
    }

    static int chercher(String h, String m, int depuis) {
        char c = m.charAt(0);
        for (int i = depuis, n = h.length() - m.length(); i <= n; i++)
            if (h.charAt(i) == c && h.regionMatches(true, i, m, 0, m.length())) return i;
        return -1;
    }
}
