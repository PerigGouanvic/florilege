package org.florilege;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentUris;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.provider.MediaStore;

import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

// Lire une vidéo en entier (Perig, 29 déc. : « obtenir tout le texte du début à la fin »). Essai.
//
// À quoi ça sert : demander le fichier à TikTok après coup échoue (refus). Quand Flora est lâchée sur
// Partager, elle touche « Enregistrer la vidéo » dans le menu de TikTok (GardeTikTok) ; le fichier est
// alors dans le téléphone, et tout se lit sur place :
//   1. ce qui est écrit dans l'image : une image par seconde, lue par la reconnaissance de texte de
//      Google (ML Kit, sur le téléphone), les répétitions ôtées (TexteEcrit) ;
//   2. les paroles : le son en tranches de 30 s, écoutées par Gemma (IaLocale.ecouter), s'il est là.
// Le résultat se lit dans LectureActivity (la bulle, ou la notification). Rien ne va encore sur la carte.
// La copie de travail est effacée ; la vidéo de TikTok reste dans la galerie tant qu'on ne l'efface pas.
final class LectureVideo {
    static final int SECONDES_MAX = 600;   // dix minutes ; au-delà, c'est dit
    static final String CANAL = "lecture";
    private static final ExecutorService fil = Executors.newSingleThreadExecutor();

    // depuis : l'heure (ms) juste avant d'avoir touché « Enregistrer la vidéo »
    static void lancer(Context c0, JSONObject garde, long depuis) {
        final Context c = c0.getApplicationContext();
        fil.execute(() -> {
            JSONObject r = new JSONObject();
            String id = String.valueOf(depuis), auteur = garde.optString("auteur");
            try {
                r.put("id", id).put("idv", garde.optString("idv")).put("auteur", auteur).put("lien", garde.optString("lien"))
                        .put("ecran", garde.optString("ecran")).put("t", depuis).put("etat", "en cours").put("appli", Version.DATE);
            } catch (Exception e) { return; }
            vivantes.add(id);
            ranger(c, r);
            File copie = null;
            long debut = System.currentTimeMillis();
            try {
                noter(c, id, "J'attends que TikTok ait enregistré la vidéo…", false);
                Uri u = attendre(c, depuis);
                if (u == null) throw new Exception("aucune vidéo n'est arrivée dans le téléphone (TikTok : " + Liseuse.vus(Liseuse.TIKTOK, 12) + ")");
                r.put("uri", u.toString());
                fermerPartage();
                File d = new File(c.getCacheDir(), "lecture");
                d.mkdirs();
                File[] vieux = d.listFiles();
                if (vieux != null) for (File f : vieux) f.delete();
                copie = new File(d, "video.mp4");
                try (InputStream in = c.getContentResolver().openInputStream(u); OutputStream out = new FileOutputStream(copie)) {
                    if (in == null) throw new Exception("la vidéo ne s'ouvre pas");
                    byte[] t = new byte[65536];
                    for (int n; (n = in.read(t)) > 0; ) out.write(t, 0, n);
                }
                try { ecrit(c, copie, auteur, r, id); }
                catch (Throwable e) { r.put("erreurEcrit", dire(e)); }
                ranger(c, r);   // l'écrit est gardé, même si Gemma fait fermer l'application
                try { paroles(c, copie, d, r, id); }
                catch (Throwable e) { r.put("erreurParoles", dire(e)); }
            } catch (Throwable e) {
                try { r.put("erreur", dire(e)); } catch (Exception x) { /* rien */ }
            } finally {
                File[] reste = new File(c.getCacheDir(), "lecture").listFiles();
                if (reste != null) for (File f : reste) f.delete();
            }
            try { r.put("ms", System.currentTimeMillis() - debut).put("etat", "fini"); } catch (Exception e) { /* rien */ }
            ranger(c, r);
            vivantes.remove(id);
            prevenirPage();
            String mot = r.has("erreur") ? "Je n'ai pas pu lire la vidéo. Touche pour voir pourquoi." : "J'ai lu la vidéo" + (auteur.isEmpty() ? "" : " de @" + auteur) + ". Touche pour lire le texte.";
            noter(c, id, mot, true);
            Liseuse.PRINCIPAL.post(() -> { Pastille p = Pastille.ici; if (p != null) p.direBref(mot, () -> ouvrir(p, id)); });
        });
    }

    // celles qu'on lit en ce moment : une lecture « en cours » qui n'y est pas a été coupée (application fermée)
    static final java.util.Set<String> vivantes = java.util.concurrent.ConcurrentHashMap.newKeySet();

