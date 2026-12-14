package org.florilege;

import android.content.Context;
import android.graphics.Rect;
import android.graphics.RectF;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

// Le surligneur (Perig, 14 déc. 2026 : « je pense que ça prendrait un surligneur plutôt
// qu'un lasso ; il se déclencherait si c'est du texte qu'il y a en dessous »).
//
// Au début du lasso (appui long sur la pastille), la Liseuse relève, à part, les textes
// de l'écran dans l'ordre de la page (relever). On emmène Flora au début du passage et on
// s'y arrête un instant : s'il y a du texte sous le doigt, le feutre se pose là ; on glisse
// jusqu'à la fin, on lâche. Le passage va du mot où le feutre s'est posé au mot où le doigt
// s'est levé, avec tout ce qu'il y a entre, comme une sélection de texte. Sa fin est
// gardée par son indice dans le texte du nœud (là où la fleur du lemme se posera).
// Quand l'application ne donne pas la place des lettres, les textes entiers sous le doigt.
final class Surligneur {
    private Surligneur() { }

    // ce que la fenêtre d'un texte dit d'elle (l'application, la page)
    static final class Source { String app, titre, url, paquet; }

    static final class Texte {
        final Rect r; final String texte;    // tel qu'on le montre
        final String src;                     // le texte du nœud (les indices des lettres s'y rapportent)
        final AccessibilityNodeInfo n; final boolean lettresPossibles;
        final Source source;
        RectF[] lettres; boolean lettresLues;
        Texte(Rect r, String texte, String src, AccessibilityNodeInfo n, boolean lettresPossibles, Source source) {
            this.r = r; this.texte = texte; this.src = src; this.n = n; this.lettresPossibles = lettresPossibles; this.source = source;
        }
        // la place des lettres (les 8 000 premières), une fois ; null si l'application ne la donne pas
        RectF[] lettres() {
            if (lettresLues) return lettres;
            lettresLues = true;
            if (!lettresPossibles || n == null) return null;
            int lg = Math.min(src.length(), 8000);
            RectF[] tout = new RectF[lg];
            boolean une = false;
            for (int d = 0; d < lg; d += 1000) {
                RectF[] r = Lemmes.lettres(n, d, Math.min(1000, lg - d));
                if (r == null) break;
                for (int k = 0; k < r.length && d + k < lg; k++) { tout[d + k] = r[k]; if (r[k] != null && !r[k].isEmpty()) une = true; }
            }
            lettres = une ? sansGeants(tout) : null;
            return lettres;
        }
    }

    // Des « lettres » démesurées (un objet incrusté, un saut de bloc : Chrome leur donne le
    // cadre de tout un bloc) : on les oublie, sinon le feutre et les bandes enflent
    // (Perig, 14 déc. : « un énorme cercle fluo »). Repère : la hauteur médiane des lettres.
    static RectF[] sansGeants(RectF[] l) {
        List<Float> h = new ArrayList<>();
        for (RectF b : l) if (b != null && !b.isEmpty()) h.add(b.height());
        if (h.isEmpty()) return null;
        java.util.Collections.sort(h);
        float m = h.get(h.size() / 2);
        boolean une = false;
        for (int k = 0; k < l.length; k++) {
            RectF b = l[k];
            if (b == null) continue;
            if (b.isEmpty() || b.height() > m * 1.8f || b.width() > m * 3f) l[k] = null; else une = true;
        }
        return une ? l : null;
    }

    // ─── Le relevé : les textes de l'écran, dans l'ordre de la page ────────
    static final class Releve {
        final List<Texte> textes = new ArrayList<>();
        final long quand = System.currentTimeMillis();

        // le texte sous le point (le plus petit qui le contient), -1 sinon
        int sous(float x, float y) {
            int meilleur = -1; long aire = Long.MAX_VALUE;
            for (int k = 0; k < textes.size(); k++) {
                Rect r = textes.get(k).r;
                if (!r.contains(Math.round(x), Math.round(y))) continue;
                long a = (long) r.width() * r.height();
                if (a < aire) { aire = a; meilleur = k; }
            }
            return meilleur;
        }
        // le texte sous le point, ou à moins de marge (entre deux lignes, entre deux liens)
        int sousOuPres(float x, float y, float marge) {
            int k = sous(x, y);
            if (k >= 0) return k;
            double d = (double) marge * marge;
            for (int i = 0; i < textes.size(); i++) {
                Rect r = textes.get(i).r;
                double dx = Math.max(0, Math.max(r.left - x, x - r.right)), dy = Math.max(0, Math.max(r.top - y, y - r.bottom));
                if (dx * dx + dy * dy <= d) { d = dx * dx + dy * dy; k = i; }
            }
            return k;
        }
        // le texte le plus proche du point (le doigt levé entre deux paragraphes)
        int proche(float x, float y) {
            int k = sous(x, y);
            if (k >= 0) return k;
            double d = Double.MAX_VALUE;
            for (int i = 0; i < textes.size(); i++) {
                Rect r = textes.get(i).r;
                double dx = Math.max(0, Math.max(r.left - x, x - r.right)), dy = Math.max(0, Math.max(r.top - y, y - r.bottom));
                double e = dx * dx + dy * dy * 4;   // une ligne plus haut ou plus bas compte plus qu'à côté
                if (e < d) { d = e; k = i; }
            }
            return k;
        }
    }

