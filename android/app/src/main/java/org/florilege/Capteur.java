package org.florilege;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;
import java.util.function.Consumer;

// Le capteur : photographie les vidéos TikTok une à une, lentement, dans un
// lecteur TikTok (www.tiktok.com/player/v1/<numéro>) caché sous la carte.
//
// Pourquoi : l'export TikTok ne contient que des liens et des dates, et TikTok
// ne fournit plus d'image d'aperçu. Sans image, les vidéos importées ne valent
// rien. On fait donc ce que ferait une personne patiente : ouvrir chaque
// vidéo, regarder sa première image, la garder.
//
// Avec douceur : une capture toutes les dix secondes au plus, seulement quand
// l'application est ouverte, et arrêt complet si TikTok refuse (403, 429) ou si
// les captures restent vides. Les captures restent dans le téléphone.
class Capteur {
    // le lecteur TikTok ne se dessine pas en dessous de 325 × 578 points
    static final int LARGEUR_CSS = 325, HAUTEUR_CSS = 578;
    // la capture gardée, en pixels : la grande pour voir de près (<id>.jpg),
    // la petite pour les planches lointaines (<id>-p.jpg)
    static final int LARGEUR_CAPTURE = 540, HAUTEUR_CAPTURE = 960;
    static final int LARGEUR_PETITE = 180, HAUTEUR_PETITE = 320;
    static final String LECTEUR = "https://www.tiktok.com/player/v1/%s?autoplay=0&controls=0&progress_bar=0"
            + "&play_button=0&volume_control=0&fullscreen_button=0&timestamp=0&loop=0&music_info=0"
            + "&description=0&rel=0&native_context_menu=0&closed_caption=0";

    final Handler h = new Handler(Looper.getMainLooper());
    final WebView wv;
    volatile boolean mort;   // son moteur s'est arrêté (Journal) : il ne sert plus
    final File dossier;
    final Context ctx;
    // les copies vers le dossier de sauvegarde, une à la fois, hors du fil principal
    final java.util.concurrent.ExecutorService copies = java.util.concurrent.Executors.newSingleThreadExecutor();
    final Consumer<String> annonce;
    final int largeurPx, hauteurPx;

    // état, partagé avec la page (fil du pont JavaScript) : protégé par `this`
    final Set<String> faites = new HashSet<>();
    // faites avant les grandes captures (pas de petite à côté) : à refaire, après les neuves
    final LinkedHashSet<String> anciennes = new LinkedHashSet<>();
    final ArrayDeque<String> prioritaires = new ArrayDeque<>();
    final LinkedHashSet<String> fond = new LinkedHashSet<>();
    final Map<String, Integer> echecs = new HashMap<>();
    int cadence = 10000, seance = 0, vides = 0, videsDeSuite = 0, nbEchecs = 0;
    String enCours = null, bloque = null;
    boolean enPause = false, prevu = false;
    // rien sans une demande de la page : en pause depuis le 11 déc. (TikTok refusait à répétition),
    // la page n'en fait plus, et les anciennes captures ne se refont plus d'elles-mêmes au retour
    boolean demande = false;
    int essai = 0;

