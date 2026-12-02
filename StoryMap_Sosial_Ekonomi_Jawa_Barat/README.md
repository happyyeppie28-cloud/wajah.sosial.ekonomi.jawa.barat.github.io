# Wajah Sosial Ekonomi Jawa Barat — WebGIS StoryMap (v2.0)

StoryMap interaktif untuk membaca variasi **kemiskinan**, **Tingkat Pengangguran Terbuka (TPT)**, dan **jumlah penduduk** kabupaten/kota di Jawa Barat (data 2025). Tugas mata kuliah *Kartografi Interaktif dan Visualisasi Digital*.

Fokus utama versi ini adalah **eksplorasi per wilayah**: buka peta, klik kabupaten/kota, lalu langsung baca angka, peringkat, grafik pembanding, dan interpretasi wilayah tersebut.

---

## 1. Cara menjalankan

| Cara | Langkah |
|---|---|
| **VS Code Live Server** (disarankan) | Ekstrak ZIP → buka folder `StoryMap_Sosial_Ekonomi_Jawa_Barat` di VS Code → klik kanan `index.html` → **Open with Live Server**. |
| **Hosting statis** (GitHub Pages, Netlify, dll.) | Unggah **seluruh isi folder** (bukan hanya `index.html`). Halaman utama: `index.html`. |
| **Buka langsung** | Klik dua kali `index.html`. Semua fitur berjalan karena data dimuat sebagai file `.js` (tanpa `fetch`). |

* Library (Leaflet 1.9.4, Chart.js 4.4.1) dan font Inter **sudah disertakan secara lokal** — peta, grafik, dan panel tetap berjalan tanpa internet.
* Hanya **basemap** (CARTO Positron, © OpenStreetMap contributors) yang memerlukan internet. Tanpa internet, choropleth tetap tampil di atas latar polos.
* Jangan memindahkan atau mengganti nama folder `assets/` dan `dashboard/`.

## 2. Struktur folder

```
StoryMap_Sosial_Ekonomi_Jawa_Barat/
├── index.html                  ← StoryMap utama (hero, potret, jelajahi, bandingkan, metode, penutup)
├── README.md                   ← dokumen ini
├── assets/
│   ├── css/storymap.css        ← gaya bersama StoryMap & dasbor
│   ├── js/data-core.js         ← modul data: normalisasi, statistik, klasifikasi, Moran's I, interpretasi, referensi
│   ├── js/explorer.js          ← peta Leaflet, panel detail, grafik, pencarian, filter, URL hash
│   ├── js/storymap.js          ← hero, kartu statistik, penutup, navigasi
│   ├── vendor/chart.umd.min.js ← Chart.js 4.4.1 (MIT)
│   └── fonts/                  ← Inter (SIL OFL)
└── dashboard/
    ├── index.html              ← Mode dasbor (layar penuh), terintegrasi dengan StoryMap
    ├── data/batas_jawa_barat_1.js  ← DATA ASLI (GeoJSON ekspor QGIS2Web) — tidak diubah
    ├── css/, js/, legend/, webfonts/  ← aset ekspor QGIS2Web asli (dipertahankan)
    ├── README_qgis2web.txt
    └── arsip/                  ← versi awal (StoryMap & dasbor v1) untuk perbandingan
```

## 3. Fitur dan cara pakai

**Hero** — peta Jawa Barat bergantian menampilkan tiga indikator; klik wilayah untuk langsung membuka profilnya.

**01 · Potret** — empat kartu: cakupan (25/27), total penduduk, rata-rata kemiskinan, rata-rata TPT. Setiap kartu memuat *strip* sebaran 25 nilai; klik titik untuk membuka wilayah.

