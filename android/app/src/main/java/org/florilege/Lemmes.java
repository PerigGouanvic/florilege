package org.florilege;

import android.accessibilityservice.AccessibilityServiceInfo;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Parcelable;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

// Les lemmes dehors (docs/app/lemmes-dehors.js ; Perig, 14 déc. 2026 : « on ne touche pas
// le code de la page, on est dessus, et c'est un véritable florilink »).
//
// La page (le fil de Flora, la carte) donne la liste des lemmes posés hors de Florilège :
// pour chacun, la fin du passage entouré (où va la fleur), ce qui la suit, l'application
// et le site. Quand l'application devant en a, la Liseuse cherche ces fins dans le texte
// visible (rien n'est gardé ni envoyé) et pose au bout de chacune une petite fleur rose au
// cœur d'or, aussi petite qu'un chiffre en exposant (le lien sort : exposant, fin du
// passage). Elle la suit au défilement. Touchée, un voile rose et or passe sur le passage
// (furtif), et le fil de Flora montre le lemme.
//
// Ailleurs (aucun lemme pour l'application devant), rien n'est lu.
final class Lemmes {
    private Lemmes() { }

    static final class Lemme {
        String id, fin, apres, paquet, hote;
        int longueur;
        int indice = -1;   // l'indice après la dernière lettre, dans le texte du nœud (le surligneur)
        Pattern motif;   // la fin, les blancs souples
    }

    static final List<Lemme> tous = new ArrayList<>();
    static boolean charges;
    static Handler fil;   // le fil principal (créé au premier usage)
    static Handler ici() { if (fil == null) fil = new Handler(Looper.getMainLooper()); return fil; }

    // ─── La liste, depuis la page (ponts de MainActivity et BulleActivity) ──
    static void garder(Context c, String json) {
        c.getSharedPreferences("florilege", Context.MODE_PRIVATE).edit().putString("lemmes-dehors", json).apply();
        Context app = c.getApplicationContext();
        ici().post(() -> { charger(app, json); Liseuse l = Liseuse.ici; if (l != null) { reglerEcoute(l); programmerRecherche(l, 0); } });
    }

    static void charger(Context c, String json) {
        tous.clear();
        charges = true;
        try {
            JSONArray a = new JSONArray(json == null ? "[]" : json);
            for (int k = 0; k < a.length(); k++) {
                JSONObject o = a.getJSONObject(k);
                Lemme l = new Lemme();
                l.id = o.optString("id");
                l.fin = o.optString("fin").trim();
                l.apres = blancs(o.optString("apres"));
                l.paquet = o.optString("paquet");
                l.hote = o.optString("hote");
                l.longueur = o.optInt("longueur", l.fin.length());
                l.indice = o.optInt("indice", -1);
                if (l.id.isEmpty() || l.fin.length() < 3 || l.paquet.isEmpty()) continue;
                l.motif = motif(l.fin);
                tous.add(l);
            }
        } catch (Exception e) { /* une liste illisible : aucune */ }
    }

    static void chargerSiBesoin(Context c) {
        if (!charges) charger(c, c.getSharedPreferences("florilege", Context.MODE_PRIVATE).getString("lemmes-dehors", "[]"));
    }

    static String blancs(String s) { return s == null ? "" : s.replaceAll("\\s+", " ").trim(); }

    static Pattern motif(String fin) {
        String[] mots = fin.trim().split("\\s+");
        StringBuilder m = new StringBuilder();
        for (String x : mots) { if (m.length() > 0) m.append("\\s+"); m.append(Pattern.quote(x)); }
        return Pattern.compile(m.toString());
    }

