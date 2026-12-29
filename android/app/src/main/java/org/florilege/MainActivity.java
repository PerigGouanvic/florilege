package org.florilege;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONObject;
import android.net.Uri;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

// Florilège, version rudimentaire : la carte (la page publiée sur GitHub Pages)
// dans une WebView, et ce qu'une page seule ne peut pas faire :
//  - recevoir un fichier choisi dans le téléphone (export TikTok) ;
//  - photographier lentement les vidéos TikTok importées (Capteur), pour
//    qu'elles aient une image, et servir ces captures à la page.
public class MainActivity extends Activity {
    static final String PAGE = "https://periggouanvic.github.io/florilege/app/index.html";
    static final int CHOIX_FICHIER = 1;

    WebView vue;
    Capteur capteur;
    Regard regard;
    Reparation reparation;
    Serie serie;
    ValueCallback<Uri[]> choix;

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        // nécessaire pour photographier une WebView entière (Capteur)
        WebView.enableSlowWholeDocumentDraw();

        FrameLayout racine = new FrameLayout(this);
        // le capteur d'abord : la carte, posée par-dessus, le cache
        capteur = new Capteur(this, racine, this::annoncer);
        regard = new Regard(this, racine, capteur);

        vue = new WebView(this);
        WebSettings r = vue.getSettings();
        r.setJavaScriptEnabled(true);
        r.setDomStorageEnabled(true);
        r.setDatabaseEnabled(true);
        r.setMediaPlaybackRequiresUserGesture(true);
        vue.addJavascriptInterface(new Pont(), "Florilege");
        vue.setWebViewClient(new WebViewClient() {
            // Ce qui sort de Florilège (une vidéo TikTok, un site) est confié à
            // Android : l'application concernée s'il y en a une, sinon le
            // navigateur. La carte reste où on l'a laissée.
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
                Uri u = q.getUrl();
                if ("periggouanvic.github.io".equals(u.getHost())) return false;
                ouvrirDehors(u.toString());
                return true;
            }
            // le moteur des pages arrêté (plantage, manque de mémoire) : sans réponse, toute
            // l'application tomberait. Noté (Journal) ; la carte repart, ou se ferme si elle
            // n'est pas devant (la pastille et la Liseuse continuent).
            @Override
            public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
                Journal.moteurArrete(MainActivity.this, v, d, pardessus() ? "l'espace par-dessus l'écran" : "la carte");
                long maintenant = System.currentTimeMillis();
                if (!devant || pardessus() || maintenant - relancee < 60000) finish();
                else { relancee = maintenant; recreate(); }
                return true;
            }
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
                String chemin = q.getUrl().getPath();
                WebResourceResponse image = Images.intercepter(MainActivity.this, q);
                if (image != null) return image;
                if (chemin != null && chemin.contains("/__regard/")) {
                    String nom = q.getUrl().getLastPathSegment();
                    return regard.reponse(nom == null ? "" : nom.replace(".jpg", ""));
                }
                if (chemin != null && chemin.contains("/__capture/")) {
                    String nom = q.getUrl().getLastPathSegment();
                    String id = nom == null ? "" : nom.replace(".jpg", "");
                    return capteur.reponse(id);
                }
                return null;
            }
        });
        vue.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> rappel, FileChooserParams params) {
                if (choix != null) choix.onReceiveValue(null);
                choix = rappel;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE)
                    i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try {
                    startActivityForResult(Intent.createChooser(i, "Choisir"), CHOIX_FICHIER);
                } catch (Exception e) {
                    choix = null;
                    return false;
                }
                return true;
            }
        });
        racine.addView(vue, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        // la réparation d'une capture, posée par-dessus la carte quand on la demande
        reparation = new Reparation(this, racine, capteur, js -> vue.evaluateJavascript(js, null));
        // réparer les images en série (Serie.java), par-dessus la carte aussi
        serie = new Serie(this, racine, capteur, js -> vue.evaluateJavascript(js, null));
        // la série guidée dans l'application TikTok (SerieTikTok.java) : ses nouvelles vont à la page
        SerieTikTok.versPage = js -> vue.evaluateJavascript(js, null);
        setContentView(racine);

        // toujours la dernière version publiée : l'adresse change à chaque
        // ouverture, le téléphone ne ressert donc pas une page gardée en mémoire
        vue.loadUrl(adresse());
        if (pardessus()) { capteur.mettreEnPause(true); return; }   // l'espace par-dessus l'écran : rien d'autre
        recevoir(getIntent());
        // la notification de la pastille de Flora (Android 13 et plus : demander d'abord)
        if (android.os.Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, DEMANDE_NOTIFS);
        // (la pastille se pose en sortant de l'application, onStop)
        // le dossier de sauvegarde, s'il est choisi : ce qui manque d'un côté ou de l'autre
        if (Dossier.arbre(this) != null) synchroniser(false);
    }

    // EspaceActivity (l'espace qui parle, par-dessus l'écran) change ces deux-là
    boolean pardessus() { return false; }
    String adresse() { return PAGE + "?r=" + Long.toString(System.currentTimeMillis(), 36); }

    static final int DEMANDE_NOTIFS = 2;
    static final int DEMANDE_AGENDA = 3;
    static long relancee;   // la dernière fois que la carte est repartie après un arrêt du moteur
    static volatile boolean devant;   // la carte est à l'écran (la pastille se cache)

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] resultats) {
        super.onRequestPermissionsResult(code, permissions, resultats);
        if (code == DEMANDE_NOTIFS) lancerPastille();
        if (code == DEMANDE_AGENDA) { surveillerAgenda(); signalerAgenda(); }
    }

    // en quittant la carte : la pastille de Flora reste par-dessus l'écran, d'elle-même
    // (6 déc., Perig : l'ancienne bulle système est retirée, plus besoin d'Outils › Pastille).
    // Retirée par le ×, elle revient la prochaine fois qu'on quitte Florilège.
    @Override
    protected void onStop() {
        super.onStop();
        if (!pardessus()) lancerPastille();
    }
    void lancerPastille() {
        if (Pastille.active || !android.provider.Settings.canDrawOverlays(this)) return;
        try { Pastille.lancer(this); } catch (Exception e) { /* service refusé : Outils › Pastille reste */ }
    }

    @Override
    protected void onActivityResult(int code, int resultat, Intent donnees) {
        if (code == Dossier.CHOIX) {
            if (resultat == RESULT_OK && Dossier.retenir(this, donnees)) synchroniser(true);
            return;
        }
        if (code != CHOIX_FICHIER || choix == null) {
            super.onActivityResult(code, resultat, donnees);
            return;
        }
        Uri[] uris = null;
        if (resultat == RESULT_OK && donnees != null) {
            if (donnees.getClipData() != null) {
                int n = donnees.getClipData().getItemCount();
                uris = new Uri[n];
                for (int k = 0; k < n; k++) uris[k] = donnees.getClipData().getItemAt(k).getUri();
            } else if (donnees.getData() != null) {
                uris = new Uri[]{donnees.getData()};
            }
        }
        choix.onReceiveValue(uris);
        choix = null;
    }

    @Override
    protected void onSaveInstanceState(Bundle etat) {
        super.onSaveInstanceState(etat);
        vue.saveState(etat);
    }

    @Override
    public void onBackPressed() {
        if (serie != null && serie.ouverte()) serie.arreter("toi", false);
        else if (reparation != null && reparation.ouverte()) reparation.retour();
        else if (vue.canGoBack()) vue.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (!pardessus()) { devant = false; Pastille.cacher(false); }
        // la série a besoin de l'écran : quitter Florilège l'arrête (pas un refus de TikTok)
        if (serie != null && serie.ouverte() && !pardessus()) serie.arreter("tu as quitté Florilège", false);
        capteur.mettreEnPause(true);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (pardessus()) { capteur.mettreEnPause(true); return; }   // un seul capteur : celui de l'application
        Bulle.retirer(this);   // l'ancienne bulle système, si une version d'avant l'a laissée
        devant = true;
        Liseuse.passage(getPackageName());   // pour l'appli d'avant (le coin en bas à droite)
        // revenir dans Florilège pendant la série guidée l'arrête : la planche
        if (SerieTikTok.enCours()) SerieTikTok.arreter(this, false);
        Pastille.cacher(true);
        // retour des réglages : la permission « par-dessus les autres applis » vient d'être donnée
        if (Pastille.attendue && android.provider.Settings.canDrawOverlays(this)) {
            Pastille.lancer(this);
            vue.evaluateJavascript("window.florilegePastille && window.florilegePastille('lancee')", null);
        }
        capteur.mettreEnPause((reparation != null && reparation.ouverte()) || (serie != null && serie.ouverte()));   // en réparation, le capteur attend
        surveillerAgenda();
        signalerAgenda();   // ce qui a changé dans l'agenda pendant qu'on était ailleurs
        // les onglets d'IA et les notifications notés pendant qu'on était ailleurs (sessions.js)
        vue.evaluateJavascript("window.florilegeSessions && window.florilegeSessions()", null);
    }

    // ─── L'agenda du téléphone (Agenda.java, agenda.js) ──────────────────
    // Tant que la carte est ouverte, un changement dans l'agenda est signalé
    // à la page, qui relit et repose les cartes.
    android.database.ContentObserver observateurAgenda;
    void surveillerAgenda() {
        if (observateurAgenda != null || !Agenda.permis(this)) return;
        observateurAgenda = Agenda.observer(this, this::signalerAgenda);
    }
    void signalerAgenda() {
        if (Agenda.permis(this)) vue.evaluateJavascript("window.florilegeAgenda && window.florilegeAgenda()", null);
    }
    @Override
    protected void onDestroy() {
        Agenda.oublier(this, observateurAgenda);
        observateurAgenda = null;
        super.onDestroy();
    }

    // Prévenir la page qu'une capture est prête.
    void ouvrirDehors(String url) {
        try {
            Intent i;
            if (url.startsWith("intent:")) {
                i = Intent.parseUri(url, Intent.URI_INTENT_SCHEME);
            } else {
                // le lien de l'export (tiktokv.com/share/video/N) : la forme que l'application TikTok reconnaît
                java.util.regex.Matcher m = java.util.regex.Pattern.compile("tiktokv?\\.com/.*?/video/(\\d+)").matcher(url);
                if (m.find()) url = "https://www.tiktok.com/@/video/" + m.group(1);
                i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            }
            i.addCategory(Intent.CATEGORY_BROWSABLE);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Exception e) { /* rien pour l'ouvrir : on reste sur la carte */ }
    }

    // Rouvrir une session tenue ailleurs (sessions.js) : dans le navigateur où on l'a vue,
    // pas comme un lien (l'application d'IA l'attraperait, peut-être sur un autre compte) ;
    // sans adresse (vue dans une application d'IA), cette application.
    void rouvrirSession(String url, String paquet) {
        boolean adresse = url != null && !url.isEmpty(), app = paquet != null && !paquet.isEmpty();
        try {
            Intent i = null;
            if (adresse) {
                i = new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE);
                if (app) i.setPackage(paquet);
            } else if (app) i = getPackageManager().getLaunchIntentForPackage(paquet);
            if (i == null) return;
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Exception e) {
            if (adresse) ouvrirDehors(url);   // ce navigateur n'est plus là : comme un lien
        }
    }

    // ─── Le partage : un texte (ou un lien) envoyé par une autre application ─
    // Il est gardé ici (survit à une fermeture) jusqu'à ce que la page le prenne.
    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        if (recevoir(i)) vue.evaluateJavascript("window.florilegeRecu && window.florilegeRecu()", null);
    }

    boolean recevoir(Intent i) {
        if (i == null) return false;
        if (recevoirImages(i)) return false;   // la page sera prévenue quand les copies seront faites
        if (!Intent.ACTION_SEND.equals(i.getAction())) return false;
        String texte = i.getStringExtra(Intent.EXTRA_TEXT);
        if (texte == null || texte.trim().isEmpty()) return false;
        try {
            JSONObject o = new JSONObject();
            o.put("texte", texte);
            String sujet = i.getStringExtra(Intent.EXTRA_SUBJECT);
            if (sujet != null) o.put("sujet", sujet);
            o.put("t", System.currentTimeMillis());
            synchronized (this) {
                JSONArray a = new JSONArray(prefs().getString("partages", "[]"));
                a.put(o);
                prefs().edit().putString("partages", a.toString()).apply();
            }
        } catch (Exception e) { return false; }
        i.setAction(null);   // ne pas le recevoir deux fois (rotation, retour)
        return true;
    }

    // Une ou plusieurs images partagées : copiées dans l'application (et le
    // dossier de sauvegarde), hors du fil principal, puis annoncées à la page
    // comme les autres partages : { image, nomFichier, texte?, t }.
    @SuppressWarnings("deprecation")
    boolean recevoirImages(Intent i) {
        String action = i.getAction();
        String type = i.getType();
        if (type == null || !type.startsWith("image/")) return false;
        final java.util.ArrayList<Uri> uris = new java.util.ArrayList<>();
        if (Intent.ACTION_SEND.equals(action)) {
            Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
            if (u != null) uris.add(u);
        } else if (Intent.ACTION_SEND_MULTIPLE.equals(action)) {
            java.util.ArrayList<Uri> l = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (l != null) uris.addAll(l);
        } else return false;
        if (uris.isEmpty()) return false;
        final String texte = i.getStringExtra(Intent.EXTRA_TEXT);
        final long t = System.currentTimeMillis();
        i.setAction(null);   // ne pas le recevoir deux fois
        new Thread(() -> {
            int n = 0;
            for (Uri u : uris) {
                String nom = Images.garder(this, u, null);
                if (nom == null) continue;
                try {
                    JSONObject o = new JSONObject();
                    o.put("image", nom);
                    String origine = Images.nomAffiche(this, u);
                    if (origine != null) o.put("nomFichier", origine);
                    if (texte != null && !texte.trim().isEmpty()) o.put("texte", texte);
                    o.put("t", t + n);
                    synchronized (this) {
                        JSONArray a = new JSONArray(prefs().getString("partages", "[]"));
                        a.put(o);
                        prefs().edit().putString("partages", a.toString()).apply();
                    }
                    n++;
                } catch (Exception e) { /* suivante */ }
            }
            if (n > 0) runOnUiThread(() -> vue.evaluateJavascript("window.florilegeRecu && window.florilegeRecu()", null));
        }).start();
        return true;
    }

    // ─── Le dossier de sauvegarde ────────────────────────────────────────
    // Dans les deux sens, hors du fil principal ; si des captures sont revenues
    // (après une réinstallation), le capteur les recompte et la page se recharge.
    // choisi : la personne vient de le désigner ; la page reprend alors la
    // sauvegarde si elle est vide, sinon en écrit une tout de suite.
    void synchroniser(boolean choisi) {
        new Thread(() -> {
            int revenues = Dossier.synchroniser(this, capteur.dossier);
            if (revenues > 0) capteur.recompter();
            runOnUiThread(() -> {
                if (choisi) vue.evaluateJavascript("window.florilegeDossier && window.florilegeDossier(" + revenues + ")", null);
                else if (revenues > 0) vue.reload();
            });
        }).start();
    }

    SharedPreferences prefs() { return getSharedPreferences("florilege", MODE_PRIVATE); }

    synchronized String prendrePartages() {
        String s = prefs().getString("partages", "[]");
        prefs().edit().remove("partages").apply();
        return s;
    }

    void annoncer(String id) {
        runOnUiThread(() -> vue.evaluateJavascript(
                "window.florilegeCapture && window.florilegeCapture('" + id.replaceAll("[^0-9]", "") + "')", null));
    }

    // Ce que la page peut demander à l'application (window.Florilege).
    class Pont {
        // ce qui a fait tomber l'application depuis la dernière fois (Journal), puis oublié
        @JavascriptInterface public String plantages() { return Journal.prendre(MainActivity.this); }
        // les lemmes posés dehors, que la Liseuse retrouve et fleurit (Lemmes.java)
        @JavascriptInterface public void lemmes(String json) { Lemmes.garder(MainActivity.this, json); }
        @JavascriptInterface public String capturees() { return capteur.capturees(); }
        @JavascriptInterface public void demander(String ids) { capteur.demander(ids, false); }
        @JavascriptInterface public void prioriser(String ids) { capteur.demander(ids, true); }
        @JavascriptInterface public String etat() { return capteur.etat(); }
        @JavascriptInterface public void cadence(int ms) { capteur.reglerCadence(ms); }
        @JavascriptInterface public String version() { return Version.DATE; }
        // la pastille de Flora par-dessus l'écran (Pastille.java)
        @JavascriptInterface public String pastille() { return Pastille.basculer(MainActivity.this); }
        @JavascriptInterface public boolean pastilleActive() { return Pastille.active; }
        // les vidéos lues en entier (LectureVideo) : la page met leur texte au dos des cartes (lectures.js)
        @JavascriptInterface public String lectures() { return LectureVideo.toutes(MainActivity.this); }
        @JavascriptInterface public String partages() { return prendrePartages(); }
        @JavascriptInterface public String reserve(String geste, String arg) { return Reserve.geste(getApplicationContext(), geste, arg); }
        @JavascriptInterface public boolean dossierChoisi() { return Dossier.arbre(MainActivity.this) != null; }
        @JavascriptInterface public void choisirDossier() { runOnUiThread(() -> Dossier.choisir(MainActivity.this)); }
        @JavascriptInterface public void ecrireSauvegarde(String json) { new Thread(() -> Dossier.ecrireSauvegarde(MainActivity.this, json)).start(); }
        @JavascriptInterface public String lireSauvegarde() { return Dossier.lireSauvegarde(MainActivity.this); }
        @JavascriptInterface public void resoudre(String lien) { resoudreTikTok(lien); }
        // réparer la capture d'une vidéo (« Visiter TikTok… ») : la vraie page, par-dessus la carte
        @JavascriptInterface public void reparer(String id, String auteur) { runOnUiThread(() -> reparation.ouvrir(id, auteur)); }
        // réparer en série : [{ id, auteur }, …], une à la fois, l'image choisie seule (Serie.java)
        @JavascriptInterface public void reparerSerie(String json) { runOnUiThread(() -> { reparation.fermer(); serie.lancer(json); }); }
        @JavascriptInterface public void arreterSerie() { runOnUiThread(() -> serie.arreter("toi", false)); }
        // la série guidée : chaque vidéo ouverte dans TikTok, la pastille photographie ("ok", ou ce qui manque)
        @JavascriptInterface public String serieTikTok(String json) {
            final String[] r = { "ok" };
            final java.util.concurrent.CountDownLatch fait = new java.util.concurrent.CountDownLatch(1);
            runOnUiThread(() -> { try { reparation.fermer(); r[0] = SerieTikTok.lancer(MainActivity.this, json); } finally { fait.countDown(); } });
            try { fait.await(3, java.util.concurrent.TimeUnit.SECONDS); } catch (InterruptedException e) { /* tant pis */ }
            return r[0];
        }
        // l'aperçu d'un lien noté (Apercu.java) ; revoir à la main ceux qu'il ne lit pas (Instagram)
        @JavascriptInterface public void apercu(String adresse, String page) { Apercu.lire(MainActivity.this, adresse, page); }
        // une adresse lue pour la page (YouTube : chercher.js, youtube.js)
        @JavascriptInterface public void chercher(String id, String url, String corps, String entetes) { Chercheur.chercher(vue, id, url, corps, entetes); }
        @JavascriptInterface public void apercuImage(String adresse, String image) { Apercu.image(MainActivity.this, adresse, image); }
        @JavascriptInterface public void revoir(String adresse) { runOnUiThread(() -> reparation.ouvrirLien(adresse)); }
        // Flora sur le téléphone (IaLocale) : l'état, le téléchargement, une demande, l'annulation
        @JavascriptInterface public String iaEtat() { return IaLocale.etat(MainActivity.this); }
        @JavascriptInterface public String iaTelecharger(boolean wifi) { return IaLocale.telecharger(MainActivity.this, wifi); }
        @JavascriptInterface public void iaEffacer() { IaLocale.effacer(MainActivity.this); }
        @JavascriptInterface public void iaDemander(String id, String json) { IaLocale.demander(MainActivity.this, id, json, IaLocale.vers(vue)); }
        @JavascriptInterface public void iaAnnuler(String id) { IaLocale.annuler(id); }
        // essai : Flora regarde une vidéo TikTok (une dizaine d'images) et Gemma dit ce qu'il y voit
        @JavascriptInterface public void iaRegarder(String id, String numero, String consigne) { regard.regarder(id, numero, consigne, IaLocale.vers(vue)); }
        // l'agenda du téléphone : la permission, la lecture, une fleur vers l'agenda
        @JavascriptInterface public boolean agendaPermis() { return Agenda.permis(MainActivity.this); }
        @JavascriptInterface public void agendaDemander() {
            runOnUiThread(() -> {
                if (Agenda.permis(MainActivity.this)) { surveillerAgenda(); signalerAgenda(); }
                else requestPermissions(new String[]{ Agenda.PERMISSION }, DEMANDE_AGENDA);
            });
        }
        @JavascriptInterface public String agendaLire(double debut, double fin) { return Agenda.lire(MainActivity.this, (long) debut, (long) fin); }
        @JavascriptInterface public void agendaAjouter(String json) { runOnUiThread(() -> Agenda.ajouter(MainActivity.this, json)); }
        @JavascriptInterface public String agendaListe() { return Agenda.agendas(MainActivity.this); }
        @JavascriptInterface public void agendaChoisir(String json) { Agenda.choisir(MainActivity.this, json); }
        // les sessions tenues ailleurs : onglets d'IA notés (Liseuse), notifications des IA (Veilleur)
        @JavascriptInterface public String sessions() { return Sessions.prendre(MainActivity.this, "sessions"); }
        @JavascriptInterface public String notifsIA() { return Sessions.prendre(MainActivity.this, "notifsIA"); }
        @JavascriptInterface public String sessionsEtat() {
            return "{\"onglets\":" + Liseuse.active() + ",\"notifications\":" + Veilleur.permis(MainActivity.this) + "}";
        }
        @JavascriptInterface public void ouvrirSession(String url, String paquet) { runOnUiThread(() -> rouvrirSession(url, paquet)); }
        @JavascriptInterface public void permettreNotifications() { runOnUiThread(() -> Veilleur.demander(MainActivity.this)); }
        // la tête de Flora lâchée dans le coin en haut à droite : l'aperçu des applications
        // (« ok », ou « acces » si « Flora (lasso) » n'est pas activée)
        // le coin en haut à droite de la carte : les fenêtres des applis (Pastille), sinon l'aperçu d'Android
        @JavascriptInterface public String applis() { return Pastille.ouvrirFenetres() || Liseuse.applis() ? "ok" : "acces"; }
        // le coin en bas à droite de la carte : l'appli d'avant ("ok", "acces", "aucune")
        @JavascriptInterface public String precedente() { return Liseuse.allerPrecedente(MainActivity.this); }
        @JavascriptInterface public void ouvrirAccessibilite() {
            runOnUiThread(() -> {
                try { startActivity(new Intent(android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
                catch (Exception e) { /* rien */ }
            });
        }

    }

    // ─── Le lien court d'une vidéo TikTok partagée ───────────────────────
    // TikTok ne partage que vt.tiktok.com/… : on suit ses redirections (sans
    // ouvrir la page) jusqu'à l'adresse qui porte le numéro de la vidéo, et
    // l'auteur. Seulement vers tiktok.com. Réponse à la page :
    // window.florilegeResolu(lien, numéro, auteur), numéro vide si rien trouvé.
    static final java.util.regex.Pattern NUMERO = java.util.regex.Pattern.compile("/video/(\\d+)");
    static final java.util.regex.Pattern AUTEUR = java.util.regex.Pattern.compile("/@([\\w.-]+)/video/");

    void resoudreTikTok(String lien) {
        new Thread(() -> {
            String id = "", auteur = "";
            try {
                java.net.URL u = new java.net.URL(lien);
                for (int saut = 0; saut < 6; saut++) {
                    String hote = u.getHost() == null ? "" : u.getHost().toLowerCase();
                    if (!(hote.equals("tiktok.com") || hote.endsWith(".tiktok.com"))) break;
                    java.util.regex.Matcher m = NUMERO.matcher(u.getPath());
                    if (m.find()) {
                        id = m.group(1);
                        java.util.regex.Matcher a = AUTEUR.matcher(u.getPath());
                        if (a.find()) auteur = a.group(1);
                        break;
                    }
                    java.net.HttpURLConnection c = (java.net.HttpURLConnection) u.openConnection();
                    c.setInstanceFollowRedirects(false);
                    c.setConnectTimeout(10000);
                    c.setReadTimeout(10000);
                    c.setRequestProperty("User-Agent", android.webkit.WebSettings.getDefaultUserAgent(MainActivity.this));
                    int code = c.getResponseCode();
                    String suite = c.getHeaderField("Location");
                    c.disconnect();
                    if (code < 300 || code >= 400 || suite == null) break;
                    u = new java.net.URL(u, suite);
                }
            } catch (Exception e) { /* hors ligne, lien illisible : rien trouvé */ }
            final String rep = "window.florilegeResolu && window.florilegeResolu("
                    + JSONObject.quote(lien) + "," + JSONObject.quote(id) + "," + JSONObject.quote(auteur) + ")";
            runOnUiThread(() -> vue.evaluateJavascript(rep, null));
        }).start();
    }
}
