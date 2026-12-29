package org.florilege;

import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;

import org.json.JSONArray;
import org.json.JSONObject;

// Une vidéo vue dans TikTok entre dans Florilège avec son image, par la pastille (Perig, 20 déc. :
// « pas par le bouton Partager », trop loin). D'abord un toucher sur la pastille ; après l'essai
// (« je perds l'usage du bouton Flora »), on **glisse Flora sur Partager** (« ✿ Garder dans
// Florilège » s'allume, Liseuse.cibleTikTok), ou, l'affichage déjà effacé, sur la vidéo :
//   1. le texte autour de la vidéo est lu (description, mots-clics) ;
//   2. l'image propre : si les boutons sont là, Flora fait elle-même l'appui long › Effacer
//      l'affichage (2a) ; puis la Liseuse photographie la fenêtre de TikTok seule, la part 9:16 ;
//   3. les boutons reviennent (un toucher sur la vidéo, deux au plus) ;
//   4. elle touche elle-même Partager puis Copier le lien ; une activité transparente lit le lien
//      copié et se referme : on reste sur TikTok ;
//   5. le lien court est suivi jusqu'au numéro, l'image rangée, la vidéo notée comme un partage
//      (pastille : vrai) ; déjà dans l'espace, la page ne fait que repeindre son image ;
//   6. Flora dit « Gardée : @auteur » dans une petite bulle, et la compare en arrière-plan aux
//      captures de la même série (Comparaison) ; la bulle touchée ouvre le fil sur cette vidéo.
// Si TikTok ne nomme pas ses boutons comme on l'attend, Flora dit ce qu'elle a vu.
final class GardeTikTok {
    static final java.util.regex.Pattern PARTAGER = MotsTikTok.PARTAGER;
    static final java.util.regex.Pattern COPIER = MotsTikTok.COPIER;
    // Flora efface elle-même l'affichage avant la photo (2a) : en pause (Perig, 20 déc., après l'essai :
    // « Je ne trouve pas le bouton Partager. Je vois : » sans rien, boutons visibles ; « partir du cas
    // le plus basique »). On revient d'abord au geste simple, avec les étapes dites en cas d'échec.
    static final boolean EFFACER_SOI = false;
    static final java.util.regex.Pattern EFFACER = java.util.regex.Pattern.compile("(?i)(effacer l.affichage|clear display|masquer l.affichage)");
    static final java.util.regex.Pattern LIEN = java.util.regex.Pattern.compile("https?://[^\\s]*tiktok\\.com/[^\\s]*");
    // Lire la vidéo en entier (Perig, 29 déc. ; essai) : Flora touche aussi « Enregistrer la vidéo »
    static final java.util.regex.Pattern ENREGISTRER = MotsTikTok.ENREGISTRER;
    static volatile boolean enCours;
    // la dernière vidéo gardée (pour la bulle : Lier dès la capture), ou null si rien n'a été gardé
    static volatile JSONObject garde;

    static boolean devant() {
        String p = Liseuse.devant();
        if (p == null) return false;
        for (String q : Liseuse.TIKTOK) if (q.equals(p)) return true;
        return false;
    }

