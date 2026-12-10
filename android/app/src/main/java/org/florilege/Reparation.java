package org.florilege;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Rect;
import android.os.Handler;
import android.os.Looper;
import android.view.PixelCopy;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;
import org.json.JSONTokener;

import androidx.webkit.ProfileStore;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

// La réparation d'une capture (Perig, 9 déc.) : certaines vidéos refusent le
// lecteur intégré de TikTok, et le capteur a photographié « Visiter TikTok pour
// voir la vidéo ». Ici la personne revoit la vidéo dans une vraie page TikTok,
// par-dessus l'espace, l'arrête où elle veut et garde cette image, qui remplace
// la capture (Capteur.garder, la page prévenue comme pour une capture ordinaire).
//
// Plusieurs façons d'ouvrir la même vidéo, jusqu'à ce qu'une marche : le lecteur
// à intégrer (le seul qui marche à chaque fois, Perig, 10 déc.), la page de la
// vidéo, l'ancienne adresse mobile.
//
// La rafale (Perig, 10 déc.) : arrêter la vidéo d'un toucher ouvre un menu
// publicitaire de TikTok, et viser le bon moment est difficile. Pendant que la
// vidéo joue, le milieu est donc photographié toutes les demi-secondes, et les
// dernières photos (environ six secondes) sont gardées en mémoire. « Garder cette
// image » les montre en planche ; la personne touche la meilleure.
//
// Si TikTok demande de se connecter, on peut le faire ici. La connexion vit dans
// un profil à part (androidx.webkit), que le capteur ne partage pas : il reste
// sans compte, car des milliers de vidéos photographiées au nom de la personne la
// feraient passer pour un robot. Là où Android n'offre pas de profil à part, la
// connexion est oubliée en fermant la réparation.
//
// L'image : une WebView ne se dessine pas avec la vidéo qui joue (essai du regard,
// 8 déc.) ; on copie donc ce que montre l'écran (PixelCopy), le milieu de la vue
// en 9:16 (le reste est assombri), comme les captures du capteur.
//
// La même vue sert à revoir un lien noté ou partagé dont l'aperçu n'a pas pu être
// lu (Instagram, qui demande de se connecter ; Perig, 9 déc.) : la vraie page,
// dans le même profil à part ; « Garder » prend le titre, la description et la
// légende visibles, avec l'image du milieu de l'écran (en 4:5), et les rend à la
// page (window.florilegeApercuGarde(adresse, { titre, description, texte, site,
// url, image })), qui en fait l'aperçu de la note.
final class Reparation {
    static final String PROFIL = "reparation";
    static final String[] NOMS = { "le lecteur à intégrer", "la page de la vidéo", "l'ancienne adresse mobile" };
    static final int RAFALE = 12, PAS_MS = 500, COLONNES = 4;   // 12 photos, une par demi-seconde
    static final String[] NOMS_INSTAGRAM = { "la page de la publication", "la publication à intégrer" };
    // ce qu'on lit d'une page revue : ses métadonnées, et la légende visible
    static final String LIRE = "(function(){function m(p){var e=document.querySelector('meta[property=\\''+p+'\\']')"
            + "||document.querySelector('meta[name=\\''+p+'\\']');return e&&e.content||'';}"
            + "var c=document.querySelector('.Caption')||document.querySelector('article h1')||document.querySelector('main h1')||document.querySelector('h1');"
            + "return JSON.stringify({titre:m('og:title')||document.title||'',description:m('og:description')||m('description')||'',"
            + "texte:((c&&c.innerText)||'').slice(0,3000),site:m('og:site_name')||'',url:location.href});})()";
    static final int MATCH = ViewGroup.LayoutParams.MATCH_PARENT, WRAP = ViewGroup.LayoutParams.WRAP_CONTENT;

    final Activity act;
    final FrameLayout racine;
    final Capteur capteur;
    final java.util.function.Consumer<String> page;   // du JavaScript pour la carte
    final Handler h = new Handler(Looper.getMainLooper());
    FrameLayout cadre, scene;
    WebView wv;
    View bandeA, bandeB;
    TextView etat;
    String id = "", auteur = "";
    String lien = "";            // en revoyant un lien : son adresse (sinon vide : une vidéo)
    String[] facons = {}, noms = {};
    float ratio = 9f / 16f;      // largeur / hauteur de ce qui sera gardé
    int facon = 0;
    boolean separe = false;
    Button garderBouton;
    String garderTexte = "";
    // la rafale : un anneau des dernières photos du milieu, de la taille des captures
    Bitmap[] anneau = new Bitmap[RAFALE];
    int tete = 0, compte = 0;
    Bitmap libre;                // la prochaine photo se fait dedans
    boolean enVol = false;       // une photo est en cours
    boolean choix = false;       // la planche est demandée ou montrée
    FrameLayout planche;
    final Runnable rafale = this::photographier;

