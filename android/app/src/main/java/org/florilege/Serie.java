package org.florilege;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Rect;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.PixelCopy;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

// Réparer les images en série (Perig, 20 déc. : « ça ne peut pas se faire un par un, il y
// en a trop »). La page donne une liste courte de vidéos (une quinzaine : l'écran occupé
// quelques minutes, choix de Perig) ; ici, une à la fois, le lecteur à intégrer
// (embed/v2, celui qui marche à chaque fois) joue la vidéo à l'écran, le milieu est
// photographié comme dans la réparation à la main (PixelCopy : une WebView ne se dessine
// pas avec la vidéo qui joue), et l'image est choisie seule : ni unie, ni écran de refus,
// la plus contrastée de celles prises après un moment. Puis une pause, et la suivante.
//
// Le risque principal : TikTok qui refuse (les captures automatiques sont en pause depuis
// le 11 déc., « je suis en train de me faire bannir »). Au premier signe (une erreur 403 ou
// 429, une page qui demande de prouver qu'on n'est pas un robot, deux vidéos de suite sans
// image, trois de suite à l'écran de refus), arrêt net. L'écran de refus d'une seule vidéo
// tient à elle : un échec, montré à la fin (sa dernière photo, en petit) : la page le dit par Flora, et on ne reprend que
// si Perig le demande. Sans compte : le profil ordinaire, comme le capteur, jamais celui
// où l'on a pu se connecter pendant une réparation à la main.
//
// La page est prévenue de chaque pas par window.florilegeSerie({ quoi, … }) :
//   quoi 'video' (k, total, id), 'faite' (id), 'echec' (id, raison), 'fin' (faites,
//   echecs, arret : null, 'toi' ou la raison du refus, refus : vrai si c'est TikTok).
// Les images gardées passent par Capteur.garder, la page les reçoit comme une capture.
final class Serie {
    static final String LECTEUR = "https://www.tiktok.com/embed/v2/";
    static final int PAS_MS = 350;          // une photo du milieu toutes les 350 ms
    static final int ECART_MS = 500;        // gardée si elle diffère de la dernière, 500 ms après elle
    static final int DIFFERENCE = 8;
    static final int VIVES = 10;            // les dix dernières gardées
    static final int REGARD_MS = 5000;      // après la première image, regarder encore 5 s
    static final int ASSEZ = 8;             // ou s'arrêter dès huit images différentes
    static final int PATIENCE_MS = 20000;   // une vidéo qui ne donne rien en 20 s : échec
    static final int REPOS_MS = 6000;       // la pause entre deux vidéos, plus un peu de hasard
    static final int HASARD_MS = 3000;
    static final int ECHECS_DE_SUITE = 2;   // deux vidéos de suite sans image : prudence, arrêt
    // L'écran de refus (« Regarder maintenant ») tient à la vidéo, pas forcément à un bannissement
    // (premier essai de Perig, 20 déc. : arrêt dès la première vidéo). Tenu 3 s, la vidéo est un
    // échec ; trois de suite seulement arrêtent la série.
    static final int REFUS_MS = 3000;
    static final int REFUS_DE_SUITE = 3;
    static final String SONDE = "(function(){var t=(document.body&&document.body.innerText||'').slice(0,4000);"
            + "document.querySelectorAll('video').forEach(function(v){try{v.muted=true;if(v.paused)v.play()}catch(e){}});"
            + "return /captcha|verify to continue|v[ée]rifi(?:e|ez|er) que|too many requests|trop de (?:requ[êe]tes|tentatives)|unusual traffic|trafic inhabituel/i.test(t)?'robot':'';})()";
    static final int MATCH = ViewGroup.LayoutParams.MATCH_PARENT, WRAP = ViewGroup.LayoutParams.WRAP_CONTENT;

    final Activity act;
    final FrameLayout racine;
    final Capteur capteur;
    final java.util.function.Consumer<String> page;
    final Handler h = new Handler(Looper.getMainLooper());
    FrameLayout cadre, scene;
    WebView wv;
    TextView etat;
    LinearLayout bande;            // les dernières images gardées, en petit
    String[] ids = {}, auteurs = {};
    int k = -1;                    // la vidéo en cours
    final JSONArray faites = new JSONArray(), echecs = new JSONArray();
    int echecsDeSuite = 0, refusDeSuite = 0;
    long refusT = 0;               // depuis quand l'écran de refus est à l'écran (0 : pas)
    Bitmap derniere;               // la dernière photo vue, pour montrer un échec
    String arret = null;
    boolean refus = false;
    // la vidéo en cours
    final java.util.ArrayList<Bitmap> vives = new java.util.ArrayList<>();
    final java.util.ArrayList<Long> quand = new java.util.ArrayList<>();
    int[] signature;
    long gardeeT, debutT, premiereT;
    int generation = 0;
    boolean enVol = false, enPause = false;
    final Runnable rafale = this::photographier;
    final Runnable sonder = this::sonder;
    final java.util.Random hasard = new java.util.Random();

