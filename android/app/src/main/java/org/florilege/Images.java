package org.florilege;

import android.content.ContentResolver;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.security.MessageDigest;

// Les images que Florilège garde : reçues par le partage Android, prises dans
// le presse-papiers, ou appelées par adresse dans une fleur. Chacune est
// copiée dans l'application (files/images), sous un nom tiré de son contenu
// (empreinte SHA-256 : la même image reçue deux fois n'est gardée qu'une
// fois), puis dans le dossier de sauvegarde. La page les lit à l'adresse
// …/__image/<nom>, sur son propre site, ce qui lui permet de les peindre dans
// la carte ; une image d'un autre site passe par …/__distante/?u=<adresse>.
final class Images {
    static final long MAX = 40L * 1024 * 1024;   // une image plus lourde n'est pas gardée

    static File dossier(Context c) {
        File d = new File(c.getFilesDir(), "images");
        d.mkdirs();
        return d;
    }

    static String extension(String mime, String nom) {
        if (mime != null) switch (mime.toLowerCase()) {
            case "image/jpeg": case "image/jpg": return ".jpg";
            case "image/png": return ".png";
            case "image/webp": return ".webp";
            case "image/gif": return ".gif";
            case "image/heic": return ".heic";
            case "image/heif": return ".heif";
            case "image/avif": return ".avif";
        }
        if (nom != null) {
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("\\.(jpe?g|png|webp|gif|heic|heif|avif)$",
                    java.util.regex.Pattern.CASE_INSENSITIVE).matcher(nom);
            if (m.find()) return "." + m.group(1).toLowerCase().replace("jpeg", "jpg");
        }
        return ".jpg";
    }

    static String mime(String nom) {
        String n = nom.toLowerCase();
        if (n.endsWith(".png")) return "image/png";
        if (n.endsWith(".webp")) return "image/webp";
        if (n.endsWith(".gif")) return "image/gif";
        if (n.endsWith(".heic")) return "image/heic";
        if (n.endsWith(".heif")) return "image/heif";
        if (n.endsWith(".avif")) return "image/avif";
        return "image/jpeg";
    }

    // Le nom de fichier qu'Android donne à un contenu partagé (IMG_20240708_211403.jpg…), ou null.
    static String nomAffiche(Context c, Uri u) {
        try (Cursor k = c.getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (k != null && k.moveToFirst()) return k.getString(0);
        } catch (Exception e) { /* rien */ }
        String d = u.getLastPathSegment();
        return d != null && d.contains(".") ? d : null;
    }

    // Copie un flux dans files/images ; rend le nom gardé, ou null.
    static String garderFlux(Context c, InputStream i, String mime, String nomOrigine) {
        File d = dossier(c);
        File tmp = new File(d, "recu-" + System.nanoTime() + ".tmp");
        try {
            MessageDigest h = MessageDigest.getInstance("SHA-256");
            long total = 0;
            try (OutputStream o = new FileOutputStream(tmp)) {
                byte[] t = new byte[64 * 1024];
                for (int n; (n = i.read(t)) > 0; ) {
                    total += n;
                    if (total > MAX) throw new Exception("trop lourde");
                    h.update(t, 0, n);
                    o.write(t, 0, n);
                }
            }
            if (total == 0) throw new Exception("vide");
            StringBuilder s = new StringBuilder();
            for (byte b : h.digest()) s.append(String.format("%02x", b));
            String nom = s.substring(0, 32) + extension(mime, nomOrigine);
            File f = new File(d, nom);
            if (f.exists()) tmp.delete();
            else if (!tmp.renameTo(f)) throw new Exception("renommage");
            Dossier.copierImage(c, f);
            return nom;
        } catch (Exception e) {
            tmp.delete();
            return null;
        } finally {
            try { i.close(); } catch (Exception e) { /* rien */ }
        }
    }

    static String garder(Context c, Uri u, String mime) {
        try {
            ContentResolver cr = c.getContentResolver();
            if (mime == null) mime = cr.getType(u);
            return garderFlux(c, cr.openInputStream(u), mime, nomAffiche(c, u));
        } catch (Exception e) { return null; }
    }

