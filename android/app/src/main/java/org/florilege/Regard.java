package org.florilege;

import android.content.Context;
import android.graphics.Bitmap;
import android.media.MediaMetadataRetriever;
import android.os.Handler;
import android.os.Looper;
import android.webkit.CookieManager;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;

// Le regard (essai) : Flora regarde une vidéo TikTok entière.
//
// À quoi ça sert : beaucoup de vidéos n'ont ni paroles ni sous-titres, leur
// sens est écrit dans l'image. On en prend une dizaine d'images réparties sur
// toute la durée et on les donne à Gemma (IaLocale) avec une consigne : ce qui
// est écrit, ce qu'on voit, de quoi ça parle.
//
// Comment : photographier le lecteur pendant qu'il joue ne marche pas (essai du
// 8 déc. : dix fois la même image, la vidéo n'est pas dans le dessin de la
// WebView). On ouvre donc le lecteur TikTok caché, on lui demande l'adresse du
// fichier qu'il joue, on télécharge ce fichier depuis le téléphone (avec ses
// témoins et sa provenance, comme le lecteur), et Android en tire les images
// (MediaMetadataRetriever). Le fichier reste dans le cache de l'application,
// le temps de l'essai ; plus tard il servira aussi pour le son.
//
// Un essai à la fois. Le capteur est mis en pause pendant ce temps. Les images
// sont servies à la page par /__regard/<numéro>-<k>.jpg.
final class Regard {
    static final int IMAGES = 10;
    static final String LECTEUR = "https://www.tiktok.com/player/v1/%s?autoplay=0&controls=0&progress_bar=0"
            + "&play_button=0&volume_control=0&fullscreen_button=0&timestamp=0&loop=0&music_info=0"
            + "&description=0&rel=0&native_context_menu=0&closed_caption=0";
    // rend la vidéo muette, la lance (pour qu'elle choisisse son fichier) et dit d'où elle vient
    static final String SONDER = "(function(){var v=document.querySelector('video');if(!v)return 'aucune';"
            + "v.muted=true;v.volume=0;if(v.paused){try{v.play()}catch(e){}}"
            + "var s=v.currentSrc||v.src||'';if(!s){var x=v.querySelector('source');if(x)s=x.src||'';}"
            + "return JSON.stringify({s:s,d:v.duration||0});})()";

    final Handler h = new Handler(Looper.getMainLooper());
    final Context ctx;
    final WebView wv;
    final File dossier;
    final Capteur capteur;

    // l'essai en cours (fil principal)
    String id, demande, consigne;
    IaLocale.Retour retour;
    long debut;
    int sondages = 0;

