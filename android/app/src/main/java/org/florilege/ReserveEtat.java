package org.florilege;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

// La réserve, sans Android : ce qui attend d'être collé, ce qui l'a été (le tampon), où, et
// quand coller. Reserve.java fait les gestes. Essai : outils/tests/essai_reserve.sh.
final class ReserveEtat {
    static final long REPOS = 3000;      // jamais deux collages à moins de 3 s
    static final long RAPIDE = 8000;     // trois de suite à moins de 8 s : la page se vide toute seule, on s'arrête
    static final int TROP = 3;

    enum Geste { RIEN, COLLER, REMPLACER, TROP_VITE, EFFACE }

    // un champ de saisie de la page : sa clé (l'id, sinon l'indice), ce qui le nomme, ce qu'il contient
    static final class Champ {
        final String cle, nom, texte;
        Champ(String cle, String nom, String texte) { this.cle = cle == null ? "" : cle; this.nom = nom == null ? "" : nom; this.texte = texte == null ? "" : texte.trim(); }
    }

    final List<String> attente = new ArrayList<>();
    final List<String> colles = new ArrayList<>();              // le tampon, le plus récent à la fin
    final Map<String, String> lieux = new LinkedHashMap<>();    // l'hôte (ou « appli:paquet ») → la clé du champ, ou ""
    String site = "";   // « Flora, pour la suite, le site sera … » : l'hôte où coller, et nulle part ailleurs ; vide : partout
    boolean pause;
    boolean arret;   // arrêtée par la personne (dit, touché, ou texte effacé) : seule une demande claire la relance
    // depuis le dernier collage ; pas gardé d'une fois à l'autre
    long dernierT;
    String adresseCollee;
    boolean quittee;   // la page a changé d'adresse depuis
    int rapides;

    static ReserveEtat lire(String json) {
        ReserveEtat r = new ReserveEtat();
        try {
            JSONObject o = new JSONObject(json == null ? "{}" : json);
            liste(o.optJSONArray("attente"), r.attente);
            liste(o.optJSONArray("colles"), r.colles);
            JSONObject l = o.optJSONObject("lieux");
            if (l != null) for (java.util.Iterator<String> i = l.keys(); i.hasNext(); ) { String k = i.next(); r.lieux.put(k, l.optString(k)); }
            r.site = o.optString("site");
            r.pause = o.optBoolean("pause");
            r.arret = o.optBoolean("arret");
        } catch (Exception e) { /* illisible : vide */ }
        return r;
    }
    static void liste(JSONArray a, List<String> l) {
        for (int k = 0; a != null && k < a.length(); k++) { String s = a.optString(k).trim(); if (!s.isEmpty()) l.add(s); }
    }
    JSONObject json() {
        JSONObject o = new JSONObject();
        try {
            o.put("attente", new JSONArray(attente));
            o.put("colles", new JSONArray(colles));
            o.put("lieux", new JSONObject(lieux));
            o.put("site", site);
            o.put("pause", pause);
            o.put("arret", arret);
        } catch (Exception e) { /* rien */ }
        return o;
    }

    static int place(List<String> l, String d) {
        for (int k = 0; k < l.size(); k++) if (l.get(k).equalsIgnoreCase(d)) return k;
        return -1;
    }
    // rend { ajoutés, déjà en attente, déjà collés } ; un élément n'est jamais dans les deux listes
    int[] ajouter(List<String> neufs) {
        int[] n = {0, 0, 0};
        for (String d : neufs) {
            if (place(attente, d) >= 0) n[1]++;
            else if (place(colles, d) >= 0) n[2]++;
            else { attente.add(d); n[0]++; }
        }
        if (n[0] > 0 && !arret) reprendre();   // une liste qui arrive ne relance pas ce que la personne a arrêté
        return n;
    }
    void reprendre() { pause = arret = false; rapides = 0; quittee = true; }
    void arreter() { pause = arret = true; }

    void colle(String d, String adresse, long t) {
        int k = place(attente, d);
        if (k < 0) return;
        colles.add(attente.remove(k));
        rapides = dernierT > 0 && t - dernierT < RAPIDE ? rapides + 1 : 1;
        dernierT = t;
        adresseCollee = adresse;
        quittee = false;
    }
    // du tampon à la tête de la réserve ; d vide : le dernier collé
    String remettre(String d) {
        int k = d == null || d.isEmpty() ? colles.size() - 1 : place(colles, d);
        if (k < 0) return null;
        String x = colles.remove(k);
        attente.add(0, x);
        return x;
    }
    void toutRemettre() { attente.addAll(0, colles); colles.clear(); }

    boolean surLeSite(String lieu) { return !site.isEmpty() && lieu != null && (lieu.equals(site) || lieu.endsWith("." + site)); }

    // Le champ qui s'y prête, ou -1. Là où on l'a montré (la pastille lâchée dessus) : celui-là.
    // Sur le site qu'on a dit : celui qui se nomme DOI, sinon le seul de la page.
    // Ailleurs : seulement un champ qui se nomme DOI, et rien du tout si un site a été dit.
    int choisir(String lieu, List<Champ> champs) {
        String cle = lieu == null ? null : lieux.get(lieu);
        if (cle != null && !cle.isEmpty())
            for (int k = 0; k < champs.size(); k++) if (champs.get(k).cle.equals(cle)) return k;
        if (!site.isEmpty() && !surLeSite(lieu) && cle == null) return -1;
        for (int k = 0; k < champs.size(); k++) if (NOM.matcher(champs.get(k).nom).find()) return k;
        // montré, mais ce champ-là n'est pas sur cette page : on n'en prend pas un autre
        return ((cle != null && cle.isEmpty()) || surLeSite(lieu)) && champs.size() == 1 ? 0 : -1;
    }
    static final java.util.regex.Pattern NOM = java.util.regex.Pattern.compile("(?<!\\p{L})(?:[Dd][Oo][Ii]|DOIs)(?!\\p{L})");   // pas « dois »

    // la même page, que la barre montre « https:// » ou non, avec ou sans son ancre
    static String page(String a) { return a.trim().toLowerCase(Locale.ROOT).replaceFirst("^https?://", "").replaceFirst("^www\\.", "").replaceFirst("#.*$", "").replaceFirst("/$", ""); }

    // Vide, sur la page même où l'on vient de coller : la personne a effacé (Perig, 26 déc. : « J'ai perdu
    // l'usage des cases de saisie, Flora n'arrêtait pas de me coller des choses »). On s'arrête ; le suivant
    // se colle si elle le demande, ou sur la page d'après.
    // Vide, ailleurs : on colle. Un DOI du tampon y est encore, la page a changé depuis et on vient de
    // toucher le champ : on le remplace. Tout autre texte est à la personne : on n'y touche pas.
    Geste decider(String adresse, Champ c, boolean touche, long maintenant) {
        if (adresse != null && adresseCollee != null && !page(adresse).equals(page(adresseCollee))) quittee = true;
        if (pause || attente.isEmpty() || c == null || maintenant - dernierT < REPOS) return Geste.RIEN;
        if (c.texte.isEmpty()) return dernierT > 0 && !quittee ? Geste.EFFACE : rapides >= TROP && maintenant - dernierT < RAPIDE ? Geste.TROP_VITE : Geste.COLLER;
        if (touche && quittee) {
            String t = c.texte.toLowerCase(Locale.ROOT);
            for (String d : colles) if (t.contains(d.toLowerCase(Locale.ROOT))) return Geste.REMPLACER;
        }
        return Geste.RIEN;
    }
}
