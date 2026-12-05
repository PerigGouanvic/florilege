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
        return PAGE + "?pardessus=1&r=" + Long.toString(System.currentTimeMillis(), 36);
    }

    // La place à laisser en haut, sous la pastille : mesurée sur l'écran, car la
    // fenêtre translucide peut commencer sous la barre d'état ou derrière elle.
    volatile int haut;   // en px CSS
    void mesurer() {
        int bas = getIntent().getIntExtra("bas", 0);
        if (bas <= 0 || vue == null) return;
        int[] l = new int[2];
        vue.getLocationOnScreen(l);
        haut = Math.round((bas - l[1]) / getResources().getDisplayMetrics().density) + 12;
        vue.evaluateJavascript("window.florilegeHaut && window.florilegeHaut(" + haut + ")", null);
    }

    @Override Object pont() { return new PontFil(); }

    class PontFil extends Pont {
        @JavascriptInterface
        public void fermer() { runOnUiThread(FilActivity.this::finish); }
        @JavascriptInterface
        public int haut() { return haut; }
    }

    @Override
    protected void onResume() {
        super.onResume();
        actuelle = this;
        if (vue != null) vue.post(this::mesurer);
    }

    // la fenêtre est posée : la mesure est sûre (la page la redemande si elle est née avant)
    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) mesurer();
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
