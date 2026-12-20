package org.florilege;

import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;

import org.json.JSONArray;
import org.json.JSONObject;

// La série guidée dans l'application TikTok (Perig, 20 déc. : TikTok refuse maintenant le
// lecteur à intégrer, même une vidéo à la fois ; son idée : prendre la photo dans
// l'application TikTok, connecté, regardée normalement). La page donne la liste des vidéos à
// réparer ; ici, Florilège ouvre chacune dans TikTok, Perig la regarde et touche la pastille
// quand l'image est bonne : la Liseuse photographie la fenêtre de TikTok seule
// (Liseuse.photographierAppli, la brique générale), on en coupe la part 9:16 du milieu, elle
// est rangée pour ce numéro (Capteur.garder), et la suivante s'ouvre. Florilège sait quel
// numéro il a ouvert : aucun lien à copier.
//
// Gestes (choix 5a de Perig) : toucher la pastille = photographier ; toucher deux fois =
// passer sans photo ; l'emporter sur le × = arrêter. Revenir dans Florilège arrête aussi.
// Avant de photographier, le nom de l'auteur est cherché à l'écran : absent, Flora le dit, et
// un second toucher prend quand même (TikTok pourrait avoir ouvert autre chose).
//
// La page est prévenue comme pour Serie.java, par window.florilegeSerie({ quoi, … }) :
//   'video' (k, total, id), 'faite' (id), 'echec' (id, raison), 'fin' (faites, echecs,
//   arret : null ou 'toi', refus : faux, restantes : 0).
final class SerieTikTok {
    static String[] ids = {}, auteurs = {};
    static int k = -1;
    static final JSONArray faites = new JSONArray(), echecs = new JSONArray();
    static java.util.function.Consumer<String> versPage;   // MainActivity : la page
    static long forcerJusqua;                               // second toucher : prendre quand même
    static boolean photoEnCours;

    static boolean enCours() { return k >= 0; }

