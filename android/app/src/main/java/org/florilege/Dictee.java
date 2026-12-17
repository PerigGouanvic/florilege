package org.florilege;

import android.Manifest;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

// La dictée de l'assistant : le SpeechRecognizer d'Android (la WebView n'a pas de
// reconnaissance vocale), les résultats partiels et le résultat final rendus à la page
// de Flora (dictee.js) par `sortie`, un objet JSON à la fois :
//   { t: "etat", v: "ecoute" | "repos" | "sans-micro" | "indisponible" | "erreur", code? }
//   { t: "partiel", texte }   { t: "final", texte }   (texte vide : rien entendu)
// Tout se passe sur le fil principal (SpeechRecognizer l'exige) : l'appelant y poste.
final class Dictee {
    interface Sortie { void envoyer(String json); }

    // les mots qu'Android peut favoriser (API 33 et plus) ; la page y ajoute ceux du dictionnaire
    // de Perig (correction.js, motsFavorises), par mots()
    static final String[] MOTS = { "Florilège", "Flora", "florilink", "spica", "fundus" };
    private final ArrayList<String> motsEnPlus = new ArrayList<>();

    // les mots du dictionnaire, donnés par la page (un tableau JSON de chaînes) ; au plus 60
    void mots(String json) {
        motsEnPlus.clear();
        try {
            org.json.JSONArray l = new org.json.JSONArray(json);
            for (int k = 0; k < l.length() && motsEnPlus.size() < 60; k++) {
                String m = l.optString(k, "").trim();
                if (!m.isEmpty() && m.length() <= 60 && !motsEnPlus.contains(m)) motsEnPlus.add(m);
            }
        } catch (Exception e) { /* rien de lisible : les mots de base seulement */ }
    }

    private final Context ctx;
    private final Sortie sortie;
    private SpeechRecognizer r;
    private boolean enCours;

    Dictee(Context c, Sortie s) { ctx = c; sortie = s; }

    boolean microAccorde() {
        return Build.VERSION.SDK_INT < 23
                || ctx.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    private void dire(String t, String cle, String valeur) {
        try {
            JSONObject o = new JSONObject().put("t", t);
            if (cle != null) o.put(cle, valeur);
            sortie.envoyer(o.toString());
        } catch (Exception e) { /* rien */ }
    }

    private void etat(String v) { dire("etat", "v", v); }

    // Le service de reconnaissance : surtout pas celui de Florilège (AssistantEcoute, qui ne
    // fait rien, mais qu'Android peut avoir mis par défaut en nous choisissant comme assistant).
    // Celui de Google d'abord, sinon le premier autre.
    private ComponentName service() {
        try {
            PackageManager pm = ctx.getPackageManager();
            List<ResolveInfo> l = pm.queryIntentServices(new Intent(android.speech.RecognitionService.SERVICE_INTERFACE), 0);
            ComponentName premier = null;
            for (ResolveInfo ri : l) {
                if (ri.serviceInfo == null || ctx.getPackageName().equals(ri.serviceInfo.packageName)) continue;
                ComponentName c = new ComponentName(ri.serviceInfo.packageName, ri.serviceInfo.name);
                if (ri.serviceInfo.packageName.startsWith("com.google.android.googlequicksearchbox")
                        || ri.serviceInfo.packageName.startsWith("com.google.android.tts")) return c;
                if (premier == null) premier = c;
            }
            return premier;
        } catch (Exception e) { return null; }
    }

    void demarrer() { demarrer(1600); }

    // silenceMs : ce qu'on demande à Android comme silence avant de finir (beaucoup de téléphones
    // l'ignorent) ; c'est la page (dictee.js) qui décide vraiment de la fin et relance l'écoute
    void demarrer(long silenceMs) {
        if (enCours) return;
        if (!microAccorde()) { etat("sans-micro"); return; }
        ComponentName c = service();
        if (c == null) { etat("indisponible"); return; }
        final SpeechRecognizer moi;
        try {
            moi = SpeechRecognizer.createSpeechRecognizer(ctx, c);
        } catch (Exception e) { etat("indisponible"); return; }
        r = moi;
        enCours = true;
        moi.setRecognitionListener(new RecognitionListener() {
            @Override public void onReadyForSpeech(Bundle p) { if (r == moi) etat("ecoute"); }
            @Override public void onBeginningOfSpeech() { }
            @Override public void onRmsChanged(float v) { }
            @Override public void onBufferReceived(byte[] b) { }
            @Override public void onEndOfSpeech() { }
            @Override public void onEvent(int type, Bundle p) { }
            @Override public void onPartialResults(Bundle b) {
                if (r != moi) return;
                String t = premier(b);
                if (!t.isEmpty()) dire("partiel", "texte", t);
            }
            @Override public void onResults(Bundle b) {
                if (r != moi) return;
                String t = premier(b);
                liberer();
                dire("final", "texte", t);
            }
            @Override public void onError(int code) {
                if (r != moi) return;
                liberer();
                if (code == SpeechRecognizer.ERROR_NO_MATCH || code == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) dire("final", "texte", "");
                else if (code == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) etat("sans-micro");
                else if (code == SpeechRecognizer.ERROR_CLIENT) etat("repos");
                else { try { sortie.envoyer(new JSONObject().put("t", "etat").put("v", "erreur").put("code", code).toString()); } catch (Exception e) { /* rien */ } }
            }
        });
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "fr-CA");
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, ctx.getPackageName());
        // l'arrêt au silence : une phrase finie, un temps de souffle
        i.putExtra("android.speech.extra.SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS", silenceMs);
        i.putExtra("android.speech.extra.SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS", silenceMs);
        if (Build.VERSION.SDK_INT >= 33) {
            ArrayList<String> mots = new ArrayList<>();
            for (String m : MOTS) mots.add(m);
            for (String m : motsEnPlus) if (!mots.contains(m)) mots.add(m);
            i.putStringArrayListExtra("android.speech.extra.BIASING_STRINGS", mots);
        }
        try {
            moi.startListening(i);
        } catch (Exception e) {
            liberer();
            etat("erreur");
        }
    }

    private static String premier(Bundle b) {
        if (b == null) return "";
        ArrayList<String> l = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return l == null || l.isEmpty() || l.get(0) == null ? "" : l.get(0).trim();
    }

    // arrêter d'écouter : ce qui a été dit est rendu (résultat final), sauf si rien
    void arreter() {
        if (r != null && enCours) { try { r.stopListening(); } catch (Exception e) { /* rien */ } }
    }

    // annuler : ni résultat ni note (la fenêtre se ferme, ou la page est rechargée)
    void annuler() {
        if (r == null) return;
        SpeechRecognizer vieux = r;
        r = null;
        enCours = false;
        try { vieux.cancel(); } catch (Exception e) { /* rien */ }
        try { vieux.destroy(); } catch (Exception e) { /* rien */ }
    }

    private void liberer() {
        SpeechRecognizer vieux = r;
        r = null;
        enCours = false;
        if (vieux != null) { try { vieux.destroy(); } catch (Exception e) { /* rien */ } }
    }
}
