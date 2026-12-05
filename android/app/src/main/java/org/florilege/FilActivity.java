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

    // La fenêtre du fil commence elle-même sous la pastille (gravité en bas,
    // hauteur jusqu'à elle) : la page n'a plus de marge à deviner. Toucher au-dessus
    // (hors de la fenêtre) referme le fil, comme toucher le vide.
    volatile int haut = 6;   // la petite marge laissée en haut de la page, en px CSS

    @Override
    protected void onCreate(android.os.Bundle etat) {
        super.onCreate(etat);
        int bas = getIntent().getIntExtra("bas", 0);
        if (bas <= 0) return;
        float dp = getResources().getDisplayMetrics().density;
        int bord;   // le bas de la place offerte aux applications (au-dessus de la barre de navigation)
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            android.view.WindowMetrics wm = getWindowManager().getCurrentWindowMetrics();
            android.graphics.Insets nav = wm.getWindowInsets().getInsets(android.view.WindowInsets.Type.navigationBars());
            bord = wm.getBounds().height() - nav.bottom;
        } else {
            bord = getResources().getDisplayMetrics().heightPixels;
        }
        android.view.WindowManager.LayoutParams lp = getWindow().getAttributes();
        lp.gravity = android.view.Gravity.BOTTOM;
        lp.width = android.view.WindowManager.LayoutParams.MATCH_PARENT;
        lp.height = Math.max(Math.round(200 * dp), bord - bas - Math.round(8 * dp));
        getWindow().setAttributes(lp);
        setFinishOnTouchOutside(true);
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
