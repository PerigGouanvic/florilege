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
        sousLaPastille(this, getIntent().getIntExtra("bas", 0));
    }

    // Une fenêtre d'activité posée sous la pastille (et sa rangée) jusqu'en bas ;
    // toucher au-dessus la referme. Partagé avec EspaceActivity.
    static void sousLaPastille(android.app.Activity a, int bas) {
        if (bas <= 0) return;
        float dp = a.getResources().getDisplayMetrics().density;
        int bord;   // le bas de la place offerte aux applications (au-dessus de la barre de navigation)
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            android.view.WindowMetrics wm = a.getWindowManager().getCurrentWindowMetrics();
            android.graphics.Insets nav = wm.getWindowInsets().getInsets(android.view.WindowInsets.Type.navigationBars());
            bord = wm.getBounds().height() - nav.bottom;
        } else {
            bord = a.getResources().getDisplayMetrics().heightPixels;
        }
        android.view.WindowManager.LayoutParams lp = a.getWindow().getAttributes();
        lp.gravity = android.view.Gravity.BOTTOM;
        lp.width = android.view.WindowManager.LayoutParams.MATCH_PARENT;
        lp.height = Math.max(Math.round(200 * dp), bord - bas - Math.round(8 * dp));
        a.getWindow().setAttributes(lp);
        a.setFinishOnTouchOutside(true);
    }

    @Override Object pont() { return new PontFil(); }

    class PontFil extends Pont {
        @JavascriptInterface
        public void fermer() { runOnUiThread(FilActivity.this::finish); }
        @JavascriptInterface
        public int haut() { return haut; }
        // les conversations qui résonnent avec le lasso : autant de pastilles (l'espace qui parle)
        @JavascriptInterface
        public void resultats(String json) { Pastille.recevoirResultats(json); }
        // le haut de la page à l'écran, en pixels de l'écran (-1 : on ne sait pas) : la saisie
        // d'un lemme se pose sous le passage entouré, dont la Liseuse donne la place à l'écran
        @JavascriptInterface
        public int origine() {
            final int[] xy = {-1, -1};
            final java.util.concurrent.CountDownLatch fait = new java.util.concurrent.CountDownLatch(1);
            runOnUiThread(() -> {
                try { if (vue != null && vue.isAttachedToWindow()) vue.getLocationOnScreen(xy); } catch (Throwable e) { /* on ne sait pas */ }
                fait.countDown();
            });
            try { fait.await(300, java.util.concurrent.TimeUnit.MILLISECONDS); } catch (InterruptedException e) { return -1; }
            return xy[1];
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        actuelle = this;
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (isFinishing()) Pastille.vueFermee(Pastille.FIL);   // la pastille regagne sa place sans attendre
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (!isFinishing()) finish();
    }

    @Override
    protected void onDestroy() {
        if (actuelle == this) actuelle = null;
        Pastille.vueFermee(Pastille.FIL);
        // le fil parti, l'application revient devant : ses fleurs (un lemme qu'on vient de poser) reviennent
        Lemmes.programmerRecherche(Liseuse.ici, 600);
        super.onDestroy();
    }
}
