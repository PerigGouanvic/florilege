package org.florilege;

import android.accessibilityservice.AccessibilityService;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Path;
import android.graphics.Rect;
import android.graphics.Region;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

// Flora lit ce qu'on entoure avec sa pastille (le lasso, Pastille.java) : un
// service d'accessibilité que la personne active une fois (Réglages ›
// Accessibilité). Le texte, il ne le lit qu'au moment du lasso (le texte dans
// la boucle) ou quand on touche deux fois la pastille (tout l'écran), jamais
// les mots de passe. Les zones que les applications marquent sensibles lui
// restent cachées (Android 16).
// De lui-même, il ne fait qu'une chose (Perig, 10 déc.) : dans un navigateur,
// quand l'onglet est celui d'un service d'IA (Claude, ChatGPT, Kagi…, liste
// dans Sessions.java), il note l'adresse et le titre de l'onglet, comme
// l'historique du navigateur ; dans l'application d'un service d'IA, le titre
// de la conversation affiché en haut de l'écran. La session a ainsi sa carte
// dans Florilège (docs/app/sessions.js). Rien de la conversation ; rien des
// autres sites ni des autres applications.
// Et il photographie (12 déc.) la fenêtre de l'appli devant, pour la liste des fenêtres
// (Fenetres, en mémoire), et dans un navigateur la page d'une conversation d'IA, pour la
// carte de sa session (photoDeSession, gardée dans le téléphone) : des images, rien de lu.
// Et tant qu'il y a des DOI dans la réserve (Reserve, 25 déc.), et seulement alors, il cherche dans
// la page du navigateur le champ où les coller ; rien de la page n'est gardé.
public class Liseuse extends AccessibilityService {
    static volatile Liseuse ici;
    static final int MAX_NOEUDS = 4000, MAX_NOEUDS_PAGE = 30000;

    @Override protected void onServiceConnected() { ici = this; Lemmes.chargerSiBesoin(this); Lemmes.reglerEcoute(this); Reserve.reglerEcoute(this); }
    @Override public void onInterrupt() { }
    @Override public void onDestroy() { if (ici == this) ici = null; attente.removeCallbacks(regarder); attente.removeCallbacks(photographier); super.onDestroy(); }

    // ─── Les onglets et les applications d'IA ────────────────────────────
    // Les événements arrivent en rafale (une réponse qui s'écrit) : on regarde
    // la barre d'adresse, ou le haut de l'application, 1,2 s après le dernier,
    // ou au plus tard 4 s après le premier.
    final android.os.Handler attente = new android.os.Handler(android.os.Looper.getMainLooper());
    long premierEvenement;
    boolean enAttente;   // (Handler.hasCallbacks n'existe qu'à partir d'Android 10)
    String dernierVu;   // l'adresse (ou l'application) et le titre du dernier passage noté
    long dernierPassage;
    final Runnable regarder = this::regarderOnglet;

    @Override
    public void onAccessibilityEvent(AccessibilityEvent e) {
        if (e == null || e.getPackageName() == null) return;
        Lemmes.evenement(this, e);   // les fleurs des lemmes posés dehors (rien quand il n'y en a pas)
        Reserve.evenement(this, e);  // les DOI à coller (rien quand la réserve est vide)
        String p = e.getPackageName().toString();
        boolean moi = p.equals(getPackageName());
        if (e.getEventType() == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED && (moi ? MainActivity.devant : appli(p))) {
            if (!moi) passage(p);   // Florilège s'inscrit lui-même (ses vues par-dessus l'écran ne comptent pas)
            programmerPhoto(p, 1200);
        }
        else if (e.getEventType() == AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED && (moi ? MainActivity.devant : appli(p))) rafraichirPhoto(p);
        if (!Sessions.NAVIGATEURS.contains(p) && !Sessions.APPLIS.contains(p)) return;   // ni lu ni noté
        long maintenant = System.currentTimeMillis();
        if (!enAttente) premierEvenement = maintenant;
        attente.removeCallbacks(regarder);
        enAttente = true;
        attente.postDelayed(regarder, maintenant - premierEvenement > 4000 ? 0 : 1200);
    }

    void regarderOnglet() {
        enAttente = false;
        try {
            AccessibilityNodeInfo racine = getRootInActiveWindow();
            if (racine == null || racine.getPackageName() == null) return;
            String p = racine.getPackageName().toString();
            if (Sessions.APPLIS.contains(p)) {   // une application d'IA : le titre en haut, rien d'autre
                String titre = titreAppli(racine, nomApp(this, p));
                if (titre == null || !nouveau(p + "\n" + titre)) return;
                Sessions.passageAppli(this, p, titre);
                return;
            }
            if (!Sessions.NAVIGATEURS.contains(p)) return;
            String url = chercherAdresse(racine, true);
            if (!Sessions.estIA(url)) return;   // un autre site : rien n'est gardé
            String titre = titreOnglet(racine);
            if (!nouveau(url + "\n" + titre)) return;
            Sessions.passage(this, url, titre, nomApp(this, p), p);
            programmerPhoto(p, 1500);   // une autre conversation dans le même onglet : sa photo
        } catch (Exception ex) { /* rien */ }
    }
    // au plus une fois par minute sur le même onglet, la même conversation
    boolean nouveau(String vu) {
        long maintenant = System.currentTimeMillis();
        if (vu.equals(dernierVu) && maintenant - dernierPassage < 60000) return false;
        dernierVu = vu; dernierPassage = maintenant;
        return true;
    }

    // le titre d'une conversation dans une application d'IA : le texte le plus large de la
    // barre du haut (le premier sixième de la fenêtre, et qui y tient), ni champ de saisie
    // ni nom de l'application. Ce qui est plus bas (la conversation) n'est pas lu.
    static String titreAppli(AccessibilityNodeInfo racine, String nomAppli) {
        Rect fenetre = new Rect();
        racine.getBoundsInScreen(fenetre);
        int limite = fenetre.top + Math.max(1, fenetre.height() / 6);
        int marge = limite + fenetre.height() / 30;
        java.util.ArrayDeque<AccessibilityNodeInfo> file = new java.util.ArrayDeque<>();
        file.add(racine);
        String meilleur = null;
        int haut = Integer.MAX_VALUE, large = 0, n = 0;
        Rect r = new Rect();
        while (!file.isEmpty() && n++ < 600) {
            AccessibilityNodeInfo x = file.poll();
            if (x == null) continue;
            x.getBoundsInScreen(r);
            if (r.isEmpty() || r.top >= limite) continue;   // plus bas : jamais lu
            CharSequence t = x.getText();
            if (t != null && r.bottom <= marge && !x.isEditable() && !x.isPassword()) {
                String s = t.toString().trim();
                if (s.length() >= 2 && s.length() <= 200 && !s.equalsIgnoreCase(nomAppli)
                        && (r.width() > large || (r.width() == large && r.top < haut))) {
                    meilleur = s; haut = r.top; large = r.width();
                }
            }
            for (int k = 0; k < x.getChildCount(); k++) file.add(x.getChild(k));
        }
        return meilleur;
    }

    // le titre de la page : Chrome le donne au nœud racine du contenu web (WebView)
    static String titreOnglet(AccessibilityNodeInfo racine) {
        java.util.ArrayDeque<AccessibilityNodeInfo> file = new java.util.ArrayDeque<>();
        file.add(racine);
        int n = 0;
        while (!file.isEmpty() && n++ < 400) {
            AccessibilityNodeInfo x = file.poll();
            if (x == null) continue;
            CharSequence classe = x.getClassName();
            if (classe != null && "android.webkit.WebView".contentEquals(classe)) {
                CharSequence t = x.getText();
                if (t == null || t.length() == 0) t = x.getContentDescription();
                if (t != null && t.length() > 0) return t.toString().trim();
            }
            for (int k = 0; k < x.getChildCount(); k++) file.add(x.getChild(k));
        }
        return null;
    }

    static boolean active() { return ici != null; }

    // ─── Écrire à la place de Perig (12 déc.) ─────────────────────────────
    // La pastille lâchée sur une zone de saisie : Flora propose quoi y écrire. On retient
    // le champ ; ecrire() y colle le texte choisi, une fois le fil refermé.
    static AccessibilityNodeInfo saisie;
    static long saisieT;
    static String saisieUrl;   // l'adresse de la page à ce moment, dans un navigateur

