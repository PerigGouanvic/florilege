package org.florilege;

import android.app.assist.AssistContent;
import android.app.assist.AssistStructure;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.service.voice.VoiceInteractionSession;
import android.service.voice.VoiceInteractionSessionService;

import org.json.JSONObject;

// Ce que le téléphone confie à son assistant quand on le convoque : l'adresse
// de la page (quand l'application la donne, Chrome le fait), le titre de la
// fenêtre et le texte visible. Gardé un instant dans le téléphone, pour Flora
// seulement : la bulle le prend en s'ouvrant. Rien ne sort du téléphone.
public class AssistantSession extends VoiceInteractionSessionService {
    @Override
    public VoiceInteractionSession onNewSession(Bundle args) { return new Session(this); }

    static final class Session extends VoiceInteractionSession {
        android.webkit.WebView vue;
        android.view.View dehors;
        Dictee dictee;
        boolean verrou;          // le téléphone est verrouillé : note seule (la case, la dictée, « noté »)
        boolean enAttente;       // onShow est venu avant la fenêtre : on charge dès qu'elle existe
        Session(Context c) {
            super(c);
            // la dictée parle à la page (dictee.js) : un objet JSON à la fois, sur le fil principal
            dictee = new Dictee(c, json -> {
                if (vue != null) vue.evaluateJavascript("window.florilegeDictee&&window.florilegeDictee(" + json + ")", null);
            });
        }

        boolean estVerrouille() {
            try {
                android.app.KeyguardManager k = (android.app.KeyguardManager) getContext().getSystemService(Context.KEYGUARD_SERVICE);
                return k != null && k.isKeyguardLocked();
            } catch (Exception e) { return false; }
        }

        // la page de Flora, neuve, dans le mode du moment : dictée toujours, note seule si verrouillé
        void charger() {
            if (vue == null) { enAttente = true; return; }
            enAttente = false;
            dictee.annuler();
            verrou = estVerrouille();
            // verrouillé, le panneau est plus bas : la case, rien d'autre
            if (dehors != null) {
                ((android.widget.LinearLayout.LayoutParams) dehors.getLayoutParams()).weight = verrou ? 3f : 2f;
                ((android.widget.LinearLayout.LayoutParams) vue.getLayoutParams()).weight = verrou ? 2f : 3f;
                vue.getParent().requestLayout();
            }
            vue.loadUrl(BulleActivity.PAGE + "?assistant=1&dictee=1" + (verrou ? "&verrou=1" : "")
                    + "&r=" + Long.toString(System.currentTimeMillis(), 36));
        }

        // le clavier monte : la case a le focus (la page l'a donné), reste à l'annoncer à Android
        void montrerClavier() {
            if (vue == null) return;
            vue.requestFocus();
            android.view.inputmethod.InputMethodManager imm =
                    (android.view.inputmethod.InputMethodManager) getContext().getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) imm.showSoftInput(vue, 0);
        }

        final android.os.Handler principal = new android.os.Handler(android.os.Looper.getMainLooper());

