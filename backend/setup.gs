/**
 * DompetKu — Database Setup & Safe Migration (Google Apps Script)
 * Standar ZettBOT:
 * 1. Nama tab sheet TANPA karakter underscore (_).
 * 2. Safe Migration (Idempoten & Non-Destruktif): tidak pernah menghapus data eksisting.
 * 3. Kolom baru selalu ditambahkan di ujung paling kanan agar indeks kolom lama tidak bergeser.
 * 4. Data awal (profil, dompet, kategori) hanya diisi jika tab masih kosong.
 */

var SETUP_TIMEZONE = 'Asia/Jakarta';

var SHEET_SCHEMAS = [
  {
    name: 'Profil',
    headers: ['ID', 'Nama', 'WarnaAvatar', 'Peran', 'Status', 'DibuatPada']
  },
  {
    name: 'Dompet',
    headers: ['ID', 'NamaDompet', 'Jenis', 'SaldoAwal', 'SaldoSaatIni', 'WarnaAksen', 'Status', 'DibuatPada']
  },
  {
    name: 'Kategori',
    headers: ['ID', 'NamaKategori', 'Jenis', 'Ikon', 'Warna', 'Bawaan', 'Status']
  },
  {
    name: 'Transaksi',
    headers: [
      'ID',
      'Tanggal',
      'Jenis',
      'Kategori',
      'DompetId',
      'DompetTujuanId',
      'Nominal',
      'Catatan',
      'ProfilNama',
      'SumberRef',
      'DibuatPada'
    ]
  },
  {
    name: 'Tabungan',
    headers: ['ID', 'NamaTarget', 'Jenis', 'TargetNominal', 'Terkumpul', 'Catatan', 'Status', 'DibuatPada']
  },
  {
    name: 'Cicilan',
    headers: [
      'ID',
      'NamaCicilan',
      'TotalHarga',
      'DP',
      'Tenor',
      'CicilanPerBulan',
      'SudahBayarBulan',
      'TotalTerbayar',
      'TanggalJatuhTempo',
      'DompetDefaultId',
      'Status',
      'DibuatPada'
    ]
  }
];

/**
 * Jalankan fungsi ini dari menu Run di Editor Google Apps Script.
 * Aman dijalankan berulang kali saat ada pembaruan struktur kolom.
 */
function setupDompetKu() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Script harus terikat (bound) ke Google Sheets. Buka Extensions > Apps Script dari Google Sheets Anda.');
  }

  var nowIso = new Date().toISOString();
  var ym = Utilities.formatDate(new Date(), SETUP_TIMEZONE, 'yyyyMM');
  var report = [];

  for (var i = 0; i < SHEET_SCHEMAS.length; i++) {
    var schema = SHEET_SCHEMAS[i];
    var sheet = ss.getSheetByName(schema.name);
    var isNew = false;

    if (!sheet) {
      sheet = ss.insertSheet(schema.name);
      isNew = true;
      sheet.getRange(1, 1, 1, schema.headers.length).setValues([schema.headers]);
      styleHeaderRow_(sheet, schema.headers.length);
      report.push('Dibuat tab baru: ' + schema.name);
    } else {
      var lastCol = sheet.getLastColumn();
      if (lastCol === 0) {
        sheet.getRange(1, 1, 1, schema.headers.length).setValues([schema.headers]);
        styleHeaderRow_(sheet, schema.headers.length);
        report.push('Header dipasang pada tab kosong: ' + schema.name);
      } else if (lastCol < schema.headers.length) {
        var missingHeaders = schema.headers.slice(lastCol);
        sheet.getRange(1, lastCol + 1, 1, missingHeaders.length).setValues([missingHeaders]);
        styleHeaderRow_(sheet, schema.headers.length);
        report.push('Migrasi aman (+' + missingHeaders.length + ' kolom) pada tab: ' + schema.name);
      } else {
        report.push('Tab sudah sesuai (tidak diubah): ' + schema.name);
      }
    }

    // Isi data awal bawaan HANYA jika sheet benar-benar kosong (baris <= 1)
    if (sheet.getLastRow() <= 1) {
      seedInitialRows_(sheet, schema.name, ym, nowIso);
      if (isNew) {
        report.push('Data awal dipasang untuk: ' + schema.name);
      }
    }
  }

  Logger.log('=== HASIL SETUP DOMPETKU ===\n' + report.join('\n'));
  return { ok: true, report: report };
}

function styleHeaderRow_(sheet, colCount) {
  var headerRange = sheet.getRange(1, 1, 1, colCount);
  headerRange
    .setBackground('#1E1B2E')
    .setFontColor('#F8FAFC')
    .setFontWeight('bold')
    .setVerticalAlignment('middle');
  sheet.setFrozenRows(1);
}