    // Le champ éditable sous (x, y), le plus petit qui contient le point (à une marge près) ;
    // en JSON pour la page ({ saisie, app, titre?, url?, texte }) ; null s'il n'y en a pas.
    static String saisieA(Context c, int x, int y, int marge) {
        Liseuse l = ici;
        if (l == null) return null;
        try {
            for (AccessibilityWindowInfo w : l.getWindows()) {
                if (w.getType() != AccessibilityWindowInfo.TYPE_APPLICATION) continue;
                AccessibilityNodeInfo racine = w.getRoot();
                if (racine == null || racine.getPackageName() == null) continue;
                if (c.getPackageName().contentEquals(racine.getPackageName())) continue;
                AccessibilityNodeInfo[] meilleur = {null};
                long[] aire = {Long.MAX_VALUE};
                int[] compte = {0};
                chercherSaisie(racine, x, y, marge, meilleur, aire, compte);
                if (meilleur[0] == null) continue;
                saisie = meilleur[0];
                saisieT = System.currentTimeMillis();
                String paquet = racine.getPackageName().toString();
                JSONObject o = new JSONObject();
                o.put("saisie", true);
                o.put("app", nomApp(c, paquet));
                String url = saisieUrl = chercherAdresse(racine);
                if (url != null) o.put("url", url);
                CharSequence t = saisie.getText();
                o.put("texte", t == null ? "" : t.toString());
                o.put("t", saisieT);
                return o.toString();
            }
        } catch (Exception e) { }
        return null;
    }
    static void chercherSaisie(AccessibilityNodeInfo n, int x, int y, int marge, AccessibilityNodeInfo[] meilleur, long[] aire, int[] compte) {
        if (n == null || ++compte[0] > MAX_NOEUDS_PAGE) return;
        Rect r = new Rect();
        n.getBoundsInScreen(r);
        Rect large = new Rect(r);
        large.inset(-marge, -marge);
        if (r.isEmpty() || !large.contains(x, y)) return;
        if (n.isEditable() && !n.isPassword()) {
            long a = (long) r.width() * r.height();
            if (a < aire[0]) { aire[0] = a; meilleur[0] = n; }
        }
        for (int k = 0; k < n.getChildCount(); k++) chercherSaisie(n.getChild(k), x, y, marge, meilleur, aire, compte);
    }