    // ─── Écouter vite seulement là où il y a des fleurs ────────────────────
    static boolean vite;
    static void reglerEcoute(Liseuse l) {
        try {
            AccessibilityServiceInfo i = l.getServiceInfo();
            if (i == null) return;
            int types = tous.isEmpty() ? i.eventTypes & ~AccessibilityEvent.TYPE_VIEW_SCROLLED : i.eventTypes | AccessibilityEvent.TYPE_VIEW_SCROLLED;
            long attente = vite && !poses.isEmpty() ? 40 : 500;
            if (i.eventTypes == types && i.notificationTimeout == attente) return;
            i.eventTypes = types;
            i.notificationTimeout = attente;
            l.setServiceInfo(i);
        } catch (Exception e) { /* rien */ }
    }

    // ─── Les événements (Liseuse.onAccessibilityEvent) ─────────────────────
    static void evenement(Liseuse l, AccessibilityEvent e) {
        chargerSiBesoin(l);
        if (tous.isEmpty()) { if (!poses.isEmpty()) retirerTout(); return; }
        // nos propres fleurs, le fil : seulement Florilège qui passe devant (elles s'effacent)
        if (l.getPackageName().contentEquals(e.getPackageName())) {
            if (e.getEventType() == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) programmerRecherche(l, 0);
            return;
        }
        if (!poses.isEmpty()) suivre(l);
        programmerRecherche(l, 350);
    }

    // la recherche : 350 ms après le dernier événement (pendant qu'on fait défiler, on ne
    // parcourt pas la page : les fleurs déjà là suivent, les nouvelles s'allument à l'arrêt)
    static final Runnable chercher = () -> { Liseuse l = Liseuse.ici; if (l != null) chercher(l); };
    static void programmerRecherche(Liseuse l, long ms) {
        ici().removeCallbacks(chercher);
        ici().postDelayed(chercher, ms);
    }

    // le site du dernier onglet vu, par navigateur (la barre d'adresse se cache au défilement)
    static final HashMap<String, String> hotes = new HashMap<>();

    static String hote(String url) {
        if (url == null) return null;
        try {
            String h = android.net.Uri.parse(url).getHost();
            return h == null ? null : h.replaceFirst("^www\\.", "");
        } catch (Exception e) { return null; }
    }

    // ─── Chercher les fins de passage dans ce qui est à l'écran ────────────
    static final class Pose {
        Lemme l;
        AccessibilityNodeInfo n;
        int fin;   // l'indice qui suit la dernière lettre du passage, dans le texte du nœud
        int score;
        Fleur vue;
        WindowManager.LayoutParams lp;
        RectF lettre;
    }
    static final List<Pose> poses = new ArrayList<>();

    static void chercher(Liseuse l) {
        try {
            AccessibilityNodeInfo racine = l.getRootInActiveWindow();
            if (racine == null || racine.getPackageName() == null) { retirerTout(); return; }
            String p = racine.getPackageName().toString();
            if (p.equals(l.getPackageName())) { retirerTout(); return; }   // Florilège, ou le fil de Flora
            String h = null;
            if (Sessions.NAVIGATEURS.contains(p)) {
                h = hote(Liseuse.chercherAdresse(racine, true));
                if (h != null) hotes.put(p, h); else h = hotes.get(p);
            }
            List<Lemme> cand = new ArrayList<>();
            for (Lemme x : tous)
                if (x.paquet.equals(p) && (x.hote.isEmpty() || h == null || x.hote.equals(h))) cand.add(x);
            if (cand.isEmpty()) { retirerTout(); vite = false; reglerEcoute(l); return; }
            Rect ecran = new Rect(0, 0, l.getResources().getDisplayMetrics().widthPixels, l.getResources().getDisplayMetrics().heightPixels);
            List<Pose> trouvees = new ArrayList<>();
            int[] compte = {0};
            parcourir(racine, ecran, cand, trouvees, compte);
            // une fleur déjà là garde sa vue ; les autres partent
            List<Pose> gardees = new ArrayList<>();
            for (Pose t : trouvees) {
                Pose avant = null;
                for (Pose q : poses) if (q.l == t.l && q.vue != null) { avant = q; break; }
                if (avant != null) { t.vue = avant.vue; t.lp = avant.lp; poses.remove(avant); }
                gardees.add(t);
            }
            retirerTout();
            poses.addAll(gardees);
            vite = !poses.isEmpty();
            reglerEcoute(l);
            placer(l);
        } catch (Exception e) { /* rien */ }
    }