    // La vidéo n'a pas pu être enregistrée : gardé aussi, pour que Flora le dise dans Florilège.
    static void echec(Context c, JSONObject garde, String raison) {
        try {
            String id = String.valueOf(System.currentTimeMillis());
            ranger(c, new JSONObject().put("id", id).put("idv", garde.optString("idv")).put("auteur", garde.optString("auteur"))
                    .put("lien", garde.optString("lien")).put("ecran", garde.optString("ecran")).put("etat", "fini").put("appli", Version.DATE).put("erreur", raison));
            noter(c, id, "Pas lue en entier : " + raison, true);
        } catch (Exception e) { return; }
        prevenirPage();
    }
    static void prevenirPage() {
        java.util.function.Consumer<String> page = SerieTikTok.versPage;
        if (page != null) Liseuse.PRINCIPAL.post(() -> { try { page.accept("window.florilegeLecture && window.florilegeLecture()"); } catch (Throwable e) { /* page partie */ } });
    }
    static String toutes(Context c) {
        try {
            JSONArray a = new JSONArray(c.getSharedPreferences("lectures", Context.MODE_PRIVATE).getString("l", "[]"));
            for (int k = 0; k < a.length(); k++) a.getJSONObject(k).put("vivante", vivantes.contains(a.getJSONObject(k).optString("id"))).remove("ecran");
            return a.toString();
        } catch (Exception e) { return "[]"; }
    }

    static String dire(Throwable e) { return e.getMessage() == null ? e.toString() : e.getMessage(); }

    // La vidéo que TikTok vient d'enregistrer : la plus récente ajoutée depuis, quand elle ne grossit plus.
    static Uri attendre(Context c, long depuis) throws Exception {
        long limite = System.currentTimeMillis() + 90000, taille = -1, vue = -1;
        while (System.currentTimeMillis() < limite) {
            try (Cursor k = c.getContentResolver().query(MediaStore.Video.Media.EXTERNAL_CONTENT_URI,
                    new String[] { MediaStore.Video.Media._ID, MediaStore.Video.Media.SIZE },
                    MediaStore.Video.Media.DATE_ADDED + " >= ?", new String[] { String.valueOf(depuis / 1000) },
                    MediaStore.Video.Media.DATE_ADDED + " DESC")) {
                if (k != null && k.moveToFirst()) {
                    long n = k.getLong(0), s = k.getLong(1);
                    if (n == vue && s > 0 && s == taille) return ContentUris.withAppendedId(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, n);
                    vue = n; taille = s;
                }
            }
            Thread.sleep(1200);
        }
        return null;
    }

