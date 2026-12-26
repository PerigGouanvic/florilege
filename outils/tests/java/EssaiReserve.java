package org.florilege;

import java.util.Arrays;
import java.util.List;

// La réserve de DOI (ReserveEtat.java), sans téléphone. Données inventées. bash outils/tests/essai_reserve.sh
public class EssaiReserve {
    static int n;
    static void egal(Object a, Object b, String quoi) { n++; if (!String.valueOf(a).equals(String.valueOf(b))) throw new AssertionError(quoi + " : " + a + " au lieu de " + b); }
    static ReserveEtat.Champ ch(String cle, String nom, String texte) { return new ReserveEtat.Champ(cle, nom, texte); }

    public static void main(String[] x) {
        ReserveEtat r = new ReserveEtat();
        egal(Arrays.toString(r.ajouter(Arrays.asList("10.1/a", "10.1/b", "10.1/c", "10.1/A"))), "[3, 1, 0]", "ajoutés, déjà là");

        // quel champ : seulement celui qui se nomme DOI, tant qu'on n'a rien montré
        List<ReserveEtat.Champ> page = Arrays.asList(ch("q", "q Rechercher", ""), ch("req", "req Enter URL, PMID/DOI", ""));
        egal(r.choisir("exemple.org", page), 1, "le champ DOI");
        egal(r.choisir("exemple.org", page.subList(0, 1)), -1, "une recherche ordinaire");
        for (String s : new String[]{"que dois-je chercher", "doigt", "indoi"}) egal(r.choisir("e.org", Arrays.asList(ch("a", s, ""))), -1, s);
        for (String s : new String[]{"doi", "DOIs", "Identifiant (DOI)", "doi Input"}) egal(r.choisir("e.org", Arrays.asList(ch("a", s, ""))), 0, s);
        r.lieux.put("montre.org", "q");
        egal(r.choisir("montre.org", page), 0, "celui qu'on a montré, même si un autre se nomme DOI");
        r.site = "donne.org";
        egal(r.choisir("donne.org", page.subList(0, 1)), 0, "adresse donnée : le seul champ");
        egal(r.choisir("donne.org", Arrays.asList(ch("a", "nom", ""), ch("b", "ville", ""))), -1, "adresse donnée, deux champs sans DOI : on ne devine pas");
        egal(r.choisir("www2.donne.org", page), 1, "un sous-domaine du site");
        egal(r.choisir("exemple.org", page), -1, "un site est dit : rien ailleurs, même un champ DOI");
        egal(r.choisir("pasdonne.org", page), -1, "un nom qui finit pareil n'est pas le site");
        egal(r.choisir("montre.org", page), 0, "un champ montré avec la pastille compte toujours");
        egal(r.choisir(null, page), -1, "adresse inconnue");
        egal(ReserveEtat.lire(r.json().toString()).site, "donne.org", "le site est gardé");
        r.site = "";
        egal(r.choisir("exemple.org", page), 1, "site oublié : partout");

        // quand coller
        ReserveEtat.Geste RIEN = ReserveEtat.Geste.RIEN, COLLER = ReserveEtat.Geste.COLLER;
        String A = "https://e.org/", B = "https://e.org/resultat";
        long t = 1000000;
        egal(r.decider(A, ch("d", "doi", ""), false, t), COLLER, "vide");
        egal(r.decider(A, ch("d", "doi", "mon texte"), true, t), RIEN, "du texte à la personne");
        egal(r.decider(A, null, true, t), RIEN, "pas de champ");
        r.colle("10.1/a", A, t);
        egal(r.attente + " " + r.colles, "[10.1/b, 10.1/c] [10.1/a]", "au tampon");
        egal(r.decider(A, ch("d", "doi", ""), false, t + 1000), RIEN, "trop tôt");
        egal(r.decider(A, ch("d", "doi", "10.1/a"), true, t + 9000), RIEN, "le DOI attend encore d'être envoyé");
        egal(r.decider(B, ch("d", "doi", "10.1/a"), false, t + 9000), RIEN, "page suivante, sans y toucher");
        egal(r.decider(B, ch("d", "doi", "https://doi.org/10.1/A"), true, t + 9000), ReserveEtat.Geste.REMPLACER, "page suivante, touché");
        egal(r.decider(B, ch("d", "doi", "autre chose"), true, t + 9000), RIEN, "jamais le texte d'un autre");

        // rien ne se perd : remettre, garder, relire
        egal(r.remettre(""), "10.1/a", "le dernier");
        egal(r.attente, "[10.1/a, 10.1/b, 10.1/c]", "revenu en tête");
        r.colle("10.1/a", A, t); r.colle("10.1/b", A, t + 60000);
        ReserveEtat s = ReserveEtat.lire(r.json().toString());
        egal(s.attente + " " + s.colles + " " + s.lieux, "[10.1/c] [10.1/a, 10.1/b] {montre.org=q}", "relue pareille");
        egal(Arrays.toString(s.ajouter(Arrays.asList("10.1/B", "10.1/d"))), "[1, 0, 1]", "déjà collé : pas repris");
        egal(s.remettre("10.1/zzz"), null, "inconnu");
        s.toutRemettre();
        egal(s.attente + " " + s.colles, "[10.1/a, 10.1/b, 10.1/c, 10.1/d] []", "tous remis, dans l'ordre");
        egal(ReserveEtat.lire("{abîmé").attente, "[]", "illisible");

        // une page qui se vide toute seule ne brûle pas la réserve
        for (int k = 0; k < 3; k++) { String u = "https://e.org/" + k; egal(s.decider(u, ch("d", "doi", ""), false, t), COLLER, "rapide " + k); s.colle(s.attente.get(0), u, t); t += 4000; }
        egal(s.decider(A, ch("d", "doi", ""), false, t), ReserveEtat.Geste.TROP_VITE, "la quatrième s'arrête");
        s.pause = true;
        egal(s.decider(A, ch("d", "doi", ""), true, t + 60000), RIEN, "en pause");
        s.reprendre();
        egal(s.decider(A, ch("d", "doi", ""), true, t), COLLER, "reprise");

        // la personne efface : c'est non, et ça le reste (26 déc.)
        ReserveEtat v = new ReserveEtat();
        ReserveEtat.Geste EFFACE = ReserveEtat.Geste.EFFACE;
        v.ajouter(Arrays.asList("10.1/a", "10.1/b", "10.1/c", "10.1/d"));
        egal(v.decider(A, ch("d", "doi", ""), true, t), COLLER, "le premier");
        v.colle("10.1/a", A, t);
        for (long d : new long[]{3500, 9000, 60000, 3600000}) egal(v.decider(A, ch("d", "doi", ""), true, t + d), EFFACE, "effacé, " + d + " ms après : rien n'est recollé");
        egal(v.decider("e.org", ch("d", "doi", ""), true, t + 9000), EFFACE, "la même page, écrite autrement dans la barre");
        v.arreter();
        egal(v.decider(A, ch("d", "doi", ""), true, t + 9000), RIEN, "arrêtée");
        egal(v.decider(B, ch("d", "doi", ""), true, t + 9000), RIEN, "arrêtée, même sur une autre page");
        egal(Arrays.toString(v.ajouter(Arrays.asList("10.1/e"))) + v.pause, "[1, 0, 0]true", "une liste qui arrive ne la relance pas");
        egal(ReserveEtat.lire(v.json().toString()).decider(A, ch("d", "doi", ""), true, t + 9000), RIEN, "arrêtée, encore après un redémarrage");
        v.reprendre();
        egal(v.decider(A, ch("d", "doi", ""), false, t + 9000), COLLER, "relancée : le suivant, au même endroit");
        v.colle("10.1/b", A, t + 9000);
        egal(v.decider(B, ch("d", "doi", ""), false, t + 20000), COLLER, "la page d'après : le suivant, tout seul");
        // une application, sans adresse : jamais deux de suite sans qu'on le demande
        ReserveEtat w = new ReserveEtat();
        w.ajouter(Arrays.asList("10.1/a", "10.1/b", "10.1/c"));
        w.lieux.put("appli:org.exemple", "message");
        egal(w.choisir("appli:org.exemple", Arrays.asList(ch("titre", "Titre", ""))), -1, "le champ montré n'est pas là : pas un autre");
        w.colle("10.1/a", null, t);
        egal(w.decider(null, ch("message", "Message", ""), true, t + 60000), EFFACE, "le message envoyé ou effacé : on demande");
        System.out.println("réserve : ok (" + n + " vérifications)");
    }
}