    static final int MAX = 8000;
    static void parcourir(AccessibilityNodeInfo n, Rect ecran, List<Lemme> cand, List<Pose> sortie, int[] compte) {
        if (n == null || ++compte[0] > MAX) return;
        Rect r = new Rect();
        n.getBoundsInScreen(r);
        if (r.isEmpty() || !Rect.intersects(r, ecran)) return;
        for (int k = 0; k < n.getChildCount(); k++) parcourir(n.getChild(k), ecran, cand, sortie, compte);
        CharSequence cs = n.getText();
        if (cs == null || cs.length() < 3 || n.isPassword()) return;
        String t = cs.toString();
        // la même fin dans plusieurs textes : celui où elle est le mieux entourée
        for (Lemme x : cand) {
            int fin = trouver(t, x), score = dernierScore;
            if (fin < 0) continue;
            Pose deja = null;
            for (Pose q : sortie) if (q.l == x) { deja = q; break; }
            if (deja != null && deja.score >= score) continue;
            Pose q = deja != null ? deja : new Pose();
            q.l = x; q.n = n; q.fin = fin; q.score = score;
            if (deja == null) sortie.add(q);
        }
    }

    // la fin du passage dans ce texte (l'indice après sa dernière lettre), -1 sinon ;
    // plusieurs fois : celle que suit le mieux ce qui la suivait, et d'abord celle qui
    // tombe à l'indice gardé par le surligneur (la même phrase revient plus haut dans la page)
    static int dernierScore;
    static int trouver(String t, Lemme x) {
        Matcher m = x.motif.matcher(t);
        int meilleur = -1, score = -1;
        while (m.find()) {
            String suite = blancs(t.substring(m.end(), Math.min(t.length(), m.end() + 60)));
            int s = 0;
            while (s < suite.length() && s < x.apres.length() && suite.charAt(s) == x.apres.charAt(s)) s++;
            if (x.indice >= 0 && m.end() == x.indice) s += 1000;
            if (s > score) { score = s; meilleur = m.end(); }
        }
        dernierScore = score;
        return meilleur;
    }

    // ─── La place de chaque lettre (quand l'application la donne) ──────────
    static RectF[] lettres(AccessibilityNodeInfo n, int debut, int longueur) {
        if (longueur <= 0) return null;
        try {
            List<String> extras = n.getAvailableExtraData();
            String cle = AccessibilityNodeInfo.EXTRA_DATA_TEXT_CHARACTER_LOCATION_KEY;
            if (extras == null || !extras.contains(cle)) return null;
            Bundle a = new Bundle();
            a.putInt(AccessibilityNodeInfo.EXTRA_DATA_TEXT_CHARACTER_LOCATION_ARG_START_INDEX, debut);
            a.putInt(AccessibilityNodeInfo.EXTRA_DATA_TEXT_CHARACTER_LOCATION_ARG_LENGTH, longueur);
            if (!n.refreshWithExtraData(cle, a)) return null;
            Parcelable[] p = n.getExtras().getParcelableArray(cle);
            if (p == null) return null;
            RectF[] r = new RectF[p.length];
            for (int k = 0; k < p.length; k++) r[k] = p[k] instanceof RectF ? (RectF) p[k] : null;
            return r;
        } catch (Exception e) { return null; }
    }

    // la dernière lettre du passage, sinon le bas du texte du nœud
    static RectF derniereLettre(Pose q) {
        RectF[] r = lettres(q.n, q.fin - 1, 1);
        if (r != null && r.length > 0 && r[0] != null && !r[0].isEmpty()) return r[0];
        Rect b = new Rect();
        q.n.getBoundsInScreen(b);
        if (b.isEmpty()) return null;
        float h = Math.min(b.height(), 48);
        return new RectF(b.right - h * 0.6f, b.bottom - h, b.right - h * 0.6f, b.bottom);
    }

