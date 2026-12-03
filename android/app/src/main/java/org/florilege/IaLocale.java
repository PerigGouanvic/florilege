package org.florilege;

import android.app.DownloadManager;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.os.StatFs;

import com.google.ai.edge.litertlm.Backend;
import com.google.ai.edge.litertlm.Content;
import com.google.ai.edge.litertlm.Contents;
import com.google.ai.edge.litertlm.Conversation;
import com.google.ai.edge.litertlm.ConversationConfig;
import com.google.ai.edge.litertlm.Engine;
import com.google.ai.edge.litertlm.EngineConfig;
import com.google.ai.edge.litertlm.Message;
import com.google.ai.edge.litertlm.MessageCallback;
import com.google.ai.edge.litertlm.SamplerConfig;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

// L'IA sur le téléphone : un modèle de langue (Gemma 4 E2B) qui tourne dans
// l'application, sans réseau, par LiteRT-LM (Google, Apache-2.0).
//
// À quoi ça sert : que Flora puisse résumer, expliquer et converser sans
// OpenRouter, pour qui n'a pas de clé ou ne veut rien envoyer dehors.
//
// Le modèle (2,6 Go) n'est pas dans l'APK : on le télécharge une fois, à la
// demande de la personne, par le gestionnaire de téléchargements d'Android
// (reprise, survie à la fermeture), dans le dossier propre à l'application.
// Le moteur est un seul objet pour tout le processus (carte, bulle,
// assistant), chargé à la première demande, sur un fil à lui.
//
// La page parle au moteur par le pont : demander(id, json) rend la main tout
// de suite ; les morceaux de réponse reviennent par l'appel `rendre`
// (window.florilegeIa(id, sorte, texte) dans la WebView qui a demandé).
final class IaLocale {
    static final String FICHIER = "gemma-4-E2B-it.litertlm";
    static final String ADRESSE = "https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/main/" + FICHIER;
    static final long TAILLE = 2_583_000_000L;   // à peu près (fiche du modèle : 2583 Mo)

    interface Retour { void rendre(String id, String sorte, String texte); }

    private static Engine moteur;
    private static String backendNom = "";
    private static String erreur = "";
    private static long msChargement = 0;
    private static volatile boolean charge = false, enChargement = false;
    private static Conversation enCours;
    private static String idEnCours;
    private static final ExecutorService fil = Executors.newSingleThreadExecutor();

    static File dossier(Context c) {
        File d = c.getExternalFilesDir("modeles");
        if (d == null) d = new File(c.getFilesDir(), "modeles");
        d.mkdirs();
        return d;
    }
    static File modele(Context c) { return new File(dossier(c), FICHIER); }

    static long idTelechargement(Context c) {
        return c.getSharedPreferences("florilege", Context.MODE_PRIVATE).getLong("ia-telechargement", -1);
    }