**02 · Jelajahi** (fitur utama)
* Pilih layer **Kemiskinan / TPT / Penduduk**; filter **Semua / Kabupaten / Kota**; **cari** nama wilayah (dengan saran otomatis, navigasi ↑ ↓ Enter).
* Ganti metode klasifikasi (**Jenks**, **kuantil**, **interval sama**) dan nyalakan/matikan basemap.
* Arahkan kursor untuk tooltip; arahkan ke baris legenda untuk menyorot satu kelas.
* **Klik wilayah** → panel detail berisi: identitas (jenis, kode BPS, koordinat titik tengah, mini-peta lokasi, daftar tetangga yang bisa diklik); tiga kartu indikator (nilai, peringkat /25, selisih dari rata-rata, posisi min–rata-rata–maks); grafik *wilayah vs rata-rata 25 wilayah vs rata-rata kelompok vs rata-rata tetangga*; grafik posisi di antara 25 wilayah; **interpretasi otomatis** berbasis nilai aktual; catatan data khusus wilayah.
* Navigasi: **‹ Sebelumnya / Berikutnya ›** (abjad), tombol keyboard **← →**, **Esc** untuk kembali, tombol **Back** browser.
* **Tautan dapat dibagikan**: URL berubah menjadi mis. `index.html#wilayah=kab-garut&indikator=tpt`; tombol *Salin tautan wilayah* tersedia di panel.

**03 · Bandingkan** — grafik batang (urut tertinggi/terendah/A–Z), mini-peta yang tersinkron saat kursor diarahkan, dan diagram sebar kemiskinan × TPT (ukuran lingkaran = penduduk, garis rata-rata, warna kabupaten/kota). Klik batang/titik/mini-peta → wilayah ditandai di peta utama dan panel detail terbuka. Kolom *Sorot wilayah* menandai batang dan titik yang cocok.

**04 · Data, metode & referensi** — sumber dan periode, metode klasifikasi dan statistik, catatan cakupan dan kualitas data, literatur per topik, daftar pustaka APA 7 (sumber data dipisahkan dari literatur ilmiah).

**05 · Penutup** — rasio maksimum/minimum tiap indikator, perbandingan kabupaten vs kota, dan Moran's I untuk menilai pengelompokan spasial.

**Mode dasbor** (`dashboard/index.html`) — tampilan ringkas satu layar dengan KPI yang berubah mengikuti filter. Memakai modul data dan eksplorasi yang sama, sehingga angkanya identik. Tautan antarhalaman ikut membawa wilayah terpilih.

## 4. Data dan validitas

Sumber utama: `dashboard/data/batas_jawa_barat_1.js` (25 fitur MultiPolygon, CRS84).

| Atribut | Makna | Sumber/periode |
|---|---|---|
| `KABUPATEN` | nama wilayah | — |
| `STATISTIK` | kode BPS (32xx) | dipakai sebagai ID wilayah |
| `JENIS_WILA` | jenis wilayah | lihat catatan di bawah |
| `PDK_MISKIN` | persentase penduduk miskin (%) | BPS, Susenas Maret 2025 |
| `TPT_PERSEN` | Tingkat Pengangguran Terbuka (%) | BPS, Sakernas Agustus 2025 |
| `JML_PDDK` | jumlah penduduk (jiwa) | BPS, 2025 |

**Prinsip:** nilai atribut **tidak diubah**, tidak ada data yang dikarang atau diisi dengan perkiraan. Peta, tooltip, panel, grafik, dan kartu membaca objek data yang sama (`JB.rows`), sehingga angkanya konsisten. Format angka memakai `id-ID` (desimal koma, ribuan titik).

