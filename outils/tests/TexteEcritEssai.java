package org.florilege;

import java.util.Arrays;

// Essai de TexteEcrit (lire une vidéo en entier), sans Android :
//   javac -d /tmp/te android/app/src/main/java/org/florilege/TexteEcrit.java outils/tests/TexteEcritEssai.java
//   java -cp /tmp/te org.florilege.TexteEcritEssai
public class TexteEcritEssai {
    static void egal(String a, String b) { if (!a.equals(b)) throw new AssertionError("\n" + a + "\n≠\n" + b); }
    public static void main(String[] x) {
        TexteEcrit t = new TexteEcrit("potager.bleu");
        t.ajouter(0, Arrays.asList("TikTok", "@potager.bleu", "Trois choses à savoir"));
        t.ajouter(1, Arrays.asList("Trois choses à savoir", "1. La terre"));
        t.ajouter(2, Arrays.asList("Trois ch0ses à savoir", "1. La terre doit être"));
        t.ajouter(3, Arrays.asList("1. La terre doit être tiède"));
        t.ajouter(4, Arrays.asList("2. On sème au printemps"));
        t.ajouter(60, Arrays.asList("On sème au printemps", "tiède", "FIN"));
        egal(t.texte(), "Trois choses à savoir\n1. La terre doit être tiède\n2. On sème au printemps\ntiède\nFIN");
        TexteEcrit v = new TexteEcrit("");
        v.ajouter(0, Arrays.asList("oui"));
        v.ajouter(1, Arrays.asList("oui"));
        v.ajouter(50, Arrays.asList("oui"));
        egal(v.texte(), "oui\noui");
        System.out.println("le texte écrit dans une vidéo : tout passe");
    }
}
