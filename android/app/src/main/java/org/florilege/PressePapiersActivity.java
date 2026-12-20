package org.florilege;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.os.Bundle;

// Lire le presse-papiers depuis la pastille (GardeTikTok) : Android ne le laisse lire qu'à
// l'application qui a le focus. Une activité transparente le prend dès qu'elle l'a, puis se
// referme : on revient où l'on était (TikTok).
public class PressePapiersActivity extends Activity {
    static java.util.function.Consumer<String> recu;
    boolean lu;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().getDecorView().postDelayed(this::lire, 1500);   // le focus n'est pas venu : tant pis
    }
    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) lire();
    }
    void lire() {
        if (lu) return;
        lu = true;
        String texte = null;
        try {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            ClipData c = cm == null ? null : cm.getPrimaryClip();
            if (c != null && c.getItemCount() > 0) {
                CharSequence t = c.getItemAt(0).coerceToText(this);
                if (t != null) texte = t.toString();
            }
        } catch (Throwable e) { texte = null; }
        java.util.function.Consumer<String> r = recu;
        recu = null;
        if (r != null) r.accept(texte);
        finish();
        overridePendingTransition(0, 0);
    }
}
