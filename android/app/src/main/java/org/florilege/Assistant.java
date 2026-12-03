package org.florilege;

import android.service.voice.VoiceInteractionService;

// Florilège comme assistant du téléphone, au choix de la personne (Paramètres,
// Applications par défaut, Application d'assistance). Un appui long sur le
// bouton Accueil ou le geste d'assistant ouvre alors une AssistantSession, qui
// reçoit ce qui est à l'écran. Rien ne change tant qu'on ne l'a pas choisi.
public class Assistant extends VoiceInteractionService { }