**Temuan audit data dan penanganannya**
1. **Cakupan 25 dari 27.** Kabupaten **Bandung Barat (3217)** dan **Pangandaran (3218)** tidak ada dalam dataset. Total penduduk dataset 48.414.685 jiwa, ±2,34 juta di bawah proyeksi penduduk Jawa Barat 2025 (50,76 juta; BPS Provinsi Jawa Barat, 2023) — selisih yang sejalan dengan kedua wilayah tersebut. StoryMap tidak mengklaim 27 wilayah tercakup.
2. **Geometri sebelum pemekaran.** Poligon Kab. Bandung (sampai 107,19° BT) dan Kab. Ciamis (sampai 7,82° LS, pesisir Pangandaran) masih memuat wilayah Bandung Barat dan Pangandaran, sedangkan atributnya hanya mewakili kabupaten induk. Hal ini dicatat di panel kedua wilayah dan di bagian metode.
3. **`JENIS_WILA` tidak konsisten:** Kab. Bekasi bernilai `"KABUPATENULL"`, Kota Tasikmalaya kosong (`null`). Pada versi awal, keduanya hilang dari filter, dan Kota Tasikmalaya tampil sebagai "Kabupaten Tasikmalaya" (nama ganda). Kini jenis wilayah dibaca dari kode BPS (3271–3279 = kota) dan awalan nama; atribut asli tetap utuh.
4. **`LUAS_KM2` tidak valid** sebagai km² (mis. Kota Bandung 7,25), sehingga tidak dipakai (tidak ada kepadatan penduduk).

**Validasi silang (sampel).** Beberapa nilai `PDK_MISKIN` cocok dengan angka BPS 2025 yang dikutip media data, mis. Kota Depok 2,31; Kota Bandung 3,78; Kota Bekasi 3,96; Kota Cimahi 4,20; Kota Bogor 5,89; Kota Sukabumi 6,90; Karawang 7,08; Purwakarta 7,87; Majalengka 10,31. Satu nilai TPT pembanding sekunder (Kota Bandung) berbeda 0,02 poin dari atribut. Tetap periksa tabel BPS asli sebelum mengutip.

## 5. Metode

* **Choropleth 5 kelas**, bawaan *natural breaks* (Jenks). Kuantil dan interval sama tersedia sebagai pembanding. Batas kelas dihitung dari 25 nilai dan tidak berubah saat filter aktif. Palet sekuensial satu rona per indikator (biru = kemiskinan, jingga = TPT, hijau = penduduk), selaras dengan identitas navy StoryMap.
* **Rata-rata sederhana** = Σ nilai ÷ 25 (bobot sama per wilayah). **Rata-rata kemiskinan tertimbang penduduk** = Σ(penduduk × %) ÷ Σ penduduk (7,16% vs sederhana 7,49%). **TPT tidak ditimbang dengan penduduk** karena penyebutnya angkatan kerja (tidak tersedia).
* **Peringkat**: 1 = tertinggi/terbesar dari 25 (peringkat kompetisi).
* **Ketetanggaan** *queen contiguity* dari titik batas bersama (presisi 10⁻⁵°). **Moran's I** global, bobot terstandar baris, 999 permutasi (seed tetap): kemiskinan ≈ 0,60 dan TPT ≈ 0,50 (mengelompok, pseudo-p ≤ 0,002); penduduk ≈ 0,05 (tidak signifikan).
* **Korelasi Pearson** kemiskinan–TPT r ≈ −0,43 (n = 25) — deskriptif, bukan sebab-akibat.
* **Interpretasi otomatis** disusun dari aturan berbasis nilai (peringkat/tersil, selisih terhadap rata-rata, kelompok, dan tetangga, kuadran kemiskinan–TPT, profil paling mirip), tanpa klaim kausal.
* **Titik tengah visual** (*pole of inaccessibility*) dipakai untuk label dan koordinat posisi.

## 6. Perubahan dari versi awal (ringkasan audit)

| Temuan pada v1 | Perbaikan v2 |
|---|---|
| Dasbor ditempel lewat `iframe` setinggi 1.580 px; peta bukan pusat cerita | Peta eksplorasi dibangun langsung di StoryMap dengan panel detail di sampingnya |
| Hanya layer kemiskinan; popup Leaflet sederhana | 3 layer tematik + 3 metode klasifikasi; panel detail lengkap dengan grafik dan interpretasi |
| Filter jenis wilayah salah untuk Kab. Bekasi dan Kota Tasikmalaya; nama ganda "Kabupaten Tasikmalaya" | Jenis wilayah dari kode BPS; nama unik; catatan transparansi |
| Grafik tidak terhubung ke peta (hanya warna) | Grafik ↔ mini-peta ↔ peta utama ↔ panel saling tersinkron |
| Angka ringkasan ditulis manual di HTML | Semua angka dihitung dari atribut saat halaman dimuat |
| Chart.js dari CDN; gambar hero Unsplash; basemap Google Maps langsung | Library dan font lokal; hero berupa peta data; basemap CARTO/OSM berlisensi terbuka |
| Belum ada referensi ilmiah | Referensi BPS dan jurnal terverifikasi (DOI/URL), dihubungkan ke topik dan interpretasi |
| Tidak ada tautan per wilayah | URL hash yang dapat dibagikan dan mendukung tombol Back |