function seedInitialRows_(sheet, sheetName, ym, nowIso) {
  if (sheetName === 'Profil') {
    var profilRows = [
      ['PRF-' + ym + '-001', 'Ayah', '#8B5CF6', 'Anggota Keluarga', 'Aktif', nowIso],
      ['PRF-' + ym + '-002', 'Ibu', '#D946EF', 'Anggota Keluarga', 'Aktif', nowIso]
    ];
    sheet.getRange(2, 1, profilRows.length, profilRows[0].length).setValues(profilRows);
    return;
  }

  if (sheetName === 'Dompet') {
    var dompetRows = [
      ['DMP-' + ym + '-001', 'Tunai', 'Tunai', 0, 0, '#10B981', 'Aktif', nowIso],
      ['DMP-' + ym + '-002', 'Rekening Bank', 'Bank', 0, 0, '#8B5CF6', 'Aktif', nowIso],
      ['DMP-' + ym + '-003', 'E-Wallet', 'E-Wallet', 0, 0, '#D946EF', 'Aktif', nowIso]
    ];
    sheet.getRange(2, 1, dompetRows.length, dompetRows[0].length).setValues(dompetRows);
    return;
  }

  if (sheetName === 'Kategori') {
    var kategoriRows = [
      ['KAT-' + ym + '-001', 'Gaji & Honor', 'Pemasukan', 'wallet', '#10B981', 'Ya', 'Aktif'],
      ['KAT-' + ym + '-002', 'Usaha & Bonus', 'Pemasukan', 'trending-up', '#06B6D4', 'Ya', 'Aktif'],
      ['KAT-' + ym + '-003', 'Pemasukan Lain', 'Pemasukan', 'plus-circle', '#8B5CF6', 'Ya', 'Aktif'],
      ['KAT-' + ym + '-004', 'Makan & Minum', 'Pengeluaran', 'utensils', '#F43F5E', 'Ya', 'Aktif'],
      ['KAT-' + ym + '-005', 'Belanja Rumah', 'Pengeluaran', 'shopping-bag', '#EC4899', 'Ya', 'Aktif'],
      ['KAT-' + ym + '-006', 'Transportasi', 'Pengeluaran', 'car', '#F59E0B', 'Ya', 'Aktif'],
      ['KAT-' + ym + '-007', 'Tagihan & Utilitas', 'Pengeluaran', 'zap', '#A855F7', 'Ya', 'Aktif'],
      ['KAT-' + ym + '-008', 'Kesehatan', 'Pengeluaran', 'heart-pulse', '#EF4444', 'Ya', 'Aktif'],
      ['KAT-' + ym + '-009', 'Pendidikan', 'Pengeluaran', 'graduation-cap', '#3B82F6', 'Ya', 'Aktif'],
      ['KAT-' + ym + '-010', 'Hiburan', 'Pengeluaran', 'sparkles', '#D946EF', 'Ya', 'Aktif'],
      ['KAT-' + ym + '-011', 'Tabungan', 'Pengeluaran', 'piggy-bank', '#8B5CF6', 'Ya', 'Aktif'],
      ['KAT-' + ym + '-012', 'Dana Darurat', 'Pengeluaran', 'shield-check', '#14B8A6', 'Ya', 'Aktif'],
      ['KAT-' + ym + '-013', 'DP Cicilan', 'Pengeluaran', 'credit-card', '#F97316', 'Ya', 'Aktif'],
      ['KAT-' + ym + '-014', 'Cicilan', 'Pengeluaran', 'calendar-clock', '#E11D48', 'Ya', 'Aktif'],
      ['KAT-' + ym + '-015', 'Pengeluaran Lain', 'Pengeluaran', 'receipt', '#94A3B8', 'Ya', 'Aktif']
    ];
    sheet.getRange(2, 1, kategoriRows.length, kategoriRows[0].length).setValues(kategoriRows);
  }
}

/**
 * Opsional: Jalankan sekali dari editor untuk mengatur API_KEY di Script Properties
 * tanpa menyimpan kunci rahasia di dalam kode sumber.
 * Contoh: panggil setApiKeyProperty('rahasia-keluarga-123')
 */
function setApiKeyProperty(secretKey) {
  if (!secretKey) {
    PropertiesService.getScriptProperties().deleteProperty('API_KEY');
    Logger.log('API_KEY dihapus (mode terbuka tanpa API_KEY).');
    return;
  }
  PropertiesService.getScriptProperties().setProperty('API_KEY', String(secretKey).trim());
  Logger.log('API_KEY berhasil disimpan di Script Properties.');
}
