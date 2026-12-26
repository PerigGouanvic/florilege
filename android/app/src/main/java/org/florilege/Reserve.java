package org.florilege;

import android.accessibilityservice.AccessibilityServiceInfo;
import android.content.Context;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;

// La réserve (Perig, 25 déc. : « Elle reçoit des dizaines de doi d'un seul coup. Elle en colle
// un à la fois quand elle reconnait un champ de saisie qui s'y prête […]. Une fois collé, cet
// élément est déplacé dans une corbeille ou un tampon. »). La page la remplit (docs/app/doi.js) ;
// ici, la Liseuse prévient quand une page change, on cherche le champ, on écrit, on vérifie que
// c'est bien arrivé, et seulement alors l'élément passe au tampon. Rien n'est envoyé.
// Réserve vide ou en pause : rien n'est regardé.
final class Reserve {
    static ReserveEtat etat;
    static final Handler fil = new Handler(Looper.getMainLooper());
    static long premier, toucheT;
    static String enCours;   // en train d'être collé, pas encore vérifié
    static final HashMap<String, String> adresses = new HashMap<>();   // la barre d'adresse se cache au défilement

    static synchronized ReserveEtat etat(Context c) {
        if (etat == null) etat = ReserveEtat.lire(c.getSharedPreferences("florilege", Context.MODE_PRIVATE).getString("reserve", "{}"));
        return etat;
    }
    static void garder(Context c) {
        c.getSharedPreferences("florilege", Context.MODE_PRIVATE).edit().putString("reserve", etat(c).json().toString()).apply();
        Liseuse l = Liseuse.ici;
        if (l != null) fil.post(() -> reglerEcoute(l));
    }
    static boolean active(Context c) { ReserveEtat e = etat(c); return !e.pause && !e.attente.isEmpty(); }

    // ─── La page demande (ponts de BulleActivity et de MainActivity) ───────
    static synchronized String geste(Context c, String geste, String arg) {
        ReserveEtat e = etat(c);
        JSONObject o;
        try {
            int[] n = null;
            String remis = null;
            switch (geste) {
                case "ajouter": { List<String> l = new ArrayList<>(); ReserveEtat.liste(new JSONArray(arg), l); n = e.ajouter(l); break; }
                case "remettre": remis = e.remettre(arg); break;
                case "toutRemettre": e.toutRemettre(); break;
                case "pause": e.arreter(); break;
                case "reprendre": e.reprendre(); break;
                case "vider": e.attente.clear(); e.colles.clear(); break;
                case "site": { String h = Lemmes.hote(arg); e.site = h == null ? "" : h.toLowerCase(java.util.Locale.ROOT); if (h != null) e.reprendre(); break; }   // vide : partout
                default: break;   // « etat » : seulement le lire
            }
            if (!"etat".equals(geste)) garder(c);
            o = e.json();
            if (n != null) o.put("ajoutes", n[0]).put("deja", n[1]).put("dejaColles", n[2]);
            if (remis != null) o.put("remis", remis);
            o.put("acces", Liseuse.active());
            o.put("prudente", true);   // s'arrête quand on efface : la page ne fait coller que cette version-là (doi.js)
        } catch (Exception ex) { return null; }
        return o.toString();
    }

    // La pastille lâchée sur un champ, puis « Coller les DOI ici » : on retient l'endroit, et on
    // colle le premier. Appelé une fois le fil refermé.
    static void ici(Context c) {
        Liseuse l = Liseuse.ici;
        AccessibilityNodeInfo n = Liseuse.saisie;
        if (l == null || n == null) return;
        try {
            n.refresh();
            String p = String.valueOf(n.getPackageName());
            if (p.equals(c.getPackageName())) { dire("Dans Florilège, je ne colle rien toute seule."); return; }
            String a = Liseuse.saisieUrl;   // lue au moment du lâcher : le fil peut être encore devant
            if (a != null) adresses.put(p, a); else a = adresses.get(p);
            String lieu = lieu(p, a);
            synchronized (Reserve.class) {
                ReserveEtat e = etat(c);
                if (lieu != null) e.lieux.put(lieu, champ(n).cle);
                e.reprendre();
                garder(c);
                if (e.attente.isEmpty()) return;
            }
            coller(l, n, a);
        } catch (Exception e) { dire("Je n'ai pas pu coller ici."); }
    }
    static String lieu(String p, String adresse) { return Sessions.NAVIGATEURS.contains(p) ? Lemmes.hote(adresse) : "appli:" + p; }

