package org.florilege;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.webkit.CookieManager;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.List;

// Le regard (essai) : Flora regarde une vidéo TikTok entière.
//
// À quoi ça sert : beaucoup de vidéos n'ont ni paroles ni sous-titres, leur
// sens est écrit dans l'image. On en prend une dizaine d'images réparties sur
// toute la durée et on les donne à Gemma (IaLocale) avec une consigne : ce qui
// est écrit, ce qu'on voit, de quoi ça parle.
//
// Comment : photographier le lecteur pendant qu'il joue ne marche pas (essai du
// 8 déc. : dix fois la même image, la vidéo n'est pas dans le dessin de la
// WebView), et la page du lecteur ne montre pas d'élément vidéo (« aucune »).
// On ouvre donc le lecteur TikTok caché en lecture automatique et on regarde
// ce qu'il demande au réseau : dès qu'il réclame le fichier vidéo, on note
// l'adresse, on coupe le lecteur, et on télécharge ce fichier depuis le
// téléphone avec les mêmes en-têtes et témoins. Android en tire les images où
// l'écran change et le son en tranches de 30 s (Extraits) ; le fichier vidéo
// est effacé aussitôt. Gemma est libéré de la mémoire après chaque regard.
//
// Un essai à la fois. Le capteur est mis en pause pendant ce temps. Les images
// sont servies à la page par /__regard/<numéro>-<k>.jpg.
final class Regard {
    // au plus : la mémoire de Gemma (8 192 jetons) doit tenir images, son et réponse
    static final int IMAGES = 12, SECONDES_DE_SON = 90;
    // en lecture automatique (muette si le lecteur l'accepte) : sinon il ne va pas chercher la vidéo
    static final String LECTEUR = "https://www.tiktok.com/player/v1/%s?autoplay=1&muted=1&controls=0&progress_bar=0"
            + "&play_button=0&volume_control=0&fullscreen_button=0&timestamp=0&loop=0&music_info=0"
            + "&description=0&rel=0&native_context_menu=0&closed_caption=0";
    // rend la vidéo muette, la lance et dit d'où elle vient (cherchée aussi dans les ombres et les cadres)
    static final String SONDER = "(function(){function t(r){if(!r)return null;var v=r.querySelector&&r.querySelector('video');if(v)return v;"
            + "var a=r.querySelectorAll?r.querySelectorAll('*'):[];for(var i=0;i<a.length;i++){if(a[i].shadowRoot){v=t(a[i].shadowRoot);if(v)return v;}"
            + "if(a[i].tagName==='IFRAME'){try{v=t(a[i].contentDocument);if(v)return v;}catch(e){}}}return null;}"
            + "var v=t(document);if(!v)return 'aucune';"
            + "v.muted=true;v.volume=0;if(v.paused){try{v.play()}catch(e){}}"
            + "var s=v.currentSrc||v.src||'';if(!s){var x=v.querySelector('source');if(x)s=x.src||'';}"
            + "return JSON.stringify({s:s,d:v.duration||0});})()";

    final Handler h = new Handler(Looper.getMainLooper());
    final Context ctx;
    final WebView wv;
    volatile boolean mort;   // son moteur s'est arrêté (Journal) : il ne sert plus
    final File dossier;
    final Capteur capteur;

    // l'essai en cours (fil principal)
    String id, demande, consigne;
    IaLocale.Retour retour;
    long debut;
    int sondages = 0;
    // ce que le lecteur a demandé au réseau : l'adresse de la vidéo dès qu'il la réclame
    volatile String trouvee = null;
    volatile java.util.Map<String, String> entetes = null;
    final java.util.LinkedHashSet<String> vues = new java.util.LinkedHashSet<>();

