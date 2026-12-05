package org.florilege;

import android.webkit.JavascriptInterface;

// Le fil de Flora par-dessus l'écran, ouvert d'un toucher sur la pastille
// (Pastille.java) : la même conversation que la bulle (bulle.html), mais
// transparente, comme sur la carte ; on voit l'application en cours derrière.
// La pastille monte en haut à gauche et reste visible : c'est d'elle qu'il
// s'agit. La toucher de nouveau, toucher le vide ou Retour referme le fil ;
// quitter pour une autre application aussi (le fil ne reste pas ouvert caché).
public class FilActivity extends BulleActivity {
    static FilActivity actuelle;

    static void refermer() {
        FilActivity f = actuelle;
        if (f != null) f.runOnUiThread(f::finish);
    }

    @Override int fond() { return 0x00000000; }

    @Override String adresse() {
        int haut = getIntent().getIntExtra("haut", 72);
        return PAGE + "?pardessus=1&haut=" + haut + "&r=" + Long.toString(System.currentTimeMillis(), 36);
    }

    @Override Object pont() { return new PontFil(); }

    class PontFil extends Pont {
        @JavascriptInterface
        public void fermer() { runOnUiThread(FilActivity.this::finish); }
    }

    @Override
    protected void onResume() {
        super.onResume();
        actuelle = this;
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (isFinishing()) Pastille.filFerme();   // la pastille regagne sa place sans attendre
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (!isFinishing()) finish();
    }

    @Override
    protected void onDestroy() {
        if (actuelle == this) actuelle = null;
        Pastille.filFerme();
        super.onDestroy();
    }
}