    // ─── Les événements (Liseuse.onAccessibilityEvent) ─────────────────────
    static void reglerEcoute(Liseuse l) {
        try {
            AccessibilityServiceInfo i = l.getServiceInfo();
            if (i == null) return;
            int plus = AccessibilityEvent.TYPE_VIEW_FOCUSED | AccessibilityEvent.TYPE_VIEW_CLICKED;
            int types = active(l) ? i.eventTypes | plus : i.eventTypes & ~plus;
            if (types == i.eventTypes) return;
            i.eventTypes = types;
            l.setServiceInfo(i);
        } catch (Exception e) { /* rien */ }
    }

    static void evenement(Liseuse l, AccessibilityEvent e) {
        if (!active(l)) return;
        String p = e.getPackageName().toString();
        if (p.equals(l.getPackageName())) return;   // jamais dans les cases de Florilège ni du fil
        if (!Sessions.NAVIGATEURS.contains(p) && !etat(l).lieux.containsKey("appli:" + p)) return;
        int t = e.getEventType();
        if (t == AccessibilityEvent.TYPE_VIEW_FOCUSED || t == AccessibilityEvent.TYPE_VIEW_CLICKED) {
            AccessibilityNodeInfo n = e.getSource();
            if (n != null && n.isEditable()) toucheT = System.currentTimeMillis();
        }
        // 600 ms après le dernier événement, 2 s au plus après le premier (une page qui bouge sans cesse)
        long maintenant = System.currentTimeMillis();
        if (!fil.hasMessages(1)) premier = maintenant;
        programmer(maintenant - premier > 2000 ? 0 : 600);
    }
    static void programmer(long ms) {
        fil.removeMessages(1);
        android.os.Message m = android.os.Message.obtain(fil, Reserve::regarder);
        m.what = 1;
        fil.sendMessageDelayed(m, ms);
    }

    static void regarder() {
        Liseuse l = Liseuse.ici;
        if (l == null || enCours != null || !active(l)) return;
        long repos = etat(l).dernierT + ReserveEtat.REPOS - System.currentTimeMillis();
        if (repos > 0) { programmer(repos + 50); return; }   // une page arrivée juste après un collage : on y revient
        try {
            AccessibilityNodeInfo racine = l.getRootInActiveWindow();
            if (racine == null || racine.getPackageName() == null) return;
            String p = racine.getPackageName().toString();
            if (p.equals(l.getPackageName())) return;
            boolean nav = Sessions.NAVIGATEURS.contains(p);
            if (!nav && !etat(l).lieux.containsKey("appli:" + p)) return;   // Florilège, le fil, une autre appli
            String a = nav ? Liseuse.chercherAdresse(racine, true) : null;
            if (a != null) adresses.put(p, a); else a = adresses.get(p);
            List<AccessibilityNodeInfo> noeuds = new ArrayList<>();
            chercher(racine, noeuds, new int[]{0});
            List<ReserveEtat.Champ> champs = new ArrayList<>();
            for (AccessibilityNodeInfo n : noeuds) champs.add(champ(n));
            ReserveEtat.Geste g;
            int k;
            synchronized (Reserve.class) {
                ReserveEtat e = etat(l);
                long maintenant = System.currentTimeMillis();
                k = e.choisir(lieu(p, a), champs);
                g = e.decider(a, k < 0 ? null : champs.get(k), toucheT > e.dernierT && maintenant - toucheT < 4000, maintenant);
                if (g == ReserveEtat.Geste.TROP_VITE || g == ReserveEtat.Geste.EFFACE) { e.arreter(); garder(l); }
            }
            if (g == ReserveEtat.Geste.TROP_VITE) dire("La case se vide toute seule : je m'arrête. Dis-moi « reprends les DOI ».");
            else if (g == ReserveEtat.Geste.EFFACE) direBref("La case est vide : je ne recolle rien. Touche ici pour le suivant.", () -> relancer(l));
            else if (g != ReserveEtat.Geste.RIEN) coller(l, noeuds.get(k), a);
        } catch (Exception e) { /* la page a changé sous nos pieds : au prochain événement */ }
    }

