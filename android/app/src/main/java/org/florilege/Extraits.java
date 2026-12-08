package org.florilege;

import android.graphics.Bitmap;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMetadataRetriever;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.ArrayList;
import java.util.List;

// Ce qu'on tire d'un fichier vidéo pour que Gemma le regarde et l'écoute :
// - les images où l'écran change (un sondage par seconde, gardé s'il diffère
//   assez de la dernière image gardée), au plus `max` ;
// - le son, en tranches WAV de 30 s (16 kHz, mono : ce que lit Gemma).
// Tout passe par les outils d'Android (MediaMetadataRetriever, MediaExtractor,
// MediaCodec), sans bibliothèque.
final class Extraits {
    static final int LARGEUR = 540, HAUTEUR = 960;

    static final class Images {
        final List<File> fichiers = new ArrayList<>();
        double duree;
        int sondees;
    }

    // Les images qui changent. Si la vidéo en a plus que `max`, on garde les plus marquants changements,
    // dans l'ordre du temps (la première image est toujours gardée).
    static Images images(File video, File dossier, String prefixe, int max) throws Exception {
        Images r = new Images();
        MediaMetadataRetriever m = new MediaMetadataRetriever();
        try {
            m.setDataSource(video.getPath());
            String d = m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
            long dureeMs = d == null ? 0 : Long.parseLong(d);
            r.duree = dureeMs / 1000.0;
            if (dureeMs <= 0) throw new Exception("durée illisible");
            // un sondage par seconde (au plus 180) : petite image pour comparer
            int n = (int) Math.max(1, Math.min(180, dureeMs / 1000));
            List<Long> temps = new ArrayList<>();
            List<Double> ecarts = new ArrayList<>();
            int[] garde = null;
            for (int k = 0; k < n; k++) {
                long t = (dureeMs * 1000L * (2L * k + 1)) / (2L * n);
                Bitmap b = m.getScaledFrameAtTime(t, MediaMetadataRetriever.OPTION_CLOSEST_SYNC, 36, 64);
                if (b == null) continue;
                r.sondees++;
                int[] g = gris(b);
                b.recycle();
                double e = garde == null ? 1e9 : ecart(garde, g);
                if (garde == null || e > 12) { temps.add(t); ecarts.add(e); garde = g; }
            }
            // trop d'images : on garde la première et les plus grands changements
            while (temps.size() > max) {
                int plusPetit = 1;
                for (int k = 2; k < ecarts.size(); k++) if (ecarts.get(k) < ecarts.get(plusPetit)) plusPetit = k;
                temps.remove(plusPetit); ecarts.remove(plusPetit);
            }
            for (long t : temps) {
                Bitmap b = m.getScaledFrameAtTime(t, MediaMetadataRetriever.OPTION_CLOSEST_SYNC, LARGEUR, HAUTEUR);
                if (b == null) continue;
                File f = new File(dossier, prefixe + "-" + r.fichiers.size() + ".jpg");
                try (FileOutputStream out = new FileOutputStream(f)) { b.compress(Bitmap.CompressFormat.JPEG, 85, out); }
                b.recycle();
                r.fichiers.add(f);
            }
        } finally {
            try { m.release(); } catch (Exception e) { /* rien */ }
        }
        return r;
    }

    static int[] gris(Bitmap b) {
        int w = b.getWidth(), hh = b.getHeight();
        int[] px = new int[w * hh];
        b.getPixels(px, 0, w, 0, 0, w, hh);
        int[] g = new int[px.length];
        for (int i = 0; i < px.length; i++) {
            int p = px[i];
            g[i] = (3 * ((p >> 16) & 255) + 6 * ((p >> 8) & 255) + (p & 255)) / 10;
        }
        return g;
    }

    // écart moyen entre deux petites images en gris (0 à 255)
    static double ecart(int[] a, int[] b) {
        int n = Math.min(a.length, b.length);
        if (n == 0) return 0;
        long s = 0;
        for (int i = 0; i < n; i++) s += Math.abs(a[i] - b[i]);
        return (double) s / n;
    }

    static final class Son {
        final List<File> tranches = new ArrayList<>();
        double secondes;
    }

