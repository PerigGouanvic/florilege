package org.florilege;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.content.SharedPreferences;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

// Ce que montre la bulle de Flora quand on la touche : la conversation seule
// (bulle.html), dans une petite WebView. Même stockage que la carte : le fil
// et ce qu'on pose au présent sont partagés.
public class BulleActivity extends Activity {
    static final String PAGE = "https://periggouanvic.github.io/florilege/app/bulle.html";

    WebView vue;
    // le presse-papiers lu au dernier focus (Android ne le laisse lire qu'alors)
    volatile String presse;

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        vue = new WebView(this);
        WebSettings r = vue.getSettings();
        r.setJavaScriptEnabled(true);
        r.setDomStorageEnabled(true);
        vue.setBackgroundColor(fond());
        vue.addJavascriptInterface(pont(), "FloraBulle");
        vue.setWebViewClient(new WebViewClient() {
            // le moteur des pages arrêté : noté (Journal), la bulle se ferme au lieu de tout faire tomber
            @Override
            public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
                Journal.moteurArrete(BulleActivity.this, v, d, "la bulle");
                vue = null;
                finish();
                return true;
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
                Uri u = q.getUrl();
                if ("periggouanvic.github.io".equals(u.getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                } catch (Exception e) { /* rien pour l'ouvrir */ }
                return true;
            }
            @Override
            public android.webkit.WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
                return Images.intercepter(BulleActivity.this, q);   // les images gardées (…/__image/)
            }
        });
        setContentView(vue);
        // toujours la dernière version publiée
        vue.loadUrl(adresse());
    }

    // ce que FilActivity (le fil par-dessus l'écran) change : le fond, l'adresse, le pont
    int fond() { return 0xFF181B23; }
    String adresse() { return PAGE + "?r=" + Long.toString(System.currentTimeMillis(), 36); }
    Object pont() { return new Pont(); }

    long quitte = 0;   // quand la bulle a été repliée pour la dernière fois

    @Override
    protected void onPause() { super.onPause(); quitte = System.currentTimeMillis(); }

    @Override
    protected void onResume() {
        super.onResume();
        if (vue == null) return;
        // repliée plus de cinq minutes : la page est rechargée (une version neuve a pu paraître)
        if (quitte > 0 && System.currentTimeMillis() - quitte > 5 * 60000)
            vue.loadUrl(adresse());
        // sinon, relire le fil (la carte a pu y écrire)
        else vue.evaluateJavascript("document.dispatchEvent(new Event('visibilitychange'))", null);
    }

    // La bulle prend le focus : c'est le seul moment où Android laisse lire le
    // presse-papiers. On le lit ici, puis on prévient la page, qui le demande.
    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (!focus || vue == null) return;
        presse = lirePressePapiers();
        vue.evaluateJavascript("window.dispatchEvent(new Event('flora-focus'))", null);
        lireImagePressePapiers();
    }

    // Une image copiée (capture, image d'une page, d'une conversation) : on la
    // garde tout de suite, tant qu'Android laisse la lire, puis on prévient la page.
    volatile String imagePresse;
    String derniereUri;
    void lireImagePressePapiers() {
        try {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm == null || !cm.hasPrimaryClip()) return;
            ClipData c = cm.getPrimaryClip();
            if (c == null || c.getItemCount() == 0) return;
            final Uri u = c.getItemAt(0).getUri();
            if (u == null) return;
            String type = getContentResolver().getType(u);
            boolean image = type != null ? type.startsWith("image/")
                    : c.getDescription() != null && c.getDescription().hasMimeType("image/*");
            if (!image || u.toString().equals(derniereUri)) return;
            derniereUri = u.toString();
            new Thread(() -> {
                String nom = Images.garder(this, u, null);
                if (nom == null) return;
                imagePresse = nom;
                runOnUiThread(() -> vue.evaluateJavascript("window.dispatchEvent(new Event('flora-focus'))", null));
            }).start();
        } catch (Exception e) { /* pas le focus, ou refusé */ }
    }

    String lirePressePapiers() {
        try {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm == null || !cm.hasPrimaryClip()) return null;
            ClipData c = cm.getPrimaryClip();
            if (c == null || c.getItemCount() == 0) return null;
            CharSequence t = c.getItemAt(0).coerceToText(this);
            if (t == null) return null;
            String s = t.toString();
            // un message entier pris par le bouton Copier (Perig, 12 déc. : coupé à 2 000
            // caractères, la quatrième fleur l'était aussi) : autant qu'un lasso
            return s.length() > 100000 ? s.substring(0, 100000) : s;
        } catch (Exception e) {
            return null;   // pas le focus, ou refusé
        }
    }

    // ce que l'assistant a vu à l'écran (AssistantSession), pris une seule fois
    class Pont {
        // ce qui a fait tomber l'application depuis la dernière fois (Journal), puis oublié
        @JavascriptInterface public String plantages() { return Journal.prendre(BulleActivity.this); }
        // les lemmes posés dehors, que la Liseuse retrouve et fleurit (Lemmes.java)
        @JavascriptInterface public void lemmes(String json) { Lemmes.garder(BulleActivity.this, json); }
        @JavascriptInterface
        public void ouvrirFlorilege() {
            startActivity(new Intent(BulleActivity.this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }

        @JavascriptInterface
        public String prendreEcran() {
            SharedPreferences p = getSharedPreferences("florilege", MODE_PRIVATE);
            String s = p.getString("ecran", null);
            if (s != null) p.edit().remove("ecran").apply();
            return s;
        }

        // écrire dans le champ où la pastille a été lâchée : le fil se referme, puis on colle
        @JavascriptInterface
        public boolean ecrireIci(String texte) {
            if (Liseuse.saisie == null) return false;
            runOnUiThread(() -> {
                finish();
                new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(
                        () -> Liseuse.ecrire(getApplicationContext(), texte), 450);
            });
            return true;
        }

        // la réserve de DOI (Reserve) ; « ici » : dans le champ où la pastille a été lâchée, le fil refermé
        @JavascriptInterface
        public String reserve(String geste, String arg) {
            if ("ici".equals(geste)) {
                if (Liseuse.saisie == null) return null;
                runOnUiThread(() -> {
                    finish();
                    new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> Reserve.ici(getApplicationContext()), 450);
                });
                return "{}";
            }
            return Reserve.geste(getApplicationContext(), geste, arg);
        }

        // le texte du presse-papiers (la page n'en garde qu'une adresse web) ;
        // null si Android ne le laisse pas lire
        // Flora sur le téléphone (IaLocale) : l'état, le téléchargement, une demande, l'annulation
        @JavascriptInterface
        public String iaEtat() { return IaLocale.etat(BulleActivity.this); }
        @JavascriptInterface
        public String iaTelecharger(boolean wifi) { return IaLocale.telecharger(BulleActivity.this, wifi); }
        @JavascriptInterface
        public void iaEffacer() { IaLocale.effacer(BulleActivity.this); }
        @JavascriptInterface
        public void iaDemander(String id, String json) { IaLocale.demander(BulleActivity.this, id, json, IaLocale.vers(vue)); }
        @JavascriptInterface
        public void iaAnnuler(String id) { IaLocale.annuler(id); }

        // le nom de la dernière image copiée, gardée par l'application, ou null
        @JavascriptInterface
        public String imagePressePapiers() { return imagePresse; }

        // une adresse lue pour la page (YouTube : chercher.js, youtube.js)
        @JavascriptInterface
        public void chercher(String id, String url, String corps, String entetes) { Chercheur.chercher(vue, id, url, corps, entetes); }

        @JavascriptInterface
        public String pressePapiers() {
            String s = presse;
            return s != null ? s : lirePressePapiers();
        }
    }
}
