
/* Inside the app: say "phone" and "app" where the website says "browser". */
(function (W) {
  function set(l, data, block) { W[l].data_note = data; W[l].live_block = block; }
  set('en', 'Birthdays are saved only on this phone. Save a backup file before you change phones or remove the app.', 'Location is blocked. Allow it for AgeSky in your phone settings, then switch this on again.');
  set('bn', 'জন্মদিন শুধু এই ফোনে সেভ থাকে। ফোন বদলানো বা অ্যাপ মুছে ফেলার আগে একটি ব্যাকআপ ফাইল রাখুন।', 'লোকেশন বন্ধ করা আছে। ফোনের সেটিংসে AgeSky-কে অনুমতি দিয়ে আবার চালু করুন।');
  set('hi', 'जन्मदिन सिर्फ़ इसी फ़ोन पर सेव होते हैं। फ़ोन बदलने या ऐप हटाने से पहले बैकअप फ़ाइल सेव करें।', 'लोकेशन बंद है। फ़ोन की सेटिंग में AgeSky को अनुमति दें, फिर इसे दोबारा चालू करें।');
  set('es', 'Los cumpleaños se guardan solo en este teléfono. Guarda una copia antes de cambiar de teléfono o quitar la app.', 'La ubicación está bloqueada. Permítela para AgeSky en los ajustes del teléfono y vuelve a activar esto.');
  set('ar', 'تُحفظ أعياد الميلاد على هذا الهاتف فقط. احفظ نسخة احتياطية قبل تغيير الهاتف أو إزالة التطبيق.', 'الوصول إلى الموقع محظور. اسمح به لتطبيق AgeSky من إعدادات الهاتف ثم شغّل الخيار مجددًا.');
  set('fr', 'Les anniversaires sont enregistrés uniquement sur ce téléphone. Faites une sauvegarde avant de changer de téléphone ou de supprimer l’app.', 'La position est bloquée. Autorisez-la pour AgeSky dans les réglages du téléphone, puis réactivez cette option.');
  set('pt', 'Os aniversários ficam salvos só neste celular. Salve um backup antes de trocar de celular ou remover o app.', 'A localização está bloqueada. Permita para o AgeSky nas configurações do celular e ative de novo.');
  set('id', 'Ulang tahun hanya disimpan di ponsel ini. Simpan file cadangan sebelum ganti ponsel atau menghapus aplikasi.', 'Lokasi diblokir. Izinkan untuk AgeSky di pengaturan ponsel, lalu aktifkan lagi.');
})(AC.i18n.WORDS);