    // La vidéo enregistrée, TikTok ouvre « Partager sur » par-dessus (capture de Perig, 29 déc.) : on le referme,
    // pour rendre la vidéo. « Copier le lien » visible : le menu est là ; sinon, on ne touche à rien.
    static void fermerPartage() throws Exception {
        for (int k = 0; k < 8; k++) {
            if (GardeTikTok.devant() && Liseuse.voitMotif(Liseuse.TIKTOK, MotsTikTok.COPIER)) {
                Liseuse l = Liseuse.ici;
                if (l != null) l.performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_BACK);
                return;
            }
            Thread.sleep(500);
        }
    }
    static String memoireLibre(Context c) {
        android.app.ActivityManager.MemoryInfo m = new android.app.ActivityManager.MemoryInfo();
        ((android.app.ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(m);
        return String.format(java.util.Locale.FRANCE, "%.1f Go libres sur %.1f", m.availMem / 1e9, m.totalMem / 1e9);
    }

    // ce qui est écrit dans l'image
    static void ecrit(Context c, File video, String auteur, JSONObject r, String id) throws Exception {
        long t0 = System.currentTimeMillis();
        TexteEcrit te = new TexteEcrit(auteur);
        MediaMetadataRetriever m = new MediaMetadataRetriever();
        TextRecognizer lecteur = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        int lues = 0;
        try {
            m.setDataSource(video.getPath());
            String d = m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
            long duree = d == null ? 0 : Long.parseLong(d);
            if (duree <= 0) throw new Exception("durée illisible");
            r.put("duree", duree / 1000.0);
            long fin = Math.min(duree, SECONDES_MAX * 1000L);
            for (long t = Math.min(500, duree / 2); t < fin; t += 1000) {
                if (lues % 10 == 0) noter(c, id, "Je lis ce qui est écrit : " + t / 1000 + " s sur " + fin / 1000 + ".", false);
                Bitmap b = m.getScaledFrameAtTime(t * 1000, MediaMetadataRetriever.OPTION_CLOSEST, 720, 1280);
                if (b == null) continue;
                Text x = Tasks.await(lecteur.process(InputImage.fromBitmap(b, 0)), 30, TimeUnit.SECONDS);
                b.recycle();
                lues++;
                List<String> l = new ArrayList<>();
                for (Text.TextBlock bloc : x.getTextBlocks()) for (Text.Line g : bloc.getLines()) l.add(g.getText());
                te.ajouter(t / 1000.0, l);
            }
        } finally {
            lecteur.close();
            try { m.release(); } catch (Exception e) { /* rien */ }
            r.put("ecrit", te.texte()).put("images", lues).put("msEcrit", System.currentTimeMillis() - t0);
        }
        if (lues == 0) throw new Exception("aucune image tirée de la vidéo");
    }

    // les paroles
    static void paroles(Context c, File video, File dossier, JSONObject r, String id) throws Exception {
        long t0 = System.currentTimeMillis();
        if (IaLocale.modele(c).length() < 1_000_000_000L) throw new Exception("Gemma n'est pas sur ce téléphone (Flora › tout › Outils › Cerveau : sur le téléphone)");
        noter(c, id, "Je prends le son…", false);
        Extraits.Son son = Extraits.son(video, dossier, "lecture", SECONDES_MAX);
        r.put("son", son.secondes);
        int n = son.tranches.size();
        if (n == 0) { r.put("paroles", ""); return; }
        final String[] morceaux = new String[n], erreur = { null };
        CountDownLatch fini = new CountDownLatch(1);
        noter(c, id, "J'écoute les paroles : 0 sur " + n + " (Gemma se réveille, " + memoireLibre(c) + ")…", false);
        IaLocale.ecouter(c, son.tranches, (k, t) -> {
            morceaux[k] = t;
            noter(c, id, "J'écoute les paroles : " + (k + 1) + " sur " + n + ".", false);
        }, e -> { erreur[0] = e; fini.countDown(); });
        boolean aTemps = fini.await(n * 4L + 5, TimeUnit.MINUTES);
        StringBuilder s = new StringBuilder();
        for (String t : morceaux) if (t != null && !t.isEmpty()) s.append(s.length() == 0 ? "" : "\n").append(t);
        r.put("paroles", s.toString()).put("msParoles", System.currentTimeMillis() - t0);
        if (!aTemps) throw new Exception("trop long, abandonné");
        if (erreur[0] != null) throw new Exception(erreur[0]);
    }

    // ── garder, montrer ──
    // les dix dernières lectures, dans les préférences de l'application
    static synchronized void ranger(Context c, JSONObject r) {
        android.content.SharedPreferences p = c.getSharedPreferences("lectures", Context.MODE_PRIVATE);
        try {
            JSONArray a = new JSONArray(p.getString("l", "[]")), b = new JSONArray().put(r);
            for (int k = 0; k < a.length() && b.length() < 10; k++)
                if (!r.optString("id").equals(a.getJSONObject(k).optString("id"))) b.put(a.get(k));
            p.edit().putString("l", b.toString()).commit();
        } catch (Exception e) { /* rien */ }
    }
    static JSONObject lire(Context c, String id) {
        try {
            JSONArray a = new JSONArray(c.getSharedPreferences("lectures", Context.MODE_PRIVATE).getString("l", "[]"));
            for (int k = 0; k < a.length(); k++) if (id == null || id.equals(a.getJSONObject(k).optString("id"))) return a.getJSONObject(k);
        } catch (Exception e) { /* rien */ }
        return null;
    }
    static Intent versLecture(Context c, String id) {
        return new Intent(c, LectureActivity.class).setData(Uri.parse("lecture:" + id)).putExtra("id", id).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    }
    static void ouvrir(Context c, String id) {
        try { c.startActivity(versLecture(c, id)); } catch (Exception e) { /* rien */ }
    }
    // l'étape où elle en est, écrite aussi dans la lecture : si l'application est fermée en route, on saura où
    static synchronized void etape(Context c, String id, String texte) {
        android.content.SharedPreferences p = c.getSharedPreferences("lectures", Context.MODE_PRIVATE);
        try {
            JSONArray a = new JSONArray(p.getString("l", "[]"));
            for (int k = 0; k < a.length(); k++) if (id.equals(a.getJSONObject(k).optString("id"))) {
                a.getJSONObject(k).put("etape", texte);
                p.edit().putString("l", a.toString()).commit();
                return;
            }
        } catch (Exception e) { /* rien */ }
    }
    static void noter(Context c, String id, String texte, boolean fini) {
        if (!fini) etape(c, id, texte);
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        if (nm.getNotificationChannel(CANAL) == null) {
            NotificationChannel canal = new NotificationChannel(CANAL, "Lecture des vidéos", NotificationManager.IMPORTANCE_LOW);
            canal.setShowBadge(false);
            nm.createNotificationChannel(canal);
        }
        Notification.Builder n = new Notification.Builder(c, CANAL).setSmallIcon(R.drawable.ic_flora_petite)
                .setContentTitle("Flora lit une vidéo").setContentText(texte).setStyle(new Notification.BigTextStyle().bigText(texte))
                .setOngoing(!fini).setAutoCancel(fini).setOnlyAlertOnce(true);
        if (fini) n.setContentIntent(PendingIntent.getActivity(c, 0, versLecture(c, id), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        try { nm.notify("lecture-" + id, 40, n.build()); } catch (SecurityException e) { /* notifications refusées */ }
    }
}
