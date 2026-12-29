package org.florilege;

import java.util.regex.Pattern;

// Les boutons de TikTok que Flora touche, dans les langues où l'application existe (Perig, 29 déc. :
// « prévoir si les gens ont l'application dans une autre version que français »). Une langue manque, ou
// TikTok change un mot : l'ajouter ici ; Flora dit les mots qu'elle a vus quand elle ne trouve pas.
// Vérifiés à l'essai : le français (Partager, Copier le lien). Les autres viennent de la connaissance
// des langues, pas de l'application. Pur (essai : outils/tests/RangeesEssai.java).
final class MotsTikTok {
    static Pattern motif(String... mots) {
        return Pattern.compile("(" + String.join("|", mots) + ")", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    }

    static final Pattern PARTAGER = motif("(^|[^\\p{L}])(partag|share|compart|partilh|condivi|teilen|delen|udost[ęe]pni|payla[şs]|distribui|sd[íi]le[tj]|zdie[ľl]|megoszt|bagikan|kongsi)",
            "^(dela|del|jaa)([^\\p{L}]|$)", "поделит", "поділит", "κοινοπο", "κοινή χρήση", "مشاركة", "שתף", "שיתוף", "शेयर", "साझा", "chia sẻ", "แชร์", "シェア", "共有", "공유", "分享");

    static final Pattern COPIER = motif("copier", "copy", "copiar", "copia( il)? link", "kopier", "kopi[ëe]ren", "kopiuj", "kopyala", "копир", "копію", "copiaz", "kop[íi]rova", "kopioi", "m[áa]sol",
            "αντιγραφ", "نسخ", "העתק", "कॉपी", "salin", "sao chép", "คัดลอก", "コピー", "복사", "复制", "複製");

    // « Enregistrer la vidéo », ou « Télécharger ». Seul, « Enregistrer » compte ; « Enregistrements », non.
    static final Pattern ENREGISTRER = motif("enregistrer (la |cette )?(vid|photo)", "^\\s*enregistrer\\s*$", "t[ée]l[ée]charger",
            "save (the )?(video|photo)", "^\\s*save\\s*$", "download",
            "(guardar|salvar) (el |o )?(v[íi]deo|foto)", "descargar", "baixar", "transferir v",
            "salva( il)? video", "scarica", "video (speichern|sichern)", "herunterladen", "video opslaan", "downloaden",
            "zapisz (film|wideo)", "pobierz", "videoyu kaydet", "indir", "сохранить видео", "скачать", "зберегти відео", "завантажити",
            "salveaz[ăa] (videoclip|video)", "descarc", "ulo[žz]i[tť] video", "st[áa]hnout", "stiahnu", "spara video", "ladda ner", "gem video", "lagre video", "last ned",
            "tallenna video", "lataa", "vide[óo] ment[ée]se", "let[öo]lt", "αποθήκευση βίντεο", "λήψη", "حفظ الفيديو", "تنزيل", "שמור", "שמירת", "הורד",
            "वीडियो सेव", "डाउनलोड", "simpan video", "unduh", "muat turun", "lưu video", "tải xuống", "tải về", "บันทึกวิดีโอ", "ดาวน์โหลด",
            "動画を保存", "ダウンロード", "동영상 저장", "다운로드", "保存视频", "保存影片", "儲存影片", "下载", "下載");
}
