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
// vidéo joue, le milieu est donc photographié souvent. La planche vivante (Perig,
// 12 déc. : « que l'espace de sélection de la bonne image nous apparaisse
// rapidement ») : sous la vidéo, dès l'ouverture, les images arrivent à mesure
// (une nouvelle seulement si elle diffère assez de la précédente : un plan
// nouveau, un texte nouveau à l'écran), les dix dernières ; on touche la bonne,
// elle est gardée. Plus de bouton à viser ni d'attente.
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
    // la planche vivante : une photo toutes les 350 ms, gardée si elle diffère de la dernière
    // gardée (écart moyen de luminosité > DIFFERENCE sur une grille 9 × 16) et 600 ms après
    // elle ; les VIVES dernières, en COLONNES colonnes
    static final int VIVES = 10, PAS_MS = 350, ECART_MS = 600, COLONNES = 5, DIFFERENCE = 10;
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
    // la planche vivante : les dernières photos du milieu qui diffèrent, de la taille des captures
    final java.util.ArrayList<Bitmap> vives = new java.util.ArrayList<>();
    ImageView[] cases = new ImageView[0];
    int[] signature;             // la grille de luminosité de la dernière gardée
    long gardeeT;                // quand elle a été gardée
    int generation = 0;          // change à chaque façon chargée (une photo en vol d'avant est ignorée)
    Bitmap libre;                // la prochaine photo se fait dedans
    boolean enVol = false;       // une photo est en cours
    final Runnable rafale = this::photographier;
    // l'image choisie en grand, à la place de la vidéo (Perig, 12 déc. : dans la planche,
    // « quand il s'agit de choisir la meilleure image en fonction du texte il est trop
    // petit » ; un premier toucher la montre, un second la garde)
    ImageView apercu;
    Bitmap montree;              // celle qui est en grand (null : la vidéo)
    Button videoBouton;
    // Se connecter à TikTok (Perig, 20 déc. : TikTok refuse maintenant la vidéo sans compte, et
    // le lecteur à intégrer n'offre aucun moyen de se connecter) : la page de connexion, en
    // grand, dans le profil à part ; « ↩ La vidéo » revient au lecteur, la connexion gardée.
    static final String CONNEXION = "https://www.tiktok.com/login";
    Button connexionBouton;
    boolean enConnexion = false;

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
        col.addView(scene, new LinearLayout.LayoutParams(MATCH, 0, lien.isEmpty() ? 0.62f : 1f));
        // une vidéo : la planche vivante sous elle (jamais par-dessus : elle serait photographiée)
        if (lien.isEmpty()) {
            LinearLayout grille = new LinearLayout(act);
            grille.setOrientation(LinearLayout.VERTICAL);
            grille.setBackgroundColor(0xFF111118);
            grille.setPadding(p / 2, p / 2, p / 2, 0);
            cases = new ImageView[VIVES];
            LinearLayout ligne = null;
            for (int k = 0; k < VIVES; k++) {
                if (k % COLONNES == 0) {
                    ligne = new LinearLayout(act);
                    ligne.setOrientation(LinearLayout.HORIZONTAL);
                    grille.addView(ligne, new LinearLayout.LayoutParams(MATCH, 0, 1f));
                }
                final int n = k;
                ImageView iv = new ImageView(act);
                iv.setScaleType(ImageView.ScaleType.FIT_CENTER);
                iv.setPadding(p / 4, p / 4, p / 4, p / 4);
                iv.setOnClickListener(v -> { if (n < vives.size()) montrer(vives.get(n)); });
                cases[k] = iv;
                ligne.addView(iv, new LinearLayout.LayoutParams(0, MATCH, 1f));
            }
            col.addView(grille, new LinearLayout.LayoutParams(MATCH, 0, 0.38f));
        }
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
            public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
                Journal.moteurArrete(act, v, d, "la réparation");
                if (v == wv) { wv = null; fermer(); }
                return true;
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
                String s = q.getUrl().getScheme();
                return !("https".equals(s) || "http".equals(s));   // « ouvrir l'application TikTok » : ignoré
            }
            // connecté, TikTok mène à son accueil (Perig, 20 déc. : « une page qui n'est pas celle
            // que j'ai demandée ») : on revient de soi-même à la vidéo
            @Override
            public void onPageFinished(WebView v, String url) {
                if (v != wv || !enConnexion || url == null || !url.contains("tiktok.com") || url.contains("/login")) return;
                h.postDelayed(() -> { if (enConnexion && wv != null) charger(facon); }, 600);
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
        if (lien.isEmpty()) {   // l'image en grand : par-dessus la vidéo, la toucher la garde
            apercu = new ImageView(act);
            apercu.setScaleType(ImageView.ScaleType.FIT_CENTER);
            apercu.setBackgroundColor(Color.BLACK);
            apercu.setVisibility(View.GONE);
            apercu.setOnClickListener(v -> { if (montree != null) choisir(montree); });
            scene.addView(apercu, new FrameLayout.LayoutParams(MATCH, MATCH));
        }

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
        if (lien.isEmpty()) {   // une vidéo : se connecter à TikTok, ou revenir à la vidéo
            connexionBouton = bouton("Se connecter", v -> { if (enConnexion) charger(facon); else seConnecter(); });
            boutons.addView(connexionBouton, new LinearLayout.LayoutParams(0, WRAP, 1.1f));
        }
        if (!lien.isEmpty()) {   // une vidéo n'a plus de bouton : on touche l'image dans la planche
            garderBouton = bouton(garderTexte, v -> garder());
            boutons.addView(garderBouton, new LinearLayout.LayoutParams(0, WRAP, 1.4f));
        } else {                 // l'image en grand : revenir à la vidéo
            videoBouton = bouton("↩ La vidéo", v -> revenirVideo());
            videoBouton.setVisibility(View.GONE);
            boutons.addView(videoBouton, new LinearLayout.LayoutParams(0, WRAP, 1.2f));
        }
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

    void seConnecter() {
        if (wv == null) return;
        cacherApercu();
        oublierRafale();
        h.removeCallbacks(rafale);   // rien n'est photographié pendant la connexion
        enConnexion = true;
        if (connexionBouton != null) connexionBouton.setText("↩ La vidéo");
        placerBandes();
        etat.setText("Connecte-toi à TikTok avec ton adresse (ou ton numéro) et ton mot de passe : la connexion par Google ou Facebook ne marche pas ici. "
                + (separe ? "Elle reste à part : le capteur et la réparation en série ne s'en servent pas. " : "Elle sera oubliée en fermant. ")
                + "Puis « ↩ La vidéo ».");
        wv.loadUrl(CONNEXION);
    }

    void charger(int k) {
        if (wv == null) return;
        if (enConnexion) {
            enConnexion = false;
            if (connexionBouton != null) connexionBouton.setText("Se connecter");
            placerBandes();
        }
        facon = k;
        cacherApercu();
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
            etat.setText(quelle + "Les images arrivent en bas pendant que la vidéo joue : touche-en une, elle paraît en grand ; touche-la encore, elle est gardée. "
                    + "Ne touche pas la vidéo (TikTok ouvrirait un menu), sauf pour la lancer si elle ne joue pas. "
                    + "Si TikTok demande de te connecter, tu peux le faire ici" + connexion);
        else
            etat.setText(quelle + "Fais venir l'image voulue dans le milieu clair : elle sera gardée, avec le titre et la légende. "
                    + "Si le site demande de te connecter, tu peux le faire ici" + connexion);
    }

    // --- la rafale ---

    void lancerRafale() {
        h.removeCallbacks(rafale);
        if (cadre != null && lien.isEmpty()) h.postDelayed(rafale, PAS_MS);
    }

    void oublierRafale() {
        // pas de recycle : une photo peut être en vol dans `libre`, et la planche les montre ;
        // la photo en vol, s'il y en a une, sera ignorée en arrivant (autre génération)
        generation++;
        vives.clear();
        signature = null;
        gardeeT = 0;
        enVol = false;
        libre = null;
        peindreCases();
    }

    // Une photo du milieu (les photos presque unies, page pas encore dessinée, sont
    // laissées) ; gardée dans la planche si elle diffère assez de la dernière gardée.
    void photographier() {
        if (cadre == null || !lien.isEmpty() || enVol || montree != null || enConnexion) return;   // en grand : elle serait photographiée
        if (scene.getWidth() == 0) { lancerRafale(); return; }
        if (libre == null) libre = Bitmap.createBitmap(Capteur.LARGEUR_CAPTURE, Capteur.HAUTEUR_CAPTURE, Bitmap.Config.ARGB_8888);
        final Bitmap b = libre;
        final String pour = id;
        final int gen = generation;
        enVol = true;
        try {
            // PixelCopy met le milieu à l'échelle de `b`
            PixelCopy.request(act.getWindow(), milieu(), b, res -> {
                if (gen != generation) return;   // fermée, ou une autre façon chargée entre-temps
                enVol = false;
                if (!pour.equals(id) || cadre == null) return;
                if (res == PixelCopy.SUCCESS && !Capteur.presqueUnie(b)) {
                    int[] sig = signer(b);
                    long t = android.os.SystemClock.uptimeMillis();
                    if (signature == null || (t - gardeeT >= ECART_MS && ecart(sig, signature) > DIFFERENCE)) {
                        signature = sig;
                        gardeeT = t;
                        vives.add(b);
                        if (vives.size() > VIVES) vives.remove(0);
                        libre = null;   // celle-ci reste dans la planche ; la suivante dans une neuve
                        peindreCases();
                    }
                }
                lancerRafale();
            }, h);
        } catch (Exception e) {
            enVol = false;
            lancerRafale();
        }
    }

    // la luminosité sur une grille de 9 × 16 points, et l'écart moyen entre deux grilles
    static int[] signer(Bitmap b) {
        int w = b.getWidth(), hh = b.getHeight();
        int[] s = new int[9 * 16];
        for (int y = 0; y < 16; y++)
            for (int x = 0; x < 9; x++) {
                int c = b.getPixel((2 * x + 1) * w / 18, (2 * y + 1) * hh / 32);
                s[y * 9 + x] = (Color.red(c) * 3 + Color.green(c) * 6 + Color.blue(c)) / 10;
            }
        return s;
    }
    static double ecart(int[] a, int[] b) {
        long t = 0;
        for (int k = 0; k < a.length; k++) t += Math.abs(a[k] - b[k]);
        return (double) t / a.length;
    }

    // les cases de la planche, de la plus ancienne (en haut à gauche) à la plus récente ;
    // celle qui est en grand, entourée d'or
    void peindreCases() {
        for (int k = 0; k < cases.length; k++) {
            if (cases[k] == null) continue;
            Bitmap b = k < vives.size() ? vives.get(k) : null;
            cases[k].setImageBitmap(b);
            cases[k].setBackgroundColor(b == null ? 0xFF1C1C26 : b == montree ? 0xFFFFD678 : 0);
        }
    }

    // Toucher une image de la planche : elle paraît en grand à la place de la vidéo ; la
    // planche ne bouge plus (la photo prendrait l'image en grand), la vidéo se met en pause.
    void montrer(Bitmap b) {
        if (cadre == null || apercu == null || b == null) return;
        if (montree == null) {
            h.removeCallbacks(rafale);
            generation++;            // une photo en vol est ignorée
            enVol = false;
            if (wv != null) wv.evaluateJavascript("document.querySelectorAll('video').forEach(function(v){try{v.pause()}catch(e){}})", null);
        }
        montree = b;
        apercu.setImageBitmap(b);
        apercu.setVisibility(View.VISIBLE);
        if (videoBouton != null) videoBouton.setVisibility(View.VISIBLE);
        etat.setText("Touche l'image en grand pour la garder, ou une autre en bas pour la voir. « ↩ La vidéo » pour reprendre.");
        peindreCases();
    }

    void cacherApercu() {
        montree = null;
        if (apercu != null) { apercu.setImageBitmap(null); apercu.setVisibility(View.GONE); }
        if (videoBouton != null) videoBouton.setVisibility(View.GONE);
    }

    // de l'image en grand à la vidéo : elle reprend, la planche aussi
    void revenirVideo() {
        if (montree == null) return;
        cacherApercu();
        consigne();
        peindreCases();
        if (wv != null) wv.evaluateJavascript("document.querySelectorAll('video').forEach(function(v){try{v.play()}catch(e){}})", null);
        lancerRafale();
    }

    void choisir(Bitmap b) {
        if (cadre == null || id.isEmpty()) return;
        h.removeCallbacks(rafale);   // la planche ne bouge plus
        generation++;                // une photo en vol est ignorée
        enVol = false;
        boolean ok = capteur.garder(id, b);
        if (!ok) { etat.setText("Impossible de ranger l'image dans le téléphone."); if (montree == null) lancerRafale(); return; }
        etat.setText("Gardée : elle remplace la capture.");
        final String pour = id;
        h.postDelayed(() -> { if (pour.equals(id)) fermer(); }, 1200);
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
        if (enConnexion) { a.width = a.height = b.width = b.height = 0; }   // la page de connexion, en grand
        bandeA.setLayoutParams(a);
        bandeB.setLayoutParams(b);
        // Une vidéo : le lecteur a juste la taille du milieu (Perig, 17 déc. : le nom en haut
        // à gauche et le bouton du son étaient coupés). Sur toute la scène, le lecteur posait
        // la vidéo au milieu mais ses inscriptions aux bords de la scène, hors de la photo.
        if (lien.isEmpty() && wv != null) {
            FrameLayout.LayoutParams v = (FrameLayout.LayoutParams) wv.getLayoutParams();
            int vx = (w - cw) / 2, vy = (hh - ch) / 2;
            if (enConnexion) { cw = w; ch = hh; vx = 0; vy = 0; }
            if (v.width != cw || v.height != ch || v.leftMargin != vx || v.topMargin != vy) {
                v.width = cw; v.height = ch; v.leftMargin = vx; v.topMargin = vy;
                wv.setLayoutParams(v);
            }
        }
    }

    // « Garder le texte et l'image » d'un lien revu (une vidéo se garde en touchant la planche)
    void garder() {
        if (wv == null || scene.getWidth() == 0 || lien.isEmpty()) return;
        garderLien();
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

    // le retour du téléphone : de l'image en grand à la vidéo, puis la page d'avant, sinon fermer
    void retour() {
        if (enConnexion && (wv == null || !wv.canGoBack())) charger(facon);
        else if (montree != null) revenirVideo();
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
        garderBouton = null;
        connexionBouton = null; enConnexion = false;
        apercu = null; montree = null; videoBouton = null;
        cases = new ImageView[0];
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
