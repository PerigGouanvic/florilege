package org.florilege;

import android.app.Activity;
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

    @Override
    protected void onResume() {
        super.onResume();
        // la bulle rouverte : relire le fil (la carte a pu y écrire)
        if (vue != null) vue.evaluateJavascript("document.dispatchEvent(new Event('visibilitychange'))", null);
    }

    // ce que l'assistant a vu à l'écran (AssistantSession), pris une seule fois
    final class Pont {
        @JavascriptInterface
        public String prendreEcran() {
            SharedPreferences p = getSharedPreferences("florilege", MODE_PRIVATE);
            String s = p.getString("ecran", null);
            if (s != null) p.edit().remove("ecran").apply();
            return s;
        }
    }
}