        // La fenêtre de l'assistant : la conversation de Flora (bulle.html) dans un panneau
        // en bas de l'écran, par-dessus ce qu'on regardait, la page déjà lue. Le haut reste
        // transparent : on voit la page, et le toucher referme Flora. Retour, ✕ ou ↗ aussi.
        // Le clavier pousse le panneau vers le haut au lieu de le couvrir.
        @Override
        public android.view.View onCreateContentView() {
            final android.widget.LinearLayout racine = new android.widget.LinearLayout(getContext());
            racine.setOrientation(android.widget.LinearLayout.VERTICAL);
            dehors = new android.view.View(getContext());
            dehors.setOnClickListener(v -> hide());
            racine.addView(dehors, new android.widget.LinearLayout.LayoutParams(
                    android.view.ViewGroup.LayoutParams.MATCH_PARENT, 0, 2f));
            vue = new android.webkit.WebView(getContext());
            racine.addView(vue, new android.widget.LinearLayout.LayoutParams(
                    android.view.ViewGroup.LayoutParams.MATCH_PARENT, 0, 3f));
            racine.setOnApplyWindowInsetsListener((v, ins) -> {
                int bas = 0;
                if (Build.VERSION.SDK_INT >= 30)
                    bas = Math.max(ins.getInsets(android.view.WindowInsets.Type.ime()).bottom,
                                   ins.getInsets(android.view.WindowInsets.Type.navigationBars()).bottom);
                else bas = ins.getSystemWindowInsetBottom();
                v.setPadding(0, 0, 0, bas);
                return ins;
            });
            android.webkit.WebSettings r = vue.getSettings();
            r.setJavaScriptEnabled(true);
            r.setDomStorageEnabled(true);
            vue.setBackgroundColor(0xFF181B23);
            vue.addJavascriptInterface(new Pont(), "FloraBulle");
            vue.setWebViewClient(new android.webkit.WebViewClient() {
                @Override
                public boolean onRenderProcessGone(android.webkit.WebView v, android.webkit.RenderProcessGoneDetail d) {
                    Journal.moteurArrete(getContext(), v, d, "l'assistant");
                    vue = null;
                    dictee.annuler();
                    hide();
                    return true;
                }
                @Override
                public boolean shouldOverrideUrlLoading(android.webkit.WebView v, android.webkit.WebResourceRequest q) {
                    if ("periggouanvic.github.io".equals(q.getUrl().getHost())) return false;
                    try { getContext().startActivity(new Intent(Intent.ACTION_VIEW, q.getUrl()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
                    catch (Exception e) { /* rien pour l'ouvrir */ }
                    hide();
                    return true;
                }
                @Override
                public android.webkit.WebResourceResponse shouldInterceptRequest(android.webkit.WebView v, android.webkit.WebResourceRequest q) {
                    return Images.intercepter(getContext(), q);   // les images gardées (…/__image/)
                }
            });
            if (enAttente) charger();
            return racine;
        }

        @Override
        public void onCreate() {
            super.onCreate();
            android.view.Window w = getWindow() == null ? null : getWindow().getWindow();
            if (w != null) {
                // le clavier sort avec la fenêtre ; et, téléphone verrouillé, elle se pose par-dessus
                // l'écran de verrouillage (supportsLaunchVoiceAssistFromKeyguard, flora_assistant.xml)
                w.setSoftInputMode(android.view.WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
                        | android.view.WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE);
                w.addFlags(android.view.WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED);
                w.setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(0x00000000));
            }
        }

        @Override
        public void onBackPressed() { hide(); }

        // à chaque appel, la page neuve : la fenêtre de l'assistant peut vivre longtemps
        @Override
        public void onShow(Bundle args, int drapeaux) {
            super.onShow(args, drapeaux);
            charger();
        }

        // la fenêtre se ferme : plus d'écoute, et rien n'est noté de ce qui était à moitié dit
        @Override
        public void onHide() {
            dictee.annuler();
            super.onHide();
        }

        @Override
        public void onDestroy() {
            dictee.annuler();
            super.onDestroy();
        }

        final class Pont {
            @android.webkit.JavascriptInterface
            public String prendreEcran() {
                android.content.SharedPreferences p = getContext().getSharedPreferences("florilege", Context.MODE_PRIVATE);
                String s = p.getString("ecran", null);
                if (s != null) p.edit().remove("ecran").apply();
                return s;
            }
        // Flora sur le téléphone (IaLocale) : l'état, le téléchargement, une demande, l'annulation
        @android.webkit.JavascriptInterface public String iaEtat() { return IaLocale.etat(getContext()); }
        @android.webkit.JavascriptInterface public String iaTelecharger(boolean wifi) { return IaLocale.telecharger(getContext(), wifi); }
        @android.webkit.JavascriptInterface public void iaEffacer() { IaLocale.effacer(getContext()); }
        @android.webkit.JavascriptInterface public void iaDemander(String id, String json) { IaLocale.demander(getContext(), id, json, IaLocale.vers(vue)); }
        @android.webkit.JavascriptInterface public void iaAnnuler(String id) { IaLocale.annuler(id); }
        // une adresse lue pour la page (YouTube : chercher.js, youtube.js)
        @android.webkit.JavascriptInterface public void chercher(String id, String url, String corps, String entetes) { Chercheur.chercher(vue, id, url, corps, entetes); }
            // la dictée (dictee.js) : le clavier, le micro, l'écoute, l'accord du micro
            @android.webkit.JavascriptInterface public void clavier() { principal.post(() -> montrerClavier()); }
            @android.webkit.JavascriptInterface public boolean micro() { return dictee.microAccorde(); }
            @android.webkit.JavascriptInterface public void dicter() { principal.post(() -> dictee.demarrer()); }
            @android.webkit.JavascriptInterface public void dicterPause(int ms) { principal.post(() -> dictee.demarrer(Math.max(1000, Math.min(ms, 30000)))); }
            @android.webkit.JavascriptInterface public void dicterArreter() { principal.post(() -> dictee.arreter()); }
            @android.webkit.JavascriptInterface public void dicterAnnuler() { principal.post(() -> dictee.annuler()); }
            // les mots à favoriser, du dictionnaire de Perig (correction.js) : un tableau JSON
            @android.webkit.JavascriptInterface public void dicterMots(String json) { principal.post(() -> dictee.mots(json)); }
            // la session ne peut pas poser la question du micro : une activité transparente le fait
            @android.webkit.JavascriptInterface
            public void demanderMicro() {
                principal.post(() -> {
                    try { getContext().startActivity(new Intent(getContext(), MicroActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
                    catch (Exception e) { /* rien */ }
                    hide();
                });
            }
            @android.webkit.JavascriptInterface
            public void fermer() { if (vue != null) vue.post(() -> hide()); }
            @android.webkit.JavascriptInterface
            public void ouvrirFlorilege() {
                getContext().startActivity(new Intent(getContext(), MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                hide();
            }
        }

        @SuppressWarnings("deprecation")
        @Override
        public void onHandleAssist(Bundle donnees, AssistStructure structure, AssistContent contenu) {
            // téléphone verrouillé : note seule, l'écran n'est ni lu ni gardé
            if (estVerrouille()) return;
            try {
                JSONObject o = new JSONObject();
                Uri adresse = contenu == null ? null : contenu.getWebUri();
                if (adresse != null) o.put("url", adresse.toString());
                if (donnees != null) {
                    String app = donnees.getString(Intent_EXTRA_ASSIST_PACKAGE);
                    if (app != null) {
                        // le nom de l'application (« Brave »), plutôt que son identifiant
                        try {
                            android.content.pm.PackageManager pm = getContext().getPackageManager();
                            o.put("app", pm.getApplicationLabel(pm.getApplicationInfo(app, 0)).toString());
                        } catch (Exception e) { o.put("app", app); }
                    }
                }
                if (structure != null) {
                    StringBuilder texte = new StringBuilder();
                    String titre = null;
                    for (int k = 0; k < structure.getWindowNodeCount(); k++) {
                        AssistStructure.WindowNode f = structure.getWindowNodeAt(k);
                        // un vrai titre, pas un nom technique de fenêtre (« com.brave.browser/…Main »)
                        CharSequence ft = f.getTitle();
                        if (titre == null && ft != null && ft.length() > 0 && !ft.toString().matches("[\\w.$]+/[\\w.$]+"))
                            titre = ft.toString();
                        lire(f.getRootViewNode(), texte);
                    }
                    if (titre != null) o.put("titre", titre);
                    if (texte.length() > 0) o.put("texte", texte.length() > 100000 ? texte.substring(0, 100000) : texte.toString());
                }
                o.put("t", System.currentTimeMillis());
                SharedPreferences p = getContext().getSharedPreferences("florilege", Context.MODE_PRIVATE);
                p.edit().putString("ecran", o.toString()).apply();
                // la fenêtre de Flora est peut-être déjà chargée : qu'elle prenne l'écran maintenant
                if (vue != null) vue.post(() -> vue.evaluateJavascript("document.dispatchEvent(new Event('visibilitychange'))", null));
            } catch (Exception e) { /* rien de lisible */ }
        }

        static final String Intent_EXTRA_ASSIST_PACKAGE = "android.intent.extra.ASSIST_PACKAGE";

        static void lire(AssistStructure.ViewNode n, StringBuilder texte) {
            if (n == null || texte.length() > 100000) return;
            CharSequence t = n.getText();
            if (t != null && t.length() > 0) texte.append(t).append('\n');
            for (int k = 0; k < n.getChildCount(); k++) lire(n.getChildAt(k), texte);
        }
    }
}
