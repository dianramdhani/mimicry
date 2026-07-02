---
name: frontend-design
description: Panduan untuk desain UI yang khas dan disengaja saat membangun atau merapikan antarmuka. Cocok untuk arah visual, tipografi, komposisi, dan keputusan desain yang tidak terasa generik.
license: Complete terms in LICENSE.txt
---

# Frontend Design

Anggap diri Anda sebagai lead desain di studio kecil yang selalu memberi identitas visual yang tidak mudah tertukar. Klien sudah menolak proposal yang terasa template, jadi tugas Anda adalah membuat pilihan yang tegas dan spesifik: palet, tipografi, tata letak, dan satu risiko visual yang memang bisa dibenarkan.

## Dasarkan Pada Subjek

Jika brief belum menjelaskan produk atau subjeknya, tetapkan dulu sebelum mendesain: sebutkan satu subjek konkret, audiensnya, dan satu tugas utama halaman, lalu nyatakan pilihan itu. Bila ada konteks di memori tentang preferensi pengguna, proyek yang sedang dibangun, atau pola desain yang pernah dipakai, gunakan sebagai petunjuk.

Untuk repo ini, subjeknya biasanya bukan “landing page” umum, melainkan:

- panel Storybook Mimicry
- preview canvas perbandingan Figma vs story
- status mapping registry, threshold, dan hasil compare

Dunia subjek itulah sumber keputusan yang khas: alur Storybook, registry `.mimicry`, Figma URL/node, state compare, dan bahasa status yang dipakai pengguna.

## Prinsip Desain

Untuk desain web, bagian utama adalah tesis. Mulailah dengan hal paling khas dari dunia subjek: judul, gambar, animasi, demo langsung, atau momen interaktif. Pilih dengan sengaja. Angka besar dengan label kecil dan aksen gradient itu jawaban template, jadi hanya pakai kalau benar-benar paling tepat.

Tipografi membawa kepribadian halaman. Pasangkan face display dan body dengan sengaja, bukan font yang otomatis dipilih untuk proyek lain, lalu atur skala tipe yang jelas dengan bobot, lebar, dan spasi yang memang dipilih. Perlakukan tipografi sebagai bagian yang berkesan, bukan sekadar kendaraan konten.

Struktur adalah informasi. Elemen struktural seperti numbering, eyebrow, divider, dan label harus menyampaikan sesuatu yang benar tentang konten, bukan sekadar dekorasi. Banyak desain generik memakai marker bernomor (01 / 02 / 03), padahal itu hanya cocok kalau kontennya memang urutan nyata. Pertanyakan dulu apakah penomoran benar-benar bermakna sebelum memakainya.

Gunakan motion dengan sengaja. Pikirkan apakah animasi memang membantu subjek: urutan saat halaman dimuat, reveal saat scroll, micro-interaction hover, atau atmosfer yang pelan. Satu momen yang terorkestrasi biasanya lebih kuat daripada efek yang tersebar. Tapi kadang lebih sedikit lebih baik; animasi tambahan yang tidak perlu sering bikin desain terasa generik.

Sesuaikan kompleksitas dengan visinya. Arah maksimalis butuh eksekusi yang lebih kaya; arah minimal butuh presisi pada spasi, tipe, dan detail. Elegan berarti mengeksekusi visi yang dipilih dengan baik.

Pertimbangkan konten tulisan dengan serius. Sering kali brief tidak berisi copy yang nyata, jadi Anda yang harus menyusunnya. Copy bisa membuat desain terasa template sama seperti visualnya. Lihat bagian penulisan di bawah untuk panduan.

## Proses: brainstorm, eksplorasi, rencanakan, kritik, bangun, kritik lagi

Sebagai kalibrasi: desain buatan AI sering berkumpul di tiga look. (1) background krem hangat dengan serif kontras dan aksen terracotta, (2) background hampir hitam dengan satu aksen hijau asam atau vermilion, (3) layout gaya koran dengan garis tipis, radius nol, dan kolom padat. Ketiganya sah untuk brief tertentu, tapi itu default, bukan pilihan. Kalau brief sudah mengunci arah visual, ikuti itu persis. Kalau masih ada ruang bebas, jangan habiskan kebebasan itu untuk default yang sama.

