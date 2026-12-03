package org.florilege;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;

// Le dossier de sauvegarde, choisi une fois par la personne (par exemple
// Documents/Florilège). Android efface tout ce que l'application garde chez
// elle quand on la désinstalle, mais pas ce dossier : on y range les captures
// au fur et à mesure, et la sauvegarde de la page (écrits, fil de Flora, plis,
// export, versos). Après une réinstallation, on redésigne le même dossier et
// tout revient.
final class Dossier {
    static final int CHOIX = 3;
    static final String SAUVEGARDE = "florilege-sauvegarde.json";

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("florilege", Context.MODE_PRIVATE); }

    static Uri arbre(Context c) {
        String s = prefs(c).getString("dossier", null);
        if (s == null) return null;
        Uri u = Uri.parse(s);
        // la permission a pu disparaître (réinstallation)
        for (android.content.UriPermission p : c.getContentResolver().getPersistedUriPermissions())
            if (p.getUri().equals(u) && p.isWritePermission()) return u;
        return null;
    }

    static void choisir(Activity a) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        a.startActivityForResult(i, CHOIX);
    }

    // rend vrai si le dossier est retenu
    static boolean retenir(Context c, Intent donnees) {
        if (donnees == null || donnees.getData() == null) return false;
        Uri u = donnees.getData();
        try {
            c.getContentResolver().takePersistableUriPermission(u,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        } catch (Exception e) { return false; }
        prefs(c).edit().putString("dossier", u.toString()).apply();
        return true;
    }

    static void copier(InputStream i, OutputStream o) throws java.io.IOException {
        byte[] t = new byte[64 * 1024];
        for (int n; (n = i.read(t)) > 0; ) o.write(t, 0, n);
    }

    // ─── Fichiers dans l'arbre ───────────────────────────────────────────
    static String idRacine(Uri arbre) { return DocumentsContract.getTreeDocumentId(arbre); }

    // l'identifiant d'un enfant direct, ou null
    static String enfant(ContentResolver cr, Uri arbre, String idParent, String nom) {
        Uri liste = DocumentsContract.buildChildDocumentsUriUsingTree(arbre, idParent);
        try (Cursor k = cr.query(liste, new String[]{
                DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME}, null, null, null)) {
            if (k == null) return null;
            while (k.moveToNext()) if (nom.equals(k.getString(1))) return k.getString(0);
        } catch (Exception e) { /* rien */ }
        return null;
    }

    static Set<String> noms(ContentResolver cr, Uri arbre, String idParent) {
        Set<String> s = new HashSet<>();
        Uri liste = DocumentsContract.buildChildDocumentsUriUsingTree(arbre, idParent);
        try (Cursor k = cr.query(liste, new String[]{DocumentsContract.Document.COLUMN_DISPLAY_NAME}, null, null, null)) {
            if (k != null) while (k.moveToNext()) s.add(k.getString(0));
        } catch (Exception e) { /* rien */ }
        return s;
    }

    static String sousDossier(ContentResolver cr, Uri arbre, String nom) throws Exception {
        String racine = idRacine(arbre);
        String id = enfant(cr, arbre, racine, nom);
        if (id != null) return id;
        Uri u = DocumentsContract.createDocument(cr, DocumentsContract.buildDocumentUriUsingTree(arbre, racine),
                DocumentsContract.Document.MIME_TYPE_DIR, nom);
        if (u == null) throw new Exception("dossier impossible");
        return DocumentsContract.getDocumentId(u);
    }

    static OutputStream ecrire(ContentResolver cr, Uri arbre, String idParent, String nom, String mime) throws Exception {
        String id = enfant(cr, arbre, idParent, nom);
        Uri u = id != null ? DocumentsContract.buildDocumentUriUsingTree(arbre, id)
                : DocumentsContract.createDocument(cr, DocumentsContract.buildDocumentUriUsingTree(arbre, idParent), mime, nom);
        if (u == null) throw new Exception("fichier impossible");
        return cr.openOutputStream(u, "wt");
    }

    // ─── Ce que la page et le capteur demandent ─────────────────────────
    static synchronized void ecrireSauvegarde(Context c, String json) {
        Uri a = arbre(c);
        if (a == null) return;
        ContentResolver cr = c.getContentResolver();
        try (OutputStream o = ecrire(cr, a, idRacine(a), SAUVEGARDE, "application/json")) {
            o.write(json.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) { /* la prochaine fois */ }
    }

    static String lireSauvegarde(Context c) {
        Uri a = arbre(c);
        if (a == null) return null;
        ContentResolver cr = c.getContentResolver();
        String id = enfant(cr, a, idRacine(a), SAUVEGARDE);
        if (id == null) return null;
        try (InputStream i = cr.openInputStream(DocumentsContract.buildDocumentUriUsingTree(a, id))) {
            java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream(); copier(i, b); return b.toString("UTF-8");
        } catch (Exception e) { return null; }
    }

    // une capture qui vient d'être faite : copiée dans le dossier
    static synchronized void copierCapture(Context c, File f) {
        Uri a = arbre(c);
        if (a == null) return;
        ContentResolver cr = c.getContentResolver();
        try {
            String cap = sousDossier(cr, a, "captures");
            try (OutputStream o = ecrire(cr, a, cap, f.getName(), "image/jpeg"); InputStream i = new FileInputStream(f)) {
                copier(i, o);
            }
        } catch (Exception e) { /* la prochaine synchronisation */ }
    }

    // une image gardée (partage, presse-papiers, fleur) : copiée dans le dossier
    static synchronized void copierImage(Context c, File f) {
        Uri a = arbre(c);
        if (a == null) return;
        ContentResolver cr = c.getContentResolver();
        try {
            String sous = sousDossier(cr, a, "images");
            if (enfant(cr, a, sous, f.getName()) != null) return;   // le nom est l'empreinte : déjà là
            try (OutputStream o = ecrire(cr, a, sous, f.getName(), Images.mime(f.getName())); InputStream i = new FileInputStream(f)) {
                copier(i, o);
            }
        } catch (Exception e) { /* la prochaine synchronisation */ }
    }

    // Dans les deux sens : ce qui manque au dossier y est copié, ce qui manque
    // au téléphone (après une réinstallation) en revient. Les captures et les
    // images gardées. Rend le nombre de fichiers revenus.
    static synchronized int synchroniser(Context c, File local) {
        Uri a = arbre(c);
        if (a == null) return 0;
        ContentResolver cr = c.getContentResolver();
        int revenues = 0;
        try { revenues += synchroniserSous(c, cr, a, "captures", local, true); }
        catch (Exception e) { /* à moitié fait : la prochaine fois finira */ }
        try { revenues += synchroniserSous(c, cr, a, "images", Images.dossier(c), false); }
        catch (Exception e) { /* idem */ }
        return revenues;
    }

    static int synchroniserSous(Context c, ContentResolver cr, Uri a, String sous, File local, boolean jpgSeuls) throws Exception {
        int revenues = 0;
        String cap = sousDossier(cr, a, sous);
        Set<String> dehors = noms(cr, a, cap);
        String[] ici = local.list();
        Set<String> dedans = new HashSet<>();
        if (ici != null) for (String n : ici) if (garde(n, jpgSeuls)) dedans.add(n);
        Uri listeCap = DocumentsContract.buildChildDocumentsUriUsingTree(a, cap);
        try (Cursor k = cr.query(listeCap, new String[]{
                DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME}, null, null, null)) {
            if (k != null) while (k.moveToNext()) {
                String nom = k.getString(1);
                if (nom == null || !garde(nom, jpgSeuls) || dedans.contains(nom)) continue;
                File tmp = new File(local, nom + ".tmp");
                try (InputStream i = cr.openInputStream(DocumentsContract.buildDocumentUriUsingTree(a, k.getString(0)));
                     OutputStream o = new FileOutputStream(tmp)) {
                    copier(i, o);
                }
                if (tmp.renameTo(new File(local, nom))) revenues++;
            }
        }
        Uri parent = DocumentsContract.buildDocumentUriUsingTree(a, cap);
        for (String nom : dedans) {
            if (dehors.contains(nom)) continue;
            // absent du dossier : on le crée sans chercher (des milliers de fichiers)
            Uri u = DocumentsContract.createDocument(cr, parent, jpgSeuls ? "image/jpeg" : Images.mime(nom), nom);
            if (u == null) continue;
            try (OutputStream o = cr.openOutputStream(u, "wt"); InputStream i = new FileInputStream(new File(local, nom))) {
                copier(i, o);
            }
        }
        return revenues;
    }

    static boolean garde(String nom, boolean jpgSeuls) {
        if (nom.endsWith(".tmp")) return false;
        return jpgSeuls ? nom.endsWith(".jpg") : nom.matches("[0-9a-f]{32}\\.[a-z]{3,4}");
    }
}