    // les champs de saisie visibles, sauf la barre d'adresse et les mots de passe
    static void chercher(AccessibilityNodeInfo n, List<AccessibilityNodeInfo> sortie, int[] compte) {
        if (n == null || ++compte[0] > Liseuse.MAX_NOEUDS_PAGE) return;
        if (n.isEditable() && !n.isPassword() && n.isVisibleToUser() && n.isEnabled() && !barre(n)) sortie.add(n);
        for (int k = 0; k < n.getChildCount(); k++) chercher(n.getChild(k), sortie, compte);
    }
    // dans un navigateur, l'id d'un champ de la page est celui du HTML ; « paquet:id/… » est au navigateur
    static boolean barre(AccessibilityNodeInfo n) {
        String id = n.getViewIdResourceName();
        return id != null && Sessions.NAVIGATEURS.contains(String.valueOf(n.getPackageName())) && id.contains(":id/");
    }
    static String mots(CharSequence s) { return s == null ? "" : s.toString().trim(); }
    static ReserveEtat.Champ champ(AccessibilityNodeInfo n) {
        String id = mots(n.getViewIdResourceName()), indice = mots(n.getHintText()), texte = mots(n.getText());
        AccessibilityNodeInfo e = n.getLabeledBy();
        String nom = id.replaceAll("([a-z])([A-Z])", "$1 $2").replaceAll("([A-Z])([A-Z][a-z])", "$1 $2").replace('_', ' ') + " " + indice + " " + mots(n.getContentDescription()) + " " + (e == null ? "" : mots(e.getText()));
        return new ReserveEtat.Champ(id.isEmpty() ? indice : id, nom, n.isShowingHintText() || texte.equals(indice) || (texte.length() > 7 && indice.endsWith(texte)) ? "" : texte);
    }

    // ─── Coller, vérifier, puis seulement passer au tampon ─────────────────
    static void coller(Liseuse l, AccessibilityNodeInfo n, String adresse) {
        String d;
        synchronized (Reserve.class) {
            ReserveEtat e = etat(l);
            if (enCours != null || e.attente.isEmpty()) return;
            d = enCours = e.attente.get(0);
        }
        boolean pris = remplir(n, d);   // remplace ce que le champ contenait ; le presse-papiers n'est pas touché
        fil.postDelayed(() -> verifier(l, n, d, adresse, pris, true), 700);
    }
    static boolean remplir(AccessibilityNodeInfo n, String texte) {
        Bundle b = new Bundle();
        b.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, texte);
        return n.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, b);
    }
    static void verifier(Liseuse l, AccessibilityNodeInfo n, String d, String adresse, boolean pris, boolean encore) {
        if (!active(l)) { synchronized (Reserve.class) { enCours = null; } return; }   // arrêtée entre-temps : pas de second essai
        boolean la = false;
        // le champ a pris le texte puis disparu : la page est partie chercher, c'est collé
        try { la = n.refresh() ? mots(n.getText()).contains(d) : pris; } catch (Exception e) { /* parti */ }
        if (!la && encore) {   // le champ refuse d'être rempli : comme avec les doigts
            Liseuse.saisie = n; Liseuse.saisieT = System.currentTimeMillis();
            boolean ecrit = Liseuse.ecrire(l, d);
            fil.postDelayed(() -> verifier(l, n, d, adresse, ecrit, false), 700);
            return;
        }
        int reste;
        synchronized (Reserve.class) {
            enCours = null;
            ReserveEtat e = etat(l);
            if (la) e.colle(d, adresse, System.currentTimeMillis()); else e.pause = true;
            reste = e.attente.size();
            garder(l);
        }
        if (!la) { dire("Je n'ai pas réussi à coller ici. Il reste dans la réserve ; je m'arrête."); return; }
        if (reste == 0) dire(d + "\nC'était le dernier.");
        else direBref(d + "\nEncore " + reste + ". Touche ici pour que j'arrête.", () -> arreter(l));
        programmer(ReserveEtat.REPOS + 200);   // le champ vidé entre-temps
    }
    static void dire(String texte) { direBref(texte, () -> { }); }
    static void direBref(String texte, Runnable toucher) { Pastille p = Pastille.ici; if (p != null) p.direBref(texte, toucher); }
    // Arrêter et relancer d'un doigt, sans rien écrire : les cases sont justement ce qui est pris.
    static void arreter(Liseuse l) {
        synchronized (Reserve.class) { etat(l).arreter(); garder(l); }
        fil.removeMessages(1);
        dire("Je suis arrêtée : je ne colle plus rien.");
    }
    static void relancer(Liseuse l) {
        synchronized (Reserve.class) { etat(l).reprendre(); garder(l); }
        programmer(100);
    }
}
