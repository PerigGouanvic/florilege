package org.florilege;

import android.app.Notification;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import org.json.JSONObject;

// Les notifications des applications d'IA (Claude, ChatGPT, Kagi…), pour que la
// carte d'une session s'allume quand elle a répondu (docs/app/sessions.js).
// Au choix de la personne : Réglages › Notifications › Accès aux notifications.
// Android donne accès à toutes les notifications ; on n'en garde que celles des
// applications d'IA et celles qu'un navigateur montre pour un site d'IA. Toutes
// les autres sont laissées sans être lues ni gardées.
public class Veilleur extends NotificationListenerService {
    static volatile boolean connecte;

    @Override public void onListenerConnected() { connecte = true; }
    @Override public void onListenerDisconnected() { connecte = false; }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            String p = sbn.getPackageName();
            boolean appli = Sessions.APPLIS.contains(p);
            if (!appli && !Sessions.NAVIGATEURS.contains(p)) return;   // ni lue ni gardée
            Notification n = sbn.getNotification();
            if ((n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
            Bundle x = n.extras;
            String titre = texte(x, Notification.EXTRA_TITLE);
            String corps = texte(x, Notification.EXTRA_BIG_TEXT);
            if (corps.isEmpty()) corps = texte(x, Notification.EXTRA_TEXT);
            String sous = texte(x, Notification.EXTRA_SUB_TEXT);
            if (!appli && !Sessions.nommeIA(sous + " " + titre + " " + corps)) return;   // un autre site : rien
            JSONObject o = new JSONObject();
            o.put("paquet", p);
            o.put("app", Liseuse.nomApp(this, p));
            o.put("titre", couper(titre, 200));
            o.put("texte", couper(corps, 300));
            o.put("sous", couper(sous, 100));
            o.put("t", sbn.getPostTime());
            Sessions.ajouter(this, "notifsIA", o, Sessions.MAX_NOTIFS);
        } catch (Exception e) { /* rien */ }
    }

    static String texte(Bundle x, String cle) {
        CharSequence cs = x == null ? null : x.getCharSequence(cle);
        return cs == null ? "" : cs.toString().trim();
    }
    static String couper(String s, int n) { return s.length() > n ? s.substring(0, n) : s; }

    static boolean permis(Context c) {
        ComponentName cn = new ComponentName(c, Veilleur.class);
        if (Build.VERSION.SDK_INT >= 27) {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            return nm != null && nm.isNotificationListenerAccessGranted(cn);
        }
        String l = Settings.Secure.getString(c.getContentResolver(), "enabled_notification_listeners");
        return l != null && l.contains(cn.flattenToString());
    }

    // la page des réglages où on le permet (Florilège directement, si Android le sait)
    static void demander(Context c) {
        Intent i;
        if (Build.VERSION.SDK_INT >= 30) {
            i = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS);
            i.putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, new ComponentName(c, Veilleur.class).flattenToString());
        } else i = new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS");
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { c.startActivity(i); }
        catch (Exception e) {
            try { c.startActivity(new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
            catch (Exception ignore) { }
        }
    }
}