    // Le son de la vidéo, décodé, ramené à 16 kHz mono, coupé en tranches WAV de 30 s (au plus `maxSecondes`).
    static Son son(File video, File dossier, String prefixe, int maxSecondes) throws Exception {
        Son r = new Son();
        MediaExtractor ex = new MediaExtractor();
        MediaCodec codec = null;
        try {
            ex.setDataSource(video.getPath());
            int piste = -1;
            MediaFormat f = null;
            for (int i = 0; i < ex.getTrackCount(); i++) {
                MediaFormat fi = ex.getTrackFormat(i);
                String mime = fi.getString(MediaFormat.KEY_MIME);
                if (mime != null && mime.startsWith("audio/")) { piste = i; f = fi; break; }
            }
            if (piste < 0) return r;   // pas de son
            ex.selectTrack(piste);
            codec = MediaCodec.createDecoderByType(f.getString(MediaFormat.KEY_MIME));
            codec.configure(f, null, null, 0);
            codec.start();
            int taux = f.getInteger(MediaFormat.KEY_SAMPLE_RATE);
            int canaux = f.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
            // ré-échantillonnage simple (moyenne des canaux, plus proche voisin) vers 16 kHz
            ByteArrayOutputStream sortie = new ByteArrayOutputStream();
            double pas = taux / 16000.0, pos = 0;
            long echantillons = 0, limite = (long) maxSecondes * 16000;
            MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
            boolean finEntree = false, finSortie = false;
            while (!finSortie && echantillons < limite) {
                if (!finEntree) {
                    int i = codec.dequeueInputBuffer(10000);
                    if (i >= 0) {
                        ByteBuffer b = codec.getInputBuffer(i);
                        int n = ex.readSampleData(b, 0);
                        if (n < 0) { codec.queueInputBuffer(i, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM); finEntree = true; }
                        else { codec.queueInputBuffer(i, 0, n, ex.getSampleTime(), 0); ex.advance(); }
                    }
                }
                int o = codec.dequeueOutputBuffer(info, 10000);
                if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    MediaFormat nf = codec.getOutputFormat();
                    taux = nf.getInteger(MediaFormat.KEY_SAMPLE_RATE);
                    canaux = nf.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
                    pas = taux / 16000.0;
                } else if (o >= 0) {
                    ByteBuffer b = codec.getOutputBuffer(o);
                    b.order(ByteOrder.LITTLE_ENDIAN);
                    int trames = info.size / 2 / canaux;
                    for (int t = 0; t < trames; t++) {
                        pos -= 1;
                        if (pos > 0) continue;
                        pos += pas;
                        int s = 0;
                        for (int c = 0; c < canaux; c++) s += b.getShort(info.offset + 2 * (t * canaux + c));
                        s /= canaux;
                        sortie.write(s & 255); sortie.write((s >> 8) & 255);
                        if (++echantillons >= limite) break;
                    }
                    codec.releaseOutputBuffer(o, false);
                    if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) finSortie = true;
                }
            }
            byte[] pcm = sortie.toByteArray();
            r.secondes = pcm.length / 2 / 16000.0;
            int parTranche = 30 * 16000 * 2;
            for (int k = 0; k * parTranche < pcm.length; k++) {
                int debut = k * parTranche, n = Math.min(parTranche, pcm.length - debut);
                if (n < 16000) break;   // moins d'une demi-seconde : rien à entendre
                File w = new File(dossier, prefixe + "-son" + k + ".wav");
                ecrireWav(w, pcm, debut, n);
                r.tranches.add(w);
            }
        } finally {
            if (codec != null) try { codec.stop(); codec.release(); } catch (Exception e) { /* rien */ }
            ex.release();
        }
        return r;
    }

    static void ecrireWav(File f, byte[] pcm, int debut, int n) throws Exception {
        ByteBuffer h = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN);
        h.put("RIFF".getBytes("US-ASCII")).putInt(36 + n).put("WAVE".getBytes("US-ASCII"));
        h.put("fmt ".getBytes("US-ASCII")).putInt(16).putShort((short) 1).putShort((short) 1)
                .putInt(16000).putInt(32000).putShort((short) 2).putShort((short) 16);
        h.put("data".getBytes("US-ASCII")).putInt(n);
        try (FileOutputStream out = new FileOutputStream(f)) { out.write(h.array()); out.write(pcm, debut, n); }
    }
}
