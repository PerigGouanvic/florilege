package org.florilege;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

// Les rangées de boutons d'un menu, d'après la place de chaque bouton à l'écran. Le menu Partager de
// TikTok en a trois : les destinataires en haut, les applications, puis les options (Perig, 29 déc. :
// « elle fait défiler les destinataires plutôt que les options qui sont […] à la troisième ligne »).
// On ne fait défiler que celles du bas, en commençant par la dernière, jamais les destinataires.
// Pur (essai : outils/tests/RangeesEssai.java).
final class Rangees {
    static final class Bouton {
        final String nom; final int x, y;   // le milieu
        Bouton(String nom, int x, int y) { this.nom = nom; this.x = x; this.y = y; }
    }
    static final class Rangee {
        int y;
        final List<Bouton> boutons = new ArrayList<>();
        String noms() {
            StringBuilder s = new StringBuilder();
            for (Bouton b : boutons) s.append(s.length() == 0 ? "" : " · ").append(b.nom);
            return s.toString();
        }
    }
    // la barre d'en bas de TikTok, derrière le menu
    static final Pattern BARRE = Pattern.compile("(?i)^(accueil|boutique|cr[ée]er|messages?|profil|communaut[ée]|ami\\(?e?\\)?s|home|shop|create|inbox|profile|friends)\\b.*");
    // ce qui ne se trouve que dans la rangée des applications ou des options
    static final Pattern CONNUS = Pattern.compile("(?i)(copier|copy|whatsapp|messenger|sms|e-?mail|facebook|instagram|telegram|republier|repost|signaler|report|int[ée]ress|duo|duet|collage|stitch|vitesse|speed|sous-titres|captions|diffuser|cast|gif|story|statut|enregistrer|save|t[ée]l[ée]charger|download|plus|more|traduction|translat|pourquoi|why|fond d|wallpaper|autoscroll|d[ée]filement|qualit[ée]|promouvoir|promote)");

    // Des boutons à la même hauteur (à `tolerance` près), au moins trois ; celles du bas d'abord,
    // sans la barre de navigation. Des noms connus (français, anglais) disent lesquelles : deux au plus.
    // Dans une autre langue, la place décide : tout sauf la plus haute, qui est celle des destinataires.
    static List<Rangee> aDefiler(List<Bouton> boutons, int tolerance) {
        List<Rangee> toutes = new ArrayList<>();
        List<Bouton> l = new ArrayList<>(boutons);
        l.sort((a, b) -> b.y - a.y);
        for (Bouton b : l) {
            Rangee r = toutes.isEmpty() ? null : toutes.get(toutes.size() - 1);
            if (r == null || Math.abs(r.y - b.y) > tolerance) { r = new Rangee(); r.y = b.y; toutes.add(r); }
            boolean double_ = false;
            for (Bouton q : r.boutons) if (q.nom.equals(b.nom) && Math.abs(q.x - b.x) <= tolerance) double_ = true;
            if (!double_) r.boutons.add(b);
        }
        List<Rangee> connues = new ArrayList<>(), autres = new ArrayList<>();
        for (Rangee r : toutes) {
            r.boutons.sort((a, b) -> a.x - b.x);
            int barre = 0, connus = 0;
            for (Bouton b : r.boutons) { if (BARRE.matcher(b.nom).matches()) barre++; if (CONNUS.matcher(b.nom).find()) connus++; }
            if (r.boutons.size() < 3 || barre >= 2) continue;
            autres.add(r);
            if (connus > 0 && connues.size() < 2) connues.add(r);
        }
        if (!connues.isEmpty()) return connues;
        if (!autres.isEmpty()) autres.remove(autres.size() - 1);
        return autres.size() > 3 ? new ArrayList<>(autres.subList(0, 3)) : autres;
    }
}
