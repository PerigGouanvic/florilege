package org.florilege;

import android.content.Context;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

// Lier dès la capture, en arrière-plan (Perig, 20 déc. : le fil ouvert par-dessus TikTok « a
// complètement paralysé l'utilisation de TikTok »). Une vidéo gardée (GardeTikTok) : une page
// invisible (capture.html, capture-fond.js), même stockage que la carte et la bulle, la compare aux
// captures de la même série ; si l'une ressort, la pastille le dit dans une petite bulle à côté
// d'elle (Pastille.direBref), qu'on touche pour voir les choix (le fil, sur cette vidéo seule).
// Une seule comparaison à la fois ; la page est détruite quand elle a fini (ou après 90 s).
final class Comparaison {
    static final String PAGE = "https://periggouanvic.github.io/florilege/app/capture.html";
    static WebView vue;

    static void lancer(Context c, JSONObject garde) {
        final String g = garde.toString();
        final Context app = c.getApplicationContext();
        Liseuse.PRINCIPAL.post(() -> {
            try {
                fermer();
                final WebView v = new WebView(app);
                WebSettings r = v.getSettings();
                r.setJavaScriptEnabled(true);
                r.setDomStorageEnabled(true);
                v.addJavascriptInterface(new Pont(g), "FloraFond");
                v.setWebViewClient(new WebViewClient() {
                    @Override
                    public boolean onRenderProcessGone(WebView w, android.webkit.RenderProcessGoneDetail d) {
                        Journal.moteurArrete(app, w, d, "la comparaison");
                        if (vue == w) vue = null;
                        return true;
                    }
                });
                vue = v;
                v.loadUrl(PAGE + "?r=" + Long.toString(System.currentTimeMillis(), 36));
                Liseuse.PRINCIPAL.postDelayed(() -> { if (vue == v) fermer(); }, 90000);
            } catch (Throwable e) { vue = null; }
        });
    }

    static void fermer() {
        WebView v = vue;
        vue = null;
        if (v != null) try { v.destroy(); } catch (Throwable e) { /* déjà partie */ }
    }

    static final class Pont {
        final String garde;
        Pont(String g) { garde = g; }
        @JavascriptInterface public String garde() { return garde; }
        // une phrase courte : la pastille la dit ; la toucher ouvre le fil sur cette vidéo
        @JavascriptInterface public void dire(String texte, String idv) {
            Liseuse.PRINCIPAL.post(() -> {
                Pastille p = Pastille.ici;
                if (p != null) p.direBref(texte, () -> p.voirCapture(idv));
            });
        }
        @JavascriptInterface public void fini() { Liseuse.PRINCIPAL.post(Comparaison::fermer); }
    }
}