Versi awal tetap tersedia di `dashboard/arsip/` (Chart.js-nya diarahkan ke salinan lokal; basemap Google pada arsip memerlukan internet).

## 7. Pengujian yang telah dilakukan

Diuji otomatis dengan Chrome *headless* (Playwright) pada 1440×900 dan 390×844:
* Klik **ke-25 poligon** → judul panel dan nilai ketiga indikator **cocok 25/25** dengan atribut.
* Tombol sebelumnya/berikutnya, tombol ← →, Back browser, filter Kota/Kabupaten, pencarian (termasuk reset filter otomatis), ganti layer, ganti klasifikasi.
* Klik batang, titik diagram sebar, dan mini-peta → wilayah terpilih di peta dan panel.
* Tautan langsung `#wilayah=kota-depok&indikator=pop`; dasbor dengan `#wilayah=kab-indramayu`; KPI dasbor saat filter Kota.
* Tidak ada error JavaScript, ID ganda, atau tautan jangkar rusak; 19 entri pustaka dirender; tidak ada *scroll* horizontal di ponsel.

## 8. Keterbatasan dan saran pengembangan

* Lengkapi dua wilayah setelah memperoleh poligon batas terbaru (mis. batas administrasi BIG/Ina-Geoportal) dan verifikasi atributnya ke BPS.
* Tambahkan indikator kontekstual (kepadatan dengan luas yang valid, IPM, struktur lapangan kerja) untuk interpretasi yang lebih kaya.
* Tambahkan peta klaster LISA lokal dengan uji signifikansi bila diperlukan analisis lanjutan.

## 9. Referensi

**Sumber data statistik**
* Badan Pusat Statistik. (2025a). *Data dan informasi kemiskinan kabupaten/kota tahun 2025* (No. Publikasi 04300.25011). BPS. https://www.bps.go.id/id/publication/2025/11/28/f7534097ff9c717e794cd6e1/data-dan-informasi-kemiskinan-kabupaten--kota-tahun-2025.html
* Badan Pusat Statistik. (2025b). *Penghitungan dan analisis kemiskinan makro di Indonesia 2025* (No. Publikasi 04300.25009). BPS. https://www.bps.go.id/id/publication/2025/11/28/69563c639b0a87bb38837064/penghitungan-dan-analisis-kemiskinan-makro-di-indonesia-2025.html
* Badan Pusat Statistik. (2025c, 5 November). *Tingkat Pengangguran Terbuka (TPT) sebesar 4,85 persen, rata-rata upah buruh sebesar 3,33 juta rupiah* [Berita Resmi Statistik No. 103/11/Th. XXVIII]. https://www.bps.go.id/id/pressrelease/2025/11/05/2479/tingkat-pengangguran-terbuka--tpt--sebesar-4-85-persen--rata-rata-upah-buruh-sebesar-3-33-juta-rupiah-.html
* Badan Pusat Statistik Kabupaten Bandung Barat. (2025). *Kabupaten Bandung Barat dalam angka 2025*. https://bandungbaratkab.bps.go.id/en/publication/2025/02/28/ff276bb297716b59c35e5e12/bandung-barat-regency-in-figures-2025.html
* Badan Pusat Statistik Kabupaten Pangandaran. (2025). *Kabupaten Pangandaran dalam angka 2025*. https://pangandarankab.bps.go.id/en/publication/2025/02/28/30ba75352349ccb9fe1d9d35/pangandaran-regency-in-figures-2025.html
* Badan Pusat Statistik Provinsi Jawa Barat. (2023). *Proyeksi penduduk kabupaten/kota Provinsi Jawa Barat 2020–2035 hasil Sensus Penduduk 2020*. https://jabar.bps.go.id/en/publication/2023/07/14/d4031a435da8b027c61d0be1/proyeksi-penduduk-kabupaten-kota-provinsi-jawa-barat-20202035-hasil-sensus-penduduk-2020.html
* Badan Pusat Statistik Provinsi Jawa Barat. (2025). *Provinsi Jawa Barat dalam angka 2025*. https://jabar.bps.go.id/

