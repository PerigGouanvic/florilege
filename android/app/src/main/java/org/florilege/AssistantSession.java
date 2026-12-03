package org.florilege;

import android.app.assist.AssistContent;
import android.app.assist.AssistStructure;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.service.voice.VoiceInteractionSession;
import android.service.voice.VoiceInteractionSessionService;

import org.json.JSONObject;

// Ce que le téléphone confie à son assistant quand on le convoque : l'adresse
// de la page (quand l'application la donne, Chrome le fait), le titre de la
// fenêtre et le texte visible. Gardé un instant dans le téléphone, pour Flora
// seulement : la bulle le prend en s'ouvrant. Rien ne sort du téléphone.
public class AssistantSession extends VoiceInteractionSessionService {
    @Override
    public VoiceInteractionSession onNewSession(Bundle args) { return new Session(this); }

    static final class Session extends VoiceInteractionSession {
        Session(Context c) { super(c); }

        @SuppressWarnings("deprecation")
        @Override
        public void onHandleAssist(Bundle donnees, AssistStructure structure, AssistContent contenu) {
            try {
                JSONObject o = new JSONObject();
                Uri adresse = contenu == null ? null : contenu.getWebUri();
                if (adresse != null) o.put("url", adresse.toString());
                if (donnees != null) {
                    String app = donnees.getString(Intent_EXTRA_ASSIST_PACKAGE);
                    if (app != null) {
                        // le nom de l'application (« Brave »), plutôt que son identifiant
                        try {
                            android.content.pm.PackageManager pm = getContext().getPackageManager();
                            o.put("app", pm.getApplicationLabel(pm.getApplicationInfo(app, 0)).toString());
                        } catch (Exception e) { o.put("app", app); }
                    }
                }
                if (structure != null) {
                    StringBuilder texte = new StringBuilder();
                    String titre = null;
                    for (int k = 0; k < structure.getWindowNodeCount(); k++) {
                        AssistStructure.WindowNode f = structure.getWindowNodeAt(k);
                        // un vrai titre, pas un nom technique de fenêtre (« com.brave.browser/…Main »)
                        CharSequence ft = f.getTitle();
                        if (titre == null && ft != null && ft.length() > 0 && !ft.toString().matches("[\\w.$]+/[\\w.$]+"))
                            titre = ft.toString();
                        lire(f.getRootViewNode(), texte);
                    }
                    if (titre != null) o.put("titre", titre);
                    if (texte.length() > 0) o.put("texte", texte.length() > 100000 ? texte.substring(0, 100000) : texte.toString());
                }
                o.put("t", System.currentTimeMillis());
                SharedPreferences p = getContext().getSharedPreferences("florilege", Context.MODE_PRIVATE);
                p.edit().putString("ecran", o.toString()).apply();
                // la bulle si le téléphone la permet ; sinon la conversation en plein écran
                if (!Bulle.poser(getContext(), "J'ai vu ce que tu regardais.", true) && Build.VERSION.SDK_INT >= 29)
                    startAssistantActivity(new Intent(getContext(), BulleActivity.class));
            } catch (Exception e) { /* rien de lisible */ }
            hide();
        }

        static final String Intent_EXTRA_ASSIST_PACKAGE = "android.intent.extra.ASSIST_PACKAGE";

        static void lire(AssistStructure.ViewNode n, StringBuilder texte) {
            if (n == null || texte.length() > 100000) return;
            CharSequence t = n.getText();
            if (t != null && t.length() > 0) texte.append(t).append('\n');
            for (int k = 0; k < n.getChildCount(); k++) lire(n.getChildAt(k), texte);
        }
    }
}
