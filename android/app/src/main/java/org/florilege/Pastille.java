package org.florilege;

import android.animation.ValueAnimator;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.RectF;
import android.graphics.Shader;
import android.hardware.input.InputManager;
import android.net.Uri;
import android.os.Build;
import android.os.IBinder;
import android.provider.Settings;
import android.util.DisplayMetrics;
import android.view.GestureDetector;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.animation.OvershootInterpolator;

// La pastille de Flora dessinée par-dessus l'écran, à la façon de l'ancienne
// pastille de Messenger (permission « Afficher par-dessus les autres applis »).
// Contrairement à la bulle d'Android (Bulle.java), sa taille, sa forme et ses
// mouvements sont libres.
//
// Première épreuve (5 déc. 2026) : elle ne lit rien de l'écran.
//   glisser          la déplacer ; lâchée, elle se range au bord le plus
//                    proche (vers le × en bas : la retirer)
//   appui long       devenir un cadre ; le cadre laisse passer le toucher
//                    (opacité 0,8 au plus, règle d'Android 12) ; la poignée
//                    en bas à droite le redimensionne
//   toucher          ouvrir le fil : la pastille monte en haut à gauche, la
//                    conversation transparente s'ouvre sous elle (FilActivity) ;
//                    la toucher de nouveau referme (en cadre : redevenir pastille)
//
// Au repos (5 déc., Perig : « le changement de taille servira à autre chose ») :
// pincer et toucher deux fois ne changent plus la taille (changerTaille reste).
//
// Dans Florilège même, elle se cache : une seule Flora, celle de la carte.
public final class Pastille extends Service {
    static final String CANAL = "pastille";
    static final int NUMERO = 8;
    static volatile boolean active;
    static boolean attendue;   // la permission vient d'être demandée
    static Pastille ici;

    // ─── Depuis la page (Outils › Pastille) ───────────────────────────────
    // rend « lancee », « arretee » ou « permission »
    static String basculer(Context c) {
        if (active) { c.stopService(new Intent(c, Pastille.class)); return "arretee"; }
        if (!Settings.canDrawOverlays(c)) {
            attendue = true;
            Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" + c.getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try { c.startActivity(i); } catch (Exception e) { return "permission"; }
            return "permission";
        }
        lancer(c);
        return "lancee";
    }

    static void lancer(Context c) {
        attendue = false;
        Intent i = new Intent(c, Pastille.class);
        if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
    }

    static void cacher(boolean oui) {
        Pastille p = ici;
        if (p != null) p.montrer(!oui);
    }

    // ─── La pastille ──────────────────────────────────────────────────────
    WindowManager wm;
    float dp;
    int largeurEcran, hauteurEcran;
    SharedPreferences prefs;

    Rond rond;
    WindowManager.LayoutParams lpRond;
    static final int TAILLE = 60;   // en dp, proche de la pastille de Messenger
    int taille;   // en px

    Cadre cadre;
    WindowManager.LayoutParams lpCadre;
    Rond poignee;
    WindowManager.LayoutParams lpPoignee;
    boolean enCadre;
    int cadreL, cadreH;

    Croix croix;
    WindowManager.LayoutParams lpCroix;

    Bitmap visage;
    ValueAnimator anim;

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        premierPlan();
        if (!Settings.canDrawOverlays(this)) { stopSelf(); return; }
        wm = getSystemService(WindowManager.class);
        DisplayMetrics m = getResources().getDisplayMetrics();
        dp = m.density;
        largeurEcran = m.widthPixels;
        hauteurEcran = m.heightPixels;
        prefs = getSharedPreferences("pastille", MODE_PRIVATE);
        visage = BitmapFactory.decodeResource(getResources(), R.drawable.ic_flora_bulle);

        taille = px(TAILLE);
        rond = new Rond(this, visage, true);
        lpRond = parametres(taille, taille, true);
        lpRond.x = prefs.getInt("x", largeurEcran - taille - px(8));
        lpRond.y = prefs.getInt("y", hauteurEcran / 3);
        gestes();
        wm.addView(rond, lpRond);

