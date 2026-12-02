DASHBOARD SOSIAL EKONOMI JAWA BARAT 2025
===========================================

CARA MEMBUKA
1. Ekstrak seluruh isi ZIP ke satu folder.
2. Buka folder hasil ekstrak.
3. Klik dua kali index.html atau buka dengan Chrome/Edge.
4. Pastikan koneksi internet aktif untuk basemap Google Roads dan Chart.js.

ISI DASHBOARD
- 25 wilayah (sesuai layer qgis2web yang diberikan)
- KPI jumlah wilayah, total penduduk, rerata kemiskinan, rerata TPT
- Peta choropleth interaktif berdasarkan atribut PDK_MISKIN
- Popup wilayah berisi penduduk, kemiskinan, dan TPT
- Grafik perbandingan kemiskinan, TPT, dan scatter plot
- Filter jenis wilayah dan pencarian
- Keterangan sumber, metode, dan periode indikator

SUMBER DAN METODE
Nilai indikator dibaca langsung dari data/batas_jawa_barat_1.js hasil ekspor QGIS2Web.
Jumlah penduduk dijumlahkan dari JML_PDDK untuk 25 fitur.
Rata-rata kemiskinan dan TPT adalah rerata aritmetika sederhana dari 25 nilai PDK_MISKIN dan TPT_PERSEN.
Periode: penduduk 2025; kemiskinan Susenas Maret 2025; TPT Sakernas Agustus 2025.
Metadata layer mencantumkan BAKOSURTANAL, BPS sebagai sumber atribut spasial.
Basemap menggunakan Google Roads sesuai konfigurasi ekspor yang disertakan.

CATATAN
Dashboard mempertahankan seluruh 25 fitur dari file qgis2web yang diunggah.
Peta choropleth memakai geometri poligon dari file GeoJSON JavaScript qgis2web.
Untuk akses publik/hosting, unggah seluruh isi folder hasil ekstrak, bukan hanya index.html.
Penggunaan basemap Google wajib mengikuti ketentuan layanan Google yang berlaku.
