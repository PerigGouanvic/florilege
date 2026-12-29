package org.florilege;

import android.app.DownloadManager;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.os.StatFs;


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

    private static Object moteur;   // l'Engine de LiteRT-LM
    private static String backendNom = "";
    private static String erreur = "";
    private static long msChargement = 0;
    private static volatile boolean charge = false, enChargement = false, vision = false, audio = false;
    private static long limiteMs = 10 * 60000;   // une demande, au plus (sur le fil de l'IA)
    private static Object enCours;   // la conversation en cours (LiteRT-LM, par réflexion)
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
            o.put("vision", vision);
            o.put("audio", audio);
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
        try { if (enCours != null) appeler(enCours, "close"); } catch (Exception e) { /* rien */ }
        enCours = null;
        try { if (moteur != null) appeler(moteur, "close"); } catch (Exception e) { /* rien */ }
        moteur = null; charge = false; vision = false; audio = false;
    }

    // Charger le moteur : le GPU d'abord, le CPU s'il refuse. Sur le fil de l'IA.
    // Charger le moteur. Pour converser (sens = false) : le texte seul, comme avant le regard, sur le GPU
    // d'abord, le CPU s'il refuse. Pour regarder une vidéo (sens = true) : avec la vision et l'oreille, puis
    // la vision seule. Un moteur déjà chargé sans ce qu'il faut est refermé et rechargé. Sur le fil de l'IA.
    private static void charger(Context c) throws Exception { charger(c, TEXTE); }
    // l'oreille : le son sans la vision, et une mémoire courte (une tranche de 30 s à la fois). Tout chargé,
    // Android a fermé la page de Florilège faute de mémoire (essai de Perig, 29 déc., 15 h 22).
    static final int TEXTE = 0, REGARD = 1, OREILLE = 2;
    private static void charger(Context c, int besoin) throws Exception {
        if (charge && (besoin == TEXTE || (besoin == REGARD && vision) || (besoin == OREILLE && audio))) return;
        if (charge) fermer();
        File f = modele(c);
        if (!f.exists()) throw new Exception("modèle absent");
        enChargement = true;
        long debut = System.currentTimeMillis();
        String cache = c.getCacheDir().getPath();
        Throwable derniere = null;
        // un plantage du pilote graphique tue l'application sans exception : on note la manière essayée
        // avant, on l'efface après ; si elle reste notée au lancement suivant, cette manière-là est refusée
        // (et seulement elle : un plantage pendant un regard ne prive plus la conversation du GPU)
        android.content.SharedPreferences p = c.getSharedPreferences("florilege", Context.MODE_PRIVATE);
        java.util.Set<String> refusees = new java.util.HashSet<>(p.getStringSet("ia-refusees", new java.util.HashSet<>()));
        String plante = p.getString("ia-essai", null);
        if (plante != null) { refusees.add(plante); p.edit().putStringSet("ia-refusees", refusees).remove("ia-essai").commit(); }
        // l'ancienne marque (avant le 8 déc.) refusait tout le GPU : on l'oublie, elle peut venir d'un regard
        if (p.contains("ia-gpu-refuse") || p.contains("ia-gpu-essai")) p.edit().remove("ia-gpu-refuse").remove("ia-gpu-essai").commit();
        // « + » : vision et son ; « = » : vision ; « - » : texte seul
        // « ~ » : le son seul
        String[] noms = besoin == REGARD ? new String[]{"GPU+", "GPU=", "CPU+", "CPU="} : besoin == OREILLE ? new String[]{"GPU~", "CPU~"} : new String[]{"GPU-", "CPU-"};
        for (String nom0 : noms) {
            if (refusees.contains(nom0)) continue;
            boolean avecVision = nom0.endsWith("+") || nom0.endsWith("="), avecSon = nom0.endsWith("+") || nom0.endsWith("~");
            String nom = nom0.substring(0, 3);
            if (nom.equals("GPU")) p.edit().putString("ia-essai", nom0).commit();
            try {
                Object b = k("Backend$" + nom).getConstructor().newInstance();
                Object bv = avecVision ? k("Backend$" + nom).getConstructor().newInstance() : null;
                Object ba = avecSon ? k("Backend$CPU").getConstructor().newInstance() : null;   // l'audio sur le CPU
                Object config = k("EngineConfig").getConstructor(String.class, k("Backend"), k("Backend"), k("Backend"),
                        Integer.class, Integer.class, String.class).newInstance(f.getPath(), b, bv, ba, besoin == OREILLE ? 2048 : 8192, null, cache);
                Object e = k("Engine").getConstructor(k("EngineConfig")).newInstance(config);
                appeler(e, "initialize");
                moteur = e;
                backendNom = nom;
                vision = avecVision;
                audio = avecSon;
                charge = true;
                erreur = "";
                p.edit().remove("ia-essai").commit();
                break;
            } catch (Throwable ex) {
                p.edit().remove("ia-essai").commit();
                derniere = ex instanceof java.lang.reflect.InvocationTargetException && ex.getCause() != null ? ex.getCause() : ex;
            }
        }
        enChargement = false;
        msChargement = System.currentTimeMillis() - debut;
        if (!charge) { erreur = derniere == null ? "chargement impossible" : derniere.toString(); throw new Exception(erreur); }
    }

    // ─── LiteRT-LM par réflexion ─────────────────────────────────────────
    // la bibliothèque est compilée pour Java 25, que le compilateur de la
    // construction (Java 21) ne lit pas : tout passe par réflexion, à l'exécution.
    static Class<?> k(String nom) throws ClassNotFoundException { return Class.forName("com.google.ai.edge.litertlm." + nom); }
    static Object compagnon(String nom) throws Exception { return k(nom).getField("Companion").get(null); }
    static Object appeler(Object o, String m, Object... args) throws Exception {
        for (java.lang.reflect.Method x : o.getClass().getMethods())
            if (x.getName().equals(m) && x.getParameterCount() == args.length) {
                boolean ok = true;
                Class<?>[] t = x.getParameterTypes();
                for (int i = 0; i < t.length; i++) if (args[i] != null && !enveloppe(t[i]).isInstance(args[i])) { ok = false; break; }
                if (ok) return x.invoke(o, args);
            }
        throw new NoSuchMethodException(m);
    }
    static Class<?> enveloppe(Class<?> t) {
        if (!t.isPrimitive()) return t;
        if (t == int.class) return Integer.class; if (t == double.class) return Double.class;
        if (t == boolean.class) return Boolean.class; if (t == long.class) return Long.class;
        if (t == float.class) return Float.class; return Object.class;
    }
    static Object message(String role, String texte) throws Exception { return appeler(compagnon("Message"), role, texte); }

    static String texte(Object m) {
        StringBuilder s = new StringBuilder();
        try {
            Object contents = appeler(m, "getContents");
            Object liste = appeler(contents, "getContents");
            for (Object x : (java.util.List<?>) liste) {
                try { s.append((String) appeler(x, "getText")); } catch (NoSuchMethodException e) { /* une image, un son */ }
            }
        } catch (Exception e) { /* rien de lisible */ }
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
                List<Object> avant = new ArrayList<>();
                String derniere = "";
                for (int k = 0; k < ms.length(); k++) {
                    JSONObject m = ms.getJSONObject(k);
                    String role = m.optString("role"), contenu = m.optString("content");
                    if ("system".equals(role)) { if (systeme.length() > 0) systeme.append("\n\n"); systeme.append(contenu); continue; }
                    if (k == ms.length() - 1 && "user".equals(role)) { derniere = contenu; continue; }
                    avant.add(message("assistant".equals(role) ? "model" : "user", contenu));
                }
                lancer(id, systeme.toString(), avant, derniere, o.optDouble("temperature", 0.4), debut, r);
            } catch (Throwable e) {
                Throwable c0 = e instanceof java.lang.reflect.InvocationTargetException && e.getCause() != null ? e.getCause() : e;
                r.rendre(id, "erreur", c0.getMessage() == null ? c0.toString() : c0.getMessage());
            }
        }
    }

    // Regarder des images (le regard sur une vidéo) : la consigne et les images dans un seul message.
    static void regarder(Context c, String id, String consigne, List<File> images, List<File> sons, Retour r) {
        fil.execute(() -> {
            long debut = System.currentTimeMillis();
            try {
                charger(c, REGARD);
                if (!vision) throw new Exception("le modèle a été chargé sans la vision");
                List<Object> parts = new ArrayList<>();
                for (File f : images) parts.add(k("Content$ImageFile").getConstructor(String.class).newInstance(f.getAbsolutePath()));
                if (audio) for (File f : sons) parts.add(k("Content$AudioFile").getConstructor(String.class).newInstance(f.getAbsolutePath()));
                String q = !audio && !sons.isEmpty() ? consigne + "\n(The sound could not be given to you: images only.)" : consigne;
                parts.add(k("Content$Text").getConstructor(String.class).newInstance(q));
                Object contenus = compagnon("Contents").getClass().getMethod("of", List.class).invoke(compagnon("Contents"), parts);
                Object msg = compagnon("Message").getClass().getMethod("user", k("Contents")).invoke(compagnon("Message"), contenus);
                lancer(id, "", new ArrayList<>(), msg, 0.2, debut, r);
            } catch (Throwable e) {
                Throwable c0 = e instanceof java.lang.reflect.InvocationTargetException && e.getCause() != null ? e.getCause() : e;
                r.rendre(id, "erreur", c0.getMessage() == null ? c0.toString() : c0.getMessage());
            }
            // le regard prend beaucoup de mémoire : on libère Gemma (le téléphone ne reste pas lent)
            fermer();
        });
    }

    // Écouter un son du début à la fin (LectureVideo) : une demande par tranche de 30 s, Gemma chargé une
    // seule fois. morceau(k, texte) après chacune (vide s'il n'y a pas de paroles), puis fin(erreur ou null).
    static final String PAROLES = "Transcribe the speech in this audio, word for word, in the language that is spoken. "
            + "Do not translate, summarize or comment. If nobody speaks (music, noise), answer only: [none]";
    static void ecouter(Context c, List<File> sons, java.util.function.BiConsumer<Integer, String> morceau, java.util.function.Consumer<String> fini) {
        fil.execute(() -> {
            final String[] erreur = { null };
            try {
                charger(c, OREILLE);
                limiteMs = 3 * 60000;   // une tranche de 30 s qui en prend plus : on s'arrête, et on le dit
                if (!audio) throw new Exception("le modèle a été chargé sans l'oreille");
                for (int k = 0; k < sons.size() && erreur[0] == null; k++) {
                    List<Object> parts = new ArrayList<>();
                    parts.add(k("Content$AudioFile").getConstructor(String.class).newInstance(sons.get(k).getAbsolutePath()));
                    parts.add(k("Content$Text").getConstructor(String.class).newInstance(PAROLES));
                    Object contenus = compagnon("Contents").getClass().getMethod("of", List.class).invoke(compagnon("Contents"), parts);
                    Object msg = compagnon("Message").getClass().getMethod("user", k("Contents")).invoke(compagnon("Message"), contenus);
                    StringBuilder t = new StringBuilder();
                    lancer("lecture-" + k, "", new ArrayList<>(), msg, 0.1, System.currentTimeMillis(), (id, sorte, texte) -> {
                        if ("morceau".equals(sorte)) t.append(texte);
                        else if ("erreur".equals(sorte)) erreur[0] = texte;
                    });
                    String dit = t.toString().trim();
                    if (dit.matches("(?i)\\[?\\s*(none|no speech|music|silence)\\s*\\]?\\.?")) dit = "";
                    morceau.accept(k, dit);
                }
            } catch (Throwable e) {
                Throwable c0 = e instanceof java.lang.reflect.InvocationTargetException && e.getCause() != null ? e.getCause() : e;
                erreur[0] = c0.getMessage() == null ? c0.toString() : c0.getMessage();
            }
            limiteMs = 10 * 60000;
            fermer();   // Gemma prend beaucoup de mémoire : libéré
            fini.accept(erreur[0]);
        });
    }

    // Une conversation, un envoi (texte ou message), les morceaux rendus au fur et à mesure. Sur le fil de l'IA.
    private static void lancer(String id, String systeme, List<Object> avant, Object envoi, double temp, long debut, Retour r) throws Exception {
        {
            {
                Object consigne = systeme.length() > 0 ? appeler(compagnon("Contents"), "of", systeme) : null;
                Object echant = k("SamplerConfig").getConstructor(int.class, double.class, double.class, int.class).newInstance(40, 0.95, temp, 0);
                Object cc = k("ConversationConfig").getConstructor(k("Contents"), List.class, List.class, k("SamplerConfig"))
                        .newInstance(consigne, avant, new ArrayList<>(), echant);
                final Object conv = k("Engine").getMethod("createConversation", k("ConversationConfig")).invoke(moteur, cc);
                synchronized (IaLocale.class) {
                    if (enCours != null) try { appeler(enCours, "close"); } catch (Exception e) { /* rien */ }
                    enCours = conv;
                    idEnCours = id;
                }
                final long[] premier = {0};
                final int[] morceaux = {0};
                final Object fin = new Object();
                final boolean[] fini = {false};
                Class<?> kRappel = k("MessageCallback");
                Object rappel = java.lang.reflect.Proxy.newProxyInstance(kRappel.getClassLoader(), new Class<?>[]{kRappel}, (proxy, methode, args) -> {
                    switch (methode.getName()) {
                        case "onMessage":
                            if (premier[0] == 0) premier[0] = System.currentTimeMillis() - debut;
                            morceaux[0]++;
                            r.rendre(id, "morceau", texte(args[0]));
                            return null;
                        case "onDone": {
                            long duree = System.currentTimeMillis() - debut;
                            String mesure = "";
                            try {
                                JSONObject b = new JSONObject();
                                b.put("backend", backendNom); b.put("msPremier", premier[0]); b.put("msTotal", duree);
                                b.put("morceaux", morceaux[0]); b.put("msChargement", msChargement); b.put("vision", vision); b.put("audio", audio);
                                try { b.put("jetons", appeler(conv, "getTokenCount")); } catch (Exception e) { /* rien */ }
                                try {
                                    Object bi = appeler(conv, "getBenchmarkInfo");
                                    b.put("jetonsSeconde", appeler(bi, "getLastDecodeTokensPerSecond"));
                                    b.put("lectureSeconde", appeler(bi, "getLastPrefillTokensPerSecond"));
                                    b.put("premierJeton", appeler(bi, "getTimeToFirstTokenInSecond"));
                                } catch (Exception e) { /* rien */ }
                                mesure = b.toString();
                            } catch (Exception e) { /* rien */ }
                            r.rendre(id, "fin", mesure);
                            synchronized (fin) { fini[0] = true; fin.notifyAll(); }
                            return null;
                        }
                        case "onError":
                            r.rendre(id, "erreur", String.valueOf(((Throwable) args[0]).getMessage()));
                            synchronized (fin) { fini[0] = true; fin.notifyAll(); }
                            return null;
                        case "hashCode": return System.identityHashCode(proxy);
                        case "equals": return proxy == args[0];
                        case "toString": return "rappel Florilège";
                        default: return null;
                    }
                });
                if (envoi instanceof String) conv.getClass().getMethod("sendMessageAsync", String.class, kRappel).invoke(conv, envoi, rappel);
                else conv.getClass().getMethod("sendMessageAsync", k("Message"), kRappel).invoke(conv, envoi, rappel);
                // le fil de l'IA attend la fin : une seule demande à la fois
                // (dix minutes au plus : une annulation sans réponse ne bloque pas les suivantes)
                long limite = System.currentTimeMillis() + limiteMs;
                synchronized (fin) { while (!fini[0] && System.currentTimeMillis() < limite) fin.wait(1000); }
                if (!fini[0]) r.rendre(id, "erreur", "trop long, abandonné");
            }
        }
    }

    static void annuler(String id) {
        synchronized (IaLocale.class) {
            if (enCours != null && id != null && id.equals(idEnCours)) try { appeler(enCours, "cancelProcess"); } catch (Exception e) { /* rien */ }
        }
    }

    // Pour la page : renvoyer un morceau dans la WebView qui a demandé.
    static Retour vers(android.webkit.WebView vue) {
        return (id, sorte, texte) -> vue.post(() -> vue.evaluateJavascript("window.florilegeIa && window.florilegeIa("
                + JSONObject.quote(id) + "," + JSONObject.quote(sorte) + "," + JSONObject.quote(texte) + ")", null));
    }
}
