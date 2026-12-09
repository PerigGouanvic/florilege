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
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.webkit.ProfileStore;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

// La réparation d'une capture (Perig, 9 déc.) : certaines vidéos refusent le
// lecteur intégré de TikTok, et le capteur a photographié « Visiter TikTok pour
// voir la vidéo ». Ici la personne revoit la vidéo dans une vraie page TikTok,
// par-dessus l'espace, l'arrête où elle veut et garde cette image, qui remplace
// la capture (Capteur.garder, la page prévenue comme pour une capture ordinaire).
//
// Plusieurs façons d'ouvrir la même vidéo, jusqu'à ce qu'une marche : la page de
// la vidéo, le lecteur à intégrer, l'ancienne adresse mobile.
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
final class Reparation {
    static final String PROFIL = "reparation";
    static final String[] NOMS = { "la page de la vidéo", "le lecteur à intégrer", "l'ancienne adresse mobile" };
    static final int MATCH = ViewGroup.LayoutParams.MATCH_PARENT, WRAP = ViewGroup.LayoutParams.WRAP_CONTENT;

    final Activity act;
    final FrameLayout racine;
    final Capteur capteur;
    final Handler h = new Handler(Looper.getMainLooper());
    FrameLayout cadre, scene;
    WebView wv;
    View bandeA, bandeB;
    TextView etat;
    String id = "", auteur = "";
    int facon = 0;
    boolean separe = false;

    Reparation(Activity act, FrameLayout racine, Capteur capteur) {
        this.act = act;
        this.racine = racine;
        this.capteur = capteur;
    }

    boolean ouverte() { return cadre != null; }

    String adresse(int k) {
        if (k == 0) return "https://www.tiktok.com/@" + auteur + "/video/" + id;
        if (k == 1) return "https://www.tiktok.com/embed/v2/" + id;
        return "https://m.tiktok.com/v/" + id + ".html";
    }

    void ouvrir(String numero, String qui) {
        fermer();
        id = numero == null ? "" : numero.replaceAll("[^0-9]", "");
        auteur = qui == null ? "" : qui.replaceAll("[^\\w.-]", "");
        if (id.isEmpty()) return;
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
        // ce qui sera gardé : le milieu en 9:16 ; les bords, assombris, ne le seront pas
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
        boutons.addView(bouton("Autre façon", v -> charger((facon + 1) % NOMS.length)), new LinearLayout.LayoutParams(0, WRAP, 1f));
        boutons.addView(bouton("Garder cette image", v -> garder()), new LinearLayout.LayoutParams(0, WRAP, 1.4f));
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
        etat.setText("Façon " + (k + 1) + " sur " + NOMS.length + " : " + NOMS[k] + ". Arrête la vidéo sur l'image voulue ; "
                + "le milieu clair est ce qui sera gardé. Si TikTok demande de te connecter, tu peux le faire ici"
                + (separe ? " : la connexion reste à part, le capteur ne s'en sert pas." : " ; elle sera oubliée en fermant."));
        wv.loadUrl(adresse(k));
    }

    // Le milieu de la vue, en 9:16, en pixels de la fenêtre.
    Rect milieu() {
        int w = scene.getWidth(), hh = scene.getHeight();
        int cw = Math.min(w, hh * 9 / 16), ch = Math.min(hh, cw * 16 / 9);
        int[] o = new int[2];
        scene.getLocationInWindow(o);
        int x = o[0] + (w - cw) / 2, y = o[1] + (hh - ch) / 2;
        return new Rect(x, y, x + cw, y + ch);
    }

    void placerBandes() {
        if (scene == null || scene.getWidth() == 0) return;
        int w = scene.getWidth(), hh = scene.getHeight();
        int cw = Math.min(w, hh * 9 / 16), ch = Math.min(hh, cw * 16 / 9);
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
        Rect r = milieu();
        final Bitmap b = Bitmap.createBitmap(r.width(), r.height(), Bitmap.Config.ARGB_8888);
        final String pour = id;
        etat.setText("Je photographie l'écran…");
        try {
            PixelCopy.request(act.getWindow(), r, b, res -> {
                if (!pour.equals(id) || cadre == null) { b.recycle(); return; }
                if (res != PixelCopy.SUCCESS) { b.recycle(); etat.setText("La photo de l'écran a échoué (" + res + ")."); return; }
                if (Capteur.presqueUnie(b)) {
                    b.recycle();
                    etat.setText("L'image est presque unie : la vidéo n'apparaît sans doute pas dans la photo. "
                            + "Essaie une autre façon ; sinon, une capture d'écran du téléphone partagée vers Florilège.");
                    return;
                }
                boolean ok = capteur.garder(pour, b);
                b.recycle();
                if (!ok) { etat.setText("Impossible de ranger l'image dans le téléphone."); return; }
                etat.setText("Gardée : elle remplace la capture.");
                h.postDelayed(() -> { if (pour.equals(id)) fermer(); }, 1200);
            }, h);
        } catch (Exception e) {
            b.recycle();
            etat.setText("La photo de l'écran a échoué.");
        }
    }

    // le retour du téléphone : la page d'avant, sinon fermer
    void retour() {
        if (wv != null && wv.canGoBack()) wv.goBack();
        else fermer();
    }

    void fermer() {
        if (cadre == null) return;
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
        id = "";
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
