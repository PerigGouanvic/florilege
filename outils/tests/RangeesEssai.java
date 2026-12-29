package org.florilege;

import java.util.ArrayList;
import java.util.List;

// Essai de Rangees (le menu Partager), sans Android :
//   javac -encoding UTF-8 -d /tmp/te android/app/src/main/java/org/florilege/{Rangees,MotsTikTok}.java outils/tests/RangeesEssai.java
//   java -cp /tmp/te org.florilege.RangeesEssai
public class RangeesEssai {
    static void ligne(List<Rangees.Bouton> l, int y, String... noms) { int x = 100; for (String n : noms) { l.add(new Rangees.Bouton(n, x, y + (x / 100) % 3)); x += 200; } }
    static void vrai(boolean b, String m) { if (!b) throw new AssertionError(m); }
    public static void main(String[] a) {
        List<Rangees.Bouton> l = new ArrayList<>();
        ligne(l, 1300, "Alice Untel", "Bob", "Camille", "Dominique");
        ligne(l, 1600, "Republier", "Copier le lien", "WhatsApp", "SMS");
        ligne(l, 1900, "Signaler", "Pas intéressé", "Duo", "Collage");
        ligne(l, 2250, "Accueil", "Boutique", "Créer", "Messages", "Profil");
        List<Rangees.Rangee> r = Rangees.aDefiler(l, 40);
        vrai(r.size() == 2, "deux rangées");
        vrai(r.get(0).noms().startsWith("Signaler"), "les options d'abord : " + r.get(0).noms());
        vrai(r.get(1).noms().startsWith("Republier"), "puis les applications");
        l.clear();
        ligne(l, 1300, "Alice Untel", "Bob", "Camille");
        vrai(Rangees.aDefiler(l, 40).isEmpty(), "jamais les destinataires seuls");
        // en japonais : aucun nom connu, la place décide
        l.clear();
        ligne(l, 1300, "花子", "太郎", "次郎");
        ligne(l, 1600, "再投稿", "リンク", "メール");
        ligne(l, 1900, "報告", "興味なし", "デュエット");
        r = Rangees.aDefiler(l, 40);
        vrai(r.size() == 2 && r.get(0).noms().startsWith("報告"), "le bas d'abord, sans les destinataires");
        // les mots, dans quelques langues ; et ceux qu'il ne faut pas prendre
        for (String m : new String[] { "Enregistrer la vidéo", "Télécharger", "Save video", "Guardar vídeo", "Salvar vídeo", "Salva video", "Video speichern", "Videoyu kaydet", "Сохранить видео", "動画を保存", "동영상 저장", "保存视频", "حفظ الفيديو" })
            vrai(MotsTikTok.ENREGISTRER.matcher(m).find(), m);
        for (String m : new String[] { "Enregistrements", "Ajouter aux favoris", "Copier le lien", "Partager", "Son enregistré", "Save to favorites" })
            vrai(!MotsTikTok.ENREGISTRER.matcher(m).find(), "pas " + m);
        for (String m : new String[] { "Partager la vidéo. 12 partages", "Share video", "Compartir vídeo", "Compartilhar", "Condividi", "Video teilen", "Поделиться", "シェア", "分享", "Dela" })
            vrai(MotsTikTok.PARTAGER.matcher(m).find(), m);
        for (String m : new String[] { "Modèle", "Delphine", "Commenter", "Delizioso" }) vrai(!MotsTikTok.PARTAGER.matcher(m).find(), "pas " + m);
        for (String m : new String[] { "Copier le lien", "Copy link", "Copiar enlace", "Link kopieren", "リンクをコピー" }) vrai(MotsTikTok.COPIER.matcher(m).find(), m);
        System.out.println("les rangees du menu : tout passe");
    }
}