    static volatile Capteur ici;   // celui de l'application (SerieTikTok y range ses photos)
    Capteur(Context ctx, FrameLayout racine, Consumer<String> annonce) {
        this.annonce = annonce;
        this.ctx = ctx;
        ici = this;
        dossier = new File(ctx.getFilesDir(), "captures");
        dossier.mkdirs();
        recompter();


        float d = ctx.getResources().getDisplayMetrics().density;
        largeurPx = Math.round(LARGEUR_CSS * d);
        hauteurPx = Math.round(HAUTEUR_CSS * d);
        wv = new WebView(ctx);
        wv.getSettings().setJavaScriptEnabled(true);
        wv.getSettings().setDomStorageEnabled(true);
        wv.getSettings().setMediaPlaybackRequiresUserGesture(true);   // jamais de son
        wv.setWebViewClient(new WebViewClient() {
            @Override
            public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
                mort = true;
                return Journal.moteurArrete(v.getContext(), v, d, "le lecteur caché des vidéos");
            }
            @Override
            public void onPageFinished(WebView v, String url) {
                String id = enCours;
                if (id != null && url != null && url.contains(id)) {
                    essai = 0;
                    h.postDelayed(() -> photographier(id), 3500);
                }
            }
            @Override
            public void onReceivedHttpError(WebView v, WebResourceRequest q, WebResourceResponse r) {
                if (!q.isForMainFrame()) return;
                int code = r.getStatusCode();
                if (code == 403 || code == 429) arreter("TikTok refuse (HTTP " + code + ")");
                else if (enCours != null) echouer(enCours);
            }
            @Override
            public void onReceivedError(WebView v, WebResourceRequest q, WebResourceError e) {
                if (q.isForMainFrame() && enCours != null) echouer(enCours);
            }
        });
        racine.addView(wv, new FrameLayout.LayoutParams(largeurPx, hauteurPx));
    }

    // Ce qui est dans le dossier des captures (au départ, et après le retour
    // des captures gardées dans le dossier de sauvegarde).
    synchronized void recompter() {
        String[] noms = dossier.list();
        if (noms == null) return;
        Set<String> petites = new HashSet<>();
        for (String n : noms) {
            if (n.endsWith("-p.jpg")) petites.add(n.substring(0, n.length() - 6));
            else if (n.endsWith(".jpg")) faites.add(n.substring(0, n.length() - 4));
        }
        anciennes.clear();
        for (String id : faites) if (!petites.contains(id)) anciennes.add(id);
    }

    // ─── Ce que la page demande ──────────────────────────────────────────
    synchronized String capturees() {
        return new JSONArray(faites).toString();
    }

    void demander(String json, boolean prioritaire) {
        synchronized (this) {
            try {
                JSONArray a = new JSONArray(json);
                if (prioritaire) prioritaires.clear();
                for (int k = 0; k < a.length(); k++) {
                    String id = a.getString(k).replaceAll("[^0-9]", "");
                    if (id.isEmpty() || (faites.contains(id) && !anciennes.contains(id))) continue;
                    if (prioritaire) prioritaires.add(id); else fond.add(id);
                }
            } catch (Exception e) { /* demande mal formée : ignorée */ }
            demande = true;
        }
        h.post(this::prevoir);
    }

    synchronized String etat() {
        try {
            JSONObject o = new JSONObject();
            o.put("faites", faites.size());
            o.put("aRefaire", anciennes.size());
            o.put("seance", seance);
            o.put("attente", fond.size());
            o.put("vides", vides);
            o.put("echecs", nbEchecs);
            o.put("cadence", cadence);
            o.put("enCours", enCours != null);
            if (bloque != null) o.put("bloque", bloque);
            return o.toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    synchronized void reglerCadence(int ms) {
        cadence = Math.max(5000, ms);
    }

    void mettreEnPause(boolean p) {
        synchronized (this) { enPause = p; }
        if (!p) h.post(this::prevoir);
    }

    // L'image servie à la page, ou 404.
    WebResourceResponse reponse(String id) {
        String nom = id.matches("[0-9]+(-p)?") ? id : id.replaceAll("[^0-9]", "");
        File f = new File(dossier, nom + ".jpg");
        try {
            if (f.exists()) return new WebResourceResponse("image/jpeg", null, new FileInputStream(f));
        } catch (Exception e) { /* illisible : 404 */ }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }

    // ─── La boucle, sur le fil principal ─────────────────────────────────
    void prevoir() {
        synchronized (this) {
            if (!demande || prevu || enCours != null || enPause || bloque != null) return;
            prevu = true;
        }
        h.postDelayed(this::suivant, 500);
    }

    void suivant() {
        String id;
        synchronized (this) {
            prevu = false;
            if (!demande || enCours != null || enPause || bloque != null) return;
            id = prendre();
            if (id == null) return;
            enCours = id;
        }
        if (mort) return;
        wv.loadUrl(String.format(LECTEUR, id));
        h.postDelayed(() -> { if (id.equals(enCours)) echouer(id); }, 25000);
    }

    // la prochaine vidéo : ce qui est à l'écran d'abord, puis le fond
    private String prendre() {
        while (!prioritaires.isEmpty()) {
            String id = prioritaires.poll();
            if (!faites.contains(id) || anciennes.contains(id)) { fond.remove(id); return id; }
        }
        java.util.Iterator<String> it = fond.iterator();
        while (it.hasNext()) {
            String id = it.next();
            it.remove();
            if (!faites.contains(id)) return id;
        }
        java.util.Iterator<String> vieilles = anciennes.iterator();
        if (vieilles.hasNext()) return vieilles.next();   // retirée seulement une fois refaite
        return null;
    }

    void photographier(String id) {
        if (!id.equals(enCours) || mort) return;
        Bitmap b;
        try {
            b = Bitmap.createBitmap(largeurPx, hauteurPx, Bitmap.Config.ARGB_8888);
            wv.draw(new Canvas(b));
        } catch (Throwable t) {
            echouer(id);
            return;
        }
        if (presqueUnie(b)) {
            b.recycle();
            if (++essai < 3) { h.postDelayed(() -> photographier(id), 3000); return; }
            synchronized (this) {
                vides++;
                if (++videsDeSuite >= 10) bloque = "10 captures vides de suite";
            }
            finir(id, false);
            return;
        }
        boolean garde = garder(id, b);
        b.recycle();
        if (!garde) { echouer(id); return; }
        synchronized (this) {
            seance++;
            videsDeSuite = 0;
        }
        finir(id, true);
    }

    // Une image (en 9:16, de n'importe quelle taille) rangée comme capture de cette vidéo :
    // la grande et la petite, la copie dans le dossier de sauvegarde, la page prévenue.
    // Aussi pour une capture réparée à la main (Reparation). Sur le fil principal.
    boolean garder(String id, Bitmap b) {
        if (!ecrireDans(dossier, id, b)) return false;
        File fp = new File(dossier, id + "-p.jpg"), fg = new File(dossier, id + ".jpg");
        synchronized (this) {
            anciennes.remove(id);
            faites.add(id);
        }
        // une copie dans le dossier de sauvegarde, s'il y en a un
        copies.execute(() -> { Dossier.copierCapture(ctx, fp); Dossier.copierCapture(ctx, fg); });
        annonce.accept(id);
        return true;
    }

    // Les deux tailles écrites dans le dossier des captures (la petite d'abord : une grande
    // sans petite serait prise pour une ancienne)
    static boolean ecrireDans(File dossier, String id, Bitmap b) {
        Bitmap grande = Bitmap.createScaledBitmap(b, LARGEUR_CAPTURE, HAUTEUR_CAPTURE, true);
        Bitmap petite = Bitmap.createScaledBitmap(b, LARGEUR_PETITE, HAUTEUR_PETITE, true);
        File fp = new File(dossier, id + "-p.jpg"), fg = new File(dossier, id + ".jpg");
        File tmp = new File(dossier, id + ".tmp");
        try {
            try (FileOutputStream out = new FileOutputStream(fp)) { petite.compress(Bitmap.CompressFormat.JPEG, 80, out); }
            try (FileOutputStream out = new FileOutputStream(tmp)) { grande.compress(Bitmap.CompressFormat.JPEG, 82, out); }
            if (!tmp.renameTo(fg)) throw new Exception("renommage");
            return true;
        } catch (Exception e) {
            tmp.delete();
            return false;
        } finally {
            if (grande != b) grande.recycle();
            if (petite != b) petite.recycle();
        }
    }
    // Sans la carte ouverte (la photo prise hors de Florilège) : le fichier seul ; la page le
    // trouvera à la prochaine ouverture (recompter)
    static boolean ecrire(android.content.Context c, String id, Bitmap b) {
        File d = new File(c.getFilesDir(), "captures");
        d.mkdirs();
        return ecrireDans(d, id, b);
    }

    // Une image presque d'une seule couleur : le lecteur n'a encore rien dessiné.
    static boolean presqueUnie(Bitmap b) {
        int w = b.getWidth(), hh = b.getHeight();
        double s = 0, s2 = 0;
        int n = 0;
        for (int y = 1; y < 16; y++)
            for (int x = 1; x < 16; x++) {
                int p = b.getPixel(x * w / 16, y * hh / 16);
                double l = 0.3 * ((p >> 16) & 255) + 0.59 * ((p >> 8) & 255) + 0.11 * (p & 255);
                s += l; s2 += l * l; n++;
            }
        double m = s / n;
        return s2 / n - m * m < 60;
    }

    void echouer(String id) {
        synchronized (this) {
            if (!id.equals(enCours)) return;
            nbEchecs++;
            int k = echecs.getOrDefault(id, 0) + 1;
            echecs.put(id, k);
            if (k < 2) fond.add(id);   // une deuxième chance, plus tard
        }
        finir(id, false);
    }

    void arreter(String raison) {
        synchronized (this) { bloque = raison; }
        if (enCours != null) finir(enCours, false);
    }

    void finir(String id, boolean reussi) {
        synchronized (this) {
            if (!id.equals(enCours)) return;
            enCours = null;
            if (!reussi) anciennes.remove(id);   // l'ancienne petite image reste, on ne s'acharne pas
        }
        wv.loadUrl("about:blank");
        int attente;
        synchronized (this) { attente = cadence; prevu = true; }
        h.postDelayed(this::suivant, attente);
    }
}
