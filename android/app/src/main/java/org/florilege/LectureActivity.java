package org.florilege;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.util.Collections;
import java.util.Locale;

// Le texte qu'une vidéo a donné (LectureVideo) : les paroles, ce qui est écrit dans l'image, ce que
// TikTok affichait autour, et comment ça s'est passé. Copier ; effacer la vidéo du téléphone (Android
// demande de confirmer) ; Retour ramène où l'on était.
public class LectureActivity extends Activity {
    JSONObject r;
    LinearLayout page;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        r = LectureVideo.lire(this, getIntent().getStringExtra("id"));
        if (r == null) { Toast.makeText(this, "Cette lecture n'est plus gardée.", Toast.LENGTH_LONG).show(); finish(); return; }
        ScrollView defile = new ScrollView(this);
        defile.setFitsSystemWindows(true);
        defile.setBackgroundColor(Color.rgb(239, 233, 218));
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        int m = px(20);
        page.setPadding(m, m, m, px(60));
        defile.addView(page);
        setContentView(defile);

        String auteur = r.optString("auteur");
        mettre(auteur.isEmpty() ? "Une vidéo" : "@" + auteur, 22, true);
        if (r.has("erreur")) mettre("Je n'ai pas pu la lire : " + r.optString("erreur") + ".", 18, false);
        else {
            partie("Les paroles", r.optString("paroles"), r.optString("erreurParoles"), "Aucune parole entendue.");
            partie("Écrit dans l'image", r.optString("ecrit"), r.optString("erreurEcrit"), "Rien d'écrit dans l'image.");
        }
        partie("Affiché par TikTok autour", autour(), "", "Rien.");
        mettre("Comment ça s'est passé", 16, true);
        mettre(mesures(), 15, false);
        bouton("Copier tout", v -> {
            getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Lecture", tout()));
            Toast.makeText(this, "Copié.", Toast.LENGTH_SHORT).show();
        });
        if (r.has("uri")) bouton("Effacer la vidéo du téléphone", v -> effacer(v));
        bouton("Fermer", v -> finish());
    }

    int px(int d) { return Math.round(d * getResources().getDisplayMetrics().density); }
    void mettre(String t, int taille, boolean gras) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextSize(taille);
        v.setTextColor(Color.rgb(43, 42, 38));
        v.setTextIsSelectable(true);
        v.setLineSpacing(0, 1.25f);
        if (gras) { v.setTypeface(Typeface.DEFAULT_BOLD); v.setPadding(0, px(18), 0, px(6)); }
        page.addView(v);
    }
    void partie(String titre, String texte, String erreur, String rien) {
        mettre(titre, 18, true);
        if (!texte.isEmpty()) mettre(texte, 18, false);
        if (!erreur.isEmpty()) mettre("Pas jusqu'au bout : " + erreur + ".", 16, false);
        else if (texte.isEmpty()) mettre(rien, 16, false);
    }
    void bouton(String t, View.OnClickListener f) {
        Button b = new Button(this);
        b.setText(t);
        b.setAllCaps(false);
        b.setTextSize(17);
        b.setOnClickListener(f);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.topMargin = px(12);
        page.addView(b, lp);
    }

    // les lignes de l'écran de TikTok qui disent quelque chose (la légende), sans les boutons
    String autour() {
        StringBuilder s = new StringBuilder();
        for (String l : r.optString("ecran").split("\n"))
            if (l.contains("#") || l.trim().split("\\s+").length >= 5) s.append(s.length() == 0 ? "" : "\n").append(l.trim());
        return s.toString();
    }
    static String s(long ms) { return String.format(Locale.FRANCE, "%.0f s", ms / 1000.0); }
    String mesures() {
        StringBuilder s = new StringBuilder("Vidéo de " + s((long) (r.optDouble("duree", 0) * 1000)));
        if (r.optDouble("duree", 0) > LectureVideo.SECONDES_MAX) s.append(" (lue jusqu'à dix minutes)");
        s.append(". Images lues : ").append(r.optInt("images")).append(", en ").append(s(r.optLong("msEcrit")));
        s.append(". Son écouté : ").append(s((long) (r.optDouble("son", 0) * 1000))).append(", en ").append(s(r.optLong("msParoles")));
        return s.append(". En tout : ").append(s(r.optLong("ms"))).append(".").toString();
    }
    String tout() {
        return "@" + r.optString("auteur") + " " + r.optString("lien") + (r.has("erreur") ? "\n\nErreur : " + r.optString("erreur") : "")
                + "\n\nLes paroles\n" + r.optString("paroles") + (r.has("erreurParoles") ? "\n(" + r.optString("erreurParoles") + ")" : "")
                + "\n\nÉcrit dans l'image\n" + r.optString("ecrit") + (r.has("erreurEcrit") ? "\n(" + r.optString("erreurEcrit") + ")" : "")
                + "\n\nAffiché par TikTok autour\n" + autour() + "\n\n" + mesures();
    }

    View boutonEffacer;
    void effacer(View v) {
        boutonEffacer = v;
        Uri u = Uri.parse(r.optString("uri"));
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                PendingIntent q = MediaStore.createDeleteRequest(getContentResolver(), Collections.singletonList(u));
                startIntentSenderForResult(q.getIntentSender(), 1, null, 0, 0, 0);
            } else if (getContentResolver().delete(u, null, null) > 0) efface();
        } catch (Exception e) { Toast.makeText(this, "Je n'ai pas pu l'effacer : efface-la dans ta galerie.", Toast.LENGTH_LONG).show(); }
    }
    @Override protected void onActivityResult(int code, int resultat, android.content.Intent i) {
        super.onActivityResult(code, resultat, i);
        if (code == 1 && resultat == RESULT_OK) efface();
    }
    void efface() {
        if (boutonEffacer != null) boutonEffacer.setVisibility(View.GONE);
        Toast.makeText(this, "Effacée du téléphone.", Toast.LENGTH_SHORT).show();
    }
}
