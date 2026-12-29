package org.florilege;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

// Le texte écrit dans une vidéo, du début à la fin : une image par seconde donne ses lignes, la même
// phrase revient sur plusieurs images, un sous-titre grandit mot à mot. On n'en garde qu'une fois
// chacune, dans l'ordre où elles paraissent. Pur (essai : outils/tests/TexteEcritEssai.java).
final class TexteEcrit {
    private static final class Ligne { String texte, plat; double vue; }
    private final List<Ligne> lignes = new ArrayList<>();
    private final String auteur;

    TexteEcrit(String auteur) { this.auteur = plat(auteur == null ? "" : auteur); }

    // les lettres et les chiffres seuls, sans accents ni majuscules
    static String plat(String s) {
        return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+", "");
    }

    // t : la seconde de l'image
    void ajouter(double t, List<String> lues) {
        for (String brute : lues) {
            String texte = brute.trim().replaceAll("\\s+", " "), p = plat(texte);
            if (p.length() < 2 || p.equals("tiktok") || p.equals("dtiktok")) continue;
            if (!auteur.isEmpty() && p.contains(auteur) && p.length() <= auteur.length() + 2) continue;   // le filigrane
            boolean connue = false;
            for (int k = lignes.size() - 1; k >= 0 && !connue; k--) {
                Ligne l = lignes.get(k);
                double depuis = t - l.vue;
                boolean longue = p.length() >= 12;
                if (l.plat.equals(p) || (longue && proches(l.plat, p))) {
                    if (!longue && depuis > 30) continue;   // un mot court redit bien plus tard compte encore
                    if (texte.length() > l.texte.length()) { l.texte = texte; l.plat = p; }
                    l.vue = t; connue = true;
                } else if (l.plat.contains(p) && (longue || depuis <= 5)) { l.vue = t; connue = true; }
                else if (p.contains(l.plat) && l.plat.length() >= 3 && depuis <= 3) { l.texte = texte; l.plat = p; l.vue = t; connue = true; }
            }
            if (connue) continue;
            Ligne n = new Ligne();
            n.texte = texte; n.plat = p; n.vue = t;
            lignes.add(n);
        }
    }

    // la même ligne, une ou deux lettres mal lues
    static boolean proches(String a, String b) {
        int n = Math.max(a.length(), b.length()), permis = n * 15 / 100;
        if (Math.abs(a.length() - b.length()) > permis) return false;
        int[] d = new int[b.length() + 1];
        for (int j = 0; j <= b.length(); j++) d[j] = j;
        for (int i = 1; i <= a.length(); i++) {
            int coin = d[0]; d[0] = i;
            for (int j = 1; j <= b.length(); j++) {
                int haut = d[j];
                d[j] = Math.min(Math.min(d[j] + 1, d[j - 1] + 1), coin + (a.charAt(i - 1) == b.charAt(j - 1) ? 0 : 1));
                coin = haut;
            }
        }
        return d[b.length()] <= permis;
    }

    String texte() {
        StringBuilder s = new StringBuilder();
        for (Ligne l : lignes) s.append(s.length() == 0 ? "" : "\n").append(l.texte);
        return s.toString();
    }
}
