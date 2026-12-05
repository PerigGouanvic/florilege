package org.florilege;

import android.net.Uri;
import android.os.Bundle;

// L'espace qui parle : la vraie page de Florilège, parcourable, ouverte
// par-dessus l'écran sous la rangée des pastilles (Pastille.java), quand on
// touche la pastille d'une conversation qui résonne avec le lasso. L'espace
// s'y pose et l'appelle (la roulette tourne jusqu'au passage, les parentes
// accourent). Toucher une autre pastille la déplace sans recharger. Même pont
// que l'application, mais son capteur reste en pause.
public class EspaceActivity extends MainActivity {
    static EspaceActivity actuelle;

    @Override boolean pardessus() { return true; }

    @Override String adresse() {
        String uuid = getIntent().getStringExtra("uuid");
        int tour = getIntent().getIntExtra("tour", -1);
        return PAGE + "?pardessus=1&uuid=" + Uri.encode(uuid == null ? "" : uuid) + "&tour=" + tour
                + "&r=" + Long.toString(System.currentTimeMillis(), 36);
    }

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        FilActivity.sousLaPastille(this, getIntent().getIntExtra("bas", 0));
    }

    static void refermer() {
        EspaceActivity e = actuelle;
        if (e != null) e.runOnUiThread(e::finish);
    }

    // aller vers une autre conversation, sans recharger
    static boolean aller(String uuid, int tour) {
        EspaceActivity e = actuelle;
        if (e == null || e.vue == null) return false;
        String u = org.json.JSONObject.quote(uuid);
        e.runOnUiThread(() -> e.vue.evaluateJavascript("window.florilegeAller && window.florilegeAller(" + u + "," + tour + ")", null));
        return true;
    }

    @Override
    protected void onResume() {
        super.onResume();
        actuelle = this;
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (isFinishing()) Pastille.vueFermee(Pastille.ESPACE);
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (!isFinishing()) finish();   // l'espace ne reste pas ouvert caché
    }

    @Override
    protected void onDestroy() {
        if (actuelle == this) actuelle = null;
        Pastille.vueFermee(Pastille.ESPACE);
        super.onDestroy();
    }
}