    Serie(Activity act, FrameLayout racine, Capteur capteur, java.util.function.Consumer<String> page) {
        this.act = act;
        this.racine = racine;
        this.capteur = capteur;
        this.page = page;
    }

    boolean ouverte() { return cadre != null; }

    // json : [{ id, auteur }, …], de la plus récente à la plus ancienne
    void lancer(String json) {
        if (cadre != null) return;
        try {
            JSONArray a = new JSONArray(json);
            java.util.ArrayList<String> i = new java.util.ArrayList<>(), au = new java.util.ArrayList<>();
            for (int n = 0; n < a.length(); n++) {
                JSONObject o = a.optJSONObject(n);
                String id = o == null ? "" : o.optString("id", "").replaceAll("[^0-9]", "");
                if (id.isEmpty()) continue;
                i.add(id);
                au.add(o.optString("auteur", "").replaceAll("[^\\w.-]", ""));
            }
            ids = i.toArray(new String[0]);
            auteurs = au.toArray(new String[0]);
        } catch (Exception e) { ids = new String[0]; }
        if (ids.length == 0) { annoncer("{quoi:'fin',faites:[],echecs:[],arret:'liste vide',refus:false}"); return; }
        while (faites.length() > 0) faites.remove(0);
        while (echecs.length() > 0) echecs.remove(0);
        echecsDeSuite = 0; refusDeSuite = 0; arret = null; refus = false; k = -1;
        construire();
        suivante();
    }