    // ─── Poser les fleurs, les suivre ──────────────────────────────────────
    static WindowManager wm(Context c) { return (WindowManager) c.getSystemService(Context.WINDOW_SERVICE); }

    static void placer(Liseuse l) {
        float dp = l.getResources().getDisplayMetrics().density;
        int cote = Math.round(26 * dp);   // de quoi la toucher ; la fleur, elle, est petite
        int largeur = l.getResources().getDisplayMetrics().widthPixels, hauteur = l.getResources().getDisplayMetrics().heightPixels;
        for (Pose q : new ArrayList<>(poses)) {
            RectF b = derniereLettre(q);
            boolean visible = b != null && q.n.isVisibleToUser() && b.bottom > 0 && b.top < hauteur && b.right > -cote && b.left < largeur;
            if (!visible) { retirer(l, q); continue; }   // une fenêtre vide prendrait encore le toucher
            q.lettre = b;
            // un chiffre en exposant : un peu plus de la moitié de la hauteur de la ligne, en haut, juste après
            float d = Math.max(7 * dp, Math.min(16 * dp, b.height() * 0.55f));
            float cx = b.right + d * 0.62f, cy = b.top + d * 0.42f;
            if (q.vue == null) {
                q.vue = new Fleur(l, q.l.id);
                q.lp = new WindowManager.LayoutParams(cote, cote, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS
                                | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL, PixelFormat.TRANSLUCENT);
                q.lp.gravity = Gravity.TOP | Gravity.LEFT;
                if (android.os.Build.VERSION.SDK_INT >= 30) q.lp.setFitInsetsTypes(0);
                q.lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
            }
            q.vue.diametre = d;
            q.lp.x = Math.round(cx - cote / 2f);
            q.lp.y = Math.round(cy - cote / 2f);
            try {
                if (q.vue.isAttachedToWindow() || q.vue.ajoutee) wm(l).updateViewLayout(q.vue, q.lp);
                else { wm(l).addView(q.vue, q.lp); q.vue.ajoutee = true; }
            } catch (Exception e) { /* pas encore attachée */ }
            q.vue.invalidate();
        }
    }

    // pendant le défilement : relire la place de chaque fleur, à peu près trente fois par
    // seconde, jusqu'à 0,6 s après le dernier événement
    static long dernierEvenement;
    static boolean suit;
    static final Runnable pas = new Runnable() {
        @Override public void run() {
            Liseuse l = Liseuse.ici;
            if (l == null || poses.isEmpty()) { suit = false; return; }
            for (Pose q : new ArrayList<>(poses)) {
                try { if (!q.n.refresh()) { retirer(l, q); poses.remove(q); } } catch (Exception e) { retirer(l, q); poses.remove(q); }
            }
            placer(l);
            if (System.currentTimeMillis() - dernierEvenement < 600) ici().postDelayed(this, 33);
            else suit = false;
        }
    };
    static void suivre(Liseuse l) {
        dernierEvenement = System.currentTimeMillis();
        if (suit) return;
        suit = true;
        ici().post(pas);
    }

    static void retirer(Context c, Pose q) {
        if (q.vue != null) try { wm(c).removeView(q.vue); } catch (Exception e) { }
        q.vue = null;
    }
    static void retirerTout() {
        Liseuse l = Liseuse.ici;
        for (Pose q : poses) if (l != null) retirer(l, q);
        poses.clear();
    }

