package org.florilege;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Person;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.BitmapFactory;
import android.graphics.drawable.Icon;
import android.os.Build;

import java.util.Collections;

// La bulle de Flora sur le téléphone, à la façon de Messenger : une
// notification de conversation avec Flora, que le système montre en tête
// flottante par-dessus les autres applications. La toucher ouvre BulleActivity
// (la conversation seule, bulle.html). Toujours présente : reposée à chaque
// ouverture et à chaque sortie de Florilège.
//
// Android demande pour cela (depuis Android 11) une conversation : une Person,
// un raccourci durable, et une notification de messagerie. La personne garde la
// main : elle peut refuser les bulles de Florilège dans les réglages.
final class Bulle {
    static final String CANAL = "flora";
    static final String RACCOURCI = "flora";
    static final int NUMERO = 7;

    // dans Florilège, la pastille de la page suffit : la bulle du système se retire
    static void retirer(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) nm.cancel(NUMERO);
    }

    static boolean poser(Context c) { return poser(c, "Je suis là.", false); }

    // message : ce que dit la tête ; ouvrir : déplier la bulle (quand Flora a quelque chose à montrer)
    // rend vrai si la bulle peut apparaître (notifications et bulles permises)
    static boolean poser(Context c, String message, boolean ouvrir) {
        if (Build.VERSION.SDK_INT < 30) return false;   // pas de bulles de conversation avant Android 11
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null || !nm.areNotificationsEnabled()) return false;

        if (nm.getNotificationChannel(CANAL) == null) {
            NotificationChannel canal = new NotificationChannel(CANAL, "Flora", NotificationManager.IMPORTANCE_DEFAULT);
            canal.setDescription("La bulle de Flora, toujours à portée");
            canal.setSound(null, null);
            canal.enableVibration(false);
            canal.setShowBadge(false);
            canal.setAllowBubbles(true);
            nm.createNotificationChannel(canal);
        }

        Icon visage = Icon.createWithAdaptiveBitmap(
                BitmapFactory.decodeResource(c.getResources(), R.drawable.ic_flora_bulle));
        Person flora = new Person.Builder().setName("Flora").setIcon(visage).setKey("flora").setImportant(true).build();
        Person moi = new Person.Builder().setName("Moi").setKey("moi").build();

        // le raccourci durable : sans lui, pas de bulle
        Intent ouvrirCarte = new Intent(c, MainActivity.class).setAction(Intent.ACTION_VIEW);
        ShortcutInfo raccourci = new ShortcutInfo.Builder(c, RACCOURCI)
                .setShortLabel("Flora")
                .setLongLived(true)
                .setIcon(visage)
                .setPerson(flora)
                .setIntent(ouvrirCarte)
                .setCategories(Collections.singleton("org.florilege.CONVERSATION"))
                .build();
        ShortcutManager sm = c.getSystemService(ShortcutManager.class);
        if (sm != null) sm.pushDynamicShortcut(raccourci);

        Intent i = new Intent(c, BulleActivity.class);
        PendingIntent dans = PendingIntent.getActivity(c, 0, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE);
        Notification.BubbleMetadata bulle = new Notification.BubbleMetadata.Builder(dans, visage)
                .setDesiredHeight(4000)   // le système borne à la hauteur maximale : la taille standard
                .setAutoExpandBubble(ouvrir)
                .setSuppressNotification(true)   // la tête seule, pas de notification dans la liste
                .build();

        Notification.MessagingStyle style = new Notification.MessagingStyle(moi)
                .addMessage(message, System.currentTimeMillis(), flora);

        Notification n = new Notification.Builder(c, CANAL)
                .setSmallIcon(R.drawable.ic_flora_petite)
                .setContentTitle("Flora")
                .setContentText(message)
                .setStyle(style)
                .setShortcutId(RACCOURCI)
                .addPerson(flora)
                .setCategory(Notification.CATEGORY_MESSAGE)
                .setBubbleMetadata(bulle)
                .setContentIntent(dans)
                .setOnlyAlertOnce(!ouvrir)
                .setShowWhen(false)
                .build();
        try { nm.notify(NUMERO, n); } catch (SecurityException e) { return false; }
        return Build.VERSION.SDK_INT < 31 || nm.getBubblePreference() != NotificationManager.BUBBLE_PREFERENCE_NONE;
    }
}
