package org.florilege;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;

// Le regard (essai) : Flora regarde une vidéo TikTok entière, sans le son.
//
// À quoi ça sert : beaucoup de vidéos n'ont ni paroles ni sous-titres, leur
// sens est écrit dans l'image. Le capteur n'en garde qu'une image ; ici on
// fait jouer la vidéo, muette, dans un lecteur caché, on en prend une dizaine
// d'images réparties sur toute sa durée, et on les donne à Gemma (IaLocale)
// avec une consigne : ce qui est écrit, ce qu'on voit, de quoi ça parle.
//
// Un essai à la fois. Le capteur est mis en pause pendant ce temps. Les images
// restent dans le cache de l'application (regard/), servies à la page par
// /__regard/<numéro>-<k>.jpg pour qu'on voie ce que Gemma a vu.
final class Regard {
    static final int IMAGES = 10;
    static final String LECTEUR = "https://www.tiktok.com/player/v1/%s?autoplay=0&controls=0&progress_bar=0"
            + "&play_button=0&volume_control=0&fullscreen_button=0&timestamp=0&loop=0&music_info=0"
            + "&description=0&rel=0&native_context_menu=0&closed_caption=0";
    // joue la vidéo sans le son, et dit où elle en est
    static final String JOUER = "(function(){var v=document.querySelector('video');if(!v)return 'aucune';"
            + "v.muted=true;v.volume=0;v.loop=false;if(v.paused){try{v.play()}catch(e){}}"
            + "return JSON.stringify({d:v.duration||0,t:v.currentTime||0,p:v.paused,e:v.ended});})()";

    final Handler h = new Handler(Looper.getMainLooper());
    final Context ctx;
    final WebView wv;
    final File dossier;
    final int largeurPx, hauteurPx;
    final Capteur capteur;

    // l'essai en cours (fil principal)
    String id, demande;
    IaLocale.Retour retour;
    List<File> images = new ArrayList<>();
    long debut, empreintePrec = 0;
    int differentes = 0, sondages = 0;
    double duree = 0, dernierT = -1;
    boolean joue = false;