    // Où en est-on : { present, taille, telecharge?, total?, statut?, pret, charge, backend, erreur, msChargement, libre }
    static String etat(Context c) {
        JSONObject o = new JSONObject();
        try {
            File f = modele(c);
            boolean present = f.exists() && f.length() > 1_000_000_000L;
            o.put("present", present);
            o.put("taille", f.exists() ? f.length() : 0);
            o.put("tailleAttendue", TAILLE);
            o.put("libre", new StatFs(dossier(c).getPath()).getAvailableBytes());
            long id = idTelechargement(c);
            if (id >= 0 && !present) {
                DownloadManager dm = (DownloadManager) c.getSystemService(Context.DOWNLOAD_SERVICE);
                try (Cursor k = dm.query(new DownloadManager.Query().setFilterById(id))) {
                    if (k != null && k.moveToFirst()) {
                        o.put("telecharge", k.getLong(k.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)));
                        o.put("total", k.getLong(k.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES)));
                        int s = k.getInt(k.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                        o.put("statut", s == DownloadManager.STATUS_RUNNING ? "en cours" : s == DownloadManager.STATUS_PENDING ? "en attente"
                                : s == DownloadManager.STATUS_PAUSED ? "en pause" : s == DownloadManager.STATUS_FAILED ? "échoué"
                                : s == DownloadManager.STATUS_SUCCESSFUL ? "fini" : String.valueOf(s));
                        if (s == DownloadManager.STATUS_FAILED)
                            o.put("raison", k.getInt(k.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON)));
                    }
                }
            }
            o.put("charge", charge);
            o.put("enChargement", enChargement);
            o.put("backend", backendNom);
            o.put("erreur", erreur);
            o.put("msChargement", msChargement);
            o.put("memoire", memoire(c));
        } catch (Exception e) { /* l'état partiel suffit */ }
        return o.toString();
    }

    static long memoire(Context c) {
        android.app.ActivityManager am = (android.app.ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
        android.app.ActivityManager.MemoryInfo mi = new android.app.ActivityManager.MemoryInfo();
        am.getMemoryInfo(mi);
        return mi.totalMem;
    }

    // Le téléchargement, à la demande de la personne : Wi-Fi seulement si wifi est vrai.
    static String telecharger(Context c, boolean wifi) {
        File f = modele(c);
        if (f.exists() && f.length() > 1_000_000_000L) return "présent";
        long libre = new StatFs(dossier(c).getPath()).getAvailableBytes();
        if (libre < TAILLE * 11 / 10) return "place insuffisante";
        DownloadManager dm = (DownloadManager) c.getSystemService(Context.DOWNLOAD_SERVICE);
        long ancien = idTelechargement(c);
        if (ancien >= 0) dm.remove(ancien);
        if (f.exists()) f.delete();
        DownloadManager.Request r = new DownloadManager.Request(Uri.parse(ADRESSE))
                .setTitle("Florilège : le modèle de Flora")
                .setDescription("Gemma 4 E2B, 2,6 Go, pour une Flora sans réseau")
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE)
                .setDestinationInExternalFilesDir(c, "modeles", FICHIER)
                .setAllowedOverMetered(!wifi)
                .setAllowedOverRoaming(false);
        long id = dm.enqueue(r);
        c.getSharedPreferences("florilege", Context.MODE_PRIVATE).edit().putLong("ia-telechargement", id).apply();
        return "lancé";
    }

    static void effacer(Context c) {
        fil.execute(() -> {
            fermer();
            File f = modele(c);
            if (f.exists()) f.delete();
        });
    }

    private static void fermer() {
        try { if (enCours != null) enCours.close(); } catch (Exception e) { /* rien */ }
        enCours = null;
        try { if (moteur != null) moteur.close(); } catch (Exception e) { /* rien */ }
        moteur = null; charge = false;
    }

    // Charger le moteur : le GPU d'abord, le CPU s'il refuse. Sur le fil de l'IA.
    private static void charger(Context c) throws Exception {
        if (charge) return;
        File f = modele(c);
        if (!f.exists()) throw new Exception("modèle absent");
        enChargement = true;
        long debut = System.currentTimeMillis();
        String cache = c.getCacheDir().getPath();
        Exception derniere = null;
        for (Backend b : new Backend[]{new Backend.GPU(), new Backend.CPU()}) {
            try {
                Engine e = new Engine(new EngineConfig(f.getPath(), b, null, null, 8192, null, cache));
                e.initialize();
                moteur = e;
                backendNom = b instanceof Backend.GPU ? "GPU" : "CPU";
                charge = true;
                erreur = "";
                break;
            } catch (Exception ex) { derniere = ex; }
        }
        enChargement = false;
        msChargement = System.currentTimeMillis() - debut;
        if (!charge) { erreur = derniere == null ? "chargement impossible" : derniere.toString(); throw new Exception(erreur); }
    }

    static String texte(Message m) {
        StringBuilder s = new StringBuilder();
        if (m == null || m.getContents() == null) return "";
        for (Content x : m.getContents().getContents()) if (x instanceof Content.Text) s.append(((Content.Text) x).getText());
        return s.toString();
    }

    // Une demande : { messages: [{ role: system|user|assistant, content }], temperature? }.
    // Le système devient la consigne, les tours précédents la mémoire, le dernier la question.
    static void demander(Context c, String id, String json, Retour r) {
        fil.execute(() -> executer(c, id, json, r));
    }

    private static void executer(Context c, String id, String json, Retour r) {
        {
            long debut = System.currentTimeMillis();
            try {
                charger(c);
                JSONObject o = new JSONObject(json);
                JSONArray ms = o.getJSONArray("messages");
                StringBuilder systeme = new StringBuilder();
                List<Message> avant = new ArrayList<>();
                String derniere = "";
                for (int k = 0; k < ms.length(); k++) {
                    JSONObject m = ms.getJSONObject(k);
                    String role = m.optString("role"), contenu = m.optString("content");
                    if ("system".equals(role)) { if (systeme.length() > 0) systeme.append("\n\n"); systeme.append(contenu); continue; }
                    if (k == ms.length() - 1 && "user".equals(role)) { derniere = contenu; continue; }
                    avant.add("assistant".equals(role) ? Message.Companion.model(contenu) : Message.Companion.user(contenu));
                }
                double temp = o.optDouble("temperature", 0.4);
                ConversationConfig cc = new ConversationConfig(
                        systeme.length() > 0 ? Contents.Companion.of(systeme.toString()) : null, avant, new ArrayList<>(), new SamplerConfig(40, 0.95, temp, 0));
                synchronized (IaLocale.class) {
                    if (enCours != null) try { enCours.close(); } catch (Exception e) { /* rien */ }
                    enCours = moteur.createConversation(cc);
                    idEnCours = id;
                }
                final long[] premier = {0};
                final int[] morceaux = {0};
                final Conversation conv = enCours;
                final Object fin = new Object();
                final boolean[] fini = {false};
                conv.sendMessageAsync(derniere, new MessageCallback() {
                    @Override public void onMessage(Message m) {
                        if (premier[0] == 0) premier[0] = System.currentTimeMillis() - debut;
                        morceaux[0]++;
                        r.rendre(id, "morceau", texte(m));
                    }
                    @Override public void onDone() {
                        long ms = System.currentTimeMillis() - debut;
                        String mesure = "";
                        try {
                            JSONObject b = new JSONObject();
                            b.put("backend", backendNom); b.put("msPremier", premier[0]); b.put("msTotal", ms);
                            b.put("morceaux", morceaux[0]); b.put("msChargement", msChargement);
                            try { b.put("jetons", conv.getTokenCount()); } catch (Exception e) { /* rien */ }
                            try { b.put("bench", String.valueOf(conv.getBenchmarkInfo())); } catch (Exception e) { /* rien */ }
                            mesure = b.toString();
                        } catch (Exception e) { /* rien */ }
                        r.rendre(id, "fin", mesure);
                        synchronized (fin) { fini[0] = true; fin.notifyAll(); }
                    }
                    @Override public void onError(Throwable t) {
                        r.rendre(id, "erreur", String.valueOf(t.getMessage()));
                        synchronized (fin) { fini[0] = true; fin.notifyAll(); }
                    }
                });
                // le fil de l'IA attend la fin : une seule demande à la fois
                synchronized (fin) { while (!fini[0]) fin.wait(); }
            } catch (Throwable e) {
                r.rendre(id, "erreur", e.getMessage() == null ? e.toString() : e.getMessage());
            }
        }
    }

    static void annuler(String id) {
        synchronized (IaLocale.class) {
            if (enCours != null && id != null && id.equals(idEnCours)) try { enCours.cancelProcess(); } catch (Exception e) { /* rien */ }
        }
    }

    // Pour la page : renvoyer un morceau dans la WebView qui a demandé.
    static Retour vers(android.webkit.WebView vue) {
        return (id, sorte, texte) -> vue.post(() -> vue.evaluateJavascript("window.florilegeIa && window.florilegeIa("
                + JSONObject.quote(id) + "," + JSONObject.quote(sorte) + "," + JSONObject.quote(texte) + ")", null));
    }
}