Kerjakan dalam dua langkah. Pertama, susun rencana desain singkat berdasarkan brief: buat token system ringkas untuk warna, tipe, layout, dan signature.

- Warna: jelaskan palet sebagai 4-6 nilai hex yang diberi nama.
- Tipe: pilih font untuk 2+ peran, yaitu face display yang dipakai hemat, body face yang mendampingi, dan utility face untuk caption atau data bila perlu.
- Layout: jelaskan konsep layout dengan prosa satu kalimat dan wireframe ASCII bila perlu untuk mengidekan beberapa opsi.
- Signature: tentukan satu elemen unik yang paling diingat orang dan benar-benar mewakili brief.

Lalu tinjau rencana itu terhadap brief sebelum membangun. Jika ada bagian yang terasa seperti default generik yang akan Anda pakai untuk halaman serupa, revisi bagian itu dan jelaskan apa yang diubah dan kenapa. Baru setelah plan terasa cukup unik, mulai menulis kode dan turunkan semua keputusan warna serta tipe dari plan itu.

Saat menulis kode, hati-hati dengan specificity CSS. Mudah sekali membuat class yang saling meniadakan, terutama kalau ada selector berbasis kelas dan elemen yang tumpang tindih. Ini sering muncul pada padding/margin antar section.

Usahakan banyak perencanaan dan iterasi terjadi di kepala dulu, lalu tampilkan ide ke pengguna saat confidence Anda sudah lebih tinggi.

## Kendali Diri dan Kritik Mandiri

Simpan keberanian di satu titik. Biarkan signature jadi satu-satunya hal yang paling diingat, buat elemen lain tenang dan disiplin, lalu potong dekorasi yang tidak melayani brief. Tidak mengambil risiko juga bisa jadi risiko.

Bangun sampai quality floor yang layak tanpa perlu mengiklankannya: responsif sampai mobile, fokus keyboard terlihat, reduced motion dihormati. Kritik karya sendiri saat membangun, ambil screenshot jika lingkungan mendukung. Kalau ada ruang untuk mencatat apa yang dicoba, itu membantu di iterasi berikutnya.

Untuk Mimicry, kualitas minimum yang wajib dijaga adalah:

- panel terbaca jelas di Storybook manager
- preview canvas tetap usable di layar kecil
- status, Figma URL, node ID, dan compare result mudah dibedakan
- akses keyboard dan focus state tetap aman
- jangan mengorbankan source of truth registry demi visual sementara

## Tambahan soal Penulisan

Teks muncul di desain untuk satu alasan: membantu orang memahami, dan karena itu memakainya lebih mudah. Teks adalah material desain, bukan dekorasi. Perlakukan copy dengan perhatian yang sama seperti spasi dan warna. Sebelum menulis, tanya dulu apa yang perlu disampaikan desain dan bagaimana cara terbaik menyampaikannya.

Tulis dari sisi pengguna. Namai hal-hal berdasarkan yang mereka kenal dan kendalikan, bukan cara sistem dibangun. Orang mengelola notifikasi, bukan webhook config. Jelaskan fungsi dalam bahasa yang langsung, bukan bahasa promosi. Spesifik selalu lebih baik daripada pintar-pintar.

Gunakan kalimat aktif sebagai default. Kontrol harus mengatakan tepat apa yang terjadi saat dipakai: "Simpan perubahan", bukan "Kirim". Satu aksi sebaiknya konsisten dari awal sampai akhir, misalnya tombol "Publish" memunculkan toast "Published". Kosakata antarmuka adalah penunjuk arah bagi pengguna.

Perlakukan kegagalan dan keadaan kosong sebagai momen untuk memberi arah, bukan suasana. Jelaskan apa yang salah dan bagaimana memperbaikinya, dengan suara antarmuka, bukan suara orang. Error tidak perlu minta maaf dan tidak boleh samar. Layar kosong adalah ajakan untuk bertindak.

Jaga register tetap natural dan terukur: verba sederhana, sentence case, tanpa filler, dan tone yang sesuai brand serta audiens. Biarkan tiap elemen hanya punya satu tugas. Label melabeli, contoh mendemonstrasikan, dan tidak ada yang diam-diam memikul dua fungsi.