    // Le texte sous le doigt, tout de suite (Perig, 14 déc. : « si je pose Flora sur du texte
    // et attends, il ne se passe rien ») : on ne descend que dans les nœuds qui contiennent
    // le point (quelques dizaines), au lieu de relever tout l'écran à l'avance (des milliers
    // dans Chrome : le relevé n'était presque jamais prêt). null s'il n'y a pas de texte.
    static Texte texteA(Context c, float x, float y, int marge) {
        Liseuse l = Liseuse.ici;
        if (l == null) return null;
        Texte meilleur = null;
        for (AccessibilityWindowInfo w : l.getWindows()) {
            if (w.getType() != AccessibilityWindowInfo.TYPE_APPLICATION) continue;
            AccessibilityNodeInfo racine = w.getRoot();
            if (racine == null || racine.getPackageName() == null) continue;
            if (racine.getPackageName().toString().equals(c.getPackageName())) continue;
            Rect bw = new Rect();
            w.getBoundsInScreen(bw);
            if (!bw.contains(Math.round(x), Math.round(y))) continue;
            Texte[] t = {null};
            int[] compte = {0};
            sous(racine, x, y, marge, t, compte);
            if (t[0] != null && (meilleur == null || aire(t[0].r) < aire(meilleur.r))) meilleur = t[0];
        }
        return meilleur;
    }
    static long aire(Rect r) { return (long) r.width() * r.height(); }
    // en profondeur, seulement là où est le point (à la marge près) : le plus petit texte
    static void sous(AccessibilityNodeInfo n, float x, float y, int marge, Texte[] t, int[] compte) {
        if (n == null || ++compte[0] > 3000) return;
        Rect r = new Rect();
        n.getBoundsInScreen(r);
        if (r.isEmpty() || x < r.left - marge || x > r.right + marge || y < r.top - marge || y > r.bottom + marge) return;
        for (int k = 0; k < n.getChildCount(); k++) sous(n.getChild(k), x, y, marge, t, compte);
        if (n.isPassword()) return;
        CharSequence txt = n.getText(), cs = txt;
        if (cs == null || cs.length() == 0) cs = n.getContentDescription();
        if (cs == null || cs.toString().trim().isEmpty()) return;
        // dedans vaut mieux qu'à la marge ; puis le plus petit
        boolean dedans = r.contains(Math.round(x), Math.round(y));
        if (t[0] != null) {
            boolean avantDedans = t[0].r.contains(Math.round(x), Math.round(y));
            if (avantDedans && !dedans) return;
            if (avantDedans == dedans && aire(t[0].r) <= aire(r)) return;
        }
        boolean brut = cs == txt;
        List<String> extras = brut ? n.getAvailableExtraData() : null;
        boolean lettres = extras != null && extras.contains(AccessibilityNodeInfo.EXTRA_DATA_TEXT_CHARACTER_LOCATION_KEY);
        t[0] = new Texte(r, cs.toString().trim(), brut ? txt.toString() : cs.toString().trim(), n, lettres, null);
    }

    // Au lâcher : les textes de l'écran entre le début et la fin (une bande de toute la
    // largeur), dans l'ordre de la page ; comme le lasso, sur le fil principal.
    static Releve releverMaintenant(Context c, Rect bande) {
        Liseuse l = Liseuse.ici;
        if (l == null) return null;
        Releve r = new Releve();
        for (AccessibilityWindowInfo w : l.getWindows()) {
            if (w.getType() != AccessibilityWindowInfo.TYPE_APPLICATION) continue;
            AccessibilityNodeInfo racine = w.getRoot();
            if (racine == null || racine.getPackageName() == null) continue;
            String paquet = racine.getPackageName().toString();
            if (paquet.equals(c.getPackageName())) continue;   // pas Florilège lui-même
            Rect bw = new Rect();
            w.getBoundsInScreen(bw);
            if (!Rect.intersects(bw, bande)) continue;
            Source s = new Source();
            s.paquet = paquet;
            s.app = Liseuse.nomApp(c, paquet);
            if (w.getTitle() != null) s.titre = w.getTitle().toString();
            s.url = Liseuse.chercherAdresse(racine);
            int[] compte = {0};
            parcourir(racine, bande, s, r.textes, compte);
        }
        return r;
    }

