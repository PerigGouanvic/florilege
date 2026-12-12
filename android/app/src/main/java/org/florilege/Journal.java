package org.florilege;

import android.content.Context;
import android.view.ViewGroup;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;

// Le journal des plantages (Perig, 12 déc. : « L'application Florilège s'est fermée, car elle
// comporte un bogue », et rien d'autre à voir ; pas de console sur le téléphone). Ce qui fait
// tomber l'application est noté dans un fichier, avant qu'elle tombe : une exception que rien
// n'attrape (dans n'importe quel fil, d'une activité ou d'un service), ou le moteur des pages
// qui s'arrête (une WebView qui plante, ou qu'Android arrête faute de mémoire : sans réponse,
// toute l'application tomberait avec lui). La page le prend au retour (pont plantages) et
// Flora le dit, à copier dans une séance.
final class Journal {
    private Journal() { }
    static final String FICHIER = "plantages.json";
    static final int MAX = 8, MAX_TRACE = 6000;

    // une fois, au démarrage du processus (Appli)
    static void installer(Context c) {
        final Context app = c.getApplicationContext();
        Thread.UncaughtExceptionHandler avant = Thread.getDefaultUncaughtExceptionHandler();
        if (avant instanceof Gardien) return;
        Thread.setDefaultUncaughtExceptionHandler(new Gardien(app, avant));
    }

    static final class Gardien implements Thread.UncaughtExceptionHandler {
        final Context app;
        final Thread.UncaughtExceptionHandler avant;
        Gardien(Context app, Thread.UncaughtExceptionHandler avant) { this.app = app; this.avant = avant; }
        @Override public void uncaughtException(Thread t, Throwable e) {
            try { noter(app, "exception", "dans le fil « " + t.getName() + " »", trace(e)); } catch (Throwable x) { /* rien de plus */ }
            if (avant != null) avant.uncaughtException(t, e);
            else { android.os.Process.killProcess(android.os.Process.myPid()); System.exit(10); }
        }
    }

    static String trace(Throwable e) {
        StringWriter s = new StringWriter();
        e.printStackTrace(new PrintWriter(s));
        String t = s.toString();
        return t.length() > MAX_TRACE ? t.substring(0, MAX_TRACE) + "\n…" : t;
    }

    // écrit tout de suite (le processus va peut-être s'arrêter) ; garde les MAX derniers
    static synchronized void noter(Context c, String genre, String ou, String detail) {
        try {
            JSONArray a = lire(c);
            JSONObject o = new JSONObject();
            o.put("t", System.currentTimeMillis());
            o.put("genre", genre);
            o.put("ou", ou);
            o.put("detail", detail);
            o.put("appli", Version.DATE);
            o.put("android", android.os.Build.VERSION.SDK_INT);
            a.put(o);
            JSONArray b = new JSONArray();
            for (int k = Math.max(0, a.length() - MAX); k < a.length(); k++) b.put(a.get(k));
            try (FileOutputStream f = new FileOutputStream(new File(c.getFilesDir(), FICHIER))) {
                f.write(b.toString().getBytes(StandardCharsets.UTF_8));
                f.getFD().sync();
            }
        } catch (Throwable x) { /* tant pis */ }
    }
    static JSONArray lire(Context c) {
        try {
            File f = new File(c.getFilesDir(), FICHIER);
            if (!f.exists()) return new JSONArray();
            byte[] o = new byte[(int) Math.min(f.length(), 200000)];
            try (java.io.FileInputStream i = new java.io.FileInputStream(f)) {
                int n = 0;
                for (int r; n < o.length && (r = i.read(o, n, o.length - n)) > 0; ) n += r;
            }
            return new JSONArray(new String(o, StandardCharsets.UTF_8));
        } catch (Throwable x) { return new JSONArray(); }
    }
    // pour la page : ce qui a été noté depuis la dernière fois (JSON), puis effacé
    static synchronized String prendre(Context c) {
        String s = lire(c).toString();
        new File(c.getFilesDir(), FICHIER).delete();
        return s;
    }

    // Le moteur des pages s'est arrêté : noté, la WebView retirée et détruite (elle ne peut plus
    // servir), et l'application continue. Rend true (pour onRenderProcessGone).
    static boolean moteurArrete(Context c, WebView v, RenderProcessGoneDetail d, String ou) {
        boolean plante = d != null && d.didCrash();
        noter(c, "moteur", ou, plante ? "le moteur des pages a planté"
                : "le moteur des pages a été arrêté par Android (faute de mémoire, sans doute)");
        try {
            if (v.getParent() instanceof ViewGroup) ((ViewGroup) v.getParent()).removeView(v);
            v.destroy();
        } catch (Throwable x) { /* déjà partie */ }
        return true;
    }
}