    // "ok", ou ce qui manque : "pastille", "liseuse", "tiktok", "vide"
    static String lancer(Context c, String json) {
        // la pastille ne se pose d'elle-même qu'en quittant Florilège : juste après une installation,
        // elle ne tourne pas encore (Perig, 20 déc. : « ça m'a mis le vieux menu ») ; on la lance
        if (Pastille.ici == null || !Pastille.active) {
            if (!android.provider.Settings.canDrawOverlays(c)) return "pastille";
            try { Pastille.lancer(c); } catch (Exception e) { return "pastille"; }
        }
        if (Liseuse.ici == null) return "liseuse";
        String paquet = paquetTikTok(c);
        if (paquet == null) return "tiktok";
        try {
            JSONArray a = new JSONArray(json);
            ids = new String[a.length()];
            auteurs = new String[a.length()];
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                ids[i] = o.optString("id").replaceAll("[^0-9]", "");
                auteurs[i] = o.optString("auteur", "").replaceFirst("^@", "").trim();
            }
        } catch (Exception e) { return "vide"; }
        if (ids.length == 0) return "vide";
        while (faites.length() > 0) faites.remove(0);
        while (echecs.length() > 0) echecs.remove(0);
        k = -1;
        forcerJusqua = 0;
        photoEnCours = false;
        suivante(c, true);
        return "ok";
    }

    static String paquetTikTok(Context c) {
        for (String p : Liseuse.TIKTOK) {
            try { c.getPackageManager().getPackageInfo(p, 0); return p; } catch (Exception e) { /* pas celle-là */ }
        }
        return null;
    }

    // l'adresse de la vidéo, que TikTok ouvre chez lui
    static String adresse(int i) {
        String a = auteurs[i].isEmpty() ? "_" : auteurs[i];
        return "https://www.tiktok.com/@" + a + "/video/" + ids[i];
    }

    static void suivante(Context c, boolean premiere) {
        k++;
        if (k >= ids.length) { finir(c, null); return; }
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(adresse(k)))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        String p = paquetTikTok(c);
        if (p != null) i.setPackage(p);
        try { c.startActivity(i); }
        catch (Exception e) { echouer("TikTok ne l'ouvre pas"); suivante(c, false); return; }
        prevenir("video", "\"k\":" + (k + 1) + ",\"total\":" + ids.length + ",\"id\":\"" + ids[k] + "\"");
        final String dire = ids.length == 1
                ? "Touche-moi quand l'image est bonne : je la garde et je te ramène dans Florilège. Sur le × : annuler. Sans les inscriptions : appui long sur la vidéo › Effacer l'affichage."
                : (k + 1) + "/" + ids.length + (premiere
                ? " · Quand l'image est bonne, touche-moi. Deux touchers : passer. Sur le × : arrêter. Sans les inscriptions : appui long sur la vidéo › Effacer l'affichage."
                : " · Touche-moi quand l'image est bonne.");
        Liseuse.PRINCIPAL.postDelayed(() -> { Pastille p2 = Pastille.ici; if (p2 != null) p2.direBref(dire); }, 1200);
    }

    // toucher la pastille
    static void toucher(Pastille p) {
        if (!enCours() || photoEnCours) return;
        final int ici = k;
        String auteur = auteurs[ici];
        if (System.currentTimeMillis() > forcerJusqua && !auteur.isEmpty()) {
            Boolean vu = Liseuse.voitTexte(Liseuse.TIKTOK, auteur);
            if (Boolean.FALSE.equals(vu)) {
                forcerJusqua = System.currentTimeMillis() + 10000;
                p.direBref("Je ne vois pas @" + auteur + " à l'écran : est-ce la bonne vidéo ? Touche-moi encore pour la prendre quand même.");
                return;
            }
        }
        forcerJusqua = 0;
        photoEnCours = true;
        p.rond.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY);
        Liseuse.photographierAppli(Liseuse.TIKTOK, new Liseuse.PhotoRecue() {
            @Override public void recue(Bitmap b, String paquet) {
                boolean ok = false;
                try {
                    Bitmap part = partVideo(b);
                    if (part != null && !Capteur.presqueUnie(part)) ok = ranger(p, ids[ici], part);
                    if (part != null && part != b) part.recycle();
                } catch (Throwable e) { ok = false; }
                b.recycle();
                final boolean bien = ok;
                Liseuse.PRINCIPAL.post(() -> {
                    photoEnCours = false;
                    if (!enCours() || k != ici) return;
                    if (!bien) { p.direBref("La photo n'a pas pris. Touche-moi encore."); return; }
                    faites.put(ids[ici]);
                    prevenir("faite", "\"id\":\"" + ids[ici] + "\"");
                    p.direBref(ids.length == 1 ? "✓ Gardée." : "✓ " + (ici + 1) + "/" + ids.length);
                    Liseuse.PRINCIPAL.postDelayed(() -> { if (enCours() && k == ici) suivante(p, false); }, 700);
                });
            }
            @Override public void ratee(String raison) {
                Liseuse.PRINCIPAL.post(() -> {
                    photoEnCours = false;
                    if (!enCours()) return;
                    if ("liseuse".equals(raison)) p.direBref("Pour photographier TikTok, active « Flora (lasso) » dans Réglages › Accessibilité.");
                    else if ("appli absente".equals(raison)) p.direBref("Je ne vois pas TikTok devant. Reviens sur la vidéo, puis touche-moi.");
                    else p.direBref("La photo n'a pas pris (" + raison + "). Touche-moi encore.");
                });
            }
        });
    }

    // toucher deux fois : passer sans photo
    static void passer(Pastille p) {
        if (!enCours() || photoEnCours) return;
        echouer("passée");
        p.direBref("Passée.");
        suivante(p, false);
    }

    // l'emporter sur le ×, ou revenir dans Florilège
    static void arreter(Context c, boolean ouvrirFlorilege) {
        if (!enCours()) return;
        if (ouvrirFlorilege) finir(c, "toi"); else terminer("toi");
    }

    static void echouer(String raison) {
        if (k < 0 || k >= ids.length) return;
        echecs.put(ids[k]);
        prevenir("echec", "\"id\":\"" + ids[k] + "\",\"raison\":" + JSONObject.quote(raison));
    }

    // la fin : Florilège revient devant, la page montre la planche
    static void finir(Context c, String arret) {
        k = -1;
        Intent i = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        try { c.startActivity(i); } catch (Exception e) { /* la page l'apprendra quand même */ }
        Liseuse.PRINCIPAL.postDelayed(() -> envoyerFin(arret), 500);
    }
    static void terminer(String arret) { k = -1; envoyerFin(arret); }
    static void envoyerFin(String arret) {
        prevenir("fin", "\"faites\":" + faites + ",\"echecs\":" + echecs
                + ",\"arret\":" + (arret == null ? "null" : JSONObject.quote(arret)) + ",\"refus\":false,\"restantes\":0");
    }

    static void prevenir(String quoi, String reste) {
        java.util.function.Consumer<String> v = versPage;
        if (v == null) return;
        String objet = "{\"quoi\":\"" + quoi + "\"" + (reste.isEmpty() ? "" : "," + reste) + "}";
        Liseuse.PRINCIPAL.post(() -> { try { v.accept("window.florilegeSerie && window.florilegeSerie(" + objet + ")"); } catch (Throwable e) { /* page partie */ } });
    }

    // La part 9:16 de la fenêtre : toute la largeur, au milieu de la hauteur (TikTok montre la
    // vidéo pleine largeur) ; une fenêtre plus large que haute : toute la hauteur, au milieu.
    static Bitmap partVideo(Bitmap b) {
        int w = b.getWidth(), h = b.getHeight();
        if (w <= 0 || h <= 0) return null;
        int pw = w, ph = Math.round(w * 16f / 9f);
        if (ph > h) { ph = h; pw = Math.round(h * 9f / 16f); }
        int x = (w - pw) / 2, y = (h - ph) / 2;
        return Bitmap.createBitmap(b, x, y, pw, ph);
    }

    static boolean ranger(Context c, String id, Bitmap part) {
        Capteur cap = Capteur.ici;
        if (cap != null) return cap.garder(id, part);
        return Capteur.ecrire(c, id, part);
    }
}
