package org.florilege;

import android.content.Context;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.drawable.Drawable;
import android.text.TextUtils;
import android.view.View;

import java.util.ArrayList;
import java.util.List;

// Le coin en haut à droite : les fenêtres des applis (Perig, 12 déc. : « une liste de fenêtres
// qui serait autant que possible identique aux fenêtres que l'on a dans Florilège, mais ce
// serait des reproductions des fenêtres ouvertes dans Android » ; des dimensions commodes,
// comme le sélecteur de Samsung, mais plus hautes que larges, comme nos fenêtres ; et on lâche
// Flora sur celle où aller). Chaque fenêtre : l'icône et le nom en tête, dessous la dernière
// photo de l'appli (Liseuse, en mémoire seulement). La plus récente dans l'angle, près du
// coin d'où vient Flora ; puis vers la gauche, puis la rangée suivante. Une vue de tout
// l'écran (Pastille l'ajoute), dessinée à la main : les cases sont en coordonnées de l'écran.
final class Fenetres extends View {
    static final int COLONNES = 3, MAX = 9;
    final float dp;
    final List<String> paquets = new ArrayList<>();
    final List<String> noms = new ArrayList<>();
    final List<Drawable> icones = new ArrayList<>();
    final List<Bitmap> photos = new ArrayList<>();
    final List<RectF> cases = new ArrayList<>();
    int visee = -1;
    int decalX, decalY;   // où la vue commence à l'écran
    final Paint voile = new Paint(), fond = new Paint(Paint.ANTI_ALIAS_FLAG), bord = new Paint(Paint.ANTI_ALIAS_FLAG),
            or = new Paint(Paint.ANTI_ALIAS_FLAG), texte = new Paint(Paint.ANTI_ALIAS_FLAG), image = new Paint(Paint.FILTER_BITMAP_FLAG);
    final float tete, arrondi;

    Fenetres(Context c, List<String> liste, int largeurEcran, int haut) {
        super(c);
        dp = c.getResources().getDisplayMetrics().density;
        PackageManager pm = c.getPackageManager();
        for (String p : liste) {
            if (paquets.size() >= MAX) break;
            String nom = p;
            Drawable ic = null;
            try {
                nom = pm.getApplicationLabel(pm.getApplicationInfo(p, 0)).toString();
                ic = pm.getApplicationIcon(p);
            } catch (Exception e) { /* le nom du paquet, sans icône */ }
            paquets.add(p); noms.add(nom); icones.add(ic); photos.add(Liseuse.photo(p));
        }
        // trois colonnes de fenêtres de 104 dp au plus, 1,62 fois plus hautes que larges
        float marge = 8 * dp, ecart = 8 * dp;
        float l = Math.min(104 * dp, (largeurEcran - 2 * marge - (COLONNES - 1) * ecart) / COLONNES);
        float h = l * 1.62f;
        for (int k = 0; k < paquets.size(); k++) {
            int col = k % COLONNES, rang = k / COLONNES;
            float droite = largeurEcran - marge - col * (l + ecart), y = haut + rang * (h + ecart);
            cases.add(new RectF(droite - l, y, droite, y + h));
        }
        tete = 24 * dp;
        arrondi = 10 * dp;
        voile.setColor(Color.argb(110, 0, 0, 0));
        fond.setColor(Color.rgb(28, 31, 40));            // le fond des fenêtres de Florilège
        bord.setStyle(Paint.Style.STROKE);
        bord.setStrokeWidth(1 * dp);
        bord.setColor(Color.rgb(58, 64, 80));
        or.setStyle(Paint.Style.STROKE);
        or.setStrokeWidth(2.5f * dp);
        or.setColor(Color.rgb(255, 214, 120));
        or.setShadowLayer(8 * dp, 0, 0, Color.argb(190, 255, 200, 100));
        texte.setColor(Color.rgb(232, 230, 223));
        texte.setTextSize(11 * dp);
        texte.setFakeBoldText(true);
        setLayerType(LAYER_TYPE_SOFTWARE, null);   // l'ombre dorée
    }

    String paquet(int k) { return k >= 0 && k < paquets.size() ? paquets.get(k) : null; }

    // la fenêtre sous (x, y), en coordonnées de l'écran ; -1 s'il n'y en a pas
    int sous(float x, float y) {
        for (int k = 0; k < cases.size(); k++) if (cases.get(k).contains(x, y)) return k;
        return -1;
    }

    void viser(int k) { if (k != visee) { visee = k; invalidate(); } }

    @Override protected void onDraw(Canvas c) {
        c.drawRect(0, 0, getWidth(), getHeight(), voile);
        c.save();
        c.translate(-decalX, -decalY);
        RectF corps = new RectF();
        Path clip = new Path();
        for (int k = 0; k < cases.size(); k++) {
            RectF r = cases.get(k);
            c.drawRoundRect(r, arrondi, arrondi, fond);
            // en tête : l'icône et le nom
            float ic = 16 * dp, x = r.left + 6 * dp, yc = r.top + tete / 2;
            Drawable d = icones.get(k);
            if (d != null) { d.setBounds(Math.round(x), Math.round(yc - ic / 2), Math.round(x + ic), Math.round(yc + ic / 2)); d.draw(c); }
            float tx = x + ic + 5 * dp;
            CharSequence nom = TextUtils.ellipsize(noms.get(k), new android.text.TextPaint(texte), r.right - 5 * dp - tx, TextUtils.TruncateAt.END);
            c.drawText(nom, 0, nom.length(), tx, yc - (texte.descent() + texte.ascent()) / 2, texte);
            // dessous : la dernière photo, calée en haut ; sans photo, la grande icône
            corps.set(r.left + 4 * dp, r.top + tete, r.right - 4 * dp, r.bottom - 4 * dp);
            Bitmap b = photos.get(k);
            if (b != null && !b.isRecycled()) {
                c.save();
                clip.reset();
                clip.addRoundRect(corps, 6 * dp, 6 * dp, Path.Direction.CW);
                c.clipPath(clip);
                float echelle = corps.width() / b.getWidth();
                Rect src = new Rect(0, 0, b.getWidth(), Math.min(b.getHeight(), Math.round(corps.height() / echelle)));
                RectF dst = new RectF(corps.left, corps.top, corps.right, corps.top + src.height() * echelle);
                c.drawBitmap(b, src, dst, image);
                c.restore();
            } else if (d != null) {
                float g = Math.min(40 * dp, corps.width() * 0.5f);
                d.setBounds(Math.round(corps.centerX() - g / 2), Math.round(corps.centerY() - g / 2),
                        Math.round(corps.centerX() + g / 2), Math.round(corps.centerY() + g / 2));
                d.draw(c);
            }
            c.drawRoundRect(r, arrondi, arrondi, k == visee ? or : bord);
        }
        c.restore();
    }
}