    // Une image d'un autre site, appelée dans une fleur : téléchargée une fois,
    // gardée comme les autres (elle reste si le site disparaît).
    static String distante(Context c, String adresse) {
        android.content.SharedPreferences p = c.getSharedPreferences("florilege-distantes", Context.MODE_PRIVATE);
        String connu = p.getString(adresse, null);
        if (connu != null && new File(dossier(c), connu).exists()) return connu;
        try {
            java.net.URL url = new java.net.URL(adresse);
            String proto = url.getProtocol();
            if (!"https".equals(proto) && !"http".equals(proto)) return null;
            java.net.HttpURLConnection k = (java.net.HttpURLConnection) url.openConnection();
            k.setConnectTimeout(15000);
            k.setReadTimeout(20000);
            k.setRequestProperty("User-Agent", android.webkit.WebSettings.getDefaultUserAgent(c));
            if (k.getResponseCode() != 200) { k.disconnect(); return null; }
            String type = k.getContentType();
            if (type == null || !type.toLowerCase().startsWith("image/")) { k.disconnect(); return null; }
            String nom = garderFlux(c, k.getInputStream(), type.split(";")[0].trim(), url.getPath());
            k.disconnect();
            if (nom != null) p.edit().putString(adresse, nom).apply();
            return nom;
        } catch (Exception e) { return null; }
    }

    static WebResourceResponse servir(Context c, String nom) {
        if (nom == null || !nom.matches("[0-9a-f]{32}\\.[a-z]{3,4}")) return absente();
        File f = new File(dossier(c), nom);
        if (!f.exists()) return absente();
        try {
            WebResourceResponse r = new WebResourceResponse(mime(nom), null, new FileInputStream(f));
            java.util.Map<String, String> e = new java.util.HashMap<>();
            e.put("Cache-Control", "max-age=31536000, immutable");   // le nom est l'empreinte : le contenu ne change jamais
            e.put("Access-Control-Allow-Origin", "*");
            r.setResponseHeaders(e);
            return r;
        } catch (Exception e) { return absente(); }
    }

    // la photo d'une session (Liseuse.photoDeSession) : le nom porte l'heure, il ne change jamais
    static WebResourceResponse servirSession(Context c, String nom) {
        if (nom == null || !nom.matches("[0-9a-f]{16}-[0-9a-z]{6,12}\\.jpg")) return absente();
        File f = new File(Liseuse.dossierSessions(c), nom);
        if (!f.exists()) return absente();
        try {
            WebResourceResponse r = new WebResourceResponse("image/jpeg", null, new FileInputStream(f));
            java.util.Map<String, String> e = new java.util.HashMap<>();
            e.put("Cache-Control", "max-age=31536000, immutable");
            e.put("Access-Control-Allow-Origin", "*");
            r.setResponseHeaders(e);
            return r;
        } catch (Exception e) { return absente(); }
    }

    static WebResourceResponse absente() {
        WebResourceResponse r = new WebResourceResponse("text/plain", "utf-8", new java.io.ByteArrayInputStream(new byte[0]));
        r.setStatusCodeAndReasonPhrase(404, "absente");
        return r;
    }

    // Pour toutes les WebView de l'application (carte, bulle, assistant) : rend
    // la réponse pour …/__image/, …/__distante/ et …/__session/, ou null pour le reste.
    static WebResourceResponse intercepter(Context c, WebResourceRequest q) {
        Uri u = q.getUrl();
        if (!"periggouanvic.github.io".equals(u.getHost())) return null;
        String chemin = u.getPath();
        if (chemin == null) return null;
        if (chemin.contains("/__image/")) return servir(c, u.getLastPathSegment());
        if (chemin.contains("/__session/")) return servirSession(c, u.getLastPathSegment());
        if (chemin.contains("/__distante/")) {
            String adresse = u.getQueryParameter("u");
            if (adresse == null) return absente();
            return servir(c, distante(c, adresse));
        }
        return null;
    }
}