    static void garder(Pastille p) {
        if (enCours) return;
        enCours = true;
        p.rond.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY);
        final Context c = p.getApplicationContext();
        new Thread(() -> {
            String dire;
            garde = null;
            try { dire = travailler(c); }
            catch (Throwable e) { dire = "Je n'ai pas pu garder cette vidéo (" + e.getClass().getSimpleName() + ")."; }
            final String d = dire;
            final JSONObject g = garde;
            enCours = false;
            // gardée : un mot bref (le toucher ouvre le fil sur cette vidéo), et la comparaison en arrière-plan
            Liseuse.PRINCIPAL.post(() -> {
                Pastille q = Pastille.ici;
                if (q == null) return;
                if (g != null) {
                    final String idv = g.optString("idv");
                    q.direBref(d, () -> q.voirCapture(idv));
                    Comparaison.lancer(c, g);
                } else q.direBref(d);
            });
        }).start();
    }

    static String travailler(Context c) throws Exception {
        if (Liseuse.ici == null) return "Pour garder une vidéo, active « Flora (lasso) » dans Réglages › Accessibilité.";
        boolean boutons = Liseuse.voitMotif(Liseuse.TIKTOK, PARTAGER);
        // 1. le texte autour de la vidéo (description, mots-clics), tant qu'il est affiché
        String ecran = boutons ? Liseuse.textesAppli(Liseuse.TIKTOK, 2000) : "";
        // 2a. l'image propre : Flora efface elle-même l'affichage (appui long › Effacer l'affichage)
        String note = "";
        boolean efface = !boutons;   // 2b : déjà effacé
        android.graphics.Rect f = Liseuse.fenetreAppli(Liseuse.TIKTOK);
        StringBuilder etapes = new StringBuilder("boutons vus : " + (boutons ? "oui" : "non"));
        if (EFFACER_SOI && boutons && f != null) {
            if (Liseuse.geste(f.centerX(), f.centerY(), 900)) {
                String e = null;
                for (int k = 0; k < 6 && e == null; k++) { Thread.sleep(300); e = Liseuse.toucherMotif(Liseuse.TIKTOK, EFFACER); }
                etapes.append(" ; appui long fait ; « Effacer l'affichage » : ").append(e != null ? "touché" : "pas trouvé");
                if (e != null) { efface = true; Thread.sleep(800); }
                else {
                    note = " (avec les boutons : je ne trouve pas « Effacer l'affichage » ; je vois : " + Liseuse.vus(Liseuse.TIKTOK, 10) + ")";
                    Liseuse.ici.performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_BACK);   // refermer le menu
                    Thread.sleep(500);
                }
            } else note = " (avec les boutons : Android ne me laisse pas faire l'appui long ; éteins puis rallume « Flora (lasso) » dans Réglages › Accessibilité)";
        }
        // la photo
        final Bitmap[] photo = { null };
        final String[] rate = { null };
        java.util.concurrent.CountDownLatch fait = new java.util.concurrent.CountDownLatch(1);
        Liseuse.photographierAppli(Liseuse.TIKTOK, new Liseuse.PhotoRecue() {
            @Override public void recue(Bitmap b, String paquet) {
                try { photo[0] = SerieTikTok.partVideo(b); } catch (Throwable e) { rate[0] = "coupe"; }
                if (photo[0] != b) b.recycle();
                fait.countDown();
            }
            @Override public void ratee(String raison) { rate[0] = raison; fait.countDown(); }
        });
        fait.await(6, java.util.concurrent.TimeUnit.SECONDS);
        if ("liseuse".equals(rate[0])) return "Pour garder une vidéo, active « Flora (lasso) » dans Réglages › Accessibilité.";
        etapes.append(" ; photo : ").append(photo[0] != null ? "prise" : rate[0] == null ? "pas venue" : rate[0]);
        // 3. les boutons reviennent : un toucher sur la vidéo, deux au plus
        if (efface) {
            f = Liseuse.fenetreAppli(Liseuse.TIKTOK);
            for (int k = 0; k < 2 && f != null && !Liseuse.voitMotif(Liseuse.TIKTOK, PARTAGER); k++) {
                Liseuse.geste(f.centerX(), f.centerY(), 60);
                Thread.sleep(800);
            }
            if (!Liseuse.voitMotif(Liseuse.TIKTOK, PARTAGER))
                return liberer(photo[0], "J'ai la photo, mais je ne fais pas revenir les boutons de TikTok. Je vois : " + Liseuse.vus(Liseuse.TIKTOK, 14) + diagnostic(etapes));
            if (ecran.isEmpty()) ecran = Liseuse.textesAppli(Liseuse.TIKTOK, 2000);
        }
        // 2. Partager, puis Copier le lien
        String partage = Liseuse.toucherMotif(Liseuse.TIKTOK, PARTAGER);
        if (partage == null) return liberer(photo[0], "Je ne trouve pas le bouton Partager. Je vois : " + Liseuse.vus(Liseuse.TIKTOK, 14) + diagnostic(etapes));
        String copie = null;
        for (int essai = 0; essai < 6 && copie == null; essai++) {
            Thread.sleep(400);
            copie = Liseuse.toucherMotif(Liseuse.TIKTOK, COPIER);
        }
        if (copie == null) {
            String vu = Liseuse.vus(Liseuse.TIKTOK, 14);
            Liseuse l = Liseuse.ici;
            if (l != null) l.performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_BACK);   // refermer le menu
            return liberer(photo[0], "Je ne trouve pas « Copier le lien ». Je vois : " + vu);
        }
        Thread.sleep(500);
        // 3. le lien copié, lu par une activité transparente (elle se referme : on reste sur TikTok)
        final String[] texte = { null };
        java.util.concurrent.CountDownLatch lu = new java.util.concurrent.CountDownLatch(1);
        PressePapiersActivity.recu = t -> { texte[0] = t; lu.countDown(); };
        c.startActivity(new Intent(c, PressePapiersActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION));
        lu.await(5, java.util.concurrent.TimeUnit.SECONDS);
        java.util.regex.Matcher m = texte[0] == null ? null : LIEN.matcher(texte[0]);
        if (m == null || !m.find()) return liberer(photo[0], "Le lien n'est pas venu (presse-papiers : " + (texte[0] == null ? "vide" : "« " + texte[0].substring(0, Math.min(60, texte[0].length())) + " »") + ").");
        String lien = m.group();
        // la vidéo entière, tant qu'elle est à l'écran : TikTok l'enregistre, LectureVideo la lira
        long[] demandee = { 0 };
        String lecture = "";
        try { lecture = enregistrer(c, demandee); } catch (Throwable e) { lecture = " Je ne la lis pas en entier (" + e.getClass().getSimpleName() + ")."; }
        // 4. le numéro de la vidéo
        String[] r = resoudre(c, lien);
        String id = r[0], auteur = r[1];
        // 5. l'image rangée, la vidéo notée
        boolean image = false;
        if (!id.isEmpty() && photo[0] != null && !Capteur.presqueUnie(photo[0])) image = SerieTikTok.ranger(c, id, photo[0]);
        if (photo[0] != null) photo[0].recycle();
        long t = noter(c, lien, id, auteur);
        if (!id.isEmpty()) {
            JSONObject g = new JSONObject().put("idv", id).put("t", t).put("image", image).put("ecran", ecran).put("lien", lien);
            if (!auteur.isEmpty()) g.put("auteur", auteur);
            garde = g;
        }
        JSONObject aLire = new JSONObject().put("idv", id).put("auteur", auteur).put("lien", lien).put("ecran", ecran);
        if (demandee[0] > 0) LectureVideo.lancer(c, aLire, demandee[0]);
        else LectureVideo.echec(c, aLire, lecture.trim().replaceFirst("\\.$", ""));
        java.util.function.Consumer<String> page = SerieTikTok.versPage;
        if (page != null) Liseuse.PRINCIPAL.post(() -> { try { page.accept("window.florilegeRecu && window.florilegeRecu()"); } catch (Throwable e) { /* page partie */ } });
        if (id.isEmpty()) return "Gardé le lien, mais je n'ai pas trouvé le numéro de la vidéo : je réessaierai à l'ouverture de Florilège." + lecture;
        return "Gardée" + (auteur.isEmpty() ? "" : " : @" + auteur) + (image ? "" : " (sans image : la photo n'a pas pris)") + "." + note + lecture;
    }

    // Partager › Enregistrer la vidéo. demandee[0] : l'heure du toucher (0 : pas enregistrée).
    // Rend ce que Flora en dit.
    static String enregistrer(Context c, long[] demandee) throws Exception {
        if (!AccordVideosActivity.accorde(c)) {
            android.content.SharedPreferences p = c.getSharedPreferences("lectures", Context.MODE_PRIVATE);
            int fois = p.getInt("demandes", 0);
            if (fois < 2) {
                p.edit().putInt("demandes", fois + 1).apply();
                java.util.concurrent.CountDownLatch lu = new java.util.concurrent.CountDownLatch(1);
                AccordVideosActivity.fini = lu::countDown;
                c.startActivity(new Intent(c, AccordVideosActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION));
                lu.await(60, java.util.concurrent.TimeUnit.SECONDS);
                Thread.sleep(900);   // TikTok revient devant
            }
            if (!AccordVideosActivity.accorde(c)) return " Pour la lire en entier, il me faut l'accès à toutes les vidéos : Réglages › Applications › Florilège › Autorisations.";
        }
        Liseuse l = Liseuse.ici;
        String menu = null;
        for (int k = 0; k < 6 && menu == null; k++) { Thread.sleep(400); menu = Liseuse.toucherMotif(Liseuse.TIKTOK, PARTAGER); }   // TikTok revient devant
        if (l == null || menu == null) return " Je ne la lis pas en entier : je n'ai pas retrouvé le bouton Partager.";
        android.graphics.Rect vu = null;
        for (int k = 0; k < 4 && vu == null; k++) { Thread.sleep(400); vu = Liseuse.rectMotif(Liseuse.TIKTOK, ENREGISTRER); }
        StringBuilder trace = new StringBuilder();
        if (vu == null && Liseuse.montrerMotif(Liseuse.TIKTOK, ENREGISTRER)) {
            Thread.sleep(500);
            vu = Liseuse.rectMotif(Liseuse.TIKTOK, ENREGISTRER);
            trace.append("bouton caché ").append(vu != null ? "montré" : "pas venu").append(" ; ");
        }
        // les options sont tout en bas du menu : on les glisse du doigt, jusqu'au bout, puis la rangée au-dessus
        android.graphics.Rect f = Liseuse.fenetreAppli(Liseuse.TIKTOK);
        if (vu == null && f != null) {
            java.util.List<Rangees.Rangee> aVoir = Rangees.aDefiler(Liseuse.boutonsPlaces(Liseuse.TIKTOK), f.height() / 60);
            if (aVoir.isEmpty()) trace.append("aucune rangée d'options reconnue ; ");
            for (Rangees.Rangee r : aVoir) {
                java.util.LinkedHashSet<String> noms = new java.util.LinkedHashSet<>();
                String avant = "";
                int glissees = 0;
                boolean fait = true;
                while (vu == null) {
                    String la = "";
                    for (Rangees.Rangee q : Rangees.aDefiler(Liseuse.boutonsPlaces(Liseuse.TIKTOK), f.height() / 60))
                        if (Math.abs(q.y - r.y) <= f.height() / 40) { la = q.noms(); for (Rangees.Bouton b : q.boutons) noms.add(b.nom); }
                    if (glissees >= 6 || (glissees > 0 && la.equals(avant)) || !fait) break;
                    avant = la;
                    fait = Liseuse.geste(f.left + f.width() * 3 / 4, r.y, f.left + f.width() / 5, r.y, 350);
                    glissees++;
                    Thread.sleep(700);
                    vu = Liseuse.rectMotif(Liseuse.TIKTOK, ENREGISTRER);
                }
                trace.append("rangée glissée ").append(glissees).append(" fois").append(fait ? "" : " (geste refusé par Android)").append(" : ").append(String.join(" · ", noms)).append(" ; ");
                if (vu != null) break;
            }
        }
        long t = System.currentTimeMillis();
        if (vu != null && Liseuse.toucherMotif(Liseuse.TIKTOK, ENREGISTRER) != null) {
            demandee[0] = t;
            return " Je la lis en entier, je te dis quand c'est prêt.";
        }
        l.performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_BACK);   // refermer le menu
        return " Je ne la lis pas en entier : je n'ai pas trouvé « Enregistrer la vidéo » ou « Télécharger » dans le menu. Mes étapes : " + (vu != null ? "bouton vu, mais il ne répond pas au toucher ; " : "") + trace;
    }

    // ce qui s'est passé, pour la séance : les étapes, l'appli devant, les fenêtres que la Liseuse voit
    static String diagnostic(StringBuilder etapes) {
        return " (" + etapes + " ; devant : " + Liseuse.devant() + " ; fenêtres : " + Liseuse.fenetresVues() + ")";
    }

    static String liberer(Bitmap b, String dire) { if (b != null) b.recycle(); return dire; }

    // le lien court suivi jusqu'au numéro (comme MainActivity.resoudreTikTok) : { id, auteur }
    static String[] resoudre(Context c, String lien) {
        String id = "", auteur = "";
        try {
            java.net.URL u = new java.net.URL(lien);
            for (int saut = 0; saut < 6; saut++) {
                String hote = u.getHost() == null ? "" : u.getHost().toLowerCase();
                if (!(hote.equals("tiktok.com") || hote.endsWith(".tiktok.com"))) break;
                java.util.regex.Matcher m = MainActivity.NUMERO.matcher(u.getPath());
                if (m.find()) {
                    id = m.group(1);
                    java.util.regex.Matcher a = MainActivity.AUTEUR.matcher(u.getPath());
                    if (a.find()) auteur = a.group(1);
                    break;
                }
                java.net.HttpURLConnection h = (java.net.HttpURLConnection) u.openConnection();
                h.setInstanceFollowRedirects(false);
                h.setConnectTimeout(10000);
                h.setReadTimeout(10000);
                h.setRequestProperty("User-Agent", android.webkit.WebSettings.getDefaultUserAgent(c));
                int code = h.getResponseCode();
                String suite = h.getHeaderField("Location");
                h.disconnect();
                if (code < 300 || code >= 400 || suite == null) break;
                u = new java.net.URL(u, suite);
            }
        } catch (Exception e) { /* hors ligne : la page le refera */ }
        return new String[] { id, auteur };
    }

    // noté comme un partage (la page le prend : recevoirPartages)
    static long noter(Context c, String lien, String id, String auteur) throws Exception {
        long t = System.currentTimeMillis();
        JSONObject o = new JSONObject();
        o.put("texte", lien);
        o.put("t", t);
        o.put("pastille", true);
        if (!id.isEmpty()) o.put("idv", id);
        if (!auteur.isEmpty()) o.put("auteur", auteur);
        android.content.SharedPreferences prefs = c.getSharedPreferences("florilege", Context.MODE_PRIVATE);
        synchronized (GardeTikTok.class) {
            JSONArray a = new JSONArray(prefs.getString("partages", "[]"));
            a.put(o);
            prefs.edit().putString("partages", a.toString()).commit();
        }
        return t;
    }
}