    Reparation(Activity act, FrameLayout racine, Capteur capteur, java.util.function.Consumer<String> page) {
        this.act = act;
        this.racine = racine;
        this.capteur = capteur;
        this.page = page;
    }

    boolean ouverte() { return cadre != null; }

    void ouvrir(String numero, String qui) {
        fermer();
        id = numero == null ? "" : numero.replaceAll("[^0-9]", "");
        auteur = qui == null ? "" : qui.replaceAll("[^\\w.-]", "");
        if (id.isEmpty()) return;
        lien = "";
        facons = new String[]{ "https://www.tiktok.com/embed/v2/" + id,
                "https://www.tiktok.com/@" + auteur + "/video/" + id, "https://m.tiktok.com/v/" + id + ".html" };
        noms = NOMS;
        ratio = 9f / 16f;
        construire("Garder cette image");
    }

    static final java.util.regex.Pattern INSTAGRAM = java.util.regex.Pattern.compile(
            "^https?://(?:www\\.|m\\.)?instagram\\.com/(?:[\\w.]+/)?(?:p|reels?|tv)/([\\w-]+)");

    void ouvrirLien(String adresse) {
        fermer();
        if (adresse == null || !adresse.matches("^https?://\\S+$")) return;
        lien = adresse;
        id = "";
        java.util.regex.Matcher m = INSTAGRAM.matcher(adresse);
        if (m.find()) {
            facons = new String[]{ adresse, "https://www.instagram.com/p/" + m.group(1) + "/embed/captioned/" };
            noms = NOMS_INSTAGRAM;
        } else {
            facons = new String[]{ adresse };
            noms = new String[]{ "la page du lien" };
        }
        ratio = 4f / 5f;
        construire("Garder le texte et l'image");
    }