    Regard(Context ctx, FrameLayout racine, Capteur capteur) {
        this.ctx = ctx;
        this.capteur = capteur;
        dossier = new File(ctx.getCacheDir(), "regard");
        dossier.mkdirs();
        float d = ctx.getResources().getDisplayMetrics().density;
        wv = new WebView(ctx);
        wv.getSettings().setJavaScriptEnabled(true);
        wv.getSettings().setDomStorageEnabled(true);
        // la vidéo doit pouvoir démarrer sans geste ; elle est rendue muette avant
        wv.getSettings().setMediaPlaybackRequiresUserGesture(false);
        wv.setWebViewClient(new WebViewClient() {
            @Override
            public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
                mort = true;
                return Journal.moteurArrete(v.getContext(), v, d, "le lecteur caché de Flora");
            }
            @Override
            public void onPageFinished(WebView v, String url) {
                String x = id;
                if (x != null && url != null && url.contains(x)) h.postDelayed(() -> sonder(x), 2000);
            }
            // Le lecteur réclame ses fichiers : on reconnaît la vidéo au passage (on la laisse passer).
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, android.webkit.WebResourceRequest q) {
                String x = id;
                if (x == null || trouvee != null) return null;
                String u = q.getUrl().toString();
                synchronized (vues) { if (vues.size() < 40) vues.add(q.getUrl().getHost() + q.getUrl().getPath()); }
                if (estVideo(u)) {
                    entetes = q.getRequestHeaders();
                    trouvee = u;
                    h.post(() -> saisir(x, u));
                    return null;
                }
                // la fiche de la vidéo (player/api/v1/items) : on la demande nous-mêmes, on y lit l'adresse
                // du fichier, et on la rend au lecteur telle quelle
                if ("GET".equals(q.getMethod()) && q.getUrl().getPath() != null && q.getUrl().getPath().contains("/player/api/")) {
                    try { return fiche(x, q); } catch (Exception e) { apercu = "fiche illisible : " + e; }
                }
                return null;
            }
        });
        racine.addView(wv, 0, new FrameLayout.LayoutParams(Math.round(Capteur.LARGEUR_CSS * d), Math.round(Capteur.HAUTEUR_CSS * d)));
    }

    // La page demande : regarder la vidéo `numero`, puis poser `consigne` à Gemma.
    // Les nouvelles arrivent par retour (id, sorte, texte) : « etape » (où on en est),
    // « images » (combien, pour les montrer), puis les morceaux de Gemma, « fin » ou « erreur ».
    void regarder(String demandeId, String numero, String consigne, IaLocale.Retour r) {
        h.post(() -> {
            if (id != null) { r.rendre(demandeId, "erreur", "un regard est déjà en cours"); return; }
            String n = numero.replaceAll("[^0-9]", "");
            if (n.isEmpty()) { r.rendre(demandeId, "erreur", "numéro de vidéo illisible"); return; }
            id = n; demande = demandeId; retour = r; this.consigne = consigne;
            trouvee = null; entetes = null; apercu = "";
            synchronized (vues) { vues.clear(); }
            debut = System.currentTimeMillis();
            sondages = 0;
            File[] vieilles = dossier.listFiles();
            if (vieilles != null) for (File f : vieilles) f.delete();
            capteur.mettreEnPause(true);
            r.rendre(demande, "etape", "ouverture du lecteur…");
            if (mort) { echouer("le moteur des pages s'est arrêté"); return; }
            wv.loadUrl(String.format(LECTEUR, n));
            h.postDelayed(() -> { if (n.equals(id) && sondages == 0) echouer("le lecteur TikTok ne s'ouvre pas"); }, 30000);
        });
    }

    // ce que disait la fiche de la vidéo, pour comprendre un échec
    volatile String apercu = "";

    // Demander la fiche au nom du lecteur (mêmes en-têtes, mêmes témoins), y chercher le fichier vidéo.
    WebResourceResponse fiche(String x, android.webkit.WebResourceRequest q) throws Exception {
        String u = q.getUrl().toString();
        HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(20000);
        java.util.Map<String, String> e0 = q.getRequestHeaders();
        if (e0 != null) for (java.util.Map.Entry<String, String> e : e0.entrySet())
            if (!e.getKey().equalsIgnoreCase("Accept-Encoding")) c.setRequestProperty(e.getKey(), e.getValue());   // le corps doit rester lisible
        String temoins = CookieManager.getInstance().getCookie(u);
        if (temoins != null) c.setRequestProperty("Cookie", temoins);
        int code = c.getResponseCode();
        InputStream in = code / 100 == 2 ? c.getInputStream() : c.getErrorStream();
        java.io.ByteArrayOutputStream tout = new java.io.ByteArrayOutputStream();
        if (in != null) try (InputStream i = in) { byte[] buf = new byte[16384]; int k; while ((k = i.read(buf)) > 0) tout.write(buf, 0, k); }
        byte[] corps = tout.toByteArray();
        String texte = new String(corps, "UTF-8");
        String adresse = adresseDans(texte);
        apercu = "fiche HTTP " + code + " : " + texte.substring(0, Math.min(300, texte.length())).replaceAll("\\s+", " ");
        if (adresse != null && x.equals(id) && trouvee == null) {
            trouvee = adresse;
            entetes = e0;
            h.post(() -> saisir(x, adresse));
        }
        String type = c.getContentType() == null ? "application/json" : c.getContentType().split(";")[0];
        java.util.Map<String, String> rep = new HashMap<>();
        rep.put("Access-Control-Allow-Origin", "https://www.tiktok.com");
        rep.put("Access-Control-Allow-Credentials", "true");
        return new WebResourceResponse(type, "utf-8", code, code / 100 == 2 ? "OK" : "Erreur", rep, new ByteArrayInputStream(corps));
    }

    // La première adresse de fichier vidéo dans la fiche (les barres obliques échappées de JSON remises à plat).
    static String adresseDans(String json) {
        String t = json.replace("\\u002F", "/").replace("\\/", "/").replace("\\u0026", "&");
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("https?://[^\"\\s]+").matcher(t);
        while (m.find()) if (estVideo(m.group())) return m.group();
        return null;
    }

    // Une adresse de fichier vidéo de TikTok (et pas une image, un script, une mesure).
    static boolean estVideo(String u) {
        String l = u.toLowerCase(java.util.Locale.ROOT);
        if (l.contains(".jpeg") || l.contains(".jpg") || l.contains(".webp") || l.contains(".png") || l.contains(".js") || l.contains(".css")) return false;
        return l.contains("mime_type=video") || l.contains("/video/tos/") || l.contains(".mp4") || l.contains("video_mp4")
                || (l.contains("tiktokcdn") && l.contains("/video/"));
    }

    // L'adresse vient du réseau : on coupe le lecteur et on télécharge nous-mêmes.
    void saisir(String x, String adresse) {
        if (!x.equals(id)) return;
        String agent = wv.getSettings().getUserAgentString();
        String temoins = CookieManager.getInstance().getCookie(adresse);
        wv.loadUrl("about:blank");
        retour.rendre(demande, "etape", "téléchargement de la vidéo (" + hote(adresse) + ")…");
        new Thread(() -> telechargerPuisExtraire(x, adresse, agent, temoins), "regard").start();
    }

    // Ce que le lecteur a demandé, pour comprendre un échec.
    String vuesEnBref() {
        synchronized (vues) {
            StringBuilder b = new StringBuilder();
            int k = 0;
            for (String v : vues) { if (k++ >= 25) break; b.append(k == 1 ? "" : " · ").append(v.length() > 70 ? v.substring(0, 70) : v); }
            return b.length() == 0 ? "rien" : b.toString();
        }
    }

    // Demander au lecteur l'adresse du fichier vidéo (il lui faut parfois un moment).
    void sonder(String x) {
        if (!x.equals(id) || mort) return;
        wv.evaluateJavascript(SONDER, v -> {
            if (!x.equals(id) || trouvee != null) return;
            sondages++;
            String src = "";
            try {
                String s = v == null ? "" : new org.json.JSONTokener(v).nextValue().toString();
                if (s.startsWith("{")) src = new JSONObject(s).optString("s", "");
            } catch (Exception e) { /* on réessaie */ }
            if (!src.startsWith("http")) {
                if (sondages < 20) { h.postDelayed(() -> sonder(x), 800); return; }
                echouer("ni la page du lecteur ni le réseau ne donnent la vidéo (page : " + (src.isEmpty() ? String.valueOf(v) : src)
                        + ") ; " + (apercu.isEmpty() ? "" : apercu + " ; ") + "demandé par le lecteur : " + vuesEnBref());
                return;
            }
            trouvee = src;
            saisir(x, src);
        });
    }

    static String hote(String u) {
        try { return new URL(u).getHost(); } catch (Exception e) { return "?"; }
    }

    // Hors du fil principal : le fichier, puis les images.
    void telechargerPuisExtraire(String x, String adresse, String agent, String temoins) {
        File video = new File(dossier, x + ".mp4");
        long t0 = System.currentTimeMillis();
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(adresse).openConnection();
            c.setInstanceFollowRedirects(true);
            c.setConnectTimeout(15000);
            c.setReadTimeout(30000);
            java.util.Map<String, String> e0 = entetes;
            if (e0 != null) for (java.util.Map.Entry<String, String> e : e0.entrySet())
                if (!e.getKey().equalsIgnoreCase("Range")) c.setRequestProperty(e.getKey(), e.getValue());
            c.setRequestProperty("User-Agent", agent);
            if (e0 == null || !e0.containsKey("Referer")) c.setRequestProperty("Referer", "https://www.tiktok.com/");
            if (temoins != null) c.setRequestProperty("Cookie", temoins);
            int code = c.getResponseCode();
            if (code / 100 != 2) { h.post(() -> echouer("TikTok refuse le fichier (HTTP " + code + ")")); return; }
            try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(video)) {
                byte[] buf = new byte[65536];
                int k;
                long total = 0;
                while ((k = in.read(buf)) > 0) {
                    out.write(buf, 0, k);
                    if ((total += k) > 200_000_000L) throw new Exception("vidéo trop lourde");
                }
            }
        } catch (Exception e) {
            String m = e.getMessage() == null ? e.toString() : e.getMessage();
            h.post(() -> echouer("téléchargement raté : " + m));
            return;
        }
        long msTele = System.currentTimeMillis() - t0;
        long poids = video.length();
        long t1 = System.currentTimeMillis();
        Extraits.Images im;
        Extraits.Son son;
        try {
            im = Extraits.images(video, dossier, x, IMAGES);
        } catch (Exception e) {
            String msg = e.getMessage() == null ? e.toString() : e.getMessage();
            h.post(() -> echouer("images non tirées de la vidéo : " + msg));
            return;
        }
        long msImages = System.currentTimeMillis() - t1;
        long t2 = System.currentTimeMillis();
        String erreurSon = "";
        try {
            son = Extraits.son(video, dossier, x, SECONDES_DE_SON);
        } catch (Exception e) {
            son = new Extraits.Son();   // sans le son, on regarde quand même
            erreurSon = e.getMessage() == null ? e.toString() : e.getMessage();
        }
        long msSon = System.currentTimeMillis() - t2;
        video.delete();
        if (im.fichiers.isEmpty()) { h.post(() -> echouer("aucune image tirée de la vidéo")); return; }
        Extraits.Son sonF = son;
        String errF = erreurSon;
        h.post(() -> donner(x, im, sonF, errF, poids, msTele, msImages, msSon));
    }

    void donner(String x, Extraits.Images im, Extraits.Son son, String erreurSon, long poids, long msTele, long msImages, long msSon) {
        if (!x.equals(id)) return;
        try {
            JSONObject o = new JSONObject();
            o.put("images", im.fichiers.size());
            o.put("sondees", im.sondees);
            o.put("duree", im.duree);
            o.put("son", son.secondes);
            o.put("tranches", son.tranches.size());
            if (!erreurSon.isEmpty()) o.put("erreurSon", erreurSon);
            o.put("poids", poids);
            o.put("msTele", msTele);
            o.put("msImages", msImages);
            o.put("msSon", msSon);
            o.put("msFilm", System.currentTimeMillis() - debut);
            retour.rendre(demande, "images", o.toString());
        } catch (Exception e) { /* rien */ }
        retour.rendre(demande, "etape", "Gemma regarde les " + im.fichiers.size() + " images"
                + (son.tranches.isEmpty() ? "" : String.format(java.util.Locale.FRANCE, " et écoute %.0f s de son", son.secondes)) + "…");
        String d = demande, c = consigne;
        IaLocale.Retour r = retour;
        // la suite (Gemma) n'a plus besoin du lecteur : on libère le regard, on rend la main au capteur
        id = null; demande = null; retour = null;
        capteur.mettreEnPause(false);
        IaLocale.regarder(ctx, d, c, im.fichiers, son.tranches, r);
    }

    void echouer(String raison) {
        if (id == null) return;
        String d = demande;
        IaLocale.Retour r = retour;
        id = null; demande = null; retour = null;
        wv.loadUrl("about:blank");
        capteur.mettreEnPause(false);
        r.rendre(d, "erreur", raison);
    }

    // une image (<numéro>-<k>) ou une tranche de son (<numéro>-son<k>.wav) du dernier regard
    WebResourceResponse reponse(String nom) {
        boolean son = nom.endsWith(".wav");
        String base = nom.replace(".wav", "").replaceAll("[^0-9a-z-]", "");
        File f = new File(dossier, base + (son ? ".wav" : ".jpg"));
        try {
            if (f.exists()) return new WebResourceResponse(son ? "audio/wav" : "image/jpeg", null, new FileInputStream(f));
        } catch (Exception e) { /* 404 */ }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }
}