    // en profondeur, dans l'ordre de la page : le texte le plus fin l'emporte
    static boolean parcourir(AccessibilityNodeInfo n, Rect ecran, Source s, List<Texte> sortie, int[] compte) {
        if (n == null || ++compte[0] > Liseuse.MAX_NOEUDS_PAGE) return false;
        Rect r = new Rect();
        n.getBoundsInScreen(r);
        if (r.isEmpty() || !Rect.intersects(r, ecran)) return false;
        boolean enfants = false;
        for (int k = 0; k < n.getChildCount(); k++) enfants |= parcourir(n.getChild(k), ecran, s, sortie, compte);
        if (enfants) return true;
        if (n.isPassword()) return false;
        CharSequence txt = n.getText(), cs = txt;
        if (cs == null || cs.length() == 0) cs = n.getContentDescription();
        if (cs == null) return false;
        String texte = cs.toString().trim();
        if (texte.isEmpty()) return false;
        boolean brut = cs == txt;
        List<String> extras = brut ? n.getAvailableExtraData() : null;
        boolean lettres = extras != null && extras.contains(AccessibilityNodeInfo.EXTRA_DATA_TEXT_CHARACTER_LOCATION_KEY);
        sortie.add(new Texte(r, texte, brut ? txt.toString() : texte, n, lettres, s));
        return true;
    }

    // ─── Les lettres : la plus proche, les bords des mots ─────────────────
    // la lettre la plus proche du point : sur la ligne du point (sinon la ligne la plus proche),
    // la plus proche en largeur ; -1 sans lettres
    static int lettreProche(RectF[] l, float x, float y) {
        if (l == null) return -1;
        // la ligne : celle qui contient y, sinon celle dont le centre est le plus près
        float ligne = Float.NaN, ecart = Float.MAX_VALUE;
        for (RectF b : l) {
            if (b == null || b.isEmpty()) continue;
            float e = y >= b.top && y <= b.bottom ? 0 : Math.abs(b.centerY() - y);
            if (e < ecart) { ecart = e; ligne = b.centerY(); }
        }
        if (Float.isNaN(ligne)) return -1;
        int meilleur = -1; float dx = Float.MAX_VALUE;
        for (int k = 0; k < l.length; k++) {
            RectF b = l[k];
            if (b == null || b.isEmpty() || Math.abs(b.centerY() - ligne) > b.height() / 2) continue;
            float e = x < b.left ? b.left - x : x > b.right ? x - b.right : 0;
            if (e < dx) { dx = e; meilleur = k; }
        }
        return meilleur;
    }

    static boolean blanc(char c) { return Character.isWhitespace(c) || Character.isSpaceChar(c); }

    // le début du mot où tombe i
    static int debutMot(String t, int i) {
        i = Math.max(0, Math.min(i, t.length()));
        while (i < t.length() && blanc(t.charAt(i))) i++;   // tombé sur un blanc : le mot qui suit
        while (i > 0 && !blanc(t.charAt(i - 1))) i--;
        return i;
    }
    // l'indice qui suit la fin du mot où tombe i
    static int finMot(String t, int i) {
        i = Math.max(0, Math.min(i, t.length() - 1));
        while (i > 0 && blanc(t.charAt(i))) i--;   // tombé sur un blanc : le mot qui précède
        while (i < t.length() && !blanc(t.charAt(i))) i++;
        return i;
    }

    // ─── Le passage ───────────────────────────────────────────────────────
    static final class Prise {
        String json;                                  // pour la page (comme Liseuse.lire)
        final List<RectF> bandes = new ArrayList<>(); // les lignes prises, pour les montrer
        RectF bout;                                   // la dernière lettre (la fleur ira là)
    }

