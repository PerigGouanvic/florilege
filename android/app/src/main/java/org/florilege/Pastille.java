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
import android.graphics.CornerPathEffect;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.Rect;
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
// mouvements sont libres. Flora est un interlocuteur d'un nouveau genre : elle
// voit ce qu'on voit.
//
//   toucher          ouvrir le fil : elle monte en haut à gauche, la
//                    conversation transparente s'ouvre sous elle (FilActivity) ;
//                    la toucher de nouveau referme
//   glisser          l'emporter ; lâchée, elle se range au bord le plus proche.
//                    Les zones de l'écran apparaissent pendant qu'on l'emporte :
//                    en bas le × (la retirer), en haut la fleur (retrouver
//                    l'espace, Florilège), dans le coin en haut à droite les
//                    fenêtres des applis (Fenetres : on lâche Flora sur celle où
//                    aller ; lâchée dans l'angle, on les touche ; il faut l'y
//                    pousser ; sans appli connue, l'aperçu d'Android), en bas
//                    à droite l'appli d'avant (un va-et-vient). Côtés : repos,
//                    jusque sous la barre d'état. Coins de gauche : réservés.
//                    Au-dessus d'une zone de saisie ou d'un bouton Copier, elle
//                    s'allume avant qu'on la lâche (cadre doré, ce qu'elle fera).
//                    Lâchée sur une zone de saisie (celle d'une IA) : Flora
//                    propose quoi y écrire à ta place (Liseuse.saisieA) ;
//                    sur le bouton Copier d'un message : elle le touche et
//                    prend le message entier (Liseuse.copierA).
//   toucher deux fois  « qu'est-ce que tu vois ? » : elle lit toute la page,
//                    le met dans son fil, le résume, cherche ce qui résonne
//   appui long, puis l'emmener autour d'un passage : le lasso. Un trait doré
//                    la suit ; lâchée, la boucle se ferme : c'est la sélection.
//                    Flora lit le texte dans la boucle (Liseuse.java, service
//                    d'accessibilité activé une fois) et le dit dans son fil.
//
// Au repos (5 déc., Perig : « le changement de taille servira à autre chose ») :
// pincer et toucher deux fois ne font rien (changerTaille reste). Sans usage, elle
// se tourne et ne montre plus que sa tranche (palir) ; déplacée sans rien faire, elle reste ainsi.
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
    static final int TAILLE = 60;   // en dp, proche de la pastille de Messenger
    WindowManager wm;
    float dp;
    int largeurEcran, hauteurEcran, barre;
    float opacite = 0.8f;   // au plus, pour laisser passer le toucher (Android 12)
    SharedPreferences prefs;

    Rond rond;
    WindowManager.LayoutParams lpRond;   // sa place, comme si elle était pleine (bords, coins, zones, cibles)
    WindowManager.LayoutParams lpVue;    // sa fenêtre, étroite quand elle est de tranche (placer)
    int taille;   // en px, pleine

    Zone croix, fleur, applis, precedente;   // en bas, en haut, en haut à droite, en bas à droite
    WindowManager.LayoutParams lpCroix, lpFleur, lpApplis, lpPrecedente;

    Trait trait;   // le lasso
    WindowManager.LayoutParams lpTrait;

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
        int id = getResources().getIdentifier("status_bar_height", "dimen", "android");
        if (id > 0) barre = getResources().getDimensionPixelSize(id);
        if (Build.VERSION.SDK_INT >= 31) {
            InputManager im = getSystemService(InputManager.class);
            if (im != null) opacite = Math.min(opacite, im.getMaximumObscuringOpacityForTouch());
        }
        prefs = getSharedPreferences("pastille", MODE_PRIVATE);
        visage = BitmapFactory.decodeResource(getResources(), R.drawable.ic_flora_bulle);

        taille = px(TAILLE);
        rond = new Rond(this, visage);
        lpRond = parametres(taille, taille, true);
        lpRond.x = prefs.getInt("x", largeurEcran - taille - px(6));
        lpRond.y = prefs.getInt("y", hauteurEcran / 3);
        lpVue = parametres(taille, taille, true);
        placer();
        gestes();
        // la couche des fenêtres des applis : ajoutée avant la pastille, elle reste sous elle
        // (Flora se voit quand on l'emmène sur une fenêtre) ; vide, elle ne fait qu'un point
        hote = new android.widget.FrameLayout(this);
        lpHote = parametres(1, 1, false);
        lpHote.x = 0; lpHote.y = 0;
        try { wm.addView(hote, lpHote); } catch (Exception e) { hote = null; }
        wm.addView(rond, lpVue);
        raviver();

        active = true;
        ici = this;
        if (MainActivity.devant) montrer(false);
        // l'agenda du téléphone : un événement à venir ajouté, Flora le dit
        if (Agenda.permis(this)) {
            Agenda.arrives(this);   // retenir où l'on en est
            observateurAgenda = Agenda.observer(this, this::agendaChange);
        }
        Bulle.retirer(this);   // l'ancienne bulle système, si une version d'avant l'a laissée
    }

    @Override
    public int onStartCommand(Intent i, int f, int id) { return START_STICKY; }

    @Override
    public void onDestroy() {
        active = false;
        if (ici == this) ici = null;
        if (anim != null) anim.cancel();
        if (animTour != null) animTour.cancel();
        fermerTout(false);
        viderResultats();
        Agenda.oublier(this, observateurAgenda);
        retirerVue(phylactere);
        montrerZones(false);
        retirerVue(trait); retirerVue(rond);
        if (sonde != null) sonde.quitSafely();
        retirerFenetres();
        retirerVue(hote);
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

    // ─── L'agenda : une bulle brève à côté de Flora ──────────────────────
    // Quand on ajoute un événement à venir dans l'agenda du téléphone, Flora,
    // qui flotte déjà à l'écran, le dit en une seule bulle. La toucher ouvre
    // Florilège, où la carte est posée (et où l'on peut l'écarter).
    android.database.ContentObserver observateurAgenda;
    android.widget.TextView phylactere;
    final Runnable effacerPhylactere = () -> retirerVue(phylactere);

    void agendaChange() {
        new Thread(() -> {
            String dire = Agenda.phrase(Agenda.arrives(this));
            if (dire != null && rond != null) rond.post(() -> direBref(dire));
        }).start();
    }

    void direBref(String texte) { direBref(texte, null); }
    // toucher : ce que fait le toucher sur la bulle (sans : ouvrir Florilège)
    void direBref(String texte, Runnable toucher) {
        if (MainActivity.devant || rond == null || rond.getVisibility() != View.VISIBLE) return;   // la carte s'en charge
        if (phylactere == null) {
            phylactere = new android.widget.TextView(this);
            phylactere.setTextColor(Color.rgb(43, 42, 38));
            phylactere.setTextSize(14);
            phylactere.setMaxWidth(largeurEcran - taille - px(40));
            phylactere.setPadding(px(12), px(8), px(12), px(8));
            android.graphics.drawable.GradientDrawable fond = new android.graphics.drawable.GradientDrawable();
            fond.setColor(Color.rgb(239, 233, 218));
            fond.setCornerRadius(px(14));
            phylactere.setBackground(fond);
            phylactere.setElevation(px(4));
        }
        phylactere.setOnClickListener(v -> { retirerVue(phylactere); if (toucher != null) toucher.run(); else ouvrirFlorilege(); });
        phylactere.setText(texte);
        raviver();
        retirerVue(phylactere);
        WindowManager.LayoutParams lp = parametres(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, true);
        boolean aDroite = lpRond.x < largeurEcran / 2;
        lp.gravity = Gravity.TOP | (aDroite ? Gravity.LEFT : Gravity.RIGHT);
        lp.x = aDroite ? lpRond.x + taille + px(8) : largeurEcran - lpRond.x + px(8);
        lp.y = lpRond.y + px(6);
        try { wm.addView(phylactere, lp); } catch (Exception e) { return; }
        phylactere.setAlpha(0f);
        phylactere.animate().alpha(1f).setDuration(220).start();
        phylactere.removeCallbacks(effacerPhylactere);
        phylactere.postDelayed(effacerPhylactere, 7000);
    }

    WindowManager.LayoutParams parametres(int l, int h, boolean touchable) {
        int drapeaux = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS;
        if (!touchable) drapeaux |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE;
        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(l, h,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, drapeaux, PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.LEFT;
        if (!touchable) lp.alpha = opacite;
        // des coordonnées de l'écran entier : sans cela (Android 11 et plus), y = 0 tombe
        // sous la barre d'état, et la pastille se trouve plus bas que prévu
        if (Build.VERSION.SDK_INT >= 30) {
            lp.setFitInsetsTypes(0);
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
        }
        return lp;
    }

    void maj(View v, WindowManager.LayoutParams lp) {
        if (v != null && v.isAttachedToWindow()) wm.updateViewLayout(v, lp);
    }

    // Pas seulement quand elle est attachée : une vue ajoutée ne l'est qu'à l'image suivante.
    // Retirée avant (une pastille emportée puis lâchée aussitôt), elle restait à l'écran pour
    // de bon, le × et la fleur partout, même Florilège fermé (Perig, 10 déc.). Une vue qui
    // n'a pas été ajoutée : l'exception est attendue.
    void retirerVue(View v) {
        if (v != null && wm != null) try { wm.removeView(v); } catch (Exception e) { }
    }
    void ajouterVue(View v, WindowManager.LayoutParams lp) {
        try { wm.addView(v, lp); } catch (Exception e) { }   // déjà là
    }

    void montrer(boolean oui) {
        if (!oui) { montrerZones(false); retirerFenetres(); glisse = false; }   // cachée en route : les zones partent avec elle
        int vis = oui ? View.VISIBLE : View.GONE;
        for (Puce v : puces) v.setVisibility(vis);
        if (rond != null) rond.setVisibility(vis);
        if (trait != null) trait.setVisibility(vis);
        if (oui && rond != null) raviver();   // de retour de Florilège : on vient de se servir d'elle
    }

    // ─── S'effacer quand on ne s'en sert pas : la tranche ─────────────────
    // Perig, 12 et 13 déc. : pâlir vite, jamais invisible ; 22 déc. : pâle, elle restait « trop
    // encombrante », rapetisser était « disgracieux » ; « Flora se mettrait à tourner sur elle-même
    // sur l'axe vertical pour finir par [ne] me montrer que sa tranche très fine ». Pleine cinq
    // secondes après le dernier usage, puis un tour et quart, comme une pièce, vers son bord : il
    // reste un trait d'or debout, un peu transparent. Une action (toucher, toucher deux fois,
    // lasso, lâchée sur une zone, un coin, une fenêtre, une saisie, un bouton Copier), un mot
    // d'elle (bulle brève, résultats), le retour de Florilège la remettent de face, d'un quart de
    // tour. La déplacer sans rien faire ne la ravive pas (Perig : par discrétion) : tirée de
    // tranche, elle reste de tranche. Dépliée, ou pendant la série guidée dans TikTok (la toucher
    // photographie), elle reste de face.
    static final long PLEINE = 5_000, TOURNER = 1_800, REVENIR = 320;
    static final float PLANCHER = 0.65f;   // son opacité, de tranche
    static final int PRISE = 28;           // en dp : de tranche, la largeur où on la saisit
    static final float BORD_TRANCHE = 3f;  // en dp : du bord de l'écran à la tranche
    // à droite, sur un Samsung, la poignée du panneau Edge (un trait, elle aussi) se dessine par-dessus
    // tout et prend le toucher : la tranche s'y cachait (Perig, 22 déc.). Elle se tient à côté.
    static final float BORD_EDGE = 16f;
    final boolean samsung = "samsung".equalsIgnoreCase(Build.MANUFACTURER);
    float tranche;                         // 0 : de face ; 1 : de tranche
    float versBord;                        // 0 : à sa place ; 1 : la tranche contre le bord
    boolean versTranche;                   // elle est en train de se tourner
    ValueAnimator animTour;
    long dernierUsage;
    final Runnable palir = this::palir;

    void raviver() {
        dernierUsage = System.currentTimeMillis();
        rond.removeCallbacks(palir);
        rond.postDelayed(palir, PLEINE);
        deFace();
    }
    void deFace() {
        if (tranche <= 0f || (animTour != null && animTour.isRunning() && !versTranche)) return;
        // de tranche : un quart de tour ; prise en plein tour : au plus court
        float a = rond.angle % 360f;
        tourner(tranche, 0f, a > 180f ? a - 360f : a, 0f, REVENIR, false);
    }
    void tourner(float t0, float t1, float a0, float a1, long duree, boolean versLaTranche) {
        if (animTour != null) animTour.cancel();
        versTranche = versLaTranche;
        final float b0 = versBord, large0 = (float) (1 - Math.cos(Math.toRadians(a0)));
        animTour = ValueAnimator.ofFloat(0f, 1f);
        animTour.setDuration(duree);
        animTour.setInterpolator(new android.view.animation.AccelerateDecelerateInterpolator());
        animTour.addUpdateListener(a -> {
            float f = (float) a.getAnimatedValue();
            tranche = t0 + (t1 - t0) * f;
            float angle = a0 + (a1 - a0) * f, large = (float) (1 - Math.cos(Math.toRadians(angle)));
            // elle tourne sur place ; dans le dernier quart de tour, à mesure qu'elle s'amincit,
            // elle rejoint le bord (jamais coupée par lui) ; en revenant, l'inverse
            versBord = versLaTranche ? (angle > 360f ? large : 0f) : large0 < 0.001f ? 0f : b0 * Math.min(1f, large / large0);
            rond.tourner(angle);
            rond.setAlpha(1f - (1f - PLANCHER) * tranche);
            placer();
        });
        animTour.start();
    }
    // la fenêtre, d'après sa place (lpRond). De tranche, son axe est contre son bord (versBord) ; loin
    // des bords (on l'emporte), il reste au centre de sa place, et le décalage fond entre les deux.
    // De tranche, la fenêtre n'est plus qu'une bande étroite, qui laisse libre ce qu'il y a à côté.
    void placer() {
        boolean fine = tranche >= 1f;
        float marge = px(6), fondu = px(60), e = rond.epaisseur;
        float gauche = Math.max(0f, Math.min(1f, 1f - (lpRond.x - marge) / fondu));
        float droite = Math.max(0f, Math.min(1f, 1f - (largeurEcran - taille - marge - lpRond.x) / fondu));
        float course = marge + taille / 2f - e / 2f;   // du centre de sa place au bord, à la tranche près
        float axe = lpRond.x + taille / 2f + versBord * (droite * (course - px(samsung ? BORD_EDGE : BORD_TRANCHE)) - gauche * (course - px(BORD_TRANCHE)));
        int l = fine ? px(PRISE) : taille;
        int x = Math.round(axe - l / 2f);
        if (fine) x = Math.max(0, Math.min(largeurEcran - l, x));
        lpVue.width = l; lpVue.height = taille;
        lpVue.x = x; lpVue.y = lpRond.y;
        rond.poser(taille, Math.max(e / 2f, Math.min(l - e / 2f, axe - x)), fine);
        maj(rond, lpVue);
    }
    // tenue : de tranche, elle le reste ; prise en plein tour, elle revient de face
    void figer() {
        rond.removeCallbacks(palir);
        if (tranche < 1f) deFace();
    }
    // lâchée sans rien faire : elle reprend où elle en était
    void reprendrePalir() {
        rond.removeCallbacks(palir);
        long reste = dernierUsage + PLEINE - System.currentTimeMillis();
        rond.postDelayed(palir, Math.max(700, reste));   // (rangée à son bord d'abord)
    }
    void palir() {
        if (filOuvert || SerieTikTok.enCours()) { raviver(); return; }
        if (tranche >= 1f || (animTour != null && animTour.isRunning())) return;
        tourner(0f, 1f, 0f, 450f, TOURNER, true);
    }

    // ─── Les gestes ───────────────────────────────────────────────────────
    float doigtX, doigtY;
    int departX, departY;
    int retourX, retourY;   // où elle revient si on la lâche dans le coin des applis
    boolean glisse, lasso;

    void gestes() {
        final int seuil = px(8);
        GestureDetector g = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() {
            // le toucher simple attend d'être sûr qu'il n'y en aura pas un second
            @Override public boolean onSingleTapConfirmed(MotionEvent e) {
                raviver();
                // la série guidée dans TikTok : toucher = photographier (SerieTikTok)
                if (SerieTikTok.enCours() && !filOuvert) { SerieTikTok.toucher(Pastille.this); return true; }
                // (dans TikTok, le toucher ouvre le fil comme partout : garder une vidéo, c'est glisser
                // Flora sur Partager ; Perig, 20 déc. : « je perds l'usage du bouton Flora »)
                effacerLasso();
                basculerFil();
                return true;
            }
            // toucher deux fois : « qu'est-ce que tu vois ? » (elle lit tout l'écran)
            @Override public boolean onDoubleTap(MotionEvent e) {
                raviver();
                if (SerieTikTok.enCours() && !filOuvert) { SerieTikTok.passer(Pastille.this); return true; }   // passer sans photo
                voir();
                return true;
            }
            @Override public void onLongPress(MotionEvent e) {
                if (glisse) return;
                raviver();
                rond.performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS);
                if (filOuvert) fermerFil(false);   // le lasso part de là où elle est
                commencerLasso(e.getRawX(), e.getRawY());
            }
        });
        rond.setOnTouchListener((v, e) -> {
            g.onTouchEvent(e);
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    figer();   // de tranche, elle le reste ; seule une action la ravive
                    if (!filOuvert && fenetres == null && !SerieTikTok.enCours()) Liseuse.photographierDevant();   // on va peut-être la quitter
                    sansFenetres = false;
                    montrerZones(false);   // un reste d'un geste qui n'a pas fini
                    doigtX = e.getRawX(); doigtY = e.getRawY();
                    departX = lpRond.x; departY = lpRond.y;
                    glisse = false; lasso = false;
                    if (anim != null) anim.cancel();
                    break;
                case MotionEvent.ACTION_MOVE:
                    if (e.getPointerCount() > 1) break;
                    if (lasso) { suivreLasso(e.getRawX(), e.getRawY()); break; }
                    float dx = e.getRawX() - doigtX, dy = e.getRawY() - doigtY;
                    if (!glisse && Math.hypot(dx, dy) > seuil) {
                        glisse = true;
                        Liseuse.viderCache();   // ce qu'elle cherchera dessous : à sa place d'aujourd'hui
                        releverBoutons();       // les boutons Copier de la page, une fois pour le geste
                        effacerLasso();
                        retourX = filOuvert ? avantX : departX;
                        retourY = filOuvert ? avantY : departY;
                        if (filOuvert) fermerFil(false);   // on l'emporte : le fil se referme
                        montrerZones(true);
                    }
                    if (glisse) {
                        lpRond.x = departX + Math.round(dx);
                        lpRond.y = departY + Math.round(dy);
                        placer();
                        Zone z = zoneSous();
                        // le coin des applis : les fenêtres paraissent ; on y emmène Flora
                        if (z == applis && fenetres == null && !sansFenetres) sansFenetres = !montrerFenetres(false);
                        if (fenetres != null) {
                            int k = fenetres.sous(lpRond.x + taille / 2f, lpRond.y + taille / 2f);
                            if (k >= 0 && k != fenetres.visee) rond.performHapticFeedback(android.view.HapticFeedbackConstants.CLOCK_TICK);
                            fenetres.viser(k);
                            if (k >= 0) z = null;
                        }
                        allumer(croix, z); allumer(fleur, z); allumer(applis, z); allumer(precedente, z);
                        if (fenetres != null || z != null) montrerCible(null);   // les fenêtres, les zones d'abord, comme au lâcher
                        else {
                            sonder(lpRond.x + taille / 2, lpRond.y + taille / 2);
                            if (cadre != null) cadre.suivre(lpRond.x + taille / 2, lpRond.y, taille);
                        }
                    }
                    break;
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL:
                    if (lasso) { finirLasso(); lasso = false; break; }
                    if (!glisse) { reprendrePalir(); break; }   // un toucher : il la ravivera, s'il est confirmé
                    if (glisse) {
                        Zone z = zoneSous();
                        if (fenetres != null) {   // lâchée sur une fenêtre : son appli ; dans l'angle : elles restent, à toucher
                            int k = fenetres.sous(lpRond.x + taille / 2f, lpRond.y + taille / 2f);
                            montrerZones(false);
                            allerA(retourX, retourY);
                            if (k >= 0 || z == applis) raviver(); else reprendrePalir();
                            if (k >= 0) {
                                String paquet = fenetres.paquet(k);
                                retirerFenetres();
                                rond.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY);
                                Liseuse.lancer(this, paquet);
                            } else if (z == applis) montrerFenetres(true);
                            else retirerFenetres();
                            glisse = false;
                            break;
                        }
                        boolean retirer = z != null && z == croix, espace = z != null && z == fleur,
                                versApplis = z != null && z == applis, versPrecedente = z != null && z == precedente;
                        Liseuse.Cible c0 = cible;   // la cible allumée (montrerZones l'efface)
                        montrerZones(false);
                        // pendant la série guidée, le × l'arrête (Florilège revient, la planche) ; Flora reste
                        if (retirer && SerieTikTok.enCours()) { raviver(); rangerAuBord(); SerieTikTok.arreter(this, true); glisse = false; break; }
                        if (retirer) { stopSelf(); return true; }
                        if (versApplis || versPrecedente || espace) raviver();
                        if (versApplis) { allerA(retourX, retourY); ouvrirApplis(); glisse = false; break; }
                        if (versPrecedente) { allerA(retourX, retourY); allerPrecedente(); glisse = false; break; }
                        if (espace) ouvrirFlorilege();
                        // dans TikTok, lâchée sur Partager (ou sur la vidéo, affichage effacé) : la vidéo
                        // entre dans Florilège avec son image (GardeTikTok ; Perig, 20 déc.)
                        if (!espace && c0 != null && c0.quoi.startsWith("garder") && GardeTikTok.devant() && !SerieTikTok.enCours()) {
                            raviver();
                            rangerAuBord();
                            GardeTikTok.garder(this);
                            glisse = false;
                            break;
                        }
                        // lâchée sur une zone de saisie : Flora propose quoi y écrire (12 déc.)
                        int cx = lpRond.x + taille / 2, cy = lpRond.y + taille / 2;
                        String champ = espace ? null : Liseuse.saisieA(this, cx, cy, px(16));
                        // ou sur le bouton Copier d'un message : Flora le touche et prend le message entier
                        if (champ == null && !espace) champ = Liseuse.copierA(this, cx, cy, px(24));
                        if (champ != null) {
                            raviver();
                            rond.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY);
                            getSharedPreferences("florilege", MODE_PRIVATE).edit().putString("ecran", champ).apply();
                            ouvrirFil(bord()[0], bord()[1]);
                            glisse = false;
                            break;
                        }
                        rangerAuBord();
                        reprendrePalir();   // déplacée sans rien faire : elle reste comme elle était
                    }
                    glisse = false;
                    break;
            }
            return true;
        });
    }

    void ouvrirFlorilege() {
        Intent i = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { startActivity(i); } catch (Exception e) { }
    }

    // ─── Les fenêtres des applis (Fenetres), au coin en haut à droite ───
    // Emportée dans le coin : elles paraissent (on ne les touche pas, Flora tient le doigt) ;
    // lâchée dans l'angle : elles restent, et on les touche (touchables) ; depuis Florilège
    // aussi (pont applis). Toucher à côté les referme. Sans appli connue : rien (l'aperçu
    // d'Android, au lâcher). sauf : l'appli à ne pas montrer (null : celle qui est devant).
    Fenetres fenetres;
    android.widget.FrameLayout hote;
    WindowManager.LayoutParams lpHote;
    boolean sansFenetres;   // aucune appli connue, pour ce geste-ci

    boolean montrerFenetres(boolean touchables) { return montrerFenetres(touchables, null); }
    boolean montrerFenetres(boolean touchables, String sauf) {
        java.util.List<String> liste = Liseuse.autres(sauf);
        if (liste.isEmpty() || hote == null) return false;
        retirerFenetres();
        final Fenetres f = new Fenetres(this, liste, largeurEcran, barre + px(COIN) + px(10));
        if (touchables) f.setOnTouchListener((v, e) -> {
            int k = f.sous(e.getRawX(), e.getRawY());
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN: case MotionEvent.ACTION_MOVE: f.viser(k); break;
                case MotionEvent.ACTION_UP:
                    String paquet = f.paquet(k);
                    retirerFenetres();
                    if (paquet != null) Liseuse.lancer(this, paquet);
                    break;
                case MotionEvent.ACTION_CANCEL: retirerFenetres(); break;
            }
            return true;
        });
        fenetres = f;
        hote.addView(f, new android.widget.FrameLayout.LayoutParams(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT));
        lpHote.width = lpHote.height = WindowManager.LayoutParams.MATCH_PARENT;
        if (touchables) { lpHote.flags &= ~WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE; lpHote.alpha = 1f; }
        else { lpHote.flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE; lpHote.alpha = opacite; }
        maj(hote, lpHote);
        f.post(() -> {   // où la vue commence à l'écran (les cases sont en coordonnées de l'écran)
            int[] l = new int[2];
            f.getLocationOnScreen(l);
            f.decalX = l[0]; f.decalY = l[1];
            f.invalidate();
        });
        rond.performHapticFeedback(android.view.HapticFeedbackConstants.CLOCK_TICK);
        return true;
    }
    // Retirée pendant qu'elle reçoit le toucher (on vient de toucher une fenêtre), la vue reçoit
    // d'Android une annulation, qui rappelait retirerFenetres au milieu du retrait : la même vue
    // retirée deux fois, et l'application tombait (Perig, 12 déc., rapport du journal :
    // IndexOutOfBoundsException dans ViewGroup.removeFromArray). On l'oublie donc d'abord.
    void retirerFenetres() {
        Fenetres f = fenetres;
        fenetres = null;
        if (f == null || hote == null) return;
        f.setOnTouchListener(null);
        try { hote.removeView(f); } catch (RuntimeException e) { /* déjà retirée */ }
        lpHote.width = lpHote.height = 1;
        lpHote.flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE;
        lpHote.alpha = opacite;
        maj(hote, lpHote);
    }

    // depuis Florilège (pont applis) : les fenêtres, touchables, sans Florilège lui-même ;
    // false si la pastille n'est pas là ou si aucune autre appli n'est connue
    static boolean ouvrirFenetres() {
        Pastille p = ici;
        if (p == null || p.wm == null || p.rond == null || Liseuse.autres(p.getPackageName()).isEmpty()) return false;
        p.rond.post(() -> p.montrerFenetres(true, p.getPackageName()));
        return true;
    }
    // pendant qu'on l'emporte ou que les fenêtres sont là : pas de photo d'appli (Liseuse)
    static boolean occupee() { Pastille p = ici; return p != null && (p.glisse || p.lasso || p.filOuvert || p.fenetres != null); }

    // le coin des applis sans fenêtres connues : l'aperçu des applications du téléphone (Liseuse,
    // action globale) ; sans le service d'accessibilité, Flora dit lequel activer et ouvre les réglages
    void ouvrirApplis() {
        rond.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY);
        if (Liseuse.applis()) return;
        rond.postDelayed(() -> direBref("Pour la liste des applis, active « Flora (lasso) » dans Réglages › Accessibilité."), 360);
        Intent i = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { startActivity(i); } catch (Exception e) { }
    }

    // le coin en bas à droite : l'appli d'avant (Liseuse, qui les note au passage)
    void allerPrecedente() {
        rond.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY);
        String r = Liseuse.allerPrecedente(this);
        if ("ok".equals(r)) return;
        if ("aucune".equals(r)) {
            rond.postDelayed(() -> direBref("Je ne connais pas encore d'appli d'avant : je les apprends quand tu passes de l'une à l'autre."), 360);
            return;
        }
        rond.postDelayed(() -> direBref("Pour revenir à l'appli d'avant, active « Flora (lasso) » dans Réglages › Accessibilité."), 360);
        Intent i = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { startActivity(i); } catch (Exception e) { }
    }

    // grandir ou rapetisser autour du centre (au repos : plus aucun geste ne l'appelle)
    void changerTaille(int cible, boolean anime) {
        if (anim != null) anim.cancel();
        final int cx = lpRond.x + taille / 2, cy = lpRond.y + taille / 2;
        if (!anime) { poserTaille(cible, cx, cy); return; }
        anim = ValueAnimator.ofInt(taille, cible);
        anim.setDuration(380);
        anim.setInterpolator(new OvershootInterpolator(2.2f));
        anim.addUpdateListener(a -> poserTaille((int) a.getAnimatedValue(), cx, cy));
        anim.start();
    }

    void poserTaille(int t, int cx, int cy) {
        taille = t;
        lpRond.width = lpRond.height = t;
        lpRond.x = cx - t / 2;
        lpRond.y = cy - t / 2;
        placer();
    }

    // ─── Les vues : le fil de Flora, ou l'espace qui parle ─────────────────
    // Dépliée, la pastille monte en haut à gauche ; à côté d'elle, la rangée des
    // pastilles de résultats (les conversations qui résonnent avec le dernier
    // lasso). Sous la rangée : le fil (toucher Flora) ou l'espace (toucher un
    // résultat), une seule vue à la fois. Toucher ce qui est ouvert referme tout.
    static final int AUCUNE = 0, FIL = 1, ESPACE = 2;
    int vueOuverte = AUCUNE;
    int actif = -1;            // le résultat dont l'espace parle
    boolean filOuvert;         // dépliée (fil ou espace)
    int avantX, avantY;        // sa place avant de se déplier

    int haut() { return barre + px(8); }
    int basRangee() { return haut() + taille; }

    void basculerFil() {
        if (vueOuverte == FIL) { fermerTout(true); return; }
        if (vueOuverte == ESPACE) {   // de l'espace au fil
            vueOuverte = FIL; actif = -1; marquerActif();
            EspaceActivity.refermer();
            lancer(FilActivity.class, null, -1);
            return;
        }
        ouvrirFil();
    }

    void ouvrirFil() { ouvrirFil(lpRond.x, lpRond.y); }

    // Lier dès la capture : le fil ouvert sur une vidéo gardée (flora.js, montrerCapture)
    void voirCapture(String idv) {
        try {
            String o = new org.json.JSONObject().put("captureVoir", idv).toString();
            getSharedPreferences("florilege", MODE_PRIVATE).edit().putString("ecran", o).commit();
        } catch (Exception e) { return; }
        raviver();
        if (filOuvert) fermerTout(false);
        ouvrirFil();
    }

    // retourX, retourY : où elle reviendra quand tout se refermera
    void ouvrirFil(int retourX, int retourY) {
        deplier(retourX, retourY);
        vueOuverte = FIL;
        lancer(FilActivity.class, null, -1);
    }

    void deplier(int retourX, int retourY) {
        if (!filOuvert) { avantX = retourX; avantY = retourY; }
        filOuvert = true;
        raviver();   // dépliée, elle est pleine, qui que ce soit qui l'ouvre (un lemme, la page)
        allerA(px(10), haut());
        montrerRangee(true);
    }

    void ouvrirEspace(int k) {
        if (k < 0 || k >= resultats.size()) return;
        if (vueOuverte == ESPACE && actif == k) { fermerTout(true); return; }
        Resultat r = resultats.get(k);
        actif = k; marquerActif();
        if (vueOuverte == ESPACE && EspaceActivity.aller(r.uuid, r.tour)) return;
        int avant = vueOuverte;
        if (!filOuvert) deplier(lpRond.x, lpRond.y);
        vueOuverte = ESPACE;
        if (avant == FIL) FilActivity.refermer();
        lancer(EspaceActivity.class, r.uuid, r.tour);
    }

    void lancer(Class<?> quoi, String uuid, int tour) {
        Intent i = new Intent(this, quoi).putExtra("bas", basRangee()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (uuid != null) i.putExtra("uuid", uuid).putExtra("tour", tour);
        try { startActivity(i); } catch (Exception e) { fermerTout(true); }
    }

    // revenir : la pastille regagne sa place (anime)
    void fermerTout(boolean revenir) {
        if (!filOuvert) return;
        int v = vueOuverte;
        vueOuverte = AUCUNE; actif = -1; filOuvert = false;
        if (v == FIL) FilActivity.refermer();
        if (v == ESPACE) EspaceActivity.refermer();
        montrerRangee(false);
        marquerActif();
        if (revenir) allerA(avantX, avantY);
    }
    void fermerFil(boolean revenir) { fermerTout(revenir); }

    // appelé par FilActivity ou EspaceActivity quand elle s'est refermée (Retour, à côté, autre appli)
    static void vueFermee(int quelle) {
        Pastille p = ici;
        if (p != null && p.vueOuverte == quelle) p.fermerTout(true);
    }

    // ─── Les pastilles de résultats ───────────────────────────────────────
    static final int RESULTATS = 3;
    static final class Resultat { String uuid, titre, signe, date; int tour; }
    final java.util.List<Resultat> resultats = new java.util.ArrayList<>();
    final java.util.List<Puce> puces = new java.util.ArrayList<>();
    final java.util.List<WindowManager.LayoutParams> lpPuces = new java.util.ArrayList<>();

    // depuis le fil (resonance-vue.js) : [{ uuid, tour, titre, signe, date }]
    static void recevoirResultats(String json) {
        Pastille p = ici;
        if (p != null && p.rond != null) p.rond.post(() -> p.poserResultats(json));
    }

    void poserResultats(String json) {
        viderResultats();
        try {
            org.json.JSONArray a = new org.json.JSONArray(json);
            for (int k = 0; k < a.length() && k < RESULTATS; k++) {
                org.json.JSONObject o = a.getJSONObject(k);
                Resultat r = new Resultat();
                r.uuid = o.getString("uuid"); r.tour = o.optInt("tour", -1);
                r.titre = o.optString("titre"); r.signe = o.optString("signe", "•"); r.date = o.optString("date");
                resultats.add(r);
            }
        } catch (Exception e) { return; }
        int tp = px(46);
        for (int k = 0; k < resultats.size(); k++) {
            final int n = k;
            Puce v = new Puce(this, resultats.get(k));
            v.setOnClickListener(x -> ouvrirEspace(n));
            v.setContentDescription(resultats.get(k).titre);
            WindowManager.LayoutParams lp = parametres(tp, tp, true);
            lp.x = px(10) + taille + px(12) + k * (tp + px(8));
            lp.y = haut() + (taille - tp) / 2;
            puces.add(v); lpPuces.add(lp);
        }
        if (filOuvert) montrerRangee(true);
        raviver();
    }

    void viderResultats() {
        montrerRangee(false);
        puces.clear(); lpPuces.clear(); resultats.clear();
        if (vueOuverte == ESPACE) { vueOuverte = AUCUNE; EspaceActivity.refermer(); }
        actif = -1;
    }

    void montrerRangee(boolean oui) {
        for (int k = 0; k < puces.size(); k++) {
            Puce v = puces.get(k);
            if (oui && !v.isAttachedToWindow()) {
                v.setScaleX(0.3f); v.setScaleY(0.3f); v.setAlpha(0f);
                ajouterVue(v, lpPuces.get(k));
                v.animate().scaleX(1f).scaleY(1f).alpha(1f).setStartDelay(80L * k).setDuration(260)
                        .setInterpolator(new OvershootInterpolator(1.6f)).start();
            } else if (!oui) retirerVue(v);
        }
    }

    void marquerActif() {
        for (int k = 0; k < puces.size(); k++) puces.get(k).actif(k == actif);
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
            placer();
        });
        anim.start();
    }

    // lâchée, elle se range au bord le plus proche, comme les bulles de Messenger
    void rangerAuBord() {
        int[] b = bord();
        allerA(b[0], b[1]);
    }

    // le bord le plus proche (et le retenir) ; en haut, jusque sous la barre d'état, comme la
    // bulle de Messenger (Perig, 12 déc. : 90 dp plus bas, elle restait « dans le chemin »)
    int[] bord() {
        int marge = px(6);
        int x = lpRond.x + taille / 2 < largeurEcran / 2 ? marge : largeurEcran - taille - marge;
        int y = Math.max(barre + px(2), Math.min(hauteurEcran - taille - px(140), lpRond.y));
        prefs.edit().putInt("x", x).putInt("y", y).apply();
        return new int[]{x, y};
    }

    // ─── Les zones de l'écran : en bas le ×, en haut la fleur, en haut à droite les applis
    void montrerZones(boolean oui) {
        if (!oui) {
            retirerVue(croix); retirerVue(fleur); retirerVue(applis); retirerVue(precedente);
            croix = fleur = applis = precedente = null;
            montrerCible(null);
            return;
        }
        if (croix != null) return;
        int t = px(64);
        croix = new Zone(this, Zone.CROIX);
        lpCroix = parametres(t, t, false);
        lpCroix.x = largeurEcran / 2 - t / 2;
        lpCroix.y = hauteurEcran - t - px(48);
        ajouterVue(croix, lpCroix);
        fleur = new Zone(this, Zone.FLEUR);
        lpFleur = parametres(t, t, false);
        lpFleur.x = largeurEcran / 2 - t / 2;
        lpFleur.y = barre + px(16);
        ajouterVue(fleur, lpFleur);
        // les applis : un quart de disque dans l'angle, une poche où il faut pousser la pastille
        // (rangée tout en haut à droite, elle n'y est pas : voir POCHE)
        int tc = px(COIN);
        applis = new Zone(this, Zone.APPLIS);
        lpApplis = parametres(tc, tc, false);
        lpApplis.x = largeurEcran - tc;
        lpApplis.y = 0;
        ajouterVue(applis, lpApplis);
        // l'appli d'avant : le même quart de disque en bas à droite
        int tp = px(COIN);
        precedente = new Zone(this, Zone.PRECEDENTE);
        lpPrecedente = parametres(tp, tp, false);
        lpPrecedente.x = largeurEcran - tp;
        lpPrecedente.y = hauteurEcran - tp;
        ajouterVue(precedente, lpPrecedente);
    }
    // les quarts de disque des coins : COIN dp, allumés ; 80 et 100 dp, ils étaient « presque deux
    // fois trop gros » (Perig, 12 déc.) ; la poche (POCHE dp autour de l'angle) a leur taille
    static final int COIN = 48;
    // le centre de la pastille à moins de POCHE dp de l'angle de l'écran (rangée au plus haut à
    // droite, elle en est à 65 dp au moins)
    static final int POCHE = 52;

    // la zone sous la pastille : la poche des applis, sinon la plus proche à moins de 70 dp
    Zone zoneSous() {
        if (croix == null) return null;
        float cx = lpRond.x + taille / 2f, cy = lpRond.y + taille / 2f;
        if (applis != null && Math.hypot(largeurEcran - cx, cy) < px(POCHE)) return applis;
        if (precedente != null && Math.hypot(largeurEcran - cx, hauteurEcran - cy) < px(POCHE)) return precedente;
        Zone[] zones = {croix, fleur};
        WindowManager.LayoutParams[] lps = {lpCroix, lpFleur};
        Zone meilleure = null;
        double dmin = px(70);
        for (int k = 0; k < zones.length; k++) {
            if (zones[k] == null || lps[k] == null) continue;
            double d = Math.hypot(cx - (lps[k].x + lps[k].width / 2f), cy - (lps[k].y + lps[k].height / 2f));
            if (d < dmin) { dmin = d; meilleure = zones[k]; }
        }
        return meilleure;
    }
    static void allumer(Zone z, Zone sous) { if (z != null) z.allumer(z == sous); }

    // ─── Ce qu'il y a sous elle pendant qu'on l'emporte (12 déc.) ─────────
    // Perig : la pastille lâchée agit selon ce qu'il y a dessous ; elle doit le dire avant
    // qu'on la lâche. Pendant le glisser, un fil à part demande à la Liseuse ce qu'il y a
    // sous son centre (une demande à la fois ; la suivante part de la dernière place
    // voulue) ; une zone de saisie ou un bouton Copier s'entoure d'or, et une étiquette au-
    // dessus de la pastille dit ce qu'elle fera. Une petite vibration à chaque cible neuve.
    android.os.HandlerThread sonde;
    android.os.Handler fileSonde;
    int vouluX, vouluY;
    boolean sondeEnCours;
    Liseuse.Cible cible;
    Cadre cadre;
    WindowManager.LayoutParams lpCadre;

    void fileSondePrete() {
        if (sonde != null) return;
        sonde = new android.os.HandlerThread("sonde");
        sonde.start();
        fileSonde = new android.os.Handler(sonde.getLooper());
    }
    // sur la même file que la sonde : il passe avant les recherches du geste
    void releverBoutons() {
        if (!Liseuse.active()) return;
        Liseuse.boutons = null;
        fileSondePrete();
        fileSonde.post(() -> Liseuse.releverBoutons(this));
    }

    void sonder(int x, int y) {
        vouluX = x; vouluY = y;
        if (sondeEnCours || !Liseuse.active()) return;
        fileSondePrete();
        sondeEnCours = true;
        final int sx = x, sy = y;
        fileSonde.postDelayed(() -> {
            Liseuse.Cible c = Liseuse.cibleA(this, sx, sy, px(16), px(24));
            rond.post(() -> {
                sondeEnCours = false;
                if (!glisse || croix == null) return;   // lâchée entre-temps
                if (zoneSous() == null) montrerCible(c);
                if (vouluX != sx || vouluY != sy) sonder(vouluX, vouluY);
            });
        }, 50);
    }

    void montrerCible(Liseuse.Cible c) {
        Liseuse.Cible avant = cible;
        cible = c;
        if (c == null) {
            retirerVue(cadre); cadre = null;
            if (rond != null) rond.allumer(false);
            return;
        }
        if (cadre == null) {
            cadre = new Cadre(this);
            lpCadre = parametres(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT, false);
            lpCadre.x = 0; lpCadre.y = 0;
            ajouterVue(cadre, lpCadre);
            final Cadre k = cadre;
            k.post(() -> {
                int[] l = new int[2];
                k.getLocationOnScreen(l);
                k.decalX = l[0]; k.decalY = l[1];
                k.invalidate();
            });
        }
        cadre.poser(c.r, "saisie".equals(c.quoi) ? "✎ Écrire ici" : c.quoi.startsWith("garder") ? "✿ Garder dans Florilège" : "⧉ Prendre ce message");
        cadre.suivre(lpRond.x + taille / 2, lpRond.y, taille);
        rond.allumer(true);
        if (!c.pareille(avant)) rond.performHapticFeedback(android.view.HapticFeedbackConstants.CLOCK_TICK);
    }

    // ─── Le lasso, et le surligneur ───────────────────────────────────────
    // Appui long, puis on emmène Flora : un trait doré la suit sur tout l'écran (fenêtre
    // qui laisse passer le toucher). Arrêtée un instant sur du texte, le trait devient un
    // feutre (Surligneur.java) : il part de là, et le passage va jusqu'au mot où l'on
    // lâche. Sans texte dessous (une image, une vidéo), le lasso : lâchée, la boucle se
    // ferme et reste un moment, puis Flora regagne son bord.
    static final long DUREE_LASSO = 5000, ARRET_FEUTRE = 380;
    final Runnable effacer = this::effacerLasso;
    boolean feutre, armeFeutre;
    float lassoX, lassoY, arretX, arretY, feutreX, feutreY, doigtLassoX, doigtLassoY;
    long debutLasso;
    String raisonFeutre;   // pourquoi le feutre ne s'est pas posé (dit en petit sur la carte, sans console)
    // le doigt s'est arrêté : du texte dessous, le feutre se pose
    final Runnable arret = new Runnable() {
        @Override public void run() {
            if (!lasso || feutre || trait == null) return;
            // le texte sous le doigt, demandé à l'instant (quelques nœuds, pas tout l'écran)
            long t0 = System.currentTimeMillis();
            Surligneur.Texte sous = null;
            try { sous = Surligneur.texteA(Pastille.this, arretX, arretY, px(14)); } catch (Throwable e) { raisonFeutre = "erreur " + e.getClass().getSimpleName(); return; }
            if (sous == null) {   // pas de texte : le lasso continue
                raisonFeutre = (Liseuse.ici == null ? "« Flora (lasso) » pas activé" : "rien sous le doigt à " + Math.round(arretX) + "," + Math.round(arretY))
                        + " (" + (System.currentTimeMillis() - t0) + " ms)";
                return;
            }
            feutre = true;
            raisonFeutre = null;
            feutreX = arretX; feutreY = arretY;
            rond.performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS);
            float h = px(20);
            try { h = Surligneur.hauteurLigne(sous, arretX, arretY, h); } catch (Throwable e) { }
            trait.feutre(arretX, arretY, Math.max(px(12), Math.min(px(30), h)));
        }
    };

    void commencerLasso(float x, float y) {
        lasso = true;
        feutre = false; armeFeutre = false;
        lassoX = x; lassoY = y; doigtLassoX = x; doigtLassoY = y;
        debutLasso = System.currentTimeMillis();
        raisonFeutre = "pas d'arrêt une fois Flora emportée de son bord";
        rond.removeCallbacks(arret);
        Liseuse.viderCache();
        viderResultats();   // un nouveau lasso : de nouvelles résonances
        effacerLasso();
        trait = new Trait(this);
        lpTrait = parametres(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT, false);
        lpTrait.x = 0; lpTrait.y = 0;
        wm.addView(trait, lpTrait);
        // le trait passe au-dessus de la pastille ; il laisse passer le toucher, le geste continue
        trait.post(() -> {
            int[] l = new int[2];
            trait.getLocationOnScreen(l);
            trait.decalX = l[0]; trait.decalY = l[1];
        });
        trait.debut(x, y);
        centrerSur(x, y);
    }

    void suivreLasso(float x, float y) {
        if (trait == null) return;
        trait.ajouter(x, y);
        centrerSur(x, y);
        doigtLassoX = x; doigtLassoY = y;
        if (feutre) return;
        // le feutre ne se pose qu'une fois Flora emportée de son bord (pas sur le texte d'à côté)
        if (!armeFeutre && Math.hypot(x - lassoX, y - lassoY) > taille * 0.6f) { armeFeutre = true; arretX = x; arretY = y; rond.postDelayed(arret, ARRET_FEUTRE); }
        if (armeFeutre && Math.hypot(x - arretX, y - arretY) > px(9)) {
            arretX = x; arretY = y;
            rond.removeCallbacks(arret);
            rond.postDelayed(arret, ARRET_FEUTRE);
        }
    }

    void finirLasso() {
        if (trait == null) return;
        rond.removeCallbacks(arret);
        trait.removeCallbacks(effacer);
        if (feutre) {
            Surligneur.Prise p = null;
            String raison = null;
            try {
                // les textes entre le début et la fin, toute la largeur (une ligne de marge)
                int marge = px(40);
                Rect bande = new Rect(0, Math.round(Math.min(feutreY, doigtLassoY)) - marge, largeurEcran, Math.round(Math.max(feutreY, doigtLassoY)) + marge);
                p = Surligneur.prendre(Surligneur.releverMaintenant(this, bande), feutreX, feutreY, doigtLassoX, doigtLassoY);
                if (p == null) raison = "rien relevé entre le début et la fin";
            } catch (Throwable e) { raison = "erreur " + e.getClass().getSimpleName(); }
            if (p == null) raisonFeutre = "feutre posé, mais " + raison;
            if (p != null) {
                // ce qui est pris, montré quelques instants : les lignes, la fin en rose
                trait.montrer(p.bandes, p.bout);
                trait.postDelayed(effacer, DUREE_LASSO);
                transmettre(p.json, bord());
                return;
            }
        }
        trait.fermer();
        // ce qu'elle a entouré, gardé pour l'étape suivante (la lecture)
        RectF r = trait.bornes();
        prefs.edit().putString("lasso", Math.round(r.left) + "," + Math.round(r.top) + ","
                + Math.round(r.right) + "," + Math.round(r.bottom)).apply();
        trait.postDelayed(effacer, DUREE_LASSO);

        // Flora lit ce qu'il y a dans la boucle, puis le dit dans son fil (et pourquoi pas de feutre)
        String lu = Liseuse.lire(this, trait.chemin, largeurEcran, hauteurEcran, false);
        if (lu != null && raisonFeutre != null) try { lu = new org.json.JSONObject(lu).put("sansFeutre", raisonFeutre).toString(); } catch (Exception e) { }
        transmettre(lu, bord());
    }

    // « Qu'est-ce que tu vois ? » (toucher deux fois) : elle lit toute la page,
    // même hors de l'écran (ce qui est visible, on l'entoure avec le lasso)
    void voir() {
        effacerLasso();
        rond.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY);
        int[] retour = filOuvert ? new int[]{avantX, avantY} : new int[]{lpRond.x, lpRond.y};
        fermerTout(false);   // ce qu'elle lit, c'est l'application en dessous, pas son propre fil
        Liseuse.viderCache();
        Path tout = new Path();
        tout.addRect(0, 0, largeurEcran, hauteurEcran, Path.Direction.CW);
        transmettre(Liseuse.lire(this, tout, largeurEcran, hauteurEcran, true), retour);
    }

    // ce qu'elle a lu part vers le fil (la préférence « ecran », comme pour l'assistant)
    void transmettre(String lu, int[] retour) {
        SharedPreferences p = getSharedPreferences("florilege", MODE_PRIVATE);
        if (lu == null) {
            // pas encore activée : elle le demande (une fois), puis on recommence
            p.edit().putString("ecran", "{\"lasso\":true,\"sansAcces\":true}").apply();
            allerA(retour[0], retour[1]);
            Intent i = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try { startActivity(i); } catch (Exception e) { }
            return;
        }
        p.edit().putString("ecran", lu).apply();
        ouvrirFil(retour[0], retour[1]);   // elle regagnera sa place quand le fil se refermera
    }

    void effacerLasso() {
        if (trait == null) return;
        trait.removeCallbacks(effacer);
        retirerVue(trait);
        trait = null;
    }

    void centrerSur(float x, float y) {
        lpRond.x = Math.round(x - taille / 2f);
        lpRond.y = Math.round(y - taille / 2f);
        placer();
    }

    // ─── Les dessins ──────────────────────────────────────────────────────
    // la pastille : le visage de Flora dans un disque cerclé d'or
    static final class Rond extends View {
        final Paint peinture = new Paint(Paint.ANTI_ALIAS_FLAG);
        final Paint anneau = new Paint(Paint.ANTI_ALIAS_FLAG);
        final Paint corps = new Paint(Paint.ANTI_ALIAS_FLAG);
        final Bitmap image;
        final Matrix matrice = new Matrix();
        final BitmapShader shader;
        boolean allume;   // au-dessus d'une cible : l'anneau s'avive et s'épaissit
        // se tourner, comme une pièce, sur l'axe vertical : de face, de tranche, de dos
        int disque;            // son diamètre, en px
        float angle, axe;      // en degrés ; l'axe, dans la fenêtre
        final float epaisseur; // sa tranche
        boolean fine;

        void tourner(float a) { if (a != angle) { angle = a; invalidate(); } }
        void poser(int d, float x, boolean f) {
            if (d == disque && x == axe && f == fine) return;
            disque = d; axe = x; fine = f;
            invalidate();
        }
        // de tranche, contre le bord : la tirer n'est pas le geste Retour du téléphone
        @Override protected void onLayout(boolean change, int g, int h, int dr, int b) {
            super.onLayout(change, g, h, dr, b);
            if (Build.VERSION.SDK_INT >= 29) setSystemGestureExclusionRects(fine
                    ? java.util.Collections.singletonList(new Rect(0, 0, dr - g, b - h)) : java.util.Collections.<Rect>emptyList());
        }

        void allumer(boolean oui) { if (oui != allume) { allume = oui; invalidate(); } }

        Rond(Context c, Bitmap image) {
            super(c);
            this.image = image;
            epaisseur = 3f * c.getResources().getDisplayMetrics().density;
            anneau.setStyle(Paint.Style.STROKE);
            anneau.setColor(Color.argb(230, 232, 196, 104));
            shader = new BitmapShader(image, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
            peinture.setShader(shader);
        }

        @Override protected void onDraw(Canvas c) {
            float t = disque, r = t / 2f, rad = (float) Math.toRadians(angle);
            float cos = (float) Math.cos(rad), sin = (float) Math.sin(rad), large = Math.abs(cos);
            c.translate(axe, getHeight() / 2f);
            // le corps de la pièce : deux ovales écartés de son épaisseur, et ce qu'il y a entre
            float demi = epaisseur * Math.abs(sin) / 2f;
            if (demi > 0.5f) {
                float rx = r * large + demi, fin = epaisseur / 8f;
                corps.setStyle(Paint.Style.FILL);
                corps.setColor(Color.rgb(214, 172, 82));
                float coin = Math.min(rx, r);
                c.drawRoundRect(-rx, -r, rx, r, coin, large < 0.02f ? coin : r, corps);
                corps.setStyle(Paint.Style.STROKE);   // un filet sombre : l'or se voit aussi sur une page blanche
                corps.setStrokeWidth(fin);
                corps.setColor(Color.argb(150, 48, 36, 20));
                c.drawRoundRect(-rx + fin / 2, -r + fin / 2, rx - fin / 2, r - fin / 2, coin, large < 0.02f ? coin : r, corps);
            }
            if (large < 0.02f) return;   // la tranche seule
            // la face tournée vers nous
            c.translate((cos * sin > 0 ? 1 : -1) * demi, 0);
            c.scale(large, 1f);
            c.translate(-r, -r);
            float bord = Math.max(2f, t * 0.03f);
            if (allume) bord *= 2.2f;
            if (cos > 0) {
                float e = t / Math.min(image.getWidth(), image.getHeight());
                matrice.setScale(e, e);
                matrice.postTranslate((t - image.getWidth() * e) / 2f, (t - image.getHeight() * e) / 2f);
                shader.setLocalMatrix(matrice);
                c.drawCircle(r, r, r - bord, peinture);
            } else {   // le dos : sombre, une fleur
                corps.setStyle(Paint.Style.FILL);
                corps.setColor(Color.rgb(26, 26, 46));
                c.drawCircle(r, r, r - bord, corps);
                corps.setColor(Color.rgb(232, 196, 104));
                corps.setAlpha(230);
                for (int k = 0; k < 6; k++) c.drawCircle(r + t * 0.15f * (float) Math.cos(k * Math.PI / 3), r + t * 0.15f * (float) Math.sin(k * Math.PI / 3), t * 0.075f, corps);
                corps.setColor(Color.rgb(255, 226, 150));
                c.drawCircle(r, r, t * 0.07f, corps);
            }
            anneau.setStrokeWidth(bord);
            anneau.setColor(allume ? Color.rgb(255, 214, 120) : Color.argb(230, 232, 196, 104));
            c.drawCircle(r, r, r - bord / 2f, anneau);
        }
    }

    // une pastille de résultat : le signe de sa source et sa date, cerclés d'or
    // (plus vif quand l'espace parle d'elle)
    static final class Puce extends View {
        final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        final Resultat r;
        boolean actif;
        Puce(Context c, Resultat r) { super(c); this.r = r; }
        void actif(boolean oui) { if (oui != actif) { actif = oui; invalidate(); } }
        @Override protected void onDraw(Canvas c) {
            float t = Math.min(getWidth(), getHeight()), m = t / 2f, bord = Math.max(2f, t * (actif ? 0.07f : 0.04f));
            p.setStyle(Paint.Style.FILL);
            p.setColor(Color.rgb(26, 26, 46));
            c.drawCircle(m, m, m - bord, p);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(bord);
            p.setColor(actif ? Color.rgb(255, 214, 120) : Color.argb(200, 232, 196, 104));
            if (actif) p.setShadowLayer(t * 0.12f, 0, 0, Color.argb(200, 255, 200, 100)); else p.clearShadowLayer();
            c.drawCircle(m, m, m - bord / 2f - (actif ? t * 0.04f : 0), p);
            p.clearShadowLayer();
            p.setStyle(Paint.Style.FILL);
            p.setTextAlign(Paint.Align.CENTER);
            p.setColor(Color.rgb(255, 214, 120));
            p.setTextSize(t * 0.34f);
            c.drawText(r.signe == null || r.signe.isEmpty() ? "•" : r.signe, m, m + t * 0.04f, p);
            p.setColor(Color.argb(220, 232, 230, 223));
            p.setTextSize(t * 0.17f);
            c.drawText(r.date == null ? "" : r.date, m, m + t * 0.30f, p);
        }
    }

    // une zone : le × (retirer), la fleur (retrouver l'espace) ou les applis (l'aperçu des
    // applications) ; s'allume quand la pastille est dessus
    static final class Zone extends View {
        static final int CROIX = 0, FLEUR = 1, APPLIS = 2, PRECEDENTE = 3;
        final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        final int genre;
        boolean allume;
        Zone(Context c, int genre) { super(c); this.genre = genre; }
        void allumer(boolean oui) { if (oui != allume) { allume = oui; invalidate(); } }
        @Override protected void onDraw(Canvas c) {
            float t = getWidth(), r = t / 2f;
            p.setStyle(Paint.Style.FILL);
            int fond = genre == FLEUR ? Color.argb(220, 120, 96, 40)
                    : genre == APPLIS || genre == PRECEDENTE ? Color.argb(220, 64, 76, 118) : Color.argb(220, 200, 60, 60);
            p.setColor(allume ? fond : Color.argb(150, 30, 30, 40));
            if (genre == APPLIS) {
                // un quart de disque centré sur l'angle de l'écran, quatre petites applis dedans
                c.drawCircle(t, 0, allume ? t : t * 0.85f, p);
                p.setColor(Color.rgb(232, 196, 104));
                float a = t * 0.13f, e = t * 0.05f, coin = t * 0.035f;
                float mx = t * 0.6f, my = t * 0.52f;   // plus bas que le milieu : la barre d'état couvre le haut
                for (int i = 0; i < 2; i++)
                    for (int j = 0; j < 2; j++) {
                        float x0 = mx - e / 2 - a + i * (a + e), y0 = my - e / 2 - a + j * (a + e);
                        c.drawRoundRect(x0, y0, x0 + a, y0 + a, coin, coin, p);
                    }
                return;
            }
            if (genre == PRECEDENTE) {
                // un quart de disque centré sur l'angle en bas à droite, deux flèches qui vont et viennent
                c.drawCircle(t, t, allume ? t : t * 0.85f, p);
                p.setColor(Color.rgb(232, 196, 104));
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(t * 0.04f);
                p.setStrokeCap(Paint.Cap.ROUND);
                float mx = t * 0.6f, my = t * 0.6f, a = t * 0.17f, e = t * 0.08f, pt = t * 0.07f;
                c.drawLine(mx - a, my - e, mx + a, my - e, p);
                c.drawLine(mx - a, my - e, mx - a + pt, my - e - pt, p);
                c.drawLine(mx - a, my - e, mx - a + pt, my - e + pt, p);
                c.drawLine(mx - a, my + e, mx + a, my + e, p);
                c.drawLine(mx + a, my + e, mx + a - pt, my + e - pt, p);
                c.drawLine(mx + a, my + e, mx + a - pt, my + e + pt, p);
                return;
            }
            c.drawCircle(r, r, allume ? r : r * 0.85f, p);
            if (genre == FLEUR) {
                // cinq pétales dorés autour d'un cœur : l'espace, Florilège
                p.setColor(Color.rgb(232, 196, 104));
                float d = t * 0.15f, rp = t * 0.11f;
                for (int k = 0; k < 5; k++) {
                    double a = -Math.PI / 2 + k * 2 * Math.PI / 5;
                    c.drawCircle(r + (float) Math.cos(a) * d, r + (float) Math.sin(a) * d, rp, p);
                }
                p.setColor(Color.rgb(250, 236, 200));
                c.drawCircle(r, r, t * 0.07f, p);
            } else {
                p.setColor(Color.WHITE);
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(t * 0.06f);
                float k = t * 0.18f;
                c.drawLine(r - k, r - k, r + k, r + k, p);
                c.drawLine(r - k, r + k, r + k, r - k, p);
            }
        }
    }

    // la cible sous la pastille : un cadre doré autour d'elle, et au-dessus de la pastille une
    // étiquette qui dit ce qu'elle fera (fenêtre de tout l'écran, qui laisse passer le toucher)
    static final class Cadre extends View {
        final Paint ligne = new Paint(Paint.ANTI_ALIAS_FLAG);
        final Paint fond = new Paint(Paint.ANTI_ALIAS_FLAG);
        final Paint pastilleTexte = new Paint(Paint.ANTI_ALIAS_FLAG);
        final Paint texte = new Paint(Paint.ANTI_ALIAS_FLAG);
        final RectF r = new RectF(), boite = new RectF();
        final float dp;
        int decalX, decalY;
        String etiquette = "";
        float cx, haut;
        int taille;

        Cadre(Context c) {
            super(c);
            dp = c.getResources().getDisplayMetrics().density;
            ligne.setStyle(Paint.Style.STROKE);
            ligne.setStrokeWidth(2.5f * dp);
            ligne.setColor(Color.rgb(255, 214, 120));
            ligne.setShadowLayer(6 * dp, 0, 0, Color.argb(170, 255, 200, 100));
            fond.setStyle(Paint.Style.FILL);
            fond.setColor(Color.argb(30, 232, 196, 104));
            pastilleTexte.setStyle(Paint.Style.FILL);
            pastilleTexte.setColor(Color.argb(235, 26, 26, 46));
            texte.setColor(Color.rgb(255, 214, 120));
            texte.setTextSize(14 * dp);
            texte.setTextAlign(Paint.Align.CENTER);
        }
        void poser(android.graphics.Rect zone, String quoi) {
            r.set(zone);
            r.inset(-5 * dp, -5 * dp);
            etiquette = quoi;
            invalidate();
        }
        void suivre(float cx, float haut, int taille) { this.cx = cx; this.haut = haut; this.taille = taille; invalidate(); }
        @Override protected void onDraw(Canvas c) {
            c.save();
            c.translate(-decalX, -decalY);
            float arrondi = 10 * dp;
            c.drawRoundRect(r, arrondi, arrondi, fond);
            c.drawRoundRect(r, arrondi, arrondi, ligne);
            // l'étiquette au-dessus de la pastille (dessous, si elle est trop haut)
            float l = texte.measureText(etiquette) + 24 * dp, h = 30 * dp;
            float y = haut - 10 * dp - h;
            if (y < 24 * dp) y = haut + taille + 10 * dp;
            float x = Math.max(8 * dp, Math.min(getWidth() + decalX - 8 * dp - l, cx - l / 2));
            boite.set(x, y, x + l, y + h);
            c.drawRoundRect(boite, h / 2, h / 2, pastilleTexte);
            c.drawText(etiquette, x + l / 2, y + h / 2 - (texte.descent() + texte.ascent()) / 2, texte);
            c.restore();
        }
    }

    // le lasso : un trait doré qui suit Flora, puis une boucle fermée, légèrement remplie
    static final class Trait extends View {
        final Paint ligne = new Paint(Paint.ANTI_ALIAS_FLAG);
        final Paint fond = new Paint(Paint.ANTI_ALIAS_FLAG);
        final Paint feutre = new Paint(Paint.ANTI_ALIAS_FLAG);
        final Paint bande = new Paint(Paint.ANTI_ALIAS_FLAG);
        final Paint bout = new Paint(Paint.ANTI_ALIAS_FLAG);
        final Path chemin = new Path();
        final Path trace = new Path();   // le feutre, depuis là où il s'est posé
        final RectF r = new RectF();
        int decalX, decalY;   // où commence la fenêtre (pour passer des coordonnées de l'écran aux siennes)
        boolean ferme, enFeutre;
        float dernierX, dernierY;
        java.util.List<RectF> bandes;   // ce que le surligneur a pris (coordonnées de l'écran)
        RectF fin;            // sa dernière lettre
        final float dp;

        Trait(Context c) {
            super(c);
            dp = c.getResources().getDisplayMetrics().density;
            ligne.setStyle(Paint.Style.STROKE);
            ligne.setStrokeWidth(2 * dp);
            ligne.setStrokeCap(Paint.Cap.ROUND);
            ligne.setStrokeJoin(Paint.Join.ROUND);
            ligne.setPathEffect(new CornerPathEffect(12 * dp));
            ligne.setColor(Color.argb(110, 232, 196, 104));   // pendant le geste : fin et pâle, pour ne pas cacher le texte
            fond.setStyle(Paint.Style.FILL);
            fond.setColor(Color.argb(36, 232, 196, 104));
            // le feutre : jaune translucide, épais comme une ligne de texte, bouts plats
            feutre.setStyle(Paint.Style.STROKE);
            feutre.setStrokeCap(Paint.Cap.BUTT);
            feutre.setStrokeJoin(Paint.Join.ROUND);
            feutre.setPathEffect(new CornerPathEffect(8 * dp));
            feutre.setColor(Color.argb(110, 255, 226, 60));
            bande.setStyle(Paint.Style.FILL);
            bande.setColor(Color.argb(95, 255, 226, 60));
            bout.setStyle(Paint.Style.FILL);
            bout.setColor(Color.argb(150, 200, 24, 110));   // le rose des lemmes dehors
        }
        void debut(float x, float y) { chemin.reset(); chemin.moveTo(x, y); dernierX = x; dernierY = y; invalidate(); }
        void ajouter(float x, float y) {
            if (Math.hypot(x - dernierX, y - dernierY) < 4) return;
            chemin.lineTo(x, y);
            if (enFeutre) trace.lineTo(x, y);
            dernierX = x; dernierY = y; invalidate();
        }
        // le feutre se pose ici : le trait doré d'avant s'efface
        void feutre(float x, float y, float epaisseur) {
            enFeutre = true;
            feutre.setStrokeWidth(epaisseur);
            trace.reset(); trace.moveTo(x, y); trace.lineTo(x + 1, y);
            dernierX = x; dernierY = y;
            invalidate();
        }
        // ce qui a été pris : les lignes, et la dernière lettre en rose
        void montrer(java.util.List<RectF> bandes, RectF fin) { this.bandes = bandes; this.fin = fin; invalidate(); }
        void fermer() {
            chemin.close(); ferme = true;
            ligne.setColor(Color.rgb(232, 196, 104));
            ligne.setShadowLayer(6 * dp, 0, 0, Color.argb(160, 255, 200, 100));
            invalidate();
        }
        RectF bornes() { chemin.computeBounds(r, true); return r; }
        @Override protected void onDraw(Canvas c) {
            c.save();
            c.translate(-decalX, -decalY);
            if (bandes != null) {
                for (RectF b : bandes) c.drawRoundRect(b.left - 2 * dp, b.top - 1, b.right + 2 * dp, b.bottom + 1, 3 * dp, 3 * dp, bande);
                if (fin != null) {
                    // la fin : un trait rose sous la dernière lettre, et une petite marque au bout
                    c.drawRect(fin.left, fin.bottom - 2 * dp, fin.right + 1 * dp, fin.bottom + 1 * dp, bout);
                    c.drawRoundRect(fin.right, fin.top - 1, fin.right + 3 * dp, fin.bottom + 1 * dp, 1.5f * dp, 1.5f * dp, bout);
                }
            } else if (enFeutre) c.drawPath(trace, feutre);
            else {
                if (ferme) c.drawPath(chemin, fond);
                c.drawPath(chemin, ligne);
            }
            c.restore();
        }
    }
}