    Regard(Context ctx, FrameLayout racine, Capteur capteur) {
        this.ctx = ctx;
        this.capteur = capteur;
        dossier = new File(ctx.getCacheDir(), "regard");
        dossier.mkdirs();
        float d = ctx.getResources().getDisplayMetrics().density;
        wv = new WebView(ctx);
        wv.getSettings().setJavaScriptEnabled(true);
        wv.getSettings().setDomStorageEnabled(true);
        // la vidéo doit pouvoir démarrer sans geste ; elle est rendue muette avant
        wv.getSettings().setMediaPlaybackRequiresUserGesture(false);
        wv.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView v, String url) {
                String x = id;
                if (x != null && url != null && url.contains(x)) h.postDelayed(() -> sonder(x), 2000);
            }
        });
        racine.addView(wv, 0, new FrameLayout.LayoutParams(Math.round(Capteur.LARGEUR_CSS * d), Math.round(Capteur.HAUTEUR_CSS * d)));
    }

    // La page demande : regarder la vidéo `numero`, puis poser `consigne` à Gemma.
    // Les nouvelles arrivent par retour (id, sorte, texte) : « etape » (où on en est),
    // « images » (combien, pour les montrer), puis les morceaux de Gemma, « fin » ou « erreur ».
    void regarder(String demandeId, String numero, String consigne, IaLocale.Retour r) {
        h.post(() -> {
            if (id != null) { r.rendre(demandeId, "erreur", "un regard est déjà en cours"); return; }
            String n = numero.replaceAll("[^0-9]", "");
            if (n.isEmpty()) { r.rendre(demandeId, "erreur", "numéro de vidéo illisible"); return; }
            id = n; demande = demandeId; retour = r; this.consigne = consigne;
            debut = System.currentTimeMillis();
            sondages = 0;
            File[] vieilles = dossier.listFiles();
            if (vieilles != null) for (File f : vieilles) f.delete();
            capteur.mettreEnPause(true);
            r.rendre(demande, "etape", "ouverture du lecteur…");
            wv.loadUrl(String.format(LECTEUR, n));
            h.postDelayed(() -> { if (n.equals(id) && sondages == 0) echouer("le lecteur TikTok ne s'ouvre pas"); }, 30000);
        });
    }

    // Demander au lecteur l'adresse du fichier vidéo (il lui faut parfois un moment).
    void sonder(String x) {
        if (!x.equals(id)) return;
        wv.evaluateJavascript(SONDER, v -> {
            if (!x.equals(id)) return;
            sondages++;
            String src = "";
            try {
                String s = v == null ? "" : new org.json.JSONTokener(v).nextValue().toString();
                if (s.startsWith("{")) src = new JSONObject(s).optString("s", "");
            } catch (Exception e) { /* on réessaie */ }
            if (!src.startsWith("http")) {
                if (sondages < 12) { h.postDelayed(() -> sonder(x), 800); return; }
                echouer(src.startsWith("blob:") ? "le lecteur joue la vidéo par morceaux (blob:), sans adresse de fichier"
                        : "le lecteur ne donne pas l'adresse de la vidéo (« " + (src.isEmpty() ? String.valueOf(v) : src) + " »)");
                return;
            }
            String adresse = src;
            String agent = wv.getSettings().getUserAgentString();
            String temoins = CookieManager.getInstance().getCookie(adresse);
            wv.loadUrl("about:blank");
            retour.rendre(demande, "etape", "téléchargement de la vidéo (" + hote(adresse) + ")…");
            new Thread(() -> telechargerPuisExtraire(x, adresse, agent, temoins), "regard").start();
        });
    }

    static String hote(String u) {
        try { return new URL(u).getHost(); } catch (Exception e) { return "?"; }
    }

    // Hors du fil principal : le fichier, puis les images.
    void telechargerPuisExtraire(String x, String adresse, String agent, String temoins) {
        File video = new File(dossier, x + ".mp4");
        long t0 = System.currentTimeMillis();
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(adresse).openConnection();
            c.setInstanceFollowRedirects(true);
            c.setConnectTimeout(15000);
            c.setReadTimeout(30000);
            c.setRequestProperty("User-Agent", agent);
            c.setRequestProperty("Referer", "https://www.tiktok.com/");
            if (temoins != null) c.setRequestProperty("Cookie", temoins);
            int code = c.getResponseCode();
            if (code / 100 != 2) { h.post(() -> echouer("TikTok refuse le fichier (HTTP " + code + ")")); return; }
            try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(video)) {
                byte[] buf = new byte[65536];
                int k;
                long total = 0;
                while ((k = in.read(buf)) > 0) {
                    out.write(buf, 0, k);
                    if ((total += k) > 200_000_000L) throw new Exception("vidéo trop lourde");
                }
            }
        } catch (Exception e) {
            String m = e.getMessage() == null ? e.toString() : e.getMessage();
            h.post(() -> echouer("téléchargement raté : " + m));
            return;
        }
        long msTele = System.currentTimeMillis() - t0;
        long poids = video.length();
        List<File> images = new ArrayList<>();
        double duree = 0;
        int differentes = 0;
        long t1 = System.currentTimeMillis();
        MediaMetadataRetriever m = new MediaMetadataRetriever();
        try {
            m.setDataSource(video.getPath());
            String d = m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
            long dureeMs = d == null ? 0 : Long.parseLong(d);
            duree = dureeMs / 1000.0;
            if (dureeMs <= 0) throw new Exception("durée illisible");
            long prec = 0;
            for (int k = 0; k < IMAGES; k++) {
                long t = dureeMs * 1000L * (2 * k + 1) / (2 * IMAGES);   // au milieu de chaque dixième, en µs
                Bitmap b = m.getScaledFrameAtTime(t, MediaMetadataRetriever.OPTION_CLOSEST_SYNC,
                        Capteur.LARGEUR_CAPTURE, Capteur.HAUTEUR_CAPTURE);
                if (b == null) continue;
                long e = empreinte(b);
                if (e != prec) differentes++;
                prec = e;
                File f = new File(dossier, x + "-" + images.size() + ".jpg");
                try (FileOutputStream out = new FileOutputStream(f)) { b.compress(Bitmap.CompressFormat.JPEG, 85, out); }
                b.recycle();
                images.add(f);
            }
        } catch (Exception e) {
            String msg = e.getMessage() == null ? e.toString() : e.getMessage();
            h.post(() -> echouer("images non tirées de la vidéo : " + msg));
            return;
        } finally {
            try { m.release(); } catch (Exception e) { /* rien */ }
        }
        if (images.isEmpty()) { h.post(() -> echouer("aucune image tirée de la vidéo")); return; }
        long msImages = System.currentTimeMillis() - t1;
        double dureeF = duree;
        int diff = differentes;
        h.post(() -> donner(x, images, dureeF, diff, poids, msTele, msImages));
    }

    // Une empreinte grossière de l'image : pour savoir si les images diffèrent.
    static long empreinte(Bitmap b) {
        long s = 1125899906842597L;
        int w = b.getWidth(), hh = b.getHeight();
        for (int y = 1; y < 24; y++)
            for (int x = 1; x < 14; x++) s = 31 * s + (b.getPixel(x * w / 14, y * hh / 24) >> 4 & 0x0f0f0f);
        return s;
    }

    void donner(String x, List<File> images, double duree, int differentes, long poids, long msTele, long msImages) {
        if (!x.equals(id)) return;
        try {
            JSONObject o = new JSONObject();
            o.put("images", images.size());
            o.put("differentes", differentes);
            o.put("duree", duree);
            o.put("poids", poids);
            o.put("msTele", msTele);
            o.put("msImages", msImages);
            o.put("msFilm", System.currentTimeMillis() - debut);
            retour.rendre(demande, "images", o.toString());
        } catch (Exception e) { /* rien */ }
        retour.rendre(demande, "etape", "Gemma regarde les " + images.size() + " images…");
        String d = demande, c = consigne;
        IaLocale.Retour r = retour;
        // la suite (Gemma) n'a plus besoin du lecteur : on libère le regard, on rend la main au capteur
        id = null; demande = null; retour = null;
        capteur.mettreEnPause(false);
        IaLocale.regarder(ctx, d, c, images, r);
    }

    void echouer(String raison) {
        if (id == null) return;
        String d = demande;
        IaLocale.Retour r = retour;
        id = null; demande = null; retour = null;
        wv.loadUrl("about:blank");
        capteur.mettreEnPause(false);
        r.rendre(d, "erreur", raison);
    }

    WebResourceResponse reponse(String nom) {
        File f = new File(dossier, nom.replaceAll("[^0-9-]", "") + ".jpg");
        try {
            if (f.exists()) return new WebResourceResponse("image/jpeg", null, new FileInputStream(f));
        } catch (Exception e) { /* 404 */ }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }
}
