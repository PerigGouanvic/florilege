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
        vue.setBackgroundColor(0xFF181B23);
        vue.addJavascriptInterface(new Pont(), "FloraBulle");
        vue.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
                Uri u = q.getUrl();
                if ("periggouanvic.github.io".equals(u.getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                } catch (Exception e) { /* rien pour l'ouvrir */ }
                return true;
            }
        });
        setContentView(vue);
        // toujours la dernière version publiée
        vue.loadUrl(PAGE + "?r=" + Long.toString(System.currentTimeMillis(), 36));
    }

    long quitte = 0;   // quand la bulle a été repliée pour la dernière fois

    @Override
    protected void onPause() { super.onPause(); quitte = System.currentTimeMillis(); }

    @Override
    protected void onResume() {
        super.onResume();
        if (vue == null) return;
        // repliée plus de cinq minutes : la page est rechargée (une version neuve a pu paraître)
        if (quitte > 0 && System.currentTimeMillis() - quitte > 5 * 60000)
            vue.loadUrl(PAGE + "?r=" + Long.toString(System.currentTimeMillis(), 36));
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
            return s.length() > 2000 ? s.substring(0, 2000) : s;
        } catch (Exception e) {
            return null;   // pas le focus, ou refusé
        }
    }

    // ce que l'assistant a vu à l'écran (AssistantSession), pris une seule fois
    final class Pont {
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

        // le texte du presse-papiers (la page n'en garde qu'une adresse web) ;
        // null si Android ne le laisse pas lire
        @JavascriptInterface
        public String pressePapiers() {
            String s = presse;
            return s != null ? s : lirePressePapiers();
        }
    }
}