    void construire() {
        capteur.mettreEnPause(true);
        float d = act.getResources().getDisplayMetrics().density;
        int p = Math.round(8 * d);
        cadre = new FrameLayout(act);
        cadre.setBackgroundColor(Color.BLACK);
        cadre.setClickable(true);
        cadre.setKeepScreenOn(true);   // l'écran reste allumé pendant la série
        LinearLayout col = new LinearLayout(act);
        col.setOrientation(LinearLayout.VERTICAL);
        cadre.addView(col, new FrameLayout.LayoutParams(MATCH, MATCH));
        scene = new FrameLayout(act);
        col.addView(scene, new LinearLayout.LayoutParams(MATCH, 0, 0.74f));
        bande = new LinearLayout(act);
        bande.setOrientation(LinearLayout.HORIZONTAL);
        bande.setBackgroundColor(0xFF111118);
        bande.setPadding(p / 2, p / 2, p / 2, p / 2);
        col.addView(bande, new LinearLayout.LayoutParams(MATCH, 0, 0.12f));
        etat = new TextView(act);
        etat.setTextColor(0xFFE8E6DF);
        etat.setTextSize(13);
        etat.setPadding(p, p, p, 0);
        col.addView(etat, new LinearLayout.LayoutParams(MATCH, WRAP));
        Button b = new Button(act);
        b.setText("Arrêter la série");
        b.setAllCaps(false);
        b.setTextSize(13);
        b.setOnClickListener(v -> arreter("toi", false));
        LinearLayout.LayoutParams lb = new LinearLayout.LayoutParams(MATCH, WRAP);
        lb.setMargins(p, p / 2, p, p);
        col.addView(b, lb);

        wv = new WebView(act);   // le profil ordinaire, sans compte (comme le capteur)
        WebSettings r = wv.getSettings();
        r.setJavaScriptEnabled(true);
        r.setDomStorageEnabled(true);
        r.setMediaPlaybackRequiresUserGesture(false);
        r.setUserAgentString(r.getUserAgentString().replace("; wv", "").replaceAll(" Version/[\\d.]+", ""));
        wv.setWebViewClient(new WebViewClient() {
            @Override
            public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail det) {
                Journal.moteurArrete(act, v, det, "la réparation en série");
                if (v == wv) { wv = null; arreter("le moteur des pages s'est arrêté", false); }
                return true;
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
                String s = q.getUrl().getScheme();
                return !("https".equals(s) || "http".equals(s));
            }
            @Override
            public void onReceivedHttpError(WebView v, WebResourceRequest q, WebResourceResponse res) {
                if (!q.isForMainFrame() || enPause) return;
                int c = res.getStatusCode();
                if (c == 403 || c == 429) arreter("TikTok a répondu " + c + (c == 429 ? " (trop de demandes)" : " (refusé)"), true);
            }
            @Override
            public void onReceivedError(WebView v, WebResourceRequest q, WebResourceError e) {
                if (!q.isForMainFrame() || enPause) return;
                arreter("la page ne s'est pas chargée (" + e.getDescription() + ")", false);
            }
        });
        scene.addView(wv, new FrameLayout.LayoutParams(0, 0));
        scene.addOnLayoutChangeListener((v, l, t, rr, bb, ol, ot, or, ob) -> h.post(this::placer));
        racine.addView(cadre, new FrameLayout.LayoutParams(MATCH, MATCH));
    }

    // le lecteur a juste la taille de la part 9:16 photographiée, au milieu de la scène
    void placer() {
        if (scene == null || wv == null || scene.getWidth() == 0) return;
        Rect m = milieuLocal();
        FrameLayout.LayoutParams v = (FrameLayout.LayoutParams) wv.getLayoutParams();
        if (v.width != m.width() || v.height != m.height() || v.leftMargin != m.left || v.topMargin != m.top) {
            v.width = m.width(); v.height = m.height(); v.leftMargin = m.left; v.topMargin = m.top;
            wv.setLayoutParams(v);
        }
    }
    Rect milieuLocal() {
        int w = scene.getWidth(), hh = scene.getHeight();
        int cw = Math.min(w, Math.round(hh * 9f / 16f)), ch = Math.min(hh, Math.round(cw * 16f / 9f));
        int x = (w - cw) / 2, y = (hh - ch) / 2;
        return new Rect(x, y, x + cw, y + ch);
    }
    Rect milieu() {
        Rect m = milieuLocal();
        int[] o = new int[2];
        scene.getLocationInWindow(o);
        m.offset(o[0], o[1]);
        return m;
    }

    void suivante() {
        if (cadre == null) return;
        k++;
        if (k >= ids.length) { finir(); return; }
        enPause = false;
        oublier();
        debutT = SystemClock.uptimeMillis();
        etat.setText("Vidéo " + (k + 1) + " sur " + ids.length + " : je la regarde et je choisis son image. "
                + faites.length() + " gardée" + (faites.length() > 1 ? "s" : "") + " jusqu'ici. Ne touche pas la vidéo.");
        annoncer("{quoi:'video',k:" + k + ",total:" + ids.length + ",id:" + JSONObject.quote(ids[k]) + "}");
        if (wv != null) wv.loadUrl(LECTEUR + ids[k]);
        h.postDelayed(rafale, PAS_MS);
        h.postDelayed(sonder, 1500);
    }

    void oublier() {
        generation++;
        h.removeCallbacks(rafale);
        h.removeCallbacks(sonder);
        for (Bitmap v : vives) v.recycle();   // la choisie est déjà rangée (Capteur.garder) et copiée en petit
        vives.clear();
        quand.clear();
        signature = null;
        gardeeT = premiereT = refusT = 0;
        if (derniere != null) { derniere.recycle(); derniere = null; }
        enVol = false;
    }

    // la vidéo est lancée (muette) si elle attend ; une page qui demande de prouver qu'on
    // n'est pas un robot arrête tout
    void sonder() {
        if (cadre == null || wv == null || enPause) return;
        final int gen = generation;
        wv.evaluateJavascript(SONDE, res -> {
            if (gen != generation || cadre == null) return;
            if (res != null && res.contains("robot")) { arreter("TikTok demande de prouver qu'on n'est pas un robot", true); return; }
            if (SystemClock.uptimeMillis() - debutT < 9000) h.postDelayed(sonder, 1500);
        });
    }

    void photographier() {
        if (cadre == null || enVol || enPause || scene.getWidth() == 0) { if (cadre != null && !enPause) h.postDelayed(rafale, PAS_MS); return; }
        final Bitmap b = Bitmap.createBitmap(Capteur.LARGEUR_CAPTURE, Capteur.HAUTEUR_CAPTURE, Bitmap.Config.ARGB_8888);
        final int gen = generation;
        enVol = true;
        try {
            PixelCopy.request(act.getWindow(), milieu(), b, res -> {
                if (gen != generation) return;
                enVol = false;
                if (cadre == null) return;
                long t = SystemClock.uptimeMillis();
                if (res == PixelCopy.SUCCESS && !Capteur.presqueUnie(b)) {
                    if (derniere != null) derniere.recycle();
                    derniere = Bitmap.createScaledBitmap(b, 90, 160, true);
                    if (ressembleAuRefus(b)) {
                        b.recycle();
                        if (refusT == 0) refusT = t;
                        if (t - refusT >= REFUS_MS) { echouer("l'écran de refus de TikTok", true); return; }
                        h.postDelayed(rafale, PAS_MS);
                        return;
                    }
                    refusT = 0;
                    int[] sig = Reparation.signer(b);
                    if (signature == null || (t - gardeeT >= ECART_MS && Reparation.ecart(sig, signature) > DIFFERENCE)) {
                        if (premiereT == 0) premiereT = t;
                        signature = sig;
                        gardeeT = t;
                        vives.add(b);
                        quand.add(t);
                        if (vives.size() > VIVES) { vives.remove(0).recycle(); quand.remove(0); }
                    } else b.recycle();
                } else b.recycle();
                if (premiereT > 0 && (t - premiereT >= REGARD_MS || vives.size() >= ASSEZ)) { choisir(); return; }
                if (t - debutT >= PATIENCE_MS) {
                    if (!vives.isEmpty()) choisir();
                    else echouer("aucune image en " + PATIENCE_MS / 1000 + " s", false);
                    return;
                }
                h.postDelayed(rafale, PAS_MS);
            }, h);
        } catch (Exception e) {
            enVol = false;
            h.postDelayed(rafale, PAS_MS);
        }
    }

    // la plus contrastée de celles prises au moins 1,5 s après la première (le début est
    // souvent un fondu ou la couverture), sinon la dernière
    void choisir() {
        h.removeCallbacks(rafale);
        h.removeCallbacks(sonder);
        Bitmap mieux = null;
        double haut = -1;
        for (int n = 0; n < vives.size(); n++) {
            if (quand.get(n) - premiereT < 1500) continue;
            double c = contraste(Reparation.signer(vives.get(n)));
            if (c > haut) { haut = c; mieux = vives.get(n); }
        }
        if (mieux == null && !vives.isEmpty()) mieux = vives.get(vives.size() - 1);
        if (mieux == null) { echouer("aucune image", false); return; }
        String id = ids[k];
        if (!capteur.garder(id, mieux)) { echouer("impossible de ranger l'image", false); return; }
        faites.put(id);
        echecsDeSuite = 0; refusDeSuite = 0;
        montrerGardee(mieux);
        annoncer("{quoi:'faite',id:" + JSONObject.quote(id) + "}");
        reposer();
    }

    static double contraste(int[] s) {
        double m = 0, m2 = 0;
        for (int v : s) { m += v; m2 += (double) v * v; }
        m /= s.length;
        return Math.sqrt(Math.max(0, m2 / s.length - m * m));
    }

    // un échec : la page reçoit aussi la dernière photo vue (en petit), pour la montrer
    void echouer(String raison, boolean ecranDeRefus) {
        String id = ids[k];
        echecs.put(id);
        String vue = derniere == null ? "" : enDonnees(derniere);
        annoncer("{quoi:'echec',id:" + JSONObject.quote(id) + ",raison:" + JSONObject.quote(raison)
                + ",refus:" + ecranDeRefus + ",vue:" + JSONObject.quote(vue) + "}");
        if (ecranDeRefus) {
            refusDeSuite++;
            if (refusDeSuite >= REFUS_DE_SUITE) { arreter(REFUS_DE_SUITE + " vidéos de suite montrent l'écran de refus de TikTok", true); return; }
        } else {
            echecsDeSuite++;
            if (echecsDeSuite >= ECHECS_DE_SUITE) { arreter(ECHECS_DE_SUITE + " vidéos de suite sans image : je m'arrête par prudence", true); return; }
        }
        reposer();
    }

    static String enDonnees(Bitmap b) {
        try {
            java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
            b.compress(Bitmap.CompressFormat.JPEG, 70, o);
            return "data:image/jpeg;base64," + android.util.Base64.encodeToString(o.toByteArray(), android.util.Base64.NO_WRAP);
        } catch (Exception e) { return ""; }
    }

    // la pause entre deux vidéos : le lecteur vidé, un compte à rebours
    void reposer() {
        oublier();
        enPause = true;
        if (wv != null) wv.loadUrl("about:blank");
        if (k + 1 >= ids.length) { h.postDelayed(this::finir, 600); return; }
        final long fin = SystemClock.uptimeMillis() + REPOS_MS + hasard.nextInt(HASARD_MS);
        final int gen = generation;
        Runnable compte = new Runnable() {
            @Override public void run() {
                if (gen != generation || cadre == null) return;
                long reste = fin - SystemClock.uptimeMillis();
                if (reste <= 0) { suivante(); return; }
                etat.setText("Pause : la suivante dans " + (reste + 999) / 1000 + " s (TikTok n'aime pas qu'on se presse). "
                        + faites.length() + " gardée" + (faites.length() > 1 ? "s" : "") + " sur " + ids.length + ".");
                h.postDelayed(this, 250);
            }
        };
        h.post(compte);
    }

    void montrerGardee(Bitmap b) {
        if (bande == null) return;
        ImageView iv = new ImageView(act);
        iv.setScaleType(ImageView.ScaleType.FIT_CENTER);
        iv.setImageBitmap(Bitmap.createScaledBitmap(b, Capteur.LARGEUR_PETITE, Capteur.HAUTEUR_PETITE, true));
        int p = Math.round(2 * act.getResources().getDisplayMetrics().density);
        iv.setPadding(p, 0, p, 0);
        bande.addView(iv, 0, new LinearLayout.LayoutParams(WRAP, MATCH));
        while (bande.getChildCount() > 8) bande.removeViewAt(bande.getChildCount() - 1);
    }

    // arrêt : par Perig (« toi »), ou au premier signe de refus (refus vrai)
    void arreter(String raison, boolean parTikTok) {
        if (cadre == null) return;
        arret = raison;
        refus = parTikTok;
        if (parTikTok && k >= 0 && k < ids.length && !contient(echecs, ids[k]) && !contient(faites, ids[k])) echecs.put(ids[k]);
        finir();
    }

    void finir() {
        if (cadre == null) return;
        oublier();
        enPause = true;
        racine.removeView(cadre);
        if (wv != null) { wv.stopLoading(); wv.destroy(); }
        cadre = null; scene = null; wv = null; etat = null; bande = null;
        capteur.mettreEnPause(false);
        int restantes = Math.max(0, ids.length - faites.length() - echecs.length());
        annoncer("{quoi:'fin',faites:" + faites + ",echecs:" + echecs + ",restantes:" + restantes
                + ",arret:" + (arret == null ? "null" : JSONObject.quote(arret)) + ",refus:" + refus + "}");
    }

    static boolean contient(JSONArray a, String v) {
        for (int n = 0; n < a.length(); n++) if (v.equals(a.optString(n))) return true;
        return false;
    }

    void annoncer(String objet) {
        page.accept("window.florilegeSerie && window.florilegeSerie(" + objet + ")");
    }

    // L'écran de refus du lecteur intégré, reconnu à ses couleurs : le même calcul que
    // ressembleAuRefus (docs/app/a-reparer.js), sur l'image réduite à 45 × 80.
    static boolean ressembleAuRefus(Bitmap grande) {
        final int w = 45, hh = 80;
        Bitmap b = Bitmap.createScaledBitmap(grande, w, hh, true);
        int noir = 0, rouge = 0, clair = 0, autre = 0;
        int[] parRangee = new int[hh];
        for (int y = 0; y < hh; y++)
            for (int x = 0; x < w; x++) {
                int c = b.getPixel(x, y);
                int r = Color.red(c), g = Color.green(c), bl = Color.blue(c);
                double l = 0.3 * r + 0.59 * g + 0.11 * bl;
                if (r > 150 && r - g > 80 && r - bl > 30) { rouge++; parRangee[y]++; }
                else if (l < 45) noir++;
                else if (l > 170 && Math.max(r, Math.max(g, bl)) - Math.min(r, Math.min(g, bl)) < 40) clair++;
                else autre++;
            }
        if (b != grande) b.recycle();
        int haut = -1, bas = -1, dansBouton = 0;
        for (int y = 0; y < hh; y++) if (parRangee[y] >= w / 3.0) { if (haut < 0) haut = y; bas = y; }
        if (haut < 0) return false;
        for (int y = haut; y <= bas; y++) dansBouton += parRangee[y];
        double n = w * hh, milieu = (haut + bas) / 2.0;
        boolean bouton = (bas - haut + 1) <= hh * 0.15 && dansBouton >= 0.7 * rouge && milieu >= hh * 0.5 && milieu <= hh * 0.92;
        return bouton && noir / n >= 0.72 && rouge / n >= 0.015 && rouge / n <= 0.2 && clair / n <= 0.12 && autre / n <= 0.18;
    }
}