**Literatur ilmiah**
* Anselin, L. (1995). Local indicators of spatial association—LISA. *Geographical Analysis, 27*(2), 93–115. https://doi.org/10.1111/j.1538-4632.1995.tb00338.x
* Brewer, C. A., & Pickle, L. (2002). Evaluation of methods for classifying epidemiological data on choropleth maps in series. *Annals of the Association of American Geographers, 92*(4), 662–681. https://doi.org/10.1111/1467-8306.00310
* Elhorst, J. P. (2003). The mystery of regional unemployment differentials: Theoretical and empirical explanations. *Journal of Economic Surveys, 17*(5), 709–748. https://doi.org/10.1046/j.1467-6419.2003.00211.x
* Harrower, M., & Brewer, C. A. (2003). ColorBrewer.org: An online tool for selecting colour schemes for maps. *The Cartographic Journal, 40*(1), 27–37. https://doi.org/10.1179/000870403235002042
* Jalan, J., & Ravallion, M. (2002). Geographic poverty traps? A micro model of consumption growth in rural China. *Journal of Applied Econometrics, 17*(4), 329–346. https://doi.org/10.1002/jae.645
* Kanbur, R., & Venables, A. J. (Eds.). (2005). *Spatial inequality and development*. Oxford University Press. https://doi.org/10.1093/0199278636.001.0001
* Lillah, I. R. I., & Wijayaningrum, T. N. (2025). Pola pengelompokan spasial kemiskinan di Provinsi Jawa Barat. *Jurnal Riset Ilmu Ekonomi, 5*(2), 126–144. https://doi.org/10.23969/jrie.v5i2.398
* Mendez, C., & Siregar, T. H. (2023). Regional unemployment dynamics in Indonesia: Serial persistence, spatial dependence, and common factors. *Letters in Spatial and Resource Sciences, 16*(1), Article 40. https://doi.org/10.1007/s12076-023-00364-6
* Oktafianto, E. K., Achsani, N. A., & Irawan, T. (2019). The determinant of regional unemployment in Indonesia: The spatial Durbin models. *Signifikan: Jurnal Ilmu Ekonomi, 8*(2), 179–194. https://doi.org/10.15408/sjie.v8i2.10124
* Segel, E., & Heer, J. (2010). Narrative visualization: Telling stories with data. *IEEE Transactions on Visualization and Computer Graphics, 16*(6), 1139–1148. https://doi.org/10.1109/TVCG.2010.179
* Sulistiyowati, A., Masjkur, M., & Susetyo, B. (2025). Application of the spatial Durbin panel model and geographically weighted panel regression on poverty data in West Java Province. *Indonesian Journal of Statistics and Its Applications, 9*(2), 240–260. https://doi.org/10.29244/ijsa.v9i2p240-260
* Tobler, W. R. (1970). A computer movie simulating urban growth in the Detroit region. *Economic Geography, 46*(sup1), 234–240. https://doi.org/10.2307/143141

## 10. Kredit dan lisensi pihak ketiga

Leaflet 1.9.4 (BSD-2) · Chart.js 4.4.1 (MIT, `assets/vendor/CHARTJS_LICENSE.md`) · Inter (SIL OFL 1.1, `assets/fonts/INTER_OFL_LICENSE.txt`) · Basemap © OpenStreetMap contributors © CARTO · Ekspor peta QGIS2Web.