    // Le bouton Copier d'un message sous (x, y) (Perig, 12 déc. : prendre un message entier,
    // même ce qui dépasse l'écran) : on vide le presse-papiers, on touche le bouton ; la page
    // lira le message quand le fil aura le focus. En JSON ({ copie, app, url?, titre? }) ;
    // null s'il n'y a pas de bouton Copier là. Reconnu par son nom (« Copier », « Copy »…).
    static final java.util.regex.Pattern COPIER = java.util.regex.Pattern.compile(
            "^(copier|copy|copie)\\b.{0,30}$|^.{0,20}\\b(copier|copy)$", java.util.regex.Pattern.CASE_INSENSITIVE);
    static String copierA(Context c, int x, int y, int marge) {
        Liseuse l = ici;
        if (l == null) return null;
        try {
            // le bouton relevé au début du geste, celui-là même qui s'est entouré d'or
            Bouton bt = boutonPres(x, y, marge);
            if (bt != null) {
                String o = toucherCopier(c, bt.n, bt.w, bt.racine);
                if (o != null) return o;
            }
            for (AccessibilityWindowInfo w : l.getWindows()) {
                if (w.getType() != AccessibilityWindowInfo.TYPE_APPLICATION) continue;
                AccessibilityNodeInfo racine = w.getRoot();
                if (racine == null || racine.getPackageName() == null) continue;
                if (c.getPackageName().contentEquals(racine.getPackageName())) continue;
                AccessibilityNodeInfo[] meilleur = {null};
                double[] dist = {Double.MAX_VALUE};
                int[] compte = {0};
                // la même recherche que celle qui l'entoure d'or (cibleA) : ce qui s'allume est ce qui est pris
                chercherCopierPres(racine, x, y, marge, meilleur, dist, compte);
                if (meilleur[0] == null) continue;
                String o = toucherCopier(c, meilleur[0], w, racine);
                if (o != null) return o;
            }
        } catch (Exception e) { }
        return null;
    }
    static String toucherCopier(Context c, AccessibilityNodeInfo n, AccessibilityWindowInfo w, AccessibilityNodeInfo racine) {
        try {
            AccessibilityNodeInfo b = n;
            while (b != null && !b.isClickable()) b = b.getParent();
            if (b == null) return null;
            android.content.ClipboardManager cm = (android.content.ClipboardManager) c.getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm != null) cm.setPrimaryClip(android.content.ClipData.newPlainText("Flora", ""));
            if (!b.performAction(AccessibilityNodeInfo.ACTION_CLICK)) return null;
            JSONObject o = new JSONObject();
            o.put("copie", true);
            o.put("app", nomApp(c, racine.getPackageName().toString()));
            if (w.getTitle() != null) o.put("titre", w.getTitle().toString());
            String url = chercherAdresse(racine);
            if (url != null) o.put("url", url);
            o.put("t", System.currentTimeMillis());
            return o.toString();
        } catch (Exception e) { return null; }
    }
    // Les boutons Copier de la page, relevés une fois au début du geste (Perig, 12 déc. : les
    // longs messages, ceux des fleurs, jamais reconnus, d'autres oui : Chrome donne au cadre
    // d'un long message une place qui ne contient pas son bouton, et la recherche qui ne
    // descend que là où est le doigt s'arrêtait avant lui). Toute la page, sans élaguer ;
    // pendant le geste, le doigt tient Flora : rien ne défile, la liste reste juste.
    static final class Bouton {
        final AccessibilityNodeInfo n; final Rect r; final AccessibilityWindowInfo w; final AccessibilityNodeInfo racine;
        Bouton(AccessibilityNodeInfo n, Rect r, AccessibilityWindowInfo w, AccessibilityNodeInfo racine) { this.n = n; this.r = r; this.w = w; this.racine = racine; }
    }
    static volatile List<Bouton> boutons;
    static volatile long boutonsT;
    static void releverBoutons(Context c) {
        boutons = null;
        Liseuse l = ici;
        if (l == null) return;
        List<Bouton> liste = new ArrayList<>();
        try {
            for (AccessibilityWindowInfo w : l.getWindows()) {
                if (w.getType() != AccessibilityWindowInfo.TYPE_APPLICATION) continue;
                AccessibilityNodeInfo racine = w.getRoot();
                if (racine == null || racine.getPackageName() == null) continue;
                if (c.getPackageName().contentEquals(racine.getPackageName())) continue;
                int[] compte = {0};
                releverDans(racine, w, racine, liste, compte);
            }
        } catch (Throwable e) { }
        boutonsT = System.currentTimeMillis();
        boutons = liste;
    }
    static void releverDans(AccessibilityNodeInfo n, AccessibilityWindowInfo w, AccessibilityNodeInfo racine, List<Bouton> liste, int[] compte) {
        if (n == null || ++compte[0] > MAX_NOEUDS_PAGE) return;
        if (estCopier(n)) {
            Rect r = new Rect();
            n.getBoundsInScreen(r);
            if (!r.isEmpty()) liste.add(new Bouton(n, r, w, racine));
        }
        for (int k = 0; k < n.getChildCount(); k++) releverDans(n.getChild(k), w, racine, liste, compte);
    }
    // le bouton relevé le plus proche du point (dans la marge), ou null (pas de relevé récent)
    static Bouton boutonPres(int x, int y, int marge) {
        List<Bouton> l = boutons;
        if (l == null || System.currentTimeMillis() - boutonsT > 60000) return null;
        Bouton m = null; double d = Double.MAX_VALUE;
        for (Bouton b : l) {
            Rect large = new Rect(b.r);
            large.inset(-marge, -marge);
            if (!large.contains(x, y)) continue;
            double e = Math.hypot(b.r.centerX() - x, b.r.centerY() - y);
            if (e < d) { d = e; m = b; }
        }
        return m;
    }

    static boolean estCopier(AccessibilityNodeInfo n) {
        CharSequence nom = n.getContentDescription();
        if (nom == null || nom.length() == 0) nom = n.getText();
        if ((nom == null || nom.length() == 0) && android.os.Build.VERSION.SDK_INT >= 28) nom = n.getTooltipText();
        return nom != null && COPIER.matcher(nom.toString().trim()).find();
    }

    // ─── Ce qu'il y a sous la pastille pendant qu'on l'emporte (12 déc.) ──
    // Pour qu'elle s'allume avant qu'on la lâche : une zone de saisie (Flora y écrira à ta
    // place), un bouton Copier (elle prendra le message). Mêmes règles qu'au lâcher, mais
    // une recherche bornée (seulement les nœuds qui contiennent le point, au plus
    // MAX_NOEUDS), appelée hors du fil de l'écran (Pastille, sonder). Rien n'est lu : la
    // place de la zone et son genre, c'est tout.
    static final class Cible {
        final String quoi; final Rect r;
        Cible(String quoi, Rect r) { this.quoi = quoi; this.r = r; }
        boolean pareille(Cible c) { return c != null && quoi.equals(c.quoi) && r.equals(c.r); }
    }
    static Cible cibleA(Context c, int x, int y, int margeSaisie, int margeCopier) {
        Liseuse l = ici;
        if (l == null) return null;
        try {
            for (AccessibilityWindowInfo w : l.getWindows()) {
                if (w.getType() != AccessibilityWindowInfo.TYPE_APPLICATION) continue;
                Rect bw = new Rect();
                w.getBoundsInScreen(bw);
                bw.inset(-margeCopier, -margeCopier);
                if (!bw.contains(x, y)) continue;
                AccessibilityNodeInfo racine = w.getRoot();
                if (racine == null || racine.getPackageName() == null) continue;
                if (c.getPackageName().contentEquals(racine.getPackageName())) continue;
                // dans TikTok : garder la vidéo (Partager, ou la vidéo en affichage effacé)
                if (dans(TIKTOK, racine.getPackageName()) && !SerieTikTok.enCours()) {
                    Rect f = new Rect();
                    w.getBoundsInScreen(f);
                    Cible t = cibleTikTok(racine, f, x, y, margeCopier);
                    if (t != null) return t;
                }
                AccessibilityNodeInfo[] m = {null};
                long[] aire = {Long.MAX_VALUE};
                int[] compte = {0};
                chercherSaisie(racine, x, y, margeSaisie, m, aire, compte);
                String quoi = "saisie";
                if (m[0] == null) {
                    quoi = "copier";
                    Bouton bt = boutonPres(x, y, margeCopier);
                    if (bt != null) return new Cible(quoi, bt.r);
                    if (boutons == null) {   // pas encore relevés : la recherche bornée
                        double[] dist = {Double.MAX_VALUE};
                        compte[0] = 0;
                        chercherCopierPres(racine, x, y, margeCopier, m, dist, compte);
                    }
                }
                if (m[0] == null) continue;
                Rect r = new Rect();
                m[0].getBoundsInScreen(r);
                return new Cible(quoi, r);
            }
        } catch (Exception e) { }
        return null;
    }
    // le bouton Copier le plus proche du point, sans descendre là où le point n'est pas
    static void chercherCopierPres(AccessibilityNodeInfo n, int x, int y, int marge, AccessibilityNodeInfo[] meilleur, double[] dist, int[] compte) {
        if (n == null || ++compte[0] > MAX_NOEUDS_PAGE) return;
        Rect r = new Rect();
        n.getBoundsInScreen(r);
        if (r.isEmpty()) return;
        Rect large = new Rect(r);
        large.inset(-marge, -marge);
        if (!large.contains(x, y)) return;
        if (estCopier(n)) {
            double d = Math.hypot(r.centerX() - x, r.centerY() - y);
            if (d < dist[0]) { dist[0] = d; meilleur[0] = n; }
        }
        for (int k = 0; k < n.getChildCount(); k++) chercherCopierPres(n.getChild(k), x, y, marge, meilleur, dist, compte);
    }

    // ─── L'appli d'avant (Perig, 12 déc. : « le plus utile en vérité ce sont le coin
    // inférieur droit qui permettra de revenir à la précédente application ») ───
    // Les applis par où l'on passe, la plus récente d'abord : une fenêtre qui change, d'une
    // application qui a une icône (ni le lanceur, ni un clavier, ni la barre du système).
    // Florilège s'y inscrit lui-même (MainActivity, à chaque retour devant ; ses vues par-
    // dessus l'écran ne comptent pas). Rien n'est gardé : la liste vit en mémoire.
    static final java.util.ArrayList<String> recentes = new java.util.ArrayList<>();
    static final int RECENTES = 16;
    final java.util.HashMap<String, Boolean> applis = new java.util.HashMap<>();
    java.util.HashSet<String> pasDesApplis;

    static void passage(String p) {
        synchronized (recentes) {
            recentes.remove(p);
            recentes.add(0, p);
            while (recentes.size() > RECENTES) recentes.remove(recentes.size() - 1);
        }
    }
    boolean appli(String p) {
        Boolean oui = applis.get(p);
        if (oui != null) return oui;
        if (pasDesApplis == null) {
            pasDesApplis = new java.util.HashSet<>();
            pasDesApplis.add("com.android.systemui");
            try {
                android.content.pm.ResolveInfo ri = getPackageManager().resolveActivity(
                        new android.content.Intent(android.content.Intent.ACTION_MAIN).addCategory(android.content.Intent.CATEGORY_HOME), 0);
                if (ri != null && ri.activityInfo != null) pasDesApplis.add(ri.activityInfo.packageName);
                android.view.inputmethod.InputMethodManager imm = getSystemService(android.view.inputmethod.InputMethodManager.class);
                if (imm != null) for (android.view.inputmethod.InputMethodInfo i : imm.getEnabledInputMethodList()) pasDesApplis.add(i.getPackageName());
            } catch (Exception e) { /* au moins la barre du système */ }
        }
        oui = !pasDesApplis.contains(p) && getPackageManager().getLaunchIntentForPackage(p) != null;
        applis.put(p, oui);
        return oui;
    }

    // L'appli d'avant celle qui est devant (ou la dernière, depuis l'écran d'accueil), ramenée
    // comme le fait le lanceur : là où on l'avait laissée. "ok", "acces" (le service n'est pas
    // activé) ou "aucune" (pas encore d'autre appli vue).
    static String allerPrecedente(Context c) {
        if (ici == null) return "acces";
        for (String p : autres(null)) if (lancer(c, p)) return "ok";
        return "aucune";
    }

    // le paquet de l'appli devant (null s'il ne se lit pas)
    static String devant() {
        Liseuse l = ici;
        if (l == null) return null;
        try {
            AccessibilityNodeInfo r = l.getRootInActiveWindow();
            if (r != null && r.getPackageName() != null) return r.getPackageName().toString();
        } catch (Exception e) { /* inconnue */ }
        return null;
    }

    // les applis par où l'on est passé, sans celle qui est devant (ou sans `sauf`), la plus récente d'abord
    static List<String> autres(String sauf) {
        java.util.List<String> liste;
        synchronized (recentes) { liste = new java.util.ArrayList<>(recentes); }
        if (ici == null) return new java.util.ArrayList<>();
        String ote = sauf != null ? sauf : devant();
        if (ote == null && !liste.isEmpty()) ote = liste.get(0);
        liste.remove(ote);
        return liste;
    }

    // ramener une appli, comme le lanceur (là où on l'avait laissée)
    static boolean lancer(Context c, String p) {
        if (p == null) return false;
        android.content.Intent i = c.getPackageManager().getLaunchIntentForPackage(p);
        if (i == null) return false;
        i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
        try { c.startActivity(i); return true; } catch (Exception e) { return false; }
    }

    // ─── Les photos des applis (le coin en haut à droite, Fenetres) ───
    // La dernière photo de chaque appli de la liste, petite (240 points de large), en mémoire
    // seulement : prise une seconde après qu'elle est venue devant, puis au plus toutes les
    // 20 secondes quand son contenu change, et quand on saisit la pastille. Android 14 et plus :
    // la fenêtre de l'appli seule (ni les pastilles, ni la barre d'état) ; Android 11 à 13 : tout
    // l'écran, mais jamais pendant qu'on emporte la pastille.
    static final java.util.HashMap<String, android.graphics.Bitmap> photos = new java.util.HashMap<>();
    static final java.util.HashMap<String, Long> photosT = new java.util.HashMap<>();
    static final int LARGEUR_PHOTO = 240, ENTRE_PHOTOS = 20000;
    // copier et réduire la photo hors du fil de l'écran (saisir la pastille ne doit pas accrocher)
    static final java.util.concurrent.Executor A_PART = java.util.concurrent.Executors.newSingleThreadExecutor();
    String aPhotographier;
    boolean photoPrevue;
    final Runnable photographier = this::photographier;

    static android.graphics.Bitmap photo(String p) { synchronized (photos) { return photos.get(p); } }

    void programmerPhoto(String p, long delai) {
        aPhotographier = p;
        photoPrevue = true;
        attente.removeCallbacks(photographier);
        attente.postDelayed(photographier, delai);
    }
    void rafraichirPhoto(String p) {
        Long t;
        synchronized (photos) { t = photosT.get(p); }
        if (photoPrevue) return;   // déjà prévue
        if (t != null && System.currentTimeMillis() - t < ENTRE_PHOTOS) return;
        programmerPhoto(p, 1500);
    }
    // la pastille saisie : l'appli devant, tout de suite (on va peut-être la quitter)
    static void photographierDevant() {
        Liseuse l = ici;
        if (l == null) return;
        synchronized (recentes) { if (recentes.isEmpty()) return; l.aPhotographier = recentes.get(0); }
        l.attente.removeCallbacks(l.photographier);
        l.photographier(true);
    }
    void photographier() { photographier(false); }
    void photographier(boolean saisie) {
        photoPrevue = false;
        if (android.os.Build.VERSION.SDK_INT < 30) return;
        final String p = aPhotographier;
        if (p == null || (!saisie && Pastille.occupee())) return;
        synchronized (recentes) { if (recentes.isEmpty() || !recentes.get(0).equals(p)) return; }   // plus devant
        // hors du fil de l'écran : chercher la fenêtre de l'appli demande quelques allers-retours
        A_PART.execute(() -> { try { photographierAPart(p); } catch (Throwable e) { /* jamais faire tomber l'application */ } });
    }
    void photographierAPart(final String p) {
        {
            // Android 14 et plus : la fenêtre de l'appli seule. Un navigateur sur une conversation
            // d'IA : son adresse et le cadre de la page, pour la photo de la session
            AccessibilityWindowInfo w = android.os.Build.VERSION.SDK_INT >= 34 ? fenetreDe(p) : null;
            final Rect cadre = new Rect();
            Rect page = null;
            String url = null;
            if (w != null && Sessions.NAVIGATEURS.contains(p)) {
                try {
                    AccessibilityNodeInfo racine = w.getRoot();
                    String u = racine == null ? null : chercherAdresse(racine, true);
                    if (Sessions.estIA(u)) { url = u; w.getBoundsInScreen(cadre); page = cadrePage(racine); }
                } catch (Throwable e) { url = null; }
            }
            final String adresse = url;
            final Rect cadrePage = page;
            TakeScreenshotCallback recevoir = new TakeScreenshotCallback() {
                @Override public void onSuccess(ScreenshotResult r) {
                    android.hardware.HardwareBuffer hb = r.getHardwareBuffer();
                    try {
                        android.graphics.Bitmap hw = android.graphics.Bitmap.wrapHardwareBuffer(hb, r.getColorSpace());
                        if (hw == null) return;
                        android.graphics.Bitmap logiciel = hw.copy(android.graphics.Bitmap.Config.ARGB_8888, false);
                        hw.recycle();
                        if (logiciel == null) return;
                        if (adresse != null) photoDeSession(adresse, logiciel, cadre, cadrePage);
                        int h = Math.max(1, Math.round((float) LARGEUR_PHOTO * logiciel.getHeight() / logiciel.getWidth()));
                        android.graphics.Bitmap petite = android.graphics.Bitmap.createScaledBitmap(logiciel, LARGEUR_PHOTO, h, true);
                        if (petite != logiciel) logiciel.recycle();
                        garderPhoto(p, petite);
                    } catch (Throwable e) { /* pas de photo cette fois (même faute de mémoire) */ }
                    finally { try { hb.close(); } catch (Throwable e) { /* déjà fermé */ } }
                }
                @Override public void onFailure(int code) { /* trop tôt après la dernière, écran protégé, ou refusée */ }
            };
            try {
                // Android 14 et plus : la fenêtre de l'appli seule (Perig, 12 déc. : « les pastilles de
                // Messenger et Flora apparaissent sur la capture ») ; avant : tout l'écran
                if (w != null) takeScreenshotOfWindow(w.getId(), A_PART, recevoir);
                else if (android.os.Build.VERSION.SDK_INT < 34) takeScreenshot(android.view.Display.DEFAULT_DISPLAY, A_PART, recevoir);
            } catch (Throwable e) { /* le service ne peut pas photographier */ }
        }
    }
    // la fenêtre d'application de ce paquet (l'active d'abord) ; null s'il n'y en a pas
    AccessibilityWindowInfo fenetreDe(String p) {
        AccessibilityWindowInfo trouvee = null;
        try {
            for (AccessibilityWindowInfo w : getWindows()) {
                if (w.getType() != AccessibilityWindowInfo.TYPE_APPLICATION) continue;
                AccessibilityNodeInfo racine = w.getRoot();
                if (racine == null || racine.getPackageName() == null || !p.contentEquals(racine.getPackageName())) continue;
                if (w.isActive() || w.isFocused()) return w;
                if (trouvee == null) trouvee = w;
            }
        } catch (Throwable e) { /* aucune */ }
        return trouvee;
    }
    // le cadre de la page dans un navigateur (le contenu web, sans les barres du navigateur), ou null
    static Rect cadrePage(AccessibilityNodeInfo racine) {
        java.util.ArrayDeque<AccessibilityNodeInfo> file = new java.util.ArrayDeque<>();
        file.add(racine);
        int n = 0;
        while (!file.isEmpty() && n++ < 400) {
            AccessibilityNodeInfo x = file.poll();
            if (x == null) continue;
            CharSequence classe = x.getClassName();
            if (classe != null && "android.webkit.WebView".contentEquals(classe)) {
                Rect r = new Rect();
                x.getBoundsInScreen(r);
                return r.isEmpty() ? null : r;
            }
            for (int k = 0; k < x.getChildCount(); k++) file.add(x.getChild(k));
        }
        return null;
    }

    // ─── La photo d'une session (Perig, 12 déc. : « Ce sont ces miniatures-là qui devraient
    // servir pour les aperçus dans Florilège », puis 4b : la photo en haut de la carte, le titre
    // et le début du sommaire dessous) ───
    // Un navigateur sur une conversation d'IA : la page seule (sans les barres du navigateur),
    // 480 points de large, gardée dans le téléphone (files/sessions/<clé>-<heure>.jpg ; la clé
    // tirée de l'adresse), la dernière et l'avant-dernière de chaque adresse ; la page la prend
    // avec les passages (Sessions.photo) et la lit à …/__session/<nom> (Images.intercepter).
    static final int LARGEUR_SESSION = 480, MAX_PHOTOS_SESSIONS = 1200;
    static java.io.File dossierSessions(Context c) {
        java.io.File d = new java.io.File(c.getFilesDir(), "sessions");
        d.mkdirs();
        return d;
    }
    // l'hôte (sans www. ni m.) et le chemin, sans ce qui suit ? ou #
    static String cleSession(String adresse) {
        try {
            String a = adresse.trim();
            if (!a.matches("^[a-zA-Z]+://.*")) a = "https://" + a;
            java.net.URL u = new java.net.URL(a);
            String h = u.getHost().toLowerCase(java.util.Locale.ROOT).replaceFirst("^(www|m)\\.", "");
            byte[] d = java.security.MessageDigest.getInstance("SHA-1").digest((h + u.getPath()).getBytes("UTF-8"));
            StringBuilder s = new StringBuilder();
            for (int k = 0; k < 8; k++) s.append(String.format("%02x", d[k]));
            return s.toString();
        } catch (Exception e) { return null; }
    }
    void photoDeSession(String adresse, android.graphics.Bitmap b, Rect cadre, Rect page) {
        String cle = cleSession(adresse);
        if (cle == null) return;
        android.graphics.Bitmap coupee = b, petite = null;
        try {
            if (page != null && cadre.width() > 0) {
                float k = (float) b.getWidth() / cadre.width();
                int x = Math.max(0, Math.round((page.left - cadre.left) * k)), y = Math.max(0, Math.round((page.top - cadre.top) * k));
                int l = Math.min(b.getWidth() - x, Math.round(page.width() * k)), h = Math.min(b.getHeight() - y, Math.round(page.height() * k));
                if (l > b.getWidth() * 0.6f && h > b.getHeight() * 0.4f) coupee = android.graphics.Bitmap.createBitmap(b, x, y, l, h);
            }
            int h = Math.max(1, Math.round((float) LARGEUR_SESSION * coupee.getHeight() / coupee.getWidth()));
            petite = android.graphics.Bitmap.createScaledBitmap(coupee, LARGEUR_SESSION, h, true);
            long t = System.currentTimeMillis();
            String nom = cle + "-" + Long.toString(t, 36) + ".jpg";
            java.io.File d = dossierSessions(this), tmp = new java.io.File(d, nom + ".tmp");
            try (java.io.FileOutputStream o = new java.io.FileOutputStream(tmp)) {
                petite.compress(android.graphics.Bitmap.CompressFormat.JPEG, 78, o);
            }
            if (!tmp.renameTo(new java.io.File(d, nom))) { tmp.delete(); return; }
            ranger(d, cle);
            Sessions.photo(this, adresse, nom, t);
        } catch (Throwable e) { /* pas de photo cette fois */ }
        finally {
            if (petite != null && petite != coupee && petite != b) petite.recycle();
            if (coupee != b) coupee.recycle();
        }
    }
    // de chaque adresse, la dernière et l'avant-dernière (la page peut ne connaître encore que
    // celle-ci) ; au-delà de MAX_PHOTOS_SESSIONS, les plus vieilles partent
    static void ranger(java.io.File d, String cle) {
        java.io.File[] siennes = d.listFiles((x, n) -> n.startsWith(cle + "-") && n.endsWith(".jpg"));
        if (siennes != null && siennes.length > 2) {
            java.util.Arrays.sort(siennes, (a, b) -> b.getName().compareTo(a.getName()));
            for (int k = 2; k < siennes.length; k++) siennes[k].delete();
        }
        java.io.File[] toutes = d.listFiles();
        if (toutes != null && toutes.length > MAX_PHOTOS_SESSIONS) {
            java.util.Arrays.sort(toutes, (a, b) -> Long.compare(a.lastModified(), b.lastModified()));
            for (int k = 0; k < toutes.length - MAX_PHOTOS_SESSIONS; k++) toutes[k].delete();
        }
    }
    static void garderPhoto(String p, android.graphics.Bitmap b) {
        synchronized (photos) {
            photos.put(p, b);   // l'ancienne n'est pas recyclée : une liste ouverte peut la dessiner
            photosT.put(p, System.currentTimeMillis());
            java.util.List<String> garder;
            synchronized (recentes) { garder = new java.util.ArrayList<>(recentes); }
            photos.keySet().retainAll(garder);
            photosT.keySet().retainAll(garder);
        }
    }

    // L'aperçu des applications du téléphone (Perig, 12 déc. : « ça permettrait de faire des
    // allers-retours rapides ») : la pastille lâchée dans le coin en haut à droite, dehors
    // (Pastille) comme dans Florilège (la tête de Flora, pont applis de MainActivity).
    // false si le service n'est pas activé.
    static boolean applis() {
        Liseuse l = ici;
        return l != null && l.performGlobalAction(GLOBAL_ACTION_RECENTS);
    }

    // Écrire dans le champ retenu : on le touche (focus), puis on colle ; s'il refuse de
    // coller, on remplace son texte (ce qu'il contenait, puis le nôtre).
    static boolean ecrire(Context c, String texte) {
        AccessibilityNodeInfo n = saisie;
        if (n == null || System.currentTimeMillis() - saisieT > 10 * 60000) return false;
        try {
            n.refresh();
            android.content.ClipboardManager cm = (android.content.ClipboardManager) c.getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm != null) cm.setPrimaryClip(android.content.ClipData.newPlainText("Flora", texte));
            n.performAction(AccessibilityNodeInfo.ACTION_FOCUS);
            n.performAction(AccessibilityNodeInfo.ACTION_CLICK);
            if (n.performAction(AccessibilityNodeInfo.ACTION_PASTE)) return true;
            CharSequence avant = n.getText();
            String tout = (avant == null || avant.length() == 0 || (n.getHintText() != null && n.getHintText().toString().contentEquals(avant)))
                    ? texte : avant + " " + texte;
            android.os.Bundle b = new android.os.Bundle();
            b.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, tout);
            return n.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, b);
        } catch (Exception e) {
            return false;
        }
    }

    // Au début d'un geste (emporter la pastille, le lasso, toucher deux fois) : Android garde
    // les nœuds déjà lus, avec leur place d'alors ; dans une longue page de Chrome, un message
    // lu avant un défilement pouvait rester introuvable (Perig, 12 déc. : le bouton Copier du
    // message des fleurs jamais reconnu, ceux d'avant et d'après oui). Pendant le geste, le
    // doigt tient Flora : rien ne défile, les places relues restent justes.
    static void viderCache() {
        Liseuse l = ici;
        if (l == null || android.os.Build.VERSION.SDK_INT < 34) return;
        try { l.clearCache(); } catch (Throwable e) { }
    }

    // Le texte dans la boucle (coordonnées de l'écran), en JSON pour la page
    // ({ lasso, app, titre?, url?, texte, essais? }) ; null si le service n'est pas activé.
    // vu : toute la page (« qu'est-ce que tu vois ? »), même hors de l'écran quand
    // l'application l'expose (Chrome, les pages web) ; pas de boucle.
    // Rien dans la boucle (Perig, 12 déc. : « il a réussi à l'instant et ensuite non ») :
    // Android peut garder des positions d'avant un défilement ; on vide son cache et on relit.
    // Toujours rien : essais dit ce qui a été vu (les fenêtres, les nœuds), pour réparer.
    static String lire(Context c, Path boucle, int largeur, int hauteur, boolean vu) {
        Liseuse l = ici;
        if (l == null) return null;
        try {
            Lecture r = lireUneFois(l, c, boucle, vu);
            if (!vu && r.morceaux.isEmpty() && android.os.Build.VERSION.SDK_INT >= 34) {
                try { if (l.clearCache()) { r = lireUneFois(l, c, boucle, false); r.relu = true; } } catch (Throwable e) { }
            }
            StringBuilder t = new StringBuilder();
            Morceau prec = null;
            for (Morceau m : r.morceaux) {
                if (prec != null) t.append(Math.abs(m.r.top - prec.r.top) > Math.min(m.r.height(), prec.r.height()) / 2 ? "\n" : " ");
                t.append(m.texte);
                prec = m;
            }
            JSONObject o = new JSONObject();
            o.put("lasso", true);
            if (vu) o.put("vu", true);
            if (r.app != null) o.put("app", r.app);
            if (r.titre != null) o.put("titre", r.titre);
            if (r.url != null) o.put("url", r.url);
            String s = t.toString().trim();
            o.put("texte", s.length() > 100000 ? s.substring(0, 100000) : s);
            if (s.isEmpty()) o.put("essais", r.essais(largeur, hauteur));
            if (r.paquet != null) o.put("paquet", r.paquet);
            // le passage, aux lettres près quand l'application en donne la place (un lemme dehors)
            if (!vu && !r.morceaux.isEmpty()) try { o.put("passage", passage(r.morceaux, r.region)); } catch (Throwable e) { }
            o.put("t", System.currentTimeMillis());
            return o.toString();
        } catch (Throwable e) {
            String essais = JSONObject.quote("erreur " + e.getClass().getSimpleName());
            return vu ? "{\"lasso\":true,\"vu\":true,\"texte\":\"\",\"essais\":" + essais + "}"
                      : "{\"lasso\":true,\"texte\":\"\",\"essais\":" + essais + "}";
        }
    }

    // Une lecture : ce qui a été pris, et de quoi dire ce qui a été vu quand rien ne l'est
    static final class Lecture {
        final List<Morceau> morceaux = new ArrayList<>();
        final List<Morceau> proches = new ArrayList<>();   // touchés par la boucle, sans la moitié
        final StringBuilder fenetres = new StringBuilder();
        String app, titre, url, paquet;
        Rect zone;
        Region region;
        int textes;   // des textes dont le cadre touche celui de la boucle
        boolean relu;
        String essais(int largeur, int hauteur) {
            StringBuilder e = new StringBuilder();
            e.append(fenetres.length() > 0 ? fenetres : "aucune fenêtre d'application");
            if (zone != null) e.append(" ; boucle ").append(zone.left).append(',').append(zone.top)
                    .append(" → ").append(zone.right).append(',').append(zone.bottom);
            e.append(" ; écran ").append(largeur).append('×').append(hauteur);
            if (zone != null) e.append(" ; textes touchés : ").append(textes);
            if (relu) e.append(" ; relu après avoir vidé le cache");
            return e.toString();
        }
    }

    static Lecture lireUneFois(Liseuse l, Context c, Path boucle, boolean vu) {
        Lecture r = new Lecture();
        Region zone = null;
        long aireZone = 1;
        if (!vu) {
            // le cadre de la boucle elle-même, pas la taille de l'écran notée au départ
            // (périmée si l'écran a tourné, ou fausse selon l'appareil)
            android.graphics.RectF b = new android.graphics.RectF();
            boucle.computeBounds(b, true);
            zone = new Region();
            zone.setPath(boucle, new Region((int) Math.floor(b.left) - 1, (int) Math.floor(b.top) - 1,
                    (int) Math.ceil(b.right) + 1, (int) Math.ceil(b.bottom) + 1));
            r.zone = zone.getBounds();
            r.region = zone;
            aireZone = Math.max(1L, (long) r.zone.width() * r.zone.height());
            if (zone.isEmpty()) { r.fenetres.append("boucle vide"); return r; }
        }
        for (AccessibilityWindowInfo w : l.getWindows()) {
            if (w.getType() != AccessibilityWindowInfo.TYPE_APPLICATION) continue;
            AccessibilityNodeInfo racine = w.getRoot();
            String nom = racine != null && racine.getPackageName() != null ? court(racine.getPackageName().toString()) : "?";
            if (r.fenetres.length() > 0) r.fenetres.append(", ");
            r.fenetres.append(nom);
            if (racine == null) { r.fenetres.append(" (fermée)"); continue; }
            CharSequence paquet = racine.getPackageName();
            if (paquet == null || c.getPackageName().contentEquals(paquet)) { r.fenetres.append(" (la nôtre)"); continue; }   // pas Florilège lui-même
            Rect bw = new Rect();
            w.getBoundsInScreen(bw);
            if (zone != null && !Rect.intersects(bw, r.zone)) { r.fenetres.append(" (hors de la boucle)"); continue; }
            int avant = r.morceaux.size(), proches = r.proches.size();
            int[] compte = {0};   // par fenêtre : une autre, grande, ne mange pas la part de celle qu'on entoure
            parcourir(racine, zone, aireZone, r, compte, MAX_NOEUDS_PAGE);
            // rien n'a la moitié dans la boucle, mais des textes la touchent : ceux-là
            if (zone != null && r.morceaux.size() == avant && r.proches.size() > proches)
                r.morceaux.addAll(r.proches.subList(proches, r.proches.size()));
            r.fenetres.append(" (").append(Math.min(compte[0], MAX_NOEUDS_PAGE)).append(compte[0] > MAX_NOEUDS_PAGE ? "+" : "").append(" nœuds)");
            if (r.morceaux.size() > avant && r.app == null) {
                r.app = nomApp(c, paquet.toString());
                r.paquet = paquet.toString();
                if (w.getTitle() != null) r.titre = w.getTitle().toString();
                r.url = chercherAdresse(racine);
            }
        }
        r.morceaux.sort((a, b) -> a.r.top != b.r.top ? Integer.compare(a.r.top, b.r.top) : Integer.compare(a.r.left, b.r.left));
        return r;
    }

    // le nom court d'un paquet, pour les essais (com.anthropic.claude → claude)
    static String court(String paquet) {
        int k = paquet.lastIndexOf('.');
        return k >= 0 && k < paquet.length() - 1 ? paquet.substring(k + 1) : paquet;
    }

    static final class Morceau {
        final Rect r; final String texte;
        final AccessibilityNodeInfo n; final String brut;   // le texte du nœud tel quel (null : une description)
        Morceau(Rect r, String texte) { this(r, texte, null, null); }
        Morceau(Rect r, String texte, AccessibilityNodeInfo n, String brut) { this.r = r; this.texte = texte; this.n = n; this.brut = brut; }
    }

    // Le passage entouré : les morceaux dans l'ordre, le premier et le dernier coupés aux
    // lettres dont le centre est dans la boucle, quand l'application en donne la place
    // (Chrome, les champs de texte) ; sinon les morceaux entiers. Avec ce qui le précède et
    // le suit, et sa fin dans le dernier nœud (là où la fleur du lemme se posera).
    // Et sa place à l'écran (haut, bas, en pixels de l'écran) : le fil y pose la saisie du
    // lemme, juste dessous (Perig, 14 déc. : « placé sous la zone qui va recevoir la fleur ») ;
    // aux lettres près quand on les a, sinon les textes pris, coupés à la boucle.
    static JSONObject passage(List<Morceau> ms, Region zone) throws Exception {
        StringBuilder t = new StringBuilder();
        boolean precis = false;
        String avant = "", apres = "", fin = "";
        float haut = Float.NaN, bas = Float.NaN;
        boolean hautLettre = false, basLettre = false;
        int n = ms.size();
        for (int k = 0; k < n; k++) {
            Morceau m = ms.get(k);
            String src = m.brut != null ? m.brut : m.texte;
            int a = 0, b = src.length();
            boolean ici = false;
            if (m.brut != null && m.n != null && zone != null && (k == 0 || k == n - 1)) {
                int[] x = dansLaBoucle(m.n, src.length(), zone);
                if (x != null) { precis = ici = true; if (k == 0) a = x[0]; if (k == n - 1) b = Math.min(src.length(), x[1] + 1); }
            }
            if (b <= a) { a = 0; b = src.length(); ici = false; }
            if (k == 0) {
                avant = src.substring(Math.max(0, a - 60), a);
                android.graphics.RectF l = ici ? lettre(m.n, a) : null;
                haut = l != null ? l.top : m.r.top;
                hautLettre = l != null;
            }
            if (k == n - 1) {
                apres = src.substring(b, Math.min(src.length(), b + 60));
                String dernier = src.substring(a, b).trim();
                fin = dernier.length() > 48 ? dernier.substring(dernier.length() - 48) : dernier;
                android.graphics.RectF l = ici ? lettre(m.n, b - 1) : null;
                bas = l != null ? l.bottom : m.r.bottom;
                basLettre = l != null;
            }
            if (t.length() > 0) t.append(' ');
            t.append(src, a, b);
        }
        JSONObject o = new JSONObject();
        o.put("texte", t.length() > 20000 ? t.substring(0, 20000) : t.toString());
        o.put("avant", avant); o.put("apres", apres); o.put("fin", fin); o.put("precis", precis);
        // sans les lettres, un texte plus grand que la boucle (un long paragraphe) : on s'en tient à la boucle
        if (zone != null && !zone.isEmpty()) {
            Rect z = zone.getBounds();
            if (!hautLettre && (Float.isNaN(haut) || haut < z.top)) haut = z.top;
            if (!basLettre && (Float.isNaN(bas) || bas > z.bottom)) bas = z.bottom;
        }
        if (!Float.isNaN(haut) && !Float.isNaN(bas) && bas > haut) { o.put("haut", Math.round(haut)); o.put("bas", Math.round(bas)); }
        return o;
    }
    // la place d'une lettre à l'écran, null si l'application ne la donne pas
    static android.graphics.RectF lettre(AccessibilityNodeInfo n, int i) {
        android.graphics.RectF[] r = i < 0 ? null : Lemmes.lettres(n, i, 1);
        return r != null && r.length > 0 && r[0] != null && !r[0].isEmpty() ? r[0] : null;
    }
    // le premier et le dernier indice des lettres dont le centre est dans la boucle
    static int[] dansLaBoucle(AccessibilityNodeInfo n, int longueur, Region zone) {
        int premier = -1, dernier = -1;
        for (int d = 0; d < Math.min(longueur, 8000); d += 1000) {
            android.graphics.RectF[] r = Lemmes.lettres(n, d, Math.min(1000, longueur - d));
            if (r == null) break;
            for (int k = 0; k < r.length; k++) {
                android.graphics.RectF b = r[k];
                if (b == null || b.isEmpty()) continue;
                if (zone.contains(Math.round(b.centerX()), Math.round(b.centerY()))) { if (premier < 0) premier = d + k; dernier = d + k; }
            }
        }
        return premier < 0 ? null : new int[]{premier, dernier};
    }

    // en profondeur : le texte le plus fin l'emporte (pas de doublon parent / enfant)
    // zone null : tout (la page entière), sans regarder où sont les nœuds
    static boolean parcourir(AccessibilityNodeInfo n, Region zone, long aireZone, Lecture sortie, int[] compte, int max) {
        if (n == null || ++compte[0] > max) return false;
        Rect r = new Rect();
        n.getBoundsInScreen(r);
        Rect bz = zone == null ? null : zone.getBounds();
        if (zone != null && (r.isEmpty() || !Rect.intersects(r, bz))) return false;
        boolean enfants = false;
        for (int k = 0; k < n.getChildCount(); k++)
            enfants |= parcourir(n.getChild(k), zone, aireZone, sortie, compte, max);
        if (enfants) return true;
        if (n.isPassword()) return false;
        CharSequence txt = n.getText(), cs = txt;
        if (cs == null || cs.length() == 0) cs = n.getContentDescription();
        if (cs == null) return false;
        String texte = cs.toString().trim();
        if (texte.isEmpty()) return false;
        String brut = cs == txt ? txt.toString() : null;
        if (zone == null) { sortie.morceaux.add(new Morceau(r, texte)); return true; }
        sortie.textes++;
        // dans la boucle : la moitié du morceau, ou la moitié de la boucle (un paragraphe plus grand qu'elle)
        Region dedans = new Region(r);
        if (!dedans.op(zone, Region.Op.INTERSECT)) return false;
        Rect bi = dedans.getBounds();
        long aire = (long) bi.width() * bi.height(), aireNoeud = Math.max(1L, (long) r.width() * r.height());
        if (aire * 2 < aireNoeud && aire * 2 < aireZone) { sortie.proches.add(new Morceau(r, texte, n, brut)); return false; }
        sortie.morceaux.add(new Morceau(r, texte, n, brut));
        return true;
    }

    // la barre d'adresse d'un navigateur (Chrome, Brave… : …:id/url_bar ; Firefox ;
    // Opera ; Samsung Internet ; DuckDuckGo), si elle est là
    static final String[] BARRES = {"url_bar", "mozac_browser_toolbar_url_view", "url_field", "location_bar_edit_text", "omnibarTextInput"};
    static String chercherAdresse(AccessibilityNodeInfo racine) { return chercherAdresse(racine, false); }
    // sansSaisie : pas pendant qu'on tape dans la barre (ce n'est pas encore une adresse)
    static String chercherAdresse(AccessibilityNodeInfo racine, boolean sansSaisie) {
        try {
            for (String id : BARRES) {
                List<AccessibilityNodeInfo> l = racine.findAccessibilityNodeInfosByViewId(racine.getPackageName() + ":id/" + id);
                if (l != null && !l.isEmpty() && l.get(0).getText() != null) {
                    if (sansSaisie && l.get(0).isFocused()) return null;
                    String u = l.get(0).getText().toString().trim();
                    if (u.isEmpty()) continue;
                    return u.matches("^[a-z]+://.*") ? u : "https://" + u;
                }
            }
        } catch (Exception e) { }
        return null;
    }

    static String nomApp(Context c, String paquet) {
        try {
            PackageManager pm = c.getPackageManager();
            ApplicationInfo ai = pm.getApplicationInfo(paquet, 0);
            return pm.getApplicationLabel(ai).toString();
        } catch (Exception e) { return paquet; }
    }

    // ─── La photo de l'appli devant (Perig, 20 déc. : « une capture d'écran à l'extérieur de
    // l'application Florilège est beaucoup plus fiable » que chaque lecteur à intégrer, qui
    // demande chacun sa méthode) ───
    // Une brique générale : la fenêtre d'une des applis nommées, seule (Android 14 et plus :
    // sans la pastille ni les autres couches), en pleine taille. Ce qu'on en fait (le cadrage,
    // à quoi on la rattache) appartient à qui la demande : TikTok d'abord (SerieTikTok).
    interface PhotoRecue {
        void recue(android.graphics.Bitmap b, String paquet);   // l'appelant la recycle
        void ratee(String raison);
    }
    static final String[] TIKTOK = { "com.zhiliaoapp.musically", "com.ss.android.ugc.trill" };
    static final android.os.Handler PRINCIPAL = new android.os.Handler(android.os.Looper.getMainLooper());
    static void photographierAppli(String[] paquets, PhotoRecue r) {
        Liseuse l = ici;
        if (l == null) { r.ratee("liseuse"); return; }
        A_PART.execute(() -> {
            try { l.photoAppli(paquets, r, 0); } catch (Throwable e) { r.ratee("photo impossible"); }
        });
    }
    void photoAppli(String[] paquets, PhotoRecue r, int essai) {
        AccessibilityWindowInfo w = null;
        String trouve = null;
        if (android.os.Build.VERSION.SDK_INT >= 34) {
            for (String q : paquets) { w = fenetreDe(q); if (w != null) { trouve = q; break; } }
            if (w == null) { r.ratee("appli absente"); return; }
        } else {
            AccessibilityNodeInfo racine = getRootInActiveWindow();
            CharSequence pq = racine == null ? null : racine.getPackageName();
            for (String q : paquets) if (pq != null && q.contentEquals(pq)) trouve = q;
            if (trouve == null) { r.ratee("appli absente"); return; }
        }
        final String paquet = trouve;
        TakeScreenshotCallback recevoir = new TakeScreenshotCallback() {
            @Override public void onSuccess(ScreenshotResult res) {
                android.hardware.HardwareBuffer hb = res.getHardwareBuffer();
                try {
                    android.graphics.Bitmap hw = android.graphics.Bitmap.wrapHardwareBuffer(hb, res.getColorSpace());
                    if (hw == null) { r.ratee("photo vide"); return; }
                    android.graphics.Bitmap logiciel = hw.copy(android.graphics.Bitmap.Config.ARGB_8888, false);
                    hw.recycle();
                    if (logiciel == null) { r.ratee("photo vide"); return; }
                    r.recue(logiciel, paquet);
                } catch (Throwable e) { r.ratee("photo impossible"); }
                finally { try { hb.close(); } catch (Throwable e) { /* déjà fermé */ } }
            }
            @Override public void onFailure(int code) {
                // trop tôt après la dernière (Android en espace les photos) : un peu plus tard
                if (code == ERROR_TAKE_SCREENSHOT_INTERVAL_TIME_SHORT && essai < 3) {
                    PRINCIPAL.postDelayed(() -> A_PART.execute(() -> {
                        try { photoAppli(paquets, r, essai + 1); } catch (Throwable e) { r.ratee("photo impossible"); }
                    }), 1100);
                } else r.ratee(code == ERROR_TAKE_SCREENSHOT_SECURE_WINDOW ? "écran protégé" : "photo refusée (" + code + ")");
            }
        };
        if (w != null) takeScreenshotOfWindow(w.getId(), A_PART, recevoir);
        else takeScreenshot(android.view.Display.DEFAULT_DISPLAY, A_PART, recevoir);
    }
    // Le mot (un nom d'auteur) se lit-il dans la fenêtre de l'une de ces applis ? null : on ne sait pas
    static Boolean voitTexte(String[] paquets, String mot) {
        Liseuse l = ici;
        if (l == null || mot == null || mot.isEmpty()) return null;
        String m = mot.toLowerCase(java.util.Locale.ROOT).replaceFirst("^@", "");
        try {
            for (AccessibilityWindowInfo w : l.getWindows()) {
                AccessibilityNodeInfo racine = w.getRoot();
                if (racine == null || racine.getPackageName() == null) continue;
                boolean bonne = false;
                for (String q : paquets) if (q.contentEquals(racine.getPackageName())) bonne = true;
                if (!bonne) continue;
                java.util.ArrayDeque<AccessibilityNodeInfo> file = new java.util.ArrayDeque<>();
                file.add(racine);
                int n = 0;
                while (!file.isEmpty() && n++ < 4000) {
                    AccessibilityNodeInfo x = file.poll();
                    if (x == null) continue;
                    CharSequence t = x.getText(), d = x.getContentDescription();
                    if (t != null && t.toString().toLowerCase(java.util.Locale.ROOT).contains(m)) return true;
                    if (d != null && d.toString().toLowerCase(java.util.Locale.ROOT).contains(m)) return true;
                    for (int k = 0; k < x.getChildCount(); k++) file.add(x.getChild(k));
                }
                return false;
            }
        } catch (Throwable e) { return null; }
        return null;
    }

    // Toucher, dans la fenêtre d'une de ces applis, le premier élément visible dont le texte ou la
    // description répond au motif (le plus à droite d'abord : la colonne de TikTok). Rend ce qui a
    // été touché, ou null.
    static String toucherMotif(String[] paquets, java.util.regex.Pattern motif) {
        Liseuse l = ici;
        if (l == null) return null;
        try {
            for (AccessibilityWindowInfo w : l.getWindows()) {
                AccessibilityNodeInfo racine = w.getRoot();
                if (racine == null || racine.getPackageName() == null) continue;
                boolean bonne = false;
                for (String q : paquets) if (q.contentEquals(racine.getPackageName())) bonne = true;
                if (!bonne) continue;
                AccessibilityNodeInfo mieux = null;
                String nom = null;
                int droite = Integer.MIN_VALUE;
                java.util.ArrayDeque<AccessibilityNodeInfo> file = new java.util.ArrayDeque<>();
                file.add(racine);
                int n = 0;
                while (!file.isEmpty() && n++ < 4000) {
                    AccessibilityNodeInfo x = file.poll();
                    if (x == null) continue;
                    for (int k = 0; k < x.getChildCount(); k++) file.add(x.getChild(k));
                    if (!x.isVisibleToUser()) continue;
                    CharSequence t = x.getText(), d = x.getContentDescription();
                    String lu = d != null && motif.matcher(d).find() ? d.toString() : t != null && motif.matcher(t).find() ? t.toString() : null;
                    if (lu == null) continue;
                    Rect r = new Rect();
                    x.getBoundsInScreen(r);
                    if (r.isEmpty()) continue;
                    if (r.right > droite) { droite = r.right; mieux = x; nom = lu; }
                }
                AccessibilityNodeInfo b = mieux;
                while (b != null && !b.isClickable()) b = b.getParent();
                if (b != null && b.performAction(AccessibilityNodeInfo.ACTION_CLICK)) return nom;
            }
        } catch (Throwable e) { return null; }
        return null;
    }
    // Les boutons visibles d'une appli, avec leur place (Rangees).
    static java.util.List<Rangees.Bouton> boutonsPlaces(String[] paquets) {
        java.util.List<Rangees.Bouton> res = new java.util.ArrayList<>();
        Liseuse l = ici;
        if (l == null) return res;
        try {
            for (AccessibilityWindowInfo w : l.getWindows()) {
                AccessibilityNodeInfo racine = w.getRoot();
                if (racine == null || racine.getPackageName() == null || !dans(paquets, racine.getPackageName())) continue;
                Rect f = new Rect();
                w.getBoundsInScreen(f);
                java.util.ArrayDeque<AccessibilityNodeInfo> file = new java.util.ArrayDeque<>();
                file.add(racine);
                int n = 0;
                while (!file.isEmpty() && n++ < 4000) {
                    AccessibilityNodeInfo x = file.poll();
                    if (x == null) continue;
                    for (int k = 0; k < x.getChildCount(); k++) file.add(x.getChild(k));
                    if (!x.isVisibleToUser()) continue;
                    CharSequence t = x.getText(), d = x.getContentDescription(), v = t != null && t.length() > 0 ? t : d;
                    if (v == null || v.length() == 0 || v.length() > 40) continue;
                    Rect r = new Rect();
                    x.getBoundsInScreen(r);
                    if (r.isEmpty() || r.width() * 3 > f.width()) continue;   // un bouton de rangée est étroit
                    res.add(new Rangees.Bouton(v.toString().trim().replaceAll("\\s+", " "), r.centerX(), r.centerY()));
                }
            }
        } catch (Throwable e) { /* ceux qu'on a */ }
        return res;
    }
    // Un élément qui est dans la rangée sans être encore visible : le faire venir à l'écran.
    static boolean montrerMotif(String[] paquets, java.util.regex.Pattern motif) {
        Liseuse l = ici;
        if (l == null) return false;
        try {
            for (AccessibilityWindowInfo w : l.getWindows()) {
                AccessibilityNodeInfo racine = w.getRoot();
                if (racine == null || racine.getPackageName() == null || !dans(paquets, racine.getPackageName())) continue;
                java.util.ArrayDeque<AccessibilityNodeInfo> file = new java.util.ArrayDeque<>();
                file.add(racine);
                int n = 0;
                while (!file.isEmpty() && n++ < 4000) {
                    AccessibilityNodeInfo x = file.poll();
                    if (x == null) continue;
                    for (int k = 0; k < x.getChildCount(); k++) file.add(x.getChild(k));
                    CharSequence t = x.getText(), d = x.getContentDescription();
                    if ((t != null && motif.matcher(t).find()) || (d != null && motif.matcher(d).find()))
                        return x.performAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_SHOW_ON_SCREEN.getId());
                }
            }
        } catch (Throwable e) { return false; }
        return false;
    }
    // Garder une vidéo dans TikTok (20 déc., 2a et 2b) : un motif se voit-il dans la fenêtre de ces
    // applis (le bouton Partager, donc l'affichage n'est pas effacé) ? Et la place de cette fenêtre.
    static boolean voitMotif(String[] paquets, java.util.regex.Pattern motif) {
        return rectMotif(paquets, motif) != null;
    }
    static Rect rectMotif(String[] paquets, java.util.regex.Pattern motif) {
        Liseuse l = ici;
        if (l == null) return null;
        Rect mieux = null;
        try {
            for (AccessibilityWindowInfo w : l.getWindows()) {
                AccessibilityNodeInfo racine = w.getRoot();
                if (racine == null || racine.getPackageName() == null || !dans(paquets, racine.getPackageName())) continue;
                java.util.ArrayDeque<AccessibilityNodeInfo> file = new java.util.ArrayDeque<>();
                file.add(racine);
                int n = 0;
                while (!file.isEmpty() && n++ < 4000) {
                    AccessibilityNodeInfo x = file.poll();
                    if (x == null) continue;
                    for (int k = 0; k < x.getChildCount(); k++) file.add(x.getChild(k));
                    if (!x.isVisibleToUser()) continue;
                    CharSequence t = x.getText(), d = x.getContentDescription();
                    if (!(d != null && motif.matcher(d).find()) && !(t != null && motif.matcher(t).find())) continue;
                    Rect r = new Rect();
                    x.getBoundsInScreen(r);
                    if (!r.isEmpty() && (mieux == null || r.right > mieux.right)) mieux = r;   // le plus à droite, comme toucherMotif
                }
            }
        } catch (Throwable e) { /* ce qu'on a */ }
        return mieux;
    }
    static Rect fenetreAppli(String[] paquets) {
        Liseuse l = ici;
        if (l == null) return null;
        try {
            for (AccessibilityWindowInfo w : l.getWindows()) {
                if (w.getType() != AccessibilityWindowInfo.TYPE_APPLICATION) continue;
                AccessibilityNodeInfo racine = w.getRoot();
                if (racine == null || racine.getPackageName() == null || !dans(paquets, racine.getPackageName())) continue;
                Rect r = new Rect();
                w.getBoundsInScreen(r);
                return r;
            }
        } catch (Throwable e) { /* rien */ }
        return null;
    }
    // les fenêtres que la Liseuse voit (type et paquet), pour dire pourquoi elle ne trouve rien
    static String fenetresVues() {
        Liseuse l = ici;
        if (l == null) return "pas de Liseuse";
        StringBuilder sb = new StringBuilder();
        try {
            for (AccessibilityWindowInfo w : l.getWindows()) {
                AccessibilityNodeInfo r = w.getRoot();
                if (sb.length() > 0) sb.append(", ");
                sb.append(w.getType()).append(':').append(r == null ? "sans contenu" : String.valueOf(r.getPackageName()));
            }
        } catch (Throwable e) { sb.append(e.getClass().getSimpleName()); }
        return sb.length() == 0 ? "aucune" : sb.toString();
    }
    static boolean dans(String[] paquets, CharSequence p) {
        for (String q : paquets) if (q.contentEquals(p)) return true;
        return false;
    }
    // Un toucher (duree courte) ou un appui long à cet endroit de l'écran, fait par la Liseuse
    // (canPerformGestures) ; attend qu'il soit fini. Faux si Android le refuse.
    static boolean geste(int x, int y, long duree) { return geste(x, y, x, y, duree); }
    // le même, en glissant d'un point à l'autre
    static boolean geste(int x, int y, int x2, int y2, long duree) {
        Liseuse l = ici;
        if (l == null || android.os.Build.VERSION.SDK_INT < 24) return false;
        try {
            android.graphics.Path chemin = new android.graphics.Path();
            chemin.moveTo(x, y);
            if (x2 != x || y2 != y) chemin.lineTo(x2, y2);
            android.accessibilityservice.GestureDescription g = new android.accessibilityservice.GestureDescription.Builder()
                    .addStroke(new android.accessibilityservice.GestureDescription.StrokeDescription(chemin, 0, Math.max(1, duree))).build();
            final boolean[] ok = { false };
            final java.util.concurrent.CountDownLatch fini = new java.util.concurrent.CountDownLatch(1);
            boolean parti = l.dispatchGesture(g, new AccessibilityService.GestureResultCallback() {
                @Override public void onCompleted(android.accessibilityservice.GestureDescription d) { ok[0] = true; fini.countDown(); }
                @Override public void onCancelled(android.accessibilityservice.GestureDescription d) { fini.countDown(); }
            }, PRINCIPAL);
            if (!parti) return false;
            fini.await(duree + 2000, java.util.concurrent.TimeUnit.MILLISECONDS);
            return ok[0];
        } catch (Throwable e) { return false; }
    }

    // La cible TikTok sous la pastille qu'on glisse (cibleA) : le bouton Partager (« garder ») ;
    // affichage effacé (aucun Partager visible), la vidéo elle-même (« garder-video »).
    static Cible cibleTikTok(AccessibilityNodeInfo racine, Rect fenetre, int x, int y, int marge) {
        Rect p = rectMotif(TIKTOK, GardeTikTok.PARTAGER);
        if (p != null) {
            Rect autour = new Rect(p);
            autour.inset(-marge, -marge);
            return autour.contains(x, y) ? new Cible("garder", p) : null;
        }
        Rect v = new Rect(fenetre);
        v.inset(0, fenetre.height() / 8);
        return v.contains(x, y) ? new Cible("garder-video", v) : null;
    }

    // Tout le texte visible d'une appli devant (Lier dès la capture, 20 déc.) : la description,
    // les mots-clics, le son d'une vidéo TikTok, avec les onglets et les compteurs, que la page
    // trie (capture-liens.js, nettoyerEcran). Une ligne par texte, sans doublon, au plus max caractères.
    static String textesAppli(String[] paquets, int max) {
        Liseuse l = ici;
        if (l == null) return "";
        java.util.LinkedHashSet<String> deja = new java.util.LinkedHashSet<>();
        int total = 0;
        try {
            for (AccessibilityWindowInfo w : l.getWindows()) {
                AccessibilityNodeInfo racine = w.getRoot();
                if (racine == null || racine.getPackageName() == null) continue;
                boolean bonne = false;
                for (String q : paquets) if (q.contentEquals(racine.getPackageName())) bonne = true;
                if (!bonne) continue;
                java.util.ArrayDeque<AccessibilityNodeInfo> file = new java.util.ArrayDeque<>();
                file.add(racine);
                int n = 0;
                while (!file.isEmpty() && n++ < 4000 && total < max) {
                    AccessibilityNodeInfo x = file.poll();
                    if (x == null) continue;
                    for (int k = 0; k < x.getChildCount(); k++) file.add(x.getChild(k));
                    if (!x.isVisibleToUser()) continue;
                    CharSequence t = x.getText();
                    if (t == null || t.length() < 2) t = x.getContentDescription();
                    if (t == null || t.length() < 2) continue;
                    String v = t.toString().replace('\n', ' ').trim();
                    if (v.length() < 2 || !deja.add(v)) continue;
                    total += v.length() + 1;
                }
            }
        } catch (Throwable e) { /* ce qu'on a */ }
        String res = String.join("\n", deja);
        return res.length() > max ? res.substring(0, max) : res;
    }

    // Les textes et descriptions visibles de ces applis (pour dire ce qu'on a vu quand on ne trouve pas)
    static String vus(String[] paquets, int max) {
        Liseuse l = ici;
        if (l == null) return "";
        StringBuilder sb = new StringBuilder();
        java.util.LinkedHashSet<String> deja = new java.util.LinkedHashSet<>();
        try {
            for (AccessibilityWindowInfo w : l.getWindows()) {
                AccessibilityNodeInfo racine = w.getRoot();
                if (racine == null || racine.getPackageName() == null) continue;
                boolean bonne = false;
                for (String q : paquets) if (q.contentEquals(racine.getPackageName())) bonne = true;
                if (!bonne) continue;
                java.util.ArrayDeque<AccessibilityNodeInfo> file = new java.util.ArrayDeque<>();
                file.add(racine);
                int n = 0;
                while (!file.isEmpty() && n++ < 4000 && deja.size() < max) {
                    AccessibilityNodeInfo x = file.poll();
                    if (x == null) continue;
                    for (int k = 0; k < x.getChildCount(); k++) file.add(x.getChild(k));
                    if (!x.isVisibleToUser() || !x.isClickable()) continue;
                    CharSequence d = x.getContentDescription(), t = x.getText();
                    CharSequence v = d != null && d.length() > 0 ? d : t;
                    if (v != null && v.length() > 0 && v.length() < 40) deja.add(v.toString());
                }
            }
        } catch (Throwable e) { /* ce qu'on a */ }
        for (String v : deja) { if (sb.length() > 0) sb.append(" · "); sb.append(v); }
        return sb.toString();
    }
}
