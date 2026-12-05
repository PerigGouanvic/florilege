package org.florilege;

import android.webkit.JavascriptInterface;

// Le fil de Flora par-dessus l'écran, ouvert d'un toucher sur la pastille
// (Pastille.java) : la même conversation que la bulle (bulle.html), mais
// transparente, comme sur la carte ; on voit l'application en cours derrière.
// Toucher le vide, ✕ ou Retour le referme. La pastille se cache tant qu'il est là.
public class FilActivity extends BulleActivity {
    @Override int fond() { return 0x00000000; }

    @Override String adresse() {
        return PAGE + "?pardessus=1&r=" + Long.toString(System.currentTimeMillis(), 36);
    }

    @Override Object pont() { return new PontFil(); }

    class PontFil extends Pont {
        @JavascriptInterface
        public void fermer() { runOnUiThread(FilActivity.this::finish); }
    }

    @Override
    protected void onResume() {
        super.onResume();
        Pastille.cacher(true);
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (!MainActivity.devant) Pastille.cacher(false);
    }
}
