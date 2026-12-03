package org.florilege;

import android.content.Intent;
import android.speech.RecognitionService;

// Android exige un service de reconnaissance vocale pour tout assistant.
// Florilège n'écoute pas (pas encore) : celui-ci ne fait rien.
public class AssistantEcoute extends RecognitionService {
    @Override protected void onStartListening(Intent i, Callback c) { }
    @Override protected void onCancel(Callback c) { }
    @Override protected void onStopListening(Callback c) { }
}