    // le passage entre le point où le feutre s'est posé et celui où le doigt s'est levé
    static Prise prendre(Releve rv, float x0, float y0, float x1, float y1) throws Exception {
        if (rv == null || rv.textes.isEmpty()) return null;
        int ka = rv.sousOuPres(x0, y0, 48), kb = rv.proche(x1, y1);
        if (ka < 0) ka = rv.proche(x0, y0);
        if (ka < 0 || kb < 0) return null;
        Texte ta = rv.textes.get(ka), tb = rv.textes.get(kb);
        int ia = lettreProche(ta.lettres(), x0, y0), ib = lettreProche(tb.lettres(), x1, y1);
        // à rebours (de la fin vers le début) : on remet dans l'ordre
        if (kb < ka || (kb == ka && ia >= 0 && ib >= 0 && ib < ia)) {
            int k = ka; ka = kb; kb = k; int i = ia; ia = ib; ib = i;
            Texte t = ta; ta = tb; tb = t;
        }
        int a = ia >= 0 ? debutMot(ta.src, ia) : 0;
        int b = ib >= 0 ? finMot(tb.src, ib) : tb.src.length();
        if (ka == kb && b <= a) { a = 0; b = ta.src.length(); }
        return prise(rv, ka, a, kb, b, ia >= 0 || ib >= 0);
    }

    static Prise prise(Releve rv, int ka, int a, int kb, int b, boolean precis) throws Exception {
        Prise p = new Prise();
        StringBuilder t = new StringBuilder();
        Texte prec = null;
        for (int k = ka; k <= kb; k++) {
            Texte x = rv.textes.get(k);
            int d = k == ka ? a : 0, f = k == kb ? b : x.src.length();
            String morceau = x.src.substring(d, f).trim();
            if (morceau.isEmpty()) continue;
            if (prec != null) t.append(Math.abs(x.r.top - prec.r.top) > Math.min(x.r.height(), prec.r.height()) / 2 ? "\n" : " ");
            t.append(morceau);
            prec = x;
            bandes(x, d, f, p.bandes);
        }
        Texte ta = rv.textes.get(ka), tb = rv.textes.get(kb);
        String dernier = tb.src.substring(ka == kb ? a : 0, b).trim();
        String fin = dernier.length() > 48 ? dernier.substring(dernier.length() - 48) : dernier;
        RectF[] la = ta.lettres(), lb = tb.lettres();
        RectF premiere = la != null && a < la.length ? la[a] : null;
        RectF derniere = lb != null && b - 1 >= 0 && b - 1 < lb.length ? lb[b - 1] : null;
        if (derniere != null && derniere.isEmpty()) derniere = null;
        if (premiere != null && premiere.isEmpty()) premiere = null;
        p.bout = derniere != null ? new RectF(derniere) : null;
        float haut = premiere != null ? premiere.top : ta.r.top, bas = derniere != null ? derniere.bottom : tb.r.bottom;

        JSONObject q = new JSONObject();
        String texte = t.toString();
        q.put("texte", texte.length() > 20000 ? texte.substring(0, 20000) : texte);
        q.put("avant", ta.src.substring(Math.max(0, a - 60), a));
        q.put("apres", tb.src.substring(b, Math.min(tb.src.length(), b + 60)));
        q.put("fin", fin);
        q.put("indice", b);                    // l'indice qui suit la dernière lettre, dans le texte du nœud
        q.put("longueurNoeud", tb.src.length());
        q.put("precis", precis);
        q.put("surligneur", true);
        if (bas > haut) { q.put("haut", Math.round(haut)); q.put("bas", Math.round(bas)); }

        Source s = ta.source;
        JSONObject o = new JSONObject();
        o.put("lasso", true);
        o.put("surligneur", true);
        if (s.app != null) o.put("app", s.app);
        if (s.titre != null) o.put("titre", s.titre);
        if (s.url != null) o.put("url", s.url);
        if (s.paquet != null) o.put("paquet", s.paquet);
        o.put("texte", q.getString("texte"));
        o.put("passage", q);
        o.put("t", System.currentTimeMillis());
        p.json = o.toString();
        return p;
    }

    // les lignes d'un morceau pris (ses lettres réunies par ligne), sinon son cadre
    static void bandes(Texte x, int d, int f, List<RectF> sortie) {
        RectF[] l = x.lettres();
        int avant = sortie.size();
        if (l != null) {
            RectF der = null;
            for (int k = d; k < Math.min(f, l.length); k++) {
                RectF b = l[k];
                if (b == null || b.isEmpty()) continue;
                if (der != null && Math.abs(b.centerY() - der.centerY()) < der.height() / 2) der.union(b);
                else { der = new RectF(b); sortie.add(der); }
            }
        }
        if (sortie.size() == avant) sortie.add(new RectF(x.r));
    }

    // l'épaisseur du feutre : la hauteur d'une ligne sous le point
    static float hauteurLigne(Texte x, float px, float py, float defaut) {
        RectF[] l = x.lettres();
        int i = lettreProche(l, px, py);
        if (i >= 0 && l[i] != null && l[i].height() > 4) return l[i].height();
        return defaut;
    }

}
