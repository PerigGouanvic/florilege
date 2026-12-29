package org.florilege;

import android.app.Activity;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;

// Demander l'accord de lire les vidéos du téléphone (LectureVideo) : la pastille ne peut pas poser la
// question elle-même. Une activité transparente la pose, puis se referme : on revient dans TikTok.
public class AccordVideosActivity extends Activity {
    static Runnable fini;

    static String permission() { return Build.VERSION.SDK_INT >= 33 ? "android.permission.READ_MEDIA_VIDEO" : "android.permission.READ_EXTERNAL_STORAGE"; }
    static boolean accorde(Context c) { return c.checkSelfPermission(permission()) == PackageManager.PERMISSION_GRANTED; }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (accorde(this)) { finish(); return; }
        // Android 14 : « les vidéos choisies » ne suffit pas, celle que TikTok vient d'enregistrer n'y serait pas
        if (b == null) requestPermissions(Build.VERSION.SDK_INT >= 34
                ? new String[] { permission(), "android.permission.READ_MEDIA_VISUAL_USER_SELECTED" } : new String[] { permission() }, 1);
    }
    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] resultats) { finish(); }
    @Override protected void onDestroy() {
        super.onDestroy();
        if (!isFinishing()) return;
        Runnable r = fini;
        fini = null;
        if (r != null) r.run();
    }
}