    void construire(String texte) {
        garderTexte = texte;
        capteur.mettreEnPause(true);
        float d = act.getResources().getDisplayMetrics().density;
        int p = Math.round(8 * d);

        cadre = new FrameLayout(act);
        cadre.setBackgroundColor(Color.BLACK);
        cadre.setClickable(true);   // rien ne passe à l'espace dessous
        LinearLayout col = new LinearLayout(act);
        col.setOrientation(LinearLayout.VERTICAL);
        cadre.addView(col, new FrameLayout.LayoutParams(MATCH, MATCH));

        scene = new FrameLayout(act);
        col.addView(scene, new LinearLayout.LayoutParams(MATCH, 0, 1f));
        wv = new WebView(act);
        separe = profilAPart(wv);   // avant tout autre usage de cette WebView
        WebSettings r = wv.getSettings();
        r.setJavaScriptEnabled(true);
        r.setDomStorageEnabled(true);
        r.setMediaPlaybackRequiresUserGesture(false);
        // comme Chrome : sans la marque « wv », TikTok sert sa page ordinaire
        r.setUserAgentString(r.getUserAgentString().replace("; wv", "").replaceAll(" Version/[\\d.]+", ""));
        CookieManager.getInstance().setAcceptThirdPartyCookies(wv, true);
        wv.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
                String s = q.getUrl().getScheme();
                return !("https".equals(s) || "http".equals(s));   // « ouvrir l'application TikTok » : ignoré
            }
        });
        scene.addView(wv, new FrameLayout.LayoutParams(MATCH, MATCH));
        // ce qui sera gardé : le milieu (9:16 ou 4:5) ; les bords, assombris, ne le seront pas
        bandeA = new View(act);
        bandeB = new View(act);
        for (View b : new View[]{ bandeA, bandeB }) {
            b.setBackgroundColor(0x99000000);
            scene.addView(b, new FrameLayout.LayoutParams(0, 0));
        }
        scene.addOnLayoutChangeListener((v, l, t, rr, bb, ol, ot, or, ob) -> h.post(this::placerBandes));

        etat = new TextView(act);
        etat.setTextColor(0xFFE8E6DF);
        etat.setTextSize(13);
        etat.setPadding(p, p, p, 0);
        col.addView(etat, new LinearLayout.LayoutParams(MATCH, WRAP));
        LinearLayout boutons = new LinearLayout(act);
        boutons.setOrientation(LinearLayout.HORIZONTAL);
        boutons.setPadding(p / 2, p / 2, p / 2, p);
        col.addView(boutons, new LinearLayout.LayoutParams(MATCH, WRAP));
        if (facons.length > 1)
            boutons.addView(bouton("Autre façon", v -> charger((facon + 1) % facons.length)), new LinearLayout.LayoutParams(0, WRAP, 1f));
        garderBouton = bouton(garderTexte, v -> garder());
        boutons.addView(garderBouton, new LinearLayout.LayoutParams(0, WRAP, 1.4f));
        boutons.addView(bouton("Fermer", v -> fermer()), new LinearLayout.LayoutParams(0, WRAP, 1f));

        racine.addView(cadre, new FrameLayout.LayoutParams(MATCH, MATCH));
        charger(0);
    }

    Button bouton(String texte, View.OnClickListener f) {
        Button b = new Button(act);
        b.setText(texte);
        b.setAllCaps(false);
        b.setTextSize(13);
        b.setOnClickListener(f);
        return b;
    }

    void charger(int k) {
        if (wv == null) return;
        facon = k;
        if (choix) reprendre();
        oublierRafale();
        consigne();
        wv.loadUrl(facons[k]);
        lancerRafale();
    }

    void consigne() {
        if (etat == null) return;
        String connexion = separe ? " : la connexion reste à part, le capteur ne s'en sert pas." : " ; elle sera oubliée en fermant.";
        String quelle = facons.length > 1 ? "Façon " + (facon + 1) + " sur " + facons.length + " : " + noms[facon] + ". " : "";
        if (lien.isEmpty())
            etat.setText(quelle + "Laisse jouer la vidéo, sans la toucher (TikTok ouvrirait un menu). Juste après le bon moment, "
                    + "touche « Garder cette image » : les dernières secondes s'affichent, tu choisis la meilleure. "
                    + "Si TikTok demande de te connecter, tu peux le faire ici" + connexion);
        else
            etat.setText(quelle + "Fais venir l'image voulue dans le milieu clair : elle sera gardée, avec le titre et la légende. "
                    + "Si le site demande de te connecter, tu peux le faire ici" + connexion);
    }

    // --- la rafale ---

    void lancerRafale() {
        h.removeCallbacks(rafale);
        if (cadre != null && lien.isEmpty() && !choix) h.postDelayed(rafale, PAS_MS);
    }

    void oublierRafale() {
        // pas de recycle : une photo peut être en vol dans `libre`, et la planche montre l'anneau ;
        // la photo en vol, s'il y en a une, sera ignorée en arrivant (son anneau n'est plus le bon)
        anneau = new Bitmap[RAFALE];
        tete = 0;
        compte = 0;
        enVol = false;
        libre = null;
    }

    // Une photo du milieu dans l'anneau (les photos presque unies, page pas encore
    // dessinée, sont laissées), puis la suivante, ou la planche si elle est demandée.
    void photographier() {
        if (cadre == null || !lien.isEmpty() || enVol) return;
        if (scene.getWidth() == 0) { suite(); return; }
        if (libre == null) libre = Bitmap.createBitmap(Capteur.LARGEUR_CAPTURE, Capteur.HAUTEUR_CAPTURE, Bitmap.Config.ARGB_8888);
        final Bitmap b = libre;
        final String pour = id;
        final Bitmap[] dans = anneau;
        enVol = true;
        try {
            // PixelCopy met le milieu à l'échelle de `b`
            PixelCopy.request(act.getWindow(), milieu(), b, res -> {
                if (dans != anneau) return;   // fermée, ou une autre façon chargée entre-temps
                enVol = false;
                if (!pour.equals(id) || cadre == null) return;
                if (res == PixelCopy.SUCCESS && !Capteur.presqueUnie(b)) {
                    libre = anneau[tete];
                    anneau[tete] = b;
                    tete = (tete + 1) % RAFALE;
                    if (compte < RAFALE) compte++;
                }
                suite();
            }, h);
        } catch (Exception e) {
            enVol = false;
            suite();
        }
    }

    void suite() {
        if (cadre == null) return;
        if (choix) montrerPlanche();
        else lancerRafale();
    }

    // Les photos de l'anneau, de la plus ancienne à la plus récente, par-dessus la vidéo.
    void montrerPlanche() {
        if (cadre == null || planche != null) return;
        if (compte == 0) {
            choix = false;
            etat.setText("Pas encore d'image de la vidéo : elle n'apparaît sans doute pas dans la photo. "
                    + "Essaie une autre façon ; sinon, une capture d'écran du téléphone partagée vers Florilège.");
            lancerRafale();
            return;
        }
        float d = act.getResources().getDisplayMetrics().density;
        int marge = Math.round(3 * d);
        int lignes = (compte + COLONNES - 1) / COLONNES;
        int w = scene.getWidth(), hh = scene.getHeight();
        int cw = Math.min(w / COLONNES, Math.round((float) hh / lignes * 9f / 16f));
        int ch = Math.round(cw * 16f / 9f);
        planche = new FrameLayout(act);
        planche.setBackgroundColor(0xF2000000);
        planche.setClickable(true);   // rien ne passe à la vidéo dessous
        LinearLayout grille = new LinearLayout(act);
        grille.setOrientation(LinearLayout.VERTICAL);
        LinearLayout ligne = null;
        for (int i = 0; i < compte; i++) {
            if (i % COLONNES == 0) {
                ligne = new LinearLayout(act);
                ligne.setOrientation(LinearLayout.HORIZONTAL);
                grille.addView(ligne, new LinearLayout.LayoutParams(WRAP, WRAP));
            }
            final Bitmap b = anneau[(tete - compte + i + RAFALE) % RAFALE];
            ImageView iv = new ImageView(act);
            iv.setImageBitmap(b);
            iv.setScaleType(ImageView.ScaleType.FIT_CENTER);
            iv.setPadding(marge, marge, marge, marge);
            iv.setOnClickListener(v -> choisir(b));
            ligne.addView(iv, new LinearLayout.LayoutParams(cw, ch));
        }
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(WRAP, WRAP);
        lp.gravity = android.view.Gravity.CENTER;
        planche.addView(grille, lp);
        scene.addView(planche, new FrameLayout.LayoutParams(MATCH, MATCH));
        garderBouton.setText("Reprendre la vidéo");
        etat.setText("Les dernières secondes, de la plus ancienne (en haut) à la plus récente (en bas) : touche la meilleure image.");
    }

    void choisir(Bitmap b) {
        if (cadre == null || id.isEmpty()) return;
        boolean ok = capteur.garder(id, b);
        if (!ok) { etat.setText("Impossible de ranger l'image dans le téléphone."); return; }
        etat.setText("Gardée : elle remplace la capture.");
        final String pour = id;
        h.postDelayed(() -> { if (pour.equals(id)) fermer(); }, 1200);
    }

    void reprendre() {
        choix = false;
        if (planche != null && scene != null) scene.removeView(planche);
        planche = null;
        if (garderBouton != null) garderBouton.setText(garderTexte);
        consigne();
        lancerRafale();
    }

    // Le milieu de la vue (9:16 pour une vidéo, 4:5 pour un lien), en pixels de la fenêtre.
    Rect milieu() {
        int w = scene.getWidth(), hh = scene.getHeight();
        int cw = Math.min(w, Math.round(hh * ratio)), ch = Math.min(hh, Math.round(cw / ratio));
        int[] o = new int[2];
        scene.getLocationInWindow(o);
        int x = o[0] + (w - cw) / 2, y = o[1] + (hh - ch) / 2;
        return new Rect(x, y, x + cw, y + ch);
    }

    void placerBandes() {
        if (scene == null || scene.getWidth() == 0) return;
        int w = scene.getWidth(), hh = scene.getHeight();
        int cw = Math.min(w, Math.round(hh * ratio)), ch = Math.min(hh, Math.round(cw / ratio));
        FrameLayout.LayoutParams a = (FrameLayout.LayoutParams) bandeA.getLayoutParams(), b = (FrameLayout.LayoutParams) bandeB.getLayoutParams();
        if (cw < w) {   // des bandes à gauche et à droite
            a.width = b.width = (w - cw + 1) / 2; a.height = b.height = MATCH;
            a.leftMargin = 0; a.topMargin = 0; b.leftMargin = w - b.width; b.topMargin = 0;
        } else {         // en haut et en bas
            a.height = b.height = (hh - ch + 1) / 2; a.width = b.width = MATCH;
            a.leftMargin = 0; a.topMargin = 0; b.leftMargin = 0; b.topMargin = hh - b.height;
        }
        bandeA.setLayoutParams(a);
        bandeB.setLayoutParams(b);
    }

    void garder() {
        if (wv == null || scene.getWidth() == 0) return;
        if (!lien.isEmpty()) { garderLien(); return; }
        if (choix) { reprendre(); return; }   // le bouton dit alors « Reprendre la vidéo »
        // une dernière photo, celle de maintenant, puis la planche
        choix = true;
        h.removeCallbacks(rafale);
        etat.setText("Je rassemble les dernières secondes…");
        if (!enVol) photographier();   // sinon la photo en vol montrera la planche en arrivant
    }

    // Un lien revu : le texte de la page, puis l'image du milieu, rendus à la carte.
    void garderLien() {
        final String pour = lien;
        etat.setText("Je lis la page…");
        wv.evaluateJavascript(LIRE, res -> {
            if (!pour.equals(lien) || cadre == null) return;
            JSONObject info;
            try { info = new JSONObject((String) new JSONTokener(res).nextValue()); }
            catch (Exception e) { info = new JSONObject(); }
            final JSONObject infos = info;
            Rect r = milieu();
            final Bitmap b = Bitmap.createBitmap(r.width(), r.height(), Bitmap.Config.ARGB_8888);
            etat.setText("Je photographie l'écran…");
            try {
                PixelCopy.request(act.getWindow(), r, b, ok -> {
                    if (!pour.equals(lien) || cadre == null) { b.recycle(); return; }
                    boolean image = ok == PixelCopy.SUCCESS && !Capteur.presqueUnie(b);
                    final Bitmap copie = image ? b : null;
                    if (!image) b.recycle();
                    // l'image est rangée hors du fil principal
                    new Thread(() -> {
                        String nom = copie == null ? null : garderImage(copie);
                        if (copie != null) copie.recycle();
                        try { if (nom != null) infos.put("image", nom); } catch (Exception e) { /* rien */ }
                        h.post(() -> {
                            page.accept("window.florilegeApercuGarde && window.florilegeApercuGarde(" + JSONObject.quote(pour) + "," + infos + ")");
                            if (!pour.equals(lien) || etat == null) return;
                            etat.setText(nom != null ? "Gardés : le texte et l'image." : "Gardé : le texte (l'image du milieu était presque unie).");
                            h.postDelayed(() -> { if (pour.equals(lien)) fermer(); }, 1200);
                        });
                    }).start();
                }, h);
            } catch (Exception e) {
                b.recycle();
                etat.setText("La photo de l'écran a échoué.");
            }
        });
    }

    String garderImage(Bitmap b) {
        try {
            java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
            b.compress(Bitmap.CompressFormat.JPEG, 86, o);
            return Images.garderFlux(act, new java.io.ByteArrayInputStream(o.toByteArray()), "image/jpeg", "apercu.jpg");
        } catch (Exception e) { return null; }
    }

    // le retour du téléphone : la page d'avant, sinon fermer
    void retour() {
        if (planche != null) reprendre();
        else if (wv != null && wv.canGoBack()) wv.goBack();
        else fermer();
    }

    void fermer() {
        if (cadre == null) return;
        h.removeCallbacks(rafale);
        racine.removeView(cadre);
        if (wv != null) {
            wv.stopLoading();
            wv.destroy();
        }
        // sans profil à part, la connexion à TikTok ne survit pas à la réparation
        if (!separe) {
            CookieManager.getInstance().removeAllCookies(null);
            CookieManager.getInstance().flush();
        }
        cadre = null; scene = null; wv = null; etat = null; bandeA = bandeB = null;
        planche = null; garderBouton = null; choix = false;
        oublierRafale();
        id = ""; lien = "";
        capteur.mettreEnPause(false);
    }

    static boolean profilAPart(WebView v) {
        try {
            if (!WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) return false;
            ProfileStore.getInstance().getOrCreateProfile(PROFIL);
            WebViewCompat.setProfile(v, PROFIL);
            return true;
        } catch (Throwable t) {
            return false;
        }
    }
}