    Regard(Context ctx, FrameLayout racine, Capteur capteur) {
        this.ctx = ctx;
        this.capteur = capteur;
        dossier = new File(ctx.getCacheDir(), "regard");
        dossier.mkdirs();
        float d = ctx.getResources().getDisplayMetrics().density;
        largeurPx = Math.round(Capteur.LARGEUR_CSS * d);
        hauteurPx = Math.round(Capteur.HAUTEUR_CSS * d);
        wv = new WebView(ctx);
        wv.getSettings().setJavaScriptEnabled(true);
        wv.getSettings().setDomStorageEnabled(true);
        // la vidéo doit pouvoir jouer sans geste ; elle est rendue muette avant de jouer
        wv.getSettings().setMediaPlaybackRequiresUserGesture(false);
        wv.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView v, String url) {
                String x = id;
                if (x != null && url != null && url.contains(x)) h.postDelayed(() -> sonder(x), 2500);
            }
        });
        racine.addView(wv, 0, new FrameLayout.LayoutParams(largeurPx, hauteurPx));
    }

    // La page demande : regarder la vidéo `numero`, puis poser `consigne` à Gemma.
    // Les nouvelles arrivent par retour (id, sorte, texte) : « etape » (où on en est),
    // « images » (combien, pour les montrer), puis les morceaux de Gemma, « fin » ou « erreur ».
    void regarder(String demandeId, String numero, String consigne, IaLocale.Retour r) {
        h.post(() -> {
            if (id != null) { r.rendre(demandeId, "erreur", "un regard est déjà en cours"); return; }
            String n = numero.replaceAll("[^0-9]", "");
            if (n.isEmpty()) { r.rendre(demandeId, "erreur", "numéro de vidéo illisible"); return; }
            id = n; demande = demandeId; retour = r;
            images = new ArrayList<>();
            debut = System.currentTimeMillis();
            empreintePrec = 0; differentes = 0; sondages = 0; duree = 0; dernierT = -1; joue = false;
            this.consigne = consigne;
            File[] vieilles = dossier.listFiles();
            if (vieilles != null) for (File f : vieilles) f.delete();
            capteur.mettreEnPause(true);
            r.rendre(demande, "etape", "Ouverture de la vidéo…");
            wv.loadUrl(String.format(LECTEUR, n));
            h.postDelayed(() -> { if (n.equals(id) && images.isEmpty() && sondages == 0) echouer("la vidéo ne s'ouvre pas"); }, 30000);
        });
    }
    String consigne;

    // Lancer la lecture et apprendre la durée, puis prendre les images.
    void sonder(String x) {
        if (!x.equals(id)) return;
        wv.evaluateJavascript(JOUER, v -> {
            if (!x.equals(id)) return;
            sondages++;
            try {
                String s = v == null ? "" : v.replaceAll("^\"|\"$", "").replace("\\\"", "\"");
                if (s.startsWith("{")) {
                    JSONObject o = new JSONObject(s);
                    duree = o.optDouble("d", 0);
                    double t = o.optDouble("t", 0);
                    if (dernierT >= 0 && t > dernierT) joue = true;
                    dernierT = t;
                }
            } catch (Exception e) { /* on prendra les images quand même */ }
            if (images.isEmpty() && duree <= 0 && sondages < 8) { h.postDelayed(() -> sonder(x), 700); return; }
            if (images.isEmpty()) {
                retour.rendre(demande, "etape", duree > 0 ? String.format(java.util.Locale.FRANCE,
                        "La vidéo dure %.0f s : %d images, une toutes les %.1f s…", duree, IMAGES, intervalle() / 1000.0)
                        : "Durée inconnue : " + IMAGES + " images, une toutes les 3 s…");
                prendre(x);
            }
        });
    }

    long intervalle() {
        double d = duree > 0 ? duree : 30;
        return Math.max(1000, Math.min(15000, Math.round(d * 1000 / IMAGES)));
    }

    void prendre(String x) {
        if (!x.equals(id)) return;
        Bitmap b;
        try {
            b = Bitmap.createBitmap(largeurPx, hauteurPx, Bitmap.Config.ARGB_8888);
            wv.draw(new Canvas(b));
        } catch (Throwable t) { echouer("image impossible"); return; }
        long e = empreinte(b);
        if (e != empreintePrec) differentes++;
        empreintePrec = e;
        Bitmap g = Bitmap.createScaledBitmap(b, Capteur.LARGEUR_CAPTURE, Capteur.HAUTEUR_CAPTURE, true);
        b.recycle();
        File f = new File(dossier, x + "-" + images.size() + ".jpg");
        try (FileOutputStream out = new FileOutputStream(f)) { g.compress(Bitmap.CompressFormat.JPEG, 85, out); }
        catch (Exception ex) { g.recycle(); echouer("image non écrite"); return; }
        g.recycle();
        images.add(f);
        // où en est la lecture (la vidéo avance-t-elle ?) ; et la relancer si elle s'est arrêtée
        wv.evaluateJavascript(JOUER, v -> {
            try {
                String s = v == null ? "" : v.replaceAll("^\"|\"$", "").replace("\\\"", "\"");
                if (s.startsWith("{")) {
                    double t = new JSONObject(s).optDouble("t", 0);
                    if (dernierT >= 0 && t > dernierT) joue = true;
                    dernierT = t;
                }
            } catch (Exception ex) { /* rien */ }
        });
        if (images.size() < IMAGES) h.postDelayed(() -> prendre(x), intervalle());
        else h.postDelayed(() -> donner(x), 300);
    }

    // Une empreinte grossière de l'image : pour savoir si la vidéo bouge dans les captures.
    static long empreinte(Bitmap b) {
        long s = 1125899906842597L;
        int w = b.getWidth(), hh = b.getHeight();
        for (int y = 1; y < 24; y++)
            for (int x = 1; x < 14; x++) s = 31 * s + (b.getPixel(x * w / 14, y * hh / 24) >> 4 & 0x0f0f0f);
        return s;
    }

    void donner(String x) {
        if (!x.equals(id)) return;
        wv.loadUrl("about:blank");
        long msFilm = System.currentTimeMillis() - debut;
        try {
            JSONObject o = new JSONObject();
            o.put("images", images.size());
            o.put("differentes", differentes);
            o.put("joue", joue);
            o.put("duree", duree);
            o.put("msFilm", msFilm);
            retour.rendre(demande, "images", o.toString());
        } catch (Exception e) { /* rien */ }
        retour.rendre(demande, "etape", "Gemma regarde les " + images.size() + " images…");
        String d = demande;
        IaLocale.Retour r = retour;
        List<File> imgs = images;
        // la suite (Gemma) n'a plus besoin du lecteur : on libère le regard, on rend la main au capteur
        id = null; demande = null; retour = null;
        capteur.mettreEnPause(false);
        IaLocale.regarder(ctx, d, consigne, imgs, r);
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