    // ─── Toucher une fleur : le voile, puis le lemme dans le fil ───────────
    static void toucher(Liseuse l, String id) {
        Pose q = null;
        for (Pose x : poses) if (x.l.id.equals(id)) { q = x; break; }
        if (q != null) voiler(l, q);
        SharedPreferences p = l.getSharedPreferences("florilege", Context.MODE_PRIVATE);
        try { p.edit().putString("ecran", new JSONObject().put("lemmeVu", id).toString()).apply(); } catch (Exception e) { return; }
        ici().postDelayed(() -> {
            Pastille pa = Pastille.ici;
            if (pa != null && Pastille.active) pa.ouvrirFil();
            else try { l.startActivity(new Intent(l, FilActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception e) { }
        }, 650);
    }

    // le passage, de sa fin vers son début dans ce nœud : un voile rose et or qui passe
    static void voiler(Liseuse l, Pose q) {
        int debut = Math.max(0, q.fin - Math.min(q.l.longueur, 1500));
        RectF[] r = lettres(q.n, debut, q.fin - debut);
        List<RectF> lignes = new ArrayList<>();
        if (r != null) {
            for (RectF b : r) {
                if (b == null || b.isEmpty()) continue;
                RectF der = lignes.isEmpty() ? null : lignes.get(lignes.size() - 1);
                if (der != null && Math.abs(b.centerY() - der.centerY()) < der.height() / 2) der.union(b);
                else lignes.add(new RectF(b));
            }
        }
        if (lignes.isEmpty() && q.lettre != null) lignes.add(new RectF(q.lettre));
        if (lignes.isEmpty()) return;
        Voile v = new Voile(l, lignes);
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.LEFT;
        if (android.os.Build.VERSION.SDK_INT >= 30) lp.setFitInsetsTypes(0);
        lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
        try { wm(l).addView(v, lp); } catch (Exception e) { return; }
        v.setAlpha(0f);
        v.animate().alpha(1f).setDuration(140).withEndAction(() ->
                v.animate().alpha(0f).setStartDelay(450).setDuration(900).withEndAction(() -> {
                    try { wm(l).removeView(v); } catch (Exception e) { }
                }).start()).start();
    }

    // ─── Les dessins ───────────────────────────────────────────────────────
    static final int ROSE = Color.rgb(200, 24, 110), OR = Color.rgb(255, 214, 120);

    // la fleur du dehors (A) : cinq pétales roses, un cœur d'or ; un fin liseré clair
    // pour qu'elle se lise sur une page sombre comme sur une page blanche
    static final class Fleur extends View {
        final String id;
        float diametre;
        boolean ajoutee;
        final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        Fleur(Liseuse l, String id) {
            super(l);
            this.id = id;
            setOnClickListener(v -> toucher(l, id));
            setContentDescription("Lemme");
        }
        @Override protected void onDraw(Canvas c) {
            float t = diametre, x = getWidth() / 2f, y = getHeight() / 2f;
            float r = t * 0.19f, d = t * 0.26f;
            p.setStyle(Paint.Style.FILL);
            p.setColor(Color.argb(150, 255, 255, 255));
            c.drawCircle(x, y, t * 0.5f, p);   // le liseré
            p.setColor(ROSE);
            for (int k = 0; k < 5; k++) {
                double a = -Math.PI / 2 + k * 2 * Math.PI / 5;
                c.drawCircle(x + (float) (d * Math.cos(a)), y + (float) (d * Math.sin(a)), r, p);
            }
            p.setColor(OR);
            c.drawCircle(x, y, t * 0.13f, p);
        }
    }

    // le voile furtif : des bandes roses et dorées sur les lignes du passage
    static final class Voile extends View {
        final List<RectF> lignes;
        final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        final int[] decal = new int[2];
        Voile(Context c, List<RectF> lignes) { super(c); this.lignes = lignes; }
        @Override protected void onDraw(Canvas c) {
            getLocationOnScreen(decal);
            for (RectF b : lignes) {
                RectF r = new RectF(b.left - 3 - decal[0], b.top - 1 - decal[1], b.right + 3 - decal[0], b.bottom + 1 - decal[1]);
                p.setShader(new LinearGradient(r.left, 0, r.right, 0, Color.argb(70, 200, 24, 110), Color.argb(80, 255, 214, 120), Shader.TileMode.CLAMP));
                c.drawRoundRect(r, 4, 4, p);
            }
        }
    }
}