        active = true;
        ici = this;
        if (MainActivity.devant) montrer(false);
        Bulle.retirer(this);   // une seule Flora : la pastille remplace la bulle
    }

    @Override
    public int onStartCommand(Intent i, int f, int id) { return START_STICKY; }

    @Override
    public void onDestroy() {
        active = false;
        if (ici == this) ici = null;
        if (anim != null) anim.cancel();
        if (filOuvert) { filOuvert = false; FilActivity.refermer(); }
        retirerVue(croix); retirerVue(poignee); retirerVue(cadre); retirerVue(rond);
        Bulle.poser(this);   // la bulle revient
        super.onDestroy();
    }

    // Android demande une notification pour un service qui dure ; discrète.
    void premierPlan() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(CANAL) == null) {
            NotificationChannel canal = new NotificationChannel(CANAL, "Pastille de Flora", NotificationManager.IMPORTANCE_MIN);
            canal.setDescription("Flora par-dessus l'écran");
            canal.setShowBadge(false);
            nm.createNotificationChannel(canal);
        }
        PendingIntent ouvrir = PendingIntent.getActivity(this, 1,
                new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(this, CANAL)
                .setSmallIcon(R.drawable.ic_flora_petite)
                .setContentTitle("Flora est par-dessus l'écran")
                .setContentText("Glisse-la vers le × en bas pour la retirer.")
                .setContentIntent(ouvrir)
                .setOngoing(true)
                .build();
        if (Build.VERSION.SDK_INT >= 34) startForeground(NUMERO, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        else startForeground(NUMERO, n);
    }

    int px(float d) { return Math.round(d * dp); }

    WindowManager.LayoutParams parametres(int l, int h, boolean touchable) {
        int drapeaux = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS;
        if (!touchable) drapeaux |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE;
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(l, h,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, drapeaux, PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.LEFT;
        return lp;
    }

    void maj(View v, WindowManager.LayoutParams lp) {
        if (v != null && v.isAttachedToWindow()) wm.updateViewLayout(v, lp);
    }

    void retirerVue(View v) {
        if (v != null && v.isAttachedToWindow()) try { wm.removeView(v); } catch (Exception e) { }
    }

    void montrer(boolean oui) {
        int vis = oui ? View.VISIBLE : View.GONE;
        if (rond != null) rond.setVisibility(vis);
        if (cadre != null) cadre.setVisibility(vis);
        if (poignee != null) poignee.setVisibility(vis);
    }

    void retenir() {
        if (filOuvert) return;   // la place en haut est provisoire
        prefs.edit().putInt("x", lpRond.x).putInt("y", lpRond.y).apply();
    }

    // ─── Les gestes ───────────────────────────────────────────────────────
    float doigtX, doigtY;
    int departX, departY;
    boolean glisse, pince;

    void gestes() {
        final int seuil = px(8);
        GestureDetector g = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() {
            // sans double toucher : le toucher répond tout de suite
            @Override public boolean onSingleTapUp(MotionEvent e) {
                if (enCadre) sortirDuCadre(); else basculerFil();
                return true;
            }
            @Override public void onLongPress(MotionEvent e) {
                if (glisse || pince) return;
                rond.performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS);
                if (filOuvert) fermerFil(false);   // le cadre s'ouvre de là où elle est
                if (!enCadre) entrerDansLeCadre();
            }
        });
        g.setOnDoubleTapListener(null);
        rond.setOnTouchListener((v, e) -> {
            g.onTouchEvent(e);
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    doigtX = e.getRawX(); doigtY = e.getRawY();
                    departX = lpRond.x; departY = lpRond.y;
                    glisse = false; pince = false;
                    break;
                case MotionEvent.ACTION_MOVE:
                    if (pince || e.getPointerCount() > 1) break;
                    float dx = e.getRawX() - doigtX, dy = e.getRawY() - doigtY;
                    if (!glisse && Math.hypot(dx, dy) > seuil) {
                        glisse = true;
                        if (filOuvert) fermerFil(false);   // on l'emporte : le fil se referme
                        if (!enCadre) montrerCroix(true);
                    }
                    if (glisse) {
                        lpRond.x = departX + Math.round(dx);
                        lpRond.y = departY + Math.round(dy);
                        maj(rond, lpRond);
                        if (enCadre) suivreCadre();
                        else if (croix != null) croix.allumer(surLaCroix());
                    }
                    break;
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL:
                    if (glisse && !enCadre) {
                        boolean retirer = surLaCroix();
                        montrerCroix(false);
                        if (retirer) { stopSelf(); return true; }
                        rangerAuBord();
                    }
                    if (glisse || pince) retenir();
                    glisse = false;
                    break;
            }
            return true;
        });
    }

    // grandir ou rapetisser autour du centre
    void changerTaille(int cible, boolean anime) {
        if (anim != null) anim.cancel();
        final int cx = lpRond.x + taille / 2, cy = lpRond.y + taille / 2;
        if (!anime) { poserTaille(cible, cx, cy); return; }
        anim = ValueAnimator.ofInt(taille, cible);
        anim.setDuration(380);
        anim.setInterpolator(new OvershootInterpolator(2.2f));
        anim.addUpdateListener(a -> poserTaille((int) a.getAnimatedValue(), cx, cy));
        anim.addListener(new android.animation.AnimatorListenerAdapter() {
            @Override public void onAnimationEnd(android.animation.Animator a) { retenir(); }
        });
        anim.start();
    }

    void poserTaille(int t, int cx, int cy) {
        taille = t;
        lpRond.width = lpRond.height = t;
        lpRond.x = cx - t / 2;
        lpRond.y = cy - t / 2;
        maj(rond, lpRond);
    }

    // ─── Le fil : la pastille monte en haut, la conversation s'ouvre sous elle ─
    boolean filOuvert;
    int avantX, avantY;   // sa place avant d'ouvrir le fil

    void basculerFil() { if (filOuvert) fermerFil(true); else ouvrirFil(); }

    void ouvrirFil() {
        filOuvert = true;
        avantX = lpRond.x; avantY = lpRond.y;
        int barre = 0;
        int id = getResources().getIdentifier("status_bar_height", "dimen", "android");
        if (id > 0) barre = getResources().getDimensionPixelSize(id);
        int x = px(10), y = barre + px(8);
        allerA(x, y);
        // la page commence sous la pastille (en px CSS, depuis le haut de la fenêtre, sous la barre d'état)
        int haut = Math.round((y + taille - barre) / dp) + 8;
        Intent i = new Intent(this, FilActivity.class)
                .putExtra("haut", haut)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { startActivity(i); } catch (Exception e) { filOuvert = false; allerA(avantX, avantY); }
    }

    // revenir : la pastille regagne sa place (anime) ; le fil se referme s'il est encore là
    void fermerFil(boolean revenir) {
        if (!filOuvert) return;
        filOuvert = false;
        FilActivity.refermer();
        if (revenir) allerA(avantX, avantY);
    }

    // appelé par FilActivity quand le fil s'est refermé (Retour, vide, ↗, autre appli)
    static void filFerme() {
        Pastille p = ici;
        if (p != null && p.filOuvert) p.fermerFil(true);
    }

    void allerA(int x, int y) {
        if (anim != null) anim.cancel();
        final int x0 = lpRond.x, y0 = lpRond.y;
        anim = ValueAnimator.ofFloat(0f, 1f);
        anim.setDuration(320);
        anim.setInterpolator(new OvershootInterpolator(1.2f));
        anim.addUpdateListener(a -> {
            float f = (float) a.getAnimatedValue();
            lpRond.x = Math.round(x0 + (x - x0) * f);
            lpRond.y = Math.round(y0 + (y - y0) * f);
            maj(rond, lpRond);
        });
        anim.start();
    }

    // lâchée, elle se range au bord le plus proche, comme les bulles de Messenger
    void rangerAuBord() {
        int marge = px(6);
        int x = lpRond.x + taille / 2 < largeurEcran / 2 ? marge : largeurEcran - taille - marge;
        int y = Math.max(px(40), Math.min(hauteurEcran - taille - px(120), lpRond.y));
        allerA(x, y);
        prefs.edit().putInt("x", x).putInt("y", y).apply();
    }

    // ─── Le × pour la retirer ─────────────────────────────────────────────
    void montrerCroix(boolean oui) {
        if (!oui) { retirerVue(croix); croix = null; return; }
        if (croix != null) return;
        croix = new Croix(this);
        int t = px(64);
        lpCroix = parametres(t, t, false);
        lpCroix.x = largeurEcran / 2 - t / 2;
        lpCroix.y = hauteurEcran - t - px(48);
        wm.addView(croix, lpCroix);   // par-dessus la pastille, mais il laisse passer le toucher
    }

    boolean surLaCroix() {
        if (lpCroix == null) return false;
        float cx = lpRond.x + taille / 2f, cy = lpRond.y + taille / 2f;
        float kx = lpCroix.x + lpCroix.width / 2f, ky = lpCroix.y + lpCroix.height / 2f;
        return Math.hypot(cx - kx, cy - ky) < px(70);
    }

    // ─── Le cadre ─────────────────────────────────────────────────────────
    // La pastille se pose à l'angle haut-gauche du cadre ; le cadre sort d'elle.
    void entrerDansLeCadre() {
        enCadre = true;
        float opacite = 0.8f;
        if (Build.VERSION.SDK_INT >= 31) {
            InputManager im = getSystemService(InputManager.class);
            if (im != null) opacite = Math.min(opacite, im.getMaximumObscuringOpacityForTouch());
        }
        cadreL = prefs.getInt("cadreL", Math.round(largeurEcran * 0.8f));
        cadreH = prefs.getInt("cadreH", Math.round(hauteurEcran * 0.28f));
        cadre = new Cadre(this);
        lpCadre = parametres(taille, taille, false);
        lpCadre.alpha = opacite;
        lpCadre.x = lpRond.x + taille / 2;
        lpCadre.y = lpRond.y + taille / 2;
        wm.addView(cadre, lpCadre);

        int tp = px(40);
        poignee = new Rond(this, null, false);
        lpPoignee = parametres(tp, tp, true);
        poignee.setOnTouchListener(new View.OnTouchListener() {
            float x0, y0; int l0, h0;
            @Override public boolean onTouch(View v, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN: x0 = e.getRawX(); y0 = e.getRawY(); l0 = cadreL; h0 = cadreH; break;
                    case MotionEvent.ACTION_MOVE:
                        cadreL = Math.max(px(80), l0 + Math.round(e.getRawX() - x0));
                        cadreH = Math.max(px(80), h0 + Math.round(e.getRawY() - y0));
                        suivreCadre();
                        break;
                    case MotionEvent.ACTION_UP:
                        prefs.edit().putInt("cadreL", cadreL).putInt("cadreH", cadreH).apply();
                        break;
                }
                return true;
            }
        });
        // la pastille repasse au-dessus du cadre
        retirerVue(rond); wm.addView(rond, lpRond);

        if (anim != null) anim.cancel();
        final int l1 = cadreL, h1 = cadreH;
        anim = ValueAnimator.ofFloat(0f, 1f);
        anim.setDuration(450);
        anim.setInterpolator(new OvershootInterpolator(1.4f));
        anim.addUpdateListener(a -> {
            float f = (float) a.getAnimatedValue();
            cadreL = Math.max(1, Math.round(taille + (l1 - taille) * f));
            cadreH = Math.max(1, Math.round(taille + (h1 - taille) * f));
            suivreCadre();
        });
        anim.addListener(new android.animation.AnimatorListenerAdapter() {
            @Override public void onAnimationEnd(android.animation.Animator a) {
                cadreL = l1; cadreH = h1; suivreCadre();
                if (enCadre && !poignee.isAttachedToWindow()) { wm.addView(poignee, lpPoignee); suivreCadre(); }
            }
        });
        anim.start();
    }

    void suivreCadre() {
        if (lpCadre == null) return;
        lpCadre.x = lpRond.x + taille / 2;
        lpCadre.y = lpRond.y + taille / 2;
        lpCadre.width = cadreL;
        lpCadre.height = cadreH;
        maj(cadre, lpCadre);
        if (lpPoignee != null) {
            lpPoignee.x = lpCadre.x + cadreL - lpPoignee.width / 2;
            lpPoignee.y = lpCadre.y + cadreH - lpPoignee.height / 2;
            maj(poignee, lpPoignee);
        }
    }

    void sortirDuCadre() {
        enCadre = false;
        retirerVue(poignee);
        if (anim != null) anim.cancel();
        final int l1 = cadreL, h1 = cadreH;
        anim = ValueAnimator.ofFloat(1f, 0f);
        anim.setDuration(300);
        anim.addUpdateListener(a -> {
            float f = (float) a.getAnimatedValue();
            cadreL = Math.max(1, Math.round(taille + (l1 - taille) * f));
            cadreH = Math.max(1, Math.round(taille + (h1 - taille) * f));
            suivreCadre();
        });
        anim.addListener(new android.animation.AnimatorListenerAdapter() {
            @Override public void onAnimationEnd(android.animation.Animator a) {
                retirerVue(cadre); cadre = null; lpCadre = null;
                poignee = null; lpPoignee = null;
                cadreL = l1; cadreH = h1;
            }
        });
        anim.start();
    }

    // ─── Les dessins ──────────────────────────────────────────────────────
    // un disque : le visage de Flora (pastille), ou doré et vide (poignée)
    static final class Rond extends View {
        final Paint peinture = new Paint(Paint.ANTI_ALIAS_FLAG);
        final Paint anneau = new Paint(Paint.ANTI_ALIAS_FLAG);
        final Bitmap image;
        final Matrix matrice = new Matrix();
        BitmapShader shader;

        Rond(Context c, Bitmap image, boolean ombre) {
            super(c);
            this.image = image;
            anneau.setStyle(Paint.Style.STROKE);
            anneau.setColor(Color.argb(230, 232, 196, 104));
            if (image != null) {
                shader = new BitmapShader(image, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
                peinture.setShader(shader);
            } else {
                peinture.setColor(Color.argb(230, 232, 196, 104));
            }
        }

        @Override protected void onDraw(Canvas c) {
            float t = Math.min(getWidth(), getHeight());
            float r = t / 2f;
            float bord = Math.max(2f, t * 0.03f);
            if (shader != null) {
                float e = t / Math.min(image.getWidth(), image.getHeight());
                matrice.setScale(e, e);
                matrice.postTranslate((t - image.getWidth() * e) / 2f, (t - image.getHeight() * e) / 2f);
                shader.setLocalMatrix(matrice);
            }
            c.drawCircle(r, r, r - bord, peinture);
            anneau.setStrokeWidth(bord);
            c.drawCircle(r, r, r - bord / 2f, anneau);
        }
    }

    // le cadre : un rectangle arrondi au trait doré, presque vide
    static final class Cadre extends View {
        final Paint trait = new Paint(Paint.ANTI_ALIAS_FLAG);
        final Paint fond = new Paint(Paint.ANTI_ALIAS_FLAG);
        final RectF r = new RectF();
        Cadre(Context c) {
            super(c);
            float dp = c.getResources().getDisplayMetrics().density;
            trait.setStyle(Paint.Style.STROKE);
            trait.setStrokeWidth(3 * dp);
            trait.setColor(Color.rgb(232, 196, 104));
            fond.setColor(Color.argb(28, 232, 196, 104));
        }
        @Override protected void onDraw(Canvas c) {
            float b = trait.getStrokeWidth();
            float rayon = 18 * getResources().getDisplayMetrics().density;
            r.set(b / 2, b / 2, getWidth() - b / 2, getHeight() - b / 2);
            c.drawRoundRect(r, rayon, rayon, fond);
            c.drawRoundRect(r, rayon, rayon, trait);
        }
    }

    // le × en bas de l'écran, qui s'allume quand la pastille est dessus
    static final class Croix extends View {
        final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        boolean allume;
        Croix(Context c) { super(c); }
        void allumer(boolean oui) { if (oui != allume) { allume = oui; invalidate(); } }
        @Override protected void onDraw(Canvas c) {
            float t = getWidth(), r = t / 2f;
            p.setStyle(Paint.Style.FILL);
            p.setColor(allume ? Color.argb(220, 200, 60, 60) : Color.argb(150, 30, 30, 40));
            c.drawCircle(r, r, allume ? r : r * 0.85f, p);
            p.setColor(Color.WHITE);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(t * 0.06f);
            float k = t * 0.18f;
            c.drawLine(r - k, r - k, r + k, r + k, p);
            c.drawLine(r - k, r + k, r + k, r - k, p);
        }
    }
}
