package org.florilege;

import android.app.Application;

// Le processus de l'application, avant toute activité ou service : le journal des
// plantages s'installe ici (Journal.java), pour qu'aucun fil ne tombe sans trace.
public class Appli extends Application {
    @Override public void onCreate() {
        super.onCreate();
        Journal.installer(this);
    }
}
