package org.florilege;

import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;

import org.json.JSONArray;
import org.json.JSONObject;

// Une vidéo vue dans TikTok entre dans Florilège avec son image, par la pastille (Perig,
// 20 déc. : « pas par le bouton Partager », trop loin ; 6a : un toucher suffit, « et retour »
// sur TikTok, le rangement viendra après). Toucher la pastille quand TikTok est devant :
//   1. la Liseuse photographie la fenêtre de TikTok seule (la brique générale), la part 9:16 ;
//   2. elle touche elle-même Partager puis Copier le lien (le menu passe une seconde) ;
//   3. une activité transparente lit le lien copié et se referme : on reste sur TikTok ;
//   4. le lien court est suivi jusqu'au numéro de la vidéo ;
//   5. l'image est rangée pour ce numéro (Capteur), et la vidéo est notée comme un partage
//      (pastille : vrai) ; déjà dans l'espace, la page ne fait que repeindre son image.
// Flora dit « Gardée : @auteur ». Si TikTok ne nomme pas ses boutons comme on l'attend, Flora
// dit ce qu'elle a vu (pour la séance suivante).
final class GardeTikTok {
    static final java.util.regex.Pattern PARTAGER = java.util.regex.Pattern.compile("(?i)\\b(partag|share)");
    static final java.util.regex.Pattern COPIER = java.util.regex.Pattern.compile("(?i)(copier (le )?lien|copy link|copier)");
    static final java.util.regex.Pattern LIEN = java.util.regex.Pattern.compile("https?://[^\\s]*tiktok\\.com/[^\\s]*");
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
            // gardée : la bulle s'ouvre par-dessus TikTok (Lier dès la capture : un mot au verso, et
            // Flora propose de la lier à une capture semblable de la même série) ; sinon, un mot bref
            Liseuse.PRINCIPAL.post(() -> {
                Pastille q = Pastille.ici;
                if (q == null) return;
                if (g != null && !q.filOuvert) {
                    try {
                        JSONObject o = new JSONObject().put("garde", g);
                        c.getSharedPreferences("florilege", Context.MODE_PRIVATE).edit().putString("ecran", o.toString()).commit();
                        q.ouvrirFil();
                        return;
                    } catch (Throwable e) { /* le mot bref, alors */ }
                }
                q.direBref(d);
            });
        }).start();
    }

    static String travailler(Context c) throws Exception {
        // 1. la photo, avant que le menu de partage ne la couvre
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
        // le texte autour de la vidéo (description, mots-clics, son), avant que le menu ne le couvre
        String ecran = Liseuse.textesAppli(Liseuse.TIKTOK, 2000);
        // 2. Partager, puis Copier le lien
        String partage = Liseuse.toucherMotif(Liseuse.TIKTOK, PARTAGER);
        if (partage == null) return liberer(photo[0], "Je ne trouve pas le bouton Partager. Je vois : " + Liseuse.vus(Liseuse.TIKTOK, 14));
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
        java.util.function.Consumer<String> page = SerieTikTok.versPage;
        if (page != null) Liseuse.PRINCIPAL.post(() -> { try { page.accept("window.florilegeRecu && window.florilegeRecu()"); } catch (Throwable e) { /* page partie */ } });
        if (id.isEmpty()) return "Gardé le lien, mais je n'ai pas trouvé le numéro de la vidéo : je réessaierai à l'ouverture de Florilège.";
        return "Gardée" + (auteur.isEmpty() ? "" : " : @" + auteur) + (image ? "" : " (sans image : la photo n'a pas pris)") + ".";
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
