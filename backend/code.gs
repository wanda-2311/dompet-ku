/**
 * DompetKu — Backend REST API Controller (Google Apps Script)
 * Standar ZettBOT:
 * - Index-Based Column Mapping (kebal terhadap modifikasi teks header).
 * - Penomoran ID sekuensial MAX + 1 per periode (PREFIX-YYYYMM-XXX) dengan LockService.
 * - Search, Filter & Pagination murni di backend.
 * - Recalculate saldo multi-dompet deterministik untuk integritas akuntansi 100%.
 * - Sanitasi input terhadap formula injection Google Sheets.
 */

var TZ = 'Asia/Jakarta';

var SHEETS = {
  PROFIL: 'Profil',
  DOMPET: 'Dompet',
  KATEGORI: 'Kategori',
  TRANSAKSI: 'Transaksi',
  TABUNGAN: 'Tabungan',
  CICILAN: 'Cicilan'
};

// Pemetaan indeks kolom 0-based (DILARANG membaca berdasarkan nama string header)
var COL_PROFIL = {
  ID: 0,
  NAMA: 1,
  WARNA_AVATAR: 2,
  PERAN: 3,
  STATUS: 4,
  DIBUAT_PADA: 5
};

var COL_DOMPET = {
  ID: 0,
  NAMA_DOMPET: 1,
  JENIS: 2,
  SALDO_AWAL: 3,
  SALDO_SAAT_INI: 4,
  WARNA_AKSEN: 5,
  STATUS: 6,
  DIBUAT_PADA: 7
};

var COL_KATEGORI = {
  ID: 0,
  NAMA_KATEGORI: 1,
  JENIS: 2,
  IKON: 3,
  WARNA: 4,
  BAWAAN: 5,
  STATUS: 6
};

var COL_TRANSAKSI = {
  ID: 0,
  TANGGAL: 1,
  JENIS: 2,
  KATEGORI: 3,
  DOMPET_ID: 4,
  DOMPET_TUJUAN_ID: 5,
  NOMINAL: 6,
  CATATAN: 7,
  PROFIL_NAMA: 8,
  SUMBER_REF: 9,
  DIBUAT_PADA: 10
};

var COL_TABUNGAN = {
  ID: 0,
  NAMA_TARGET: 1,
  JENIS: 2,
  TARGET_NOMINAL: 3,
  TERKUMPUL: 4,
  CATATAN: 5,
  STATUS: 6,
  DIBUAT_PADA: 7
};

var COL_CICILAN = {
  ID: 0,
  NAMA_CICILAN: 1,
  TOTAL_HARGA: 2,
  DP: 3,
  TENOR: 4,
  CICILAN_PER_BULAN: 5,
  SUDAH_BAYAR_BULAN: 6,
  TOTAL_TERBAYAR: 7,
  TANGGAL_JATUH_TEMPO: 8,
  DOMPET_DEFAULT_ID: 9,
  STATUS: 10,
  DIBUAT_PADA: 11
};

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    return handleRequest_(params.action || 'ping', params);
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    return handleRequest_(body.action || '', body);
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

function handleRequest_(action, payload) {
  var configuredKey = PropertiesService.getScriptProperties().getProperty('API_KEY');
  if (configuredKey && String(configuredKey).trim() !== '') {
    var providedKey = payload.apiKey ? String(payload.apiKey).trim() : '';
    if (providedKey !== String(configuredKey).trim()) {
      return jsonResponse_({ ok: false, error: 'Unauthorized: API Key tidak cocok.' });
    }
  }

  switch (action) {
    case 'ping':
      return jsonResponse_({ ok: true, app: 'DompetKu API', time: new Date().toISOString() });
    case 'getBootstrap':
      return jsonResponse_({ ok: true, data: getBootstrapData_(payload) });
    case 'getTransaksi':
      return jsonResponse_({ ok: true, data: getTransaksiPaginated_(payload) });
    case 'exportTransaksi':
      return jsonResponse_({ ok: true, data: getTransaksiPaginated_(mergeObj_(payload, { limit: 5000, offset: 0 })) });

    // Mutasi dilindungi LockService
    case 'createTransaksi':
      return withLock_(function () { return createTransaksi_(payload); });
    case 'updateTransaksi':
      return withLock_(function () { return updateTransaksi_(payload); });
    case 'deleteTransaksi':
      return withLock_(function () { return deleteTransaksi_(payload); });
    case 'createTransfer':
      return withLock_(function () { return createTransfer_(payload); });

    case 'createDompet':
      return withLock_(function () { return createDompet_(payload); });
    case 'updateDompet':
      return withLock_(function () { return updateDompet_(payload); });
    case 'deleteDompet':
      return withLock_(function () { return deleteDompet_(payload); });

    case 'createProfil':
      return withLock_(function () { return createProfil_(payload); });
    case 'updateProfil':
      return withLock_(function () { return updateProfil_(payload); });
    case 'deleteProfil':
      return withLock_(function () { return deleteProfil_(payload); });

    case 'createKategori':
      return withLock_(function () { return createKategori_(payload); });
    case 'updateKategori':
      return withLock_(function () { return updateKategori_(payload); });
    case 'deleteKategori':
      return withLock_(function () { return deleteKategori_(payload); });

    case 'createTabungan':
      return withLock_(function () { return createTabungan_(payload); });
    case 'updateTabungan':
      return withLock_(function () { return updateTabungan_(payload); });
    case 'deleteTabungan':
      return withLock_(function () { return deleteTabungan_(payload); });
    case 'setorTabungan':
      return withLock_(function () { return setorTabungan_(payload); });

    case 'createCicilan':
      return withLock_(function () { return createCicilan_(payload); });
    case 'updateCicilan':
      return withLock_(function () { return updateCicilan_(payload); });
    case 'deleteCicilan':
      return withLock_(function () { return deleteCicilan_(payload); });
    case 'bayarCicilan':
      return withLock_(function () { return bayarCicilan_(payload); });

    default:
      return jsonResponse_({ ok: false, error: 'Action tidak dikenal: ' + action });
  }
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var result = fn();
    return jsonResponse_({ ok: true, data: result });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  } finally {
    lock.releaseLock();
  }
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function getSs_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Spreadsheet tidak ditemukan.');
  return ss;
}

function getSheetOrFail_(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    throw new Error('Tab "' + name + '" belum ada. Jalankan fungsi setupDompetKu() terlebih dahulu.');
  }
  return sheet;
}

function readDataRows_(sheet) {
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow <= 1 || lastCol === 0) return [];
  return sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
}

function sanitizeText_(val) {
  if (val === null || val === undefined) return '';
  var str = String(val).trim();
  if (!str) return '';
  var first = str.charAt(0);
  if (first === '=' || first === '+' || first === '-' || first === '@') {
    return "'" + str;
  }
  return str;
}

function cleanDisplayText_(val) {
  if (val === null || val === undefined) return '';
  var str = String(val);
  if (str.charAt(0) === "'") return str.substring(1);
  return str;
}

function toNum_(val) {
  var n = Number(val);
  return isNaN(n) ? 0 : n;
}

function formatDateYmd_(val) {
  if (!val) return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, TZ, 'yyyy-MM-dd');
  }
  var s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  var parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, TZ, 'yyyy-MM-dd');
  }
  return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
}

function currentMonthYm_() {
  return Utilities.formatDate(new Date(), TZ, 'yyyy-MM');
}

function addOneMonthYmd_(ymd) {
  var parts = formatDateYmd_(ymd).split('-');
  var year = parseInt(parts[0], 10);
  var month = parseInt(parts[1], 10); // 1-12
  var day = parseInt(parts[2], 10);

  var nextMonth = month + 1;
  var nextYear = year;
  if (nextMonth > 12) {
    nextMonth = 1;
    nextYear += 1;
  }
  var daysInNextMonth = new Date(nextYear, nextMonth, 0).getDate();
  var safeDay = Math.min(day, daysInNextMonth);
  return nextYear + '-' + pad2_(nextMonth) + '-' + pad2_(safeDay);
}

function pad2_(n) {
  return n < 10 ? '0' + n : String(n);
}

function pad3_(n) {
  if (n < 10) return '00' + n;
  if (n < 100) return '0' + n;
  return String(n);
}

function mergeObj_(a, b) {
  var res = {};
  var k;
  for (k in a) {
    if (Object.prototype.hasOwnProperty.call(a, k)) res[k] = a[k];
  }
  for (k in b) {
    if (Object.prototype.hasOwnProperty.call(b, k)) res[k] = b[k];
  }
  return res;
}

/**
 * Penomoran ID sekuensial MAX + 1 per periode YYYYMM
 * Format: PREFIX-YYYYMM-XXX
 */
function generateNextId_(sheet, prefix) {
  var ym = Utilities.formatDate(new Date(), TZ, 'yyyyMM');
  var keyPrefix = prefix + '-' + ym + '-';
  var rows = readDataRows_(sheet);
  var maxSeq = 0;

  for (var i = 0; i < rows.length; i++) {
    var idVal = String(rows[i][0] || '').trim();
    if (idVal.indexOf(keyPrefix) === 0) {
      var seqPart = parseInt(idVal.substring(keyPrefix.length), 10);
      if (!isNaN(seqPart) && seqPart > maxSeq) {
        maxSeq = seqPart;
      }
    }
  }
  return keyPrefix + pad3_(maxSeq + 1);
}

function findRowIndexById_(sheet, id) {
  var rows = readDataRows_(sheet);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]).trim() === String(id).trim()) {
      return i + 2; // 1-based sheet row
    }
  }
  return -1;
}

/**
 * Recalculate deterministik seluruh saldo dompet berdasarkan:
 * SaldoSaatIni = SaldoAwal + Pemasukan - Pengeluaran + TransferMasuk - TransferKeluar
 */
function recalculateAllWallets_(ss) {
  var dompetSheet = getSheetOrFail_(ss, SHEETS.DOMPET);
  var trxSheet = getSheetOrFail_(ss, SHEETS.TRANSAKSI);
  var dompetRows = readDataRows_(dompetSheet);
  var trxRows = readDataRows_(trxSheet);

  if (dompetRows.length === 0) return [];

  var balanceMap = {};
  var i;
  for (i = 0; i < dompetRows.length; i++) {
    var dId = String(dompetRows[i][COL_DOMPET.ID]);
    balanceMap[dId] = toNum_(dompetRows[i][COL_DOMPET.SALDO_AWAL]);
  }

  for (i = 0; i < trxRows.length; i++) {
    var jenis = String(trxRows[i][COL_TRANSAKSI.JENIS]);
    var dompetId = String(trxRows[i][COL_TRANSAKSI.DOMPET_ID]);
    var tujuanId = String(trxRows[i][COL_TRANSAKSI.DOMPET_TUJUAN_ID]);
    var nominal = toNum_(trxRows[i][COL_TRANSAKSI.NOMINAL]);

    if (jenis === 'Pemasukan') {
      if (balanceMap[dompetId] !== undefined) balanceMap[dompetId] += nominal;
    } else if (jenis === 'Pengeluaran') {
      if (balanceMap[dompetId] !== undefined) balanceMap[dompetId] -= nominal;
    } else if (jenis === 'Transfer') {
      if (balanceMap[dompetId] !== undefined) balanceMap[dompetId] -= nominal;
      if (balanceMap[tujuanId] !== undefined) balanceMap[tujuanId] += nominal;
    }
  }

  var updatedColValues = [];
  for (i = 0; i < dompetRows.length; i++) {
    var wId = String(dompetRows[i][COL_DOMPET.ID]);
    var computed = balanceMap[wId] !== undefined ? balanceMap[wId] : toNum_(dompetRows[i][COL_DOMPET.SALDO_AWAL]);
    dompetRows[i][COL_DOMPET.SALDO_SAAT_INI] = computed;
    updatedColValues.push([computed]);
  }

  dompetSheet.getRange(2, COL_DOMPET.SALDO_SAAT_INI + 1, updatedColValues.length, 1).setValues(updatedColValues);
  return dompetRows.map(mapDompetRow_);
}

// ==================== MAPPERS ====================

function mapProfilRow_(r) {
  return {
    id: String(r[COL_PROFIL.ID] || ''),
    nama: cleanDisplayText_(r[COL_PROFIL.NAMA]),
    warnaAvatar: String(r[COL_PROFIL.WARNA_AVATAR] || '#8B5CF6'),
    peran: cleanDisplayText_(r[COL_PROFIL.PERAN]),
    status: String(r[COL_PROFIL.STATUS] || 'Aktif'),
    dibuatPada: String(r[COL_PROFIL.DIBUAT_PADA] || '')
  };
}

function mapDompetRow_(r) {
  return {
    id: String(r[COL_DOMPET.ID] || ''),
    namaDompet: cleanDisplayText_(r[COL_DOMPET.NAMA_DOMPET]),
    jenis: String(r[COL_DOMPET.JENIS] || 'Tunai'),
    saldoAwal: toNum_(r[COL_DOMPET.SALDO_AWAL]),
    saldoSaatIni: toNum_(r[COL_DOMPET.SALDO_SAAT_INI]),
    warnaAksen: String(r[COL_DOMPET.WARNA_AKSEN] || '#8B5CF6'),
    status: String(r[COL_DOMPET.STATUS] || 'Aktif'),
    dibuatPada: String(r[COL_DOMPET.DIBUAT_PADA] || '')
  };
}

function mapKategoriRow_(r) {
  return {
    id: String(r[COL_KATEGORI.ID] || ''),
    namaKategori: cleanDisplayText_(r[COL_KATEGORI.NAMA_KATEGORI]),
    jenis: String(r[COL_KATEGORI.JENIS] || 'Pengeluaran'),
    ikon: String(r[COL_KATEGORI.IKON] || 'receipt'),
    warna: String(r[COL_KATEGORI.WARNA] || '#8B5CF6'),
    bawaan: String(r[COL_KATEGORI.BAWAAN] || 'Tidak'),
    status: String(r[COL_KATEGORI.STATUS] || 'Aktif')
  };
}

function mapTransaksiRow_(r) {
  return {
    id: String(r[COL_TRANSAKSI.ID] || ''),
    tanggal: formatDateYmd_(r[COL_TRANSAKSI.TANGGAL]),
    jenis: String(r[COL_TRANSAKSI.JENIS] || 'Pengeluaran'),
    kategori: cleanDisplayText_(r[COL_TRANSAKSI.KATEGORI]),
    dompetId: String(r[COL_TRANSAKSI.DOMPET_ID] || ''),
    dompetTujuanId: String(r[COL_TRANSAKSI.DOMPET_TUJUAN_ID] || ''),
    nominal: toNum_(r[COL_TRANSAKSI.NOMINAL]),
    catatan: cleanDisplayText_(r[COL_TRANSAKSI.CATATAN]),
    profilNama: cleanDisplayText_(r[COL_TRANSAKSI.PROFIL_NAMA]),
    sumberRef: String(r[COL_TRANSAKSI.SUMBER_REF] || ''),
    dibuatPada: String(r[COL_TRANSAKSI.DIBUAT_PADA] || '')
  };
}

function mapTabunganRow_(r) {
  var target = toNum_(r[COL_TABUNGAN.TARGET_NOMINAL]);
  var terkumpul = toNum_(r[COL_TABUNGAN.TERKUMPUL]);
  var progressPct = target > 0 ? Math.min(100, Math.round((terkumpul / target) * 100)) : 0;
  return {
    id: String(r[COL_TABUNGAN.ID] || ''),
    namaTarget: cleanDisplayText_(r[COL_TABUNGAN.NAMA_TARGET]),
    jenis: String(r[COL_TABUNGAN.JENIS] || 'Tabungan'),
    targetNominal: target,
    terkumpul: terkumpul,
    progressPct: progressPct,
    catatan: cleanDisplayText_(r[COL_TABUNGAN.CATATAN]),
    status: String(r[COL_TABUNGAN.STATUS] || 'Aktif'),
    dibuatPada: String(r[COL_TABUNGAN.DIBUAT_PADA] || '')
  };
}

function mapCicilanRow_(r) {
  var totalHarga = toNum_(r[COL_CICILAN.TOTAL_HARGA]);
  var dp = toNum_(r[COL_CICILAN.DP]);
  var tenor = Math.max(1, toNum_(r[COL_CICILAN.TENOR]));
  var cicilanPerBulan = toNum_(r[COL_CICILAN.CICILAN_PER_BULAN]);
  var sudahBayarBulan = toNum_(r[COL_CICILAN.SUDAH_BAYAR_BULAN]);
  var totalTerbayar = toNum_(r[COL_CICILAN.TOTAL_TERBAYAR]);
  var progressPct = totalHarga > 0 ? Math.min(100, Math.round((totalTerbayar / totalHarga) * 100)) : 0;
  var sisaBayar = Math.max(0, totalHarga - totalTerbayar);

  return {
    id: String(r[COL_CICILAN.ID] || ''),
    namaCicilan: cleanDisplayText_(r[COL_CICILAN.NAMA_CICILAN]),
    totalHarga: totalHarga,
    dp: dp,
    tenor: tenor,
    cicilanPerBulan: cicilanPerBulan,
    sudahBayarBulan: sudahBayarBulan,
    totalTerbayar: totalTerbayar,
    sisaBayar: sisaBayar,
    progressPct: progressPct,
    tanggalJatuhTempo: formatDateYmd_(r[COL_CICILAN.TANGGAL_JATUH_TEMPO]),
    dompetDefaultId: String(r[COL_CICILAN.DOMPET_DEFAULT_ID] || ''),
    status: String(r[COL_CICILAN.STATUS] || 'Berjalan'),
    dibuatPada: String(r[COL_CICILAN.DIBUAT_PADA] || '')
  };
}

// ==================== READ / QUERY ====================

function getBootstrapData_(params) {
  var ss = getSs_();
  var selectedMonth = (params && params.month && /^\d{4}-\d{2}$/.test(String(params.month)))
    ? String(params.month)
    : currentMonthYm_();

  var profil = readDataRows_(getSheetOrFail_(ss, SHEETS.PROFIL))
    .map(mapProfilRow_)
    .filter(function (p) { return p.status !== 'Nonaktif'; });

  var dompet = readDataRows_(getSheetOrFail_(ss, SHEETS.DOMPET))
    .map(mapDompetRow_)
    .filter(function (d) { return d.status !== 'Nonaktif'; });

  var kategori = readDataRows_(getSheetOrFail_(ss, SHEETS.KATEGORI))
    .map(mapKategoriRow_)
    .filter(function (k) { return k.status !== 'Nonaktif'; });

  var tabungan = readDataRows_(getSheetOrFail_(ss, SHEETS.TABUNGAN)).map(mapTabunganRow_);
  var cicilan = readDataRows_(getSheetOrFail_(ss, SHEETS.CICILAN)).map(mapCicilanRow_);
  var allTrx = readDataRows_(getSheetOrFail_(ss, SHEETS.TRANSAKSI)).map(mapTransaksiRow_);

  // Hitung total saldo aktif
  var totalSaldo = 0;
  var i;
  for (i = 0; i < dompet.length; i++) {
    totalSaldo += dompet[i].saldoSaatIni;
  }

  // Hitung ringkasan 6 bulan terakhir (berakhir di selectedMonth)
  var monthKeys = buildLastSixMonths_(selectedMonth);
  var seriesMap = {};
  for (i = 0; i < monthKeys.length; i++) {
    seriesMap[monthKeys[i].key] = {
      month: monthKeys[i].key,
      label: monthKeys[i].label,
      pemasukan: 0,
      pengeluaran: 0,
      net: 0
    };
  }

  var pemasukanBulan = 0;
  var pengeluaranBulan = 0;
  for (i = 0; i < allTrx.length; i++) {
    var t = allTrx[i];
    var trxYm = t.tanggal.substring(0, 7);
    if (trxYm === selectedMonth) {
      if (t.jenis === 'Pemasukan') pemasukanBulan += t.nominal;
      else if (t.jenis === 'Pengeluaran') pengeluaranBulan += t.nominal;
    }
    if (seriesMap[trxYm]) {
      if (t.jenis === 'Pemasukan') seriesMap[trxYm].pemasukan += t.nominal;
      else if (t.jenis === 'Pengeluaran') seriesMap[trxYm].pengeluaran += t.nominal;
    }
  }

  var monthlySeries = monthKeys.map(function (mk) {
    var item = seriesMap[mk.key];
    item.net = item.pemasukan - item.pengeluaran;
    return item;
  });

  // Ringkasan Tabungan & Dana Darurat
  var totalTabungan = 0;
  var totalTargetTabungan = 0;
  var totalDanaDarurat = 0;
  var totalTargetDanaDarurat = 0;
  for (i = 0; i < tabungan.length; i++) {
    if (tabungan[i].jenis === 'Dana Darurat') {
      totalDanaDarurat += tabungan[i].terkumpul;
      totalTargetDanaDarurat += tabungan[i].targetNominal;
    } else {
      totalTabungan += tabungan[i].terkumpul;
      totalTargetTabungan += tabungan[i].targetNominal;
    }
  }

  // Cicilan berjalan diurutkan berdasarkan jatuh tempo terdekat
  var cicilanJatuhTempo = cicilan
    .filter(function (c) { return c.status !== 'LUNAS'; })
    .sort(function (a, b) {
      return a.tanggalJatuhTempo.localeCompare(b.tanggalJatuhTempo);
    });

  // 6 transaksi terbaru untuk Beranda
  var recentTransaksi = allTrx
    .slice()
    .sort(function (a, b) {
      var cmp = b.tanggal.localeCompare(a.tanggal);
      if (cmp !== 0) return cmp;
      return b.dibuatPada.localeCompare(a.dibuatPada);
    })
    .slice(0, 6);

  return {
    selectedMonth: selectedMonth,
    profil: profil,
    dompet: dompet,
    kategori: kategori,
    tabungan: tabungan,
    cicilan: cicilan,
    dashboard: {
      totalSaldo: totalSaldo,
      pemasukanBulan: pemasukanBulan,
      pengeluaranBulan: pengeluaranBulan,
      netBulan: pemasukanBulan - pengeluaranBulan,
      monthlySeries: monthlySeries,
      totalTabungan: totalTabungan,
      totalTargetTabungan: totalTargetTabungan,
      progressTabunganPct: totalTargetTabungan > 0 ? Math.min(100, Math.round((totalTabungan / totalTargetTabungan) * 100)) : 0,
      totalDanaDarurat: totalDanaDarurat,
      totalTargetDanaDarurat: totalTargetDanaDarurat,
      progressDanaDaruratPct: totalTargetDanaDarurat > 0 ? Math.min(100, Math.round((totalDanaDarurat / totalTargetDanaDarurat) * 100)) : 0,
      cicilanJatuhTempo: cicilanJatuhTempo,
      recentTransaksi: recentTransaksi
    }
  };
}

function buildLastSixMonths_(endYm) {
  var labels = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var parts = endYm.split('-');
  var year = parseInt(parts[0], 10);
  var month = parseInt(parts[1], 10); // 1-12
  var list = [];
  for (var offset = 5; offset >= 0; offset--) {
    var m = month - offset;
    var y = year;
    while (m <= 0) {
      m += 12;
      y -= 1;
    }
    list.push({
      key: y + '-' + pad2_(m),
      label: labels[m - 1]
    });
  }
  return list;
}

function getTransaksiPaginated_(params) {
  var ss = getSs_();
  var allTrx = readDataRows_(getSheetOrFail_(ss, SHEETS.TRANSAKSI)).map(mapTransaksiRow_);

  var month = params.month ? String(params.month).trim() : '';
  var jenis = params.jenis ? String(params.jenis).trim() : '';
  var kategori = params.kategori ? String(params.kategori).trim() : '';
  var dompetId = params.dompetId ? String(params.dompetId).trim() : '';
  var profil = params.profil ? String(params.profil).trim() : '';
  var search = params.search ? String(params.search).trim().toLowerCase() : '';
  var limit = Math.min(5000, Math.max(1, parseInt(params.limit, 10) || 20));
  var offset = Math.max(0, parseInt(params.offset, 10) || 0);

  var filtered = [];
  var totalPemasukan = 0;
  var totalPengeluaran = 0;
  var totalTransfer = 0;

  for (var i = 0; i < allTrx.length; i++) {
    var t = allTrx[i];
    if (month && t.tanggal.substring(0, 7) !== month) continue;
    if (jenis && jenis !== 'Semua' && t.jenis !== jenis) continue;
    if (kategori && kategori !== 'Semua' && t.kategori !== kategori) continue;
    if (dompetId && dompetId !== 'Semua' && t.dompetId !== dompetId && t.dompetTujuanId !== dompetId) continue;
    if (profil && profil !== 'Semua' && t.profilNama !== profil) continue;
    if (search) {
      var hay = (t.id + ' ' + t.kategori + ' ' + t.catatan + ' ' + t.profilNama + ' ' + t.jenis).toLowerCase();
      if (hay.indexOf(search) === -1) continue;
    }
    filtered.push(t);
    if (t.jenis === 'Pemasukan') totalPemasukan += t.nominal;
    else if (t.jenis === 'Pengeluaran') totalPengeluaran += t.nominal;
    else if (t.jenis === 'Transfer') totalTransfer += t.nominal;
  }

  filtered.sort(function (a, b) {
    var cmp = b.tanggal.localeCompare(a.tanggal);
    if (cmp !== 0) return cmp;
    return b.dibuatPada.localeCompare(a.dibuatPada);
  });

  var sliced = filtered.slice(offset, offset + limit);

  return {
    items: sliced,
    total: filtered.length,
    limit: limit,
    offset: offset,
    hasMore: offset + sliced.length < filtered.length,
    summary: {
      totalPemasukan: totalPemasukan,
      totalPengeluaran: totalPengeluaran,
      totalTransfer: totalTransfer
    }
  };
}

// ==================== TRANSAKSI & TRANSFER ====================

function createTransaksi_(payload) {
  var ss = getSs_();
  var sheet = getSheetOrFail_(ss, SHEETS.TRANSAKSI);

  var jenis = String(payload.jenis || '').trim();
  if (jenis !== 'Pemasukan' && jenis !== 'Pengeluaran') {
    throw new Error('Jenis transaksi harus Pemasukan atau Pengeluaran.');
  }
  var nominal = toNum_(payload.nominal);
  if (nominal <= 0) throw new Error('Nominal transaksi harus lebih dari 0.');
  var dompetId = String(payload.dompetId || '').trim();
  if (!dompetId) throw new Error('Dompet wajib dipilih.');

  var id = generateNextId_(sheet, 'TRX');
  var row = [
    id,
    formatDateYmd_(payload.tanggal),
    jenis,
    sanitizeText_(payload.kategori || 'Lainnya'),
    dompetId,
    '',
    nominal,
    sanitizeText_(payload.catatan || ''),
    sanitizeText_(payload.profilNama || 'Keluarga'),
    sanitizeText_(payload.sumberRef || ''),
    new Date().toISOString()
  ];

  sheet.appendRow(row);
  var dompet = recalculateAllWallets_(ss);
  return { item: mapTransaksiRow_(row), dompet: dompet };
}

function createTransfer_(payload) {
  var ss = getSs_();
  var sheet = getSheetOrFail_(ss, SHEETS.TRANSAKSI);

  var dompetId = String(payload.dompetId || '').trim();
  var dompetTujuanId = String(payload.dompetTujuanId || '').trim();
  var nominal = toNum_(payload.nominal);

  if (!dompetId || !dompetTujuanId) throw new Error('Dompet asal dan tujuan wajib dipilih.');
  if (dompetId === dompetTujuanId) throw new Error('Dompet asal dan tujuan tidak boleh sama.');
  if (nominal <= 0) throw new Error('Nominal transfer harus lebih dari 0.');

  var id = generateNextId_(sheet, 'TRX');
  var row = [
    id,
    formatDateYmd_(payload.tanggal),
    'Transfer',
    'Transfer Antar Dompet',
    dompetId,
    dompetTujuanId,
    nominal,
    sanitizeText_(payload.catatan || 'Pindah saldo antar dompet'),
    sanitizeText_(payload.profilNama || 'Keluarga'),
    '',
    new Date().toISOString()
  ];

  sheet.appendRow(row);
  var dompet = recalculateAllWallets_(ss);
  return { item: mapTransaksiRow_(row), dompet: dompet };
}

function updateTransaksi_(payload) {
  var ss = getSs_();
  var sheet = getSheetOrFail_(ss, SHEETS.TRANSAKSI);
  var rowIdx = findRowIndexById_(sheet, payload.id);
  if (rowIdx === -1) throw new Error('Transaksi tidak ditemukan.');

  var existing = sheet.getRange(rowIdx, 1, 1, 11).getValues()[0];
  var jenis = String(payload.jenis || existing[COL_TRANSAKSI.JENIS]).trim();
  var nominal = toNum_(payload.nominal);
  if (nominal <= 0) throw new Error('Nominal harus lebih dari 0.');

  var oldNominal = toNum_(existing[COL_TRANSAKSI.NOMINAL]);
  var sumberRef = String(existing[COL_TRANSAKSI.SUMBER_REF] || '');

  // Jika transaksi ini terhubung ke Tabungan, sesuaikan selisih Terkumpul secara konsisten
  if (sumberRef.indexOf('TAB-') === 0 && oldNominal !== nominal) {
    adjustTabunganBalance_(ss, sumberRef, nominal - oldNominal);
  }

  var updated = [
    existing[COL_TRANSAKSI.ID],
    formatDateYmd_(payload.tanggal || existing[COL_TRANSAKSI.TANGGAL]),
    jenis,
    sanitizeText_(payload.kategori || existing[COL_TRANSAKSI.KATEGORI]),
    String(payload.dompetId || existing[COL_TRANSAKSI.DOMPET_ID]),
    jenis === 'Transfer' ? String(payload.dompetTujuanId || existing[COL_TRANSAKSI.DOMPET_TUJUAN_ID]) : '',
    nominal,
    sanitizeText_(payload.catatan !== undefined ? payload.catatan : existing[COL_TRANSAKSI.CATATAN]),
    sanitizeText_(payload.profilNama || existing[COL_TRANSAKSI.PROFIL_NAMA]),
    sumberRef,
    existing[COL_TRANSAKSI.DIBUAT_PADA]
  ];

  sheet.getRange(rowIdx, 1, 1, 11).setValues([updated]);
  var dompet = recalculateAllWallets_(ss);
  return { item: mapTransaksiRow_(updated), dompet: dompet };
}

function deleteTransaksi_(payload) {
  var ss = getSs_();
  var sheet = getSheetOrFail_(ss, SHEETS.TRANSAKSI);
  var rowIdx = findRowIndexById_(sheet, payload.id);
  if (rowIdx === -1) throw new Error('Transaksi tidak ditemukan.');

  var existing = sheet.getRange(rowIdx, 1, 1, 11).getValues()[0];
  var sumberRef = String(existing[COL_TRANSAKSI.SUMBER_REF] || '');
  var nominal = toNum_(existing[COL_TRANSAKSI.NOMINAL]);
  var kategori = cleanDisplayText_(existing[COL_TRANSAKSI.KATEGORI]);

  if (sumberRef.indexOf('TAB-') === 0) {
    adjustTabunganBalance_(ss, sumberRef, -nominal);
  } else if (sumberRef.indexOf('CCL-') === 0) {
    revertCicilanPayment_(ss, sumberRef, nominal, kategori === 'DP Cicilan');
  }

  sheet.deleteRow(rowIdx);
  var dompet = recalculateAllWallets_(ss);
  return { deletedId: payload.id, dompet: dompet };
}

// ==================== DOMPET ====================

function createDompet_(payload) {
  var ss = getSs_();
  var sheet = getSheetOrFail_(ss, SHEETS.DOMPET);
  var nama = sanitizeText_(payload.namaDompet);
  if (!nama) throw new Error('Nama dompet wajib diisi.');

  var saldoAwal = toNum_(payload.saldoAwal);
  var id = generateNextId_(sheet, 'DMP');
  var row = [
    id,
    nama,
    sanitizeText_(payload.jenis || 'Tunai'),
    saldoAwal,
    saldoAwal,
    String(payload.warnaAksen || '#8B5CF6'),
    'Aktif',
    new Date().toISOString()
  ];
  sheet.appendRow(row);
  var dompet = recalculateAllWallets_(ss);
  return { item: mapDompetRow_(row), dompet: dompet };
}

function updateDompet_(payload) {
  var ss = getSs_();
  var sheet = getSheetOrFail_(ss, SHEETS.DOMPET);
  var rowIdx = findRowIndexById_(sheet, payload.id);
  if (rowIdx === -1) throw new Error('Dompet tidak ditemukan.');

  var existing = sheet.getRange(rowIdx, 1, 1, 8).getValues()[0];
  var updated = [
    existing[COL_DOMPET.ID],
    sanitizeText_(payload.namaDompet || existing[COL_DOMPET.NAMA_DOMPET]),
    sanitizeText_(payload.jenis || existing[COL_DOMPET.JENIS]),
    payload.saldoAwal !== undefined ? toNum_(payload.saldoAwal) : toNum_(existing[COL_DOMPET.SALDO_AWAL]),
    existing[COL_DOMPET.SALDO_SAAT_INI],
    String(payload.warnaAksen || existing[COL_DOMPET.WARNA_AKSEN]),
    String(payload.status || existing[COL_DOMPET.STATUS]),
    existing[COL_DOMPET.DIBUAT_PADA]
  ];
  sheet.getRange(rowIdx, 1, 1, 8).setValues([updated]);
  var dompet = recalculateAllWallets_(ss);
  return { dompet: dompet };
}

function deleteDompet_(payload) {
  var ss = getSs_();
  var sheet = getSheetOrFail_(ss, SHEETS.DOMPET);
  var rowIdx = findRowIndexById_(sheet, payload.id);
  if (rowIdx === -1) throw new Error('Dompet tidak ditemukan.');

  // Arsipkan (soft delete) agar histori transaksi tetap utuh
  sheet.getRange(rowIdx, COL_DOMPET.STATUS + 1).setValue('Nonaktif');
  var dompet = recalculateAllWallets_(ss).filter(function (d) { return d.status !== 'Nonaktif'; });
  return { deletedId: payload.id, dompet: dompet };
}

// ==================== PROFIL ====================

function createProfil_(payload) {
  var ss = getSs_();
  var sheet = getSheetOrFail_(ss, SHEETS.PROFIL);
  var nama = sanitizeText_(payload.nama);
  if (!nama) throw new Error('Nama profil wajib diisi.');

  var id = generateNextId_(sheet, 'PRF');
  var row = [
    id,
    nama,
    String(payload.warnaAvatar || '#8B5CF6'),
    sanitizeText_(payload.peran || 'Anggota Keluarga'),
    'Aktif',
    new Date().toISOString()
  ];
  sheet.appendRow(row);
  return { item: mapProfilRow_(row) };
}

function updateProfil_(payload) {
  var ss = getSs_();
  var sheet = getSheetOrFail_(ss, SHEETS.PROFIL);
  var rowIdx = findRowIndexById_(sheet, payload.id);
  if (rowIdx === -1) throw new Error('Profil tidak ditemukan.');

  var existing = sheet.getRange(rowIdx, 1, 1, 6).getValues()[0];
  var updated = [
    existing[COL_PROFIL.ID],
    sanitizeText_(payload.nama || existing[COL_PROFIL.NAMA]),
    String(payload.warnaAvatar || existing[COL_PROFIL.WARNA_AVATAR]),
    sanitizeText_(payload.peran || existing[COL_PROFIL.PERAN]),
    String(payload.status || existing[COL_PROFIL.STATUS]),
    existing[COL_PROFIL.DIBUAT_PADA]
  ];
  sheet.getRange(rowIdx, 1, 1, 6).setValues([updated]);
  return { item: mapProfilRow_(updated) };
}

function deleteProfil_(payload) {
  var ss = getSs_();
  var sheet = getSheetOrFail_(ss, SHEETS.PROFIL);
  var activeRows = readDataRows_(sheet).filter(function (r) { return String(r[COL_PROFIL.STATUS]) !== 'Nonaktif'; });
  if (activeRows.length <= 1) throw new Error('Minimal harus ada 1 profil aktif.');

  var rowIdx = findRowIndexById_(sheet, payload.id);
  if (rowIdx === -1) throw new Error('Profil tidak ditemukan.');
  sheet.getRange(rowIdx, COL_PROFIL.STATUS + 1).setValue('Nonaktif');
  return { deletedId: payload.id };
}

// ==================== KATEGORI ====================

function createKategori_(payload) {
  var ss = getSs_();
  var sheet = getSheetOrFail_(ss, SHEETS.KATEGORI);
  var nama = sanitizeText_(payload.namaKategori);
  var jenis = String(payload.jenis || 'Pengeluaran');
  if (!nama) throw new Error('Nama kategori wajib diisi.');

  var id = generateNextId_(sheet, 'KAT');
  var row = [
    id,
    nama,
    jenis === 'Pemasukan' ? 'Pemasukan' : 'Pengeluaran',
    String(payload.ikon || 'tag'),
    String(payload.warna || '#8B5CF6'),
    'Tidak',
    'Aktif'
  ];
  sheet.appendRow(row);
  return { item: mapKategoriRow_(row) };
}

function updateKategori_(payload) {
  var ss = getSs_();
  var sheet = getSheetOrFail_(ss, SHEETS.KATEGORI);
  var rowIdx = findRowIndexById_(sheet, payload.id);
  if (rowIdx === -1) throw new Error('Kategori tidak ditemukan.');

  var existing = sheet.getRange(rowIdx, 1, 1, 7).getValues()[0];
  var updated = [
    existing[COL_KATEGORI.ID],
    sanitizeText_(payload.namaKategori || existing[COL_KATEGORI.NAMA_KATEGORI]),
    String(payload.jenis || existing[COL_KATEGORI.JENIS]),
    String(payload.ikon || existing[COL_KATEGORI.IKON]),
    String(payload.warna || existing[COL_KATEGORI.WARNA]),
    existing[COL_KATEGORI.BAWAAN],
    String(payload.status || existing[COL_KATEGORI.STATUS])
  ];
  sheet.getRange(rowIdx, 1, 1, 7).setValues([updated]);
  return { item: mapKategoriRow_(updated) };
}

function deleteKategori_(payload) {
  var ss = getSs_();
  var sheet = getSheetOrFail_(ss, SHEETS.KATEGORI);
  var rowIdx = findRowIndexById_(sheet, payload.id);
  if (rowIdx === -1) throw new Error('Kategori tidak ditemukan.');
  sheet.getRange(rowIdx, COL_KATEGORI.STATUS + 1).setValue('Nonaktif');
  return { deletedId: payload.id };
}

// ==================== TABUNGAN & DANA DARURAT ====================

function createTabungan_(payload) {
  var ss = getSs_();
  var sheet = getSheetOrFail_(ss, SHEETS.TABUNGAN);
  var nama = sanitizeText_(payload.namaTarget);
  var target = toNum_(payload.targetNominal);
  var terkumpul = Math.max(0, toNum_(payload.terkumpul));

  if (!nama) throw new Error('Nama target tabungan wajib diisi.');
  if (target <= 0) throw new Error('Nominal target harus lebih dari 0.');

  var jenis = payload.jenis === 'Dana Darurat' ? 'Dana Darurat' : 'Tabungan';
  var status = terkumpul >= target ? 'Tercapai' : 'Aktif';
  var id = generateNextId_(sheet, 'TAB');
  var row = [
    id,
    nama,
    jenis,
    target,
    terkumpul,
    sanitizeText_(payload.catatan || ''),
    status,
    new Date().toISOString()
  ];
  sheet.appendRow(row);
  return { item: mapTabunganRow_(row) };
}

function updateTabungan_(payload) {
  var ss = getSs_();
  var sheet = getSheetOrFail_(ss, SHEETS.TABUNGAN);
  var rowIdx = findRowIndexById_(sheet, payload.id);
  if (rowIdx === -1) throw new Error('Target tabungan tidak ditemukan.');

  var existing = sheet.getRange(rowIdx, 1, 1, 8).getValues()[0];
  var target = payload.targetNominal !== undefined ? toNum_(payload.targetNominal) : toNum_(existing[COL_TABUNGAN.TARGET_NOMINAL]);
  var terkumpul = payload.terkumpul !== undefined ? Math.max(0, toNum_(payload.terkumpul)) : toNum_(existing[COL_TABUNGAN.TERKUMPUL]);
  if (target <= 0) throw new Error('Target nominal harus lebih dari 0.');

  var updated = [
    existing[COL_TABUNGAN.ID],
    sanitizeText_(payload.namaTarget || existing[COL_TABUNGAN.NAMA_TARGET]),
    payload.jenis === 'Dana Darurat' ? 'Dana Darurat' : (payload.jenis ? 'Tabungan' : existing[COL_TABUNGAN.JENIS]),
    target,
    terkumpul,
    sanitizeText_(payload.catatan !== undefined ? payload.catatan : existing[COL_TABUNGAN.CATATAN]),
    terkumpul >= target ? 'Tercapai' : 'Aktif',
    existing[COL_TABUNGAN.DIBUAT_PADA]
  ];
  sheet.getRange(rowIdx, 1, 1, 8).setValues([updated]);
  return { item: mapTabunganRow_(updated) };
}

function deleteTabungan_(payload) {
  var ss = getSs_();
  var sheet = getSheetOrFail_(ss, SHEETS.TABUNGAN);
  var rowIdx = findRowIndexById_(sheet, payload.id);
  if (rowIdx === -1) throw new Error('Target tabungan tidak ditemukan.');
  sheet.deleteRow(rowIdx);
  return { deletedId: payload.id };
}

function setorTabungan_(payload) {
  var ss = getSs_();
  var tabSheet = getSheetOrFail_(ss, SHEETS.TABUNGAN);
  var trxSheet = getSheetOrFail_(ss, SHEETS.TRANSAKSI);

  var rowIdx = findRowIndexById_(tabSheet, payload.id);
  if (rowIdx === -1) throw new Error('Target tabungan tidak ditemukan.');

  var nominal = toNum_(payload.nominal);
  if (nominal <= 0) throw new Error('Nominal setoran harus lebih dari 0.');
  var dompetId = String(payload.dompetId || '').trim();
  if (!dompetId) throw new Error('Dompet sumber wajib dipilih.');

  var existing = tabSheet.getRange(rowIdx, 1, 1, 8).getValues()[0];
  var target = toNum_(existing[COL_TABUNGAN.TARGET_NOMINAL]);
  var newTerkumpul = toNum_(existing[COL_TABUNGAN.TERKUMPUL]) + nominal;
  var jenisTab = String(existing[COL_TABUNGAN.JENIS] || 'Tabungan');
  var namaTarget = cleanDisplayText_(existing[COL_TABUNGAN.NAMA_TARGET]);

  existing[COL_TABUNGAN.TERKUMPUL] = newTerkumpul;
  existing[COL_TABUNGAN.STATUS] = newTerkumpul >= target ? 'Tercapai' : 'Aktif';
  tabSheet.getRange(rowIdx, 1, 1, 8).setValues([existing]);

  // Catat otomatis sebagai Pengeluaran agar saldo dompet sumber terpotong akurat
  var trxId = generateNextId_(trxSheet, 'TRX');
  var trxRow = [
    trxId,
    formatDateYmd_(payload.tanggal),
    'Pengeluaran',
    jenisTab,
    dompetId,
    '',
    nominal,
    sanitizeText_(payload.catatan || ('Setoran ' + jenisTab + ': ' + namaTarget)),
    sanitizeText_(payload.profilNama || 'Keluarga'),
    String(existing[COL_TABUNGAN.ID]),
    new Date().toISOString()
  ];
  trxSheet.appendRow(trxRow);

  var dompet = recalculateAllWallets_(ss);
  return {
    tabungan: mapTabunganRow_(existing),
    transaksi: mapTransaksiRow_(trxRow),
    dompet: dompet
  };
}

function adjustTabunganBalance_(ss, tabId, delta) {
  var tabSheet = getSheetOrFail_(ss, SHEETS.TABUNGAN);
  var rowIdx = findRowIndexById_(tabSheet, tabId);
  if (rowIdx === -1) return;
  var existing = tabSheet.getRange(rowIdx, 1, 1, 8).getValues()[0];
  var target = toNum_(existing[COL_TABUNGAN.TARGET_NOMINAL]);
  var nextVal = Math.max(0, toNum_(existing[COL_TABUNGAN.TERKUMPUL]) + delta);
  existing[COL_TABUNGAN.TERKUMPUL] = nextVal;
  existing[COL_TABUNGAN.STATUS] = nextVal >= target ? 'Tercapai' : 'Aktif';
  tabSheet.getRange(rowIdx, 1, 1, 8).setValues([existing]);
}

// ==================== CICILAN ====================

function createCicilan_(payload) {
  var ss = getSs_();
  var cicilanSheet = getSheetOrFail_(ss, SHEETS.CICILAN);
  var trxSheet = getSheetOrFail_(ss, SHEETS.TRANSAKSI);

  var nama = sanitizeText_(payload.namaCicilan);
  var totalHarga = toNum_(payload.totalHarga);
  var dp = Math.max(0, toNum_(payload.dp));
  var tenor = Math.floor(toNum_(payload.tenor));
  var dompetId = String(payload.dompetDefaultId || '').trim();

  if (!nama) throw new Error('Nama cicilan wajib diisi.');
  if (totalHarga <= 0) throw new Error('Total harga cicilan harus lebih dari 0.');
  if (dp >= totalHarga) throw new Error('DP harus lebih kecil dari Total Harga.');
  if (tenor < 1) throw new Error('Tenor minimal 1 bulan.');
  if (dp > 0 && !dompetId) throw new Error('Pilih dompet sumber untuk pembayaran DP.');

  var cicilanPerBulan = Math.round((totalHarga - dp) / tenor);
  var id = generateNextId_(cicilanSheet, 'CCL');
  var nowIso = new Date().toISOString();

  var row = [
    id,
    nama,
    totalHarga,
    dp,
    tenor,
    cicilanPerBulan,
    0,
    dp,
    formatDateYmd_(payload.tanggalJatuhTempo),
    dompetId,
    'Berjalan',
    nowIso
  ];
  cicilanSheet.appendRow(row);

  var dpTrx = null;
  if (dp > 0) {
    var trxId = generateNextId_(trxSheet, 'TRX');
    var trxRow = [
      trxId,
      formatDateYmd_(payload.tanggalDp || new Date()),
      'Pengeluaran',
      'DP Cicilan',
      dompetId,
      '',
      dp,
      sanitizeText_('DP Cicilan: ' + cleanDisplayText_(nama)),
      sanitizeText_(payload.profilNama || 'Keluarga'),
      id,
      nowIso
    ];
    trxSheet.appendRow(trxRow);
    dpTrx = mapTransaksiRow_(trxRow);
  }

  var dompet = recalculateAllWallets_(ss);
  return {
    item: mapCicilanRow_(row),
    dpTransaksi: dpTrx,
    dompet: dompet
  };
}

function updateCicilan_(payload) {
  var ss = getSs_();
  var sheet = getSheetOrFail_(ss, SHEETS.CICILAN);
  var rowIdx = findRowIndexById_(sheet, payload.id);
  if (rowIdx === -1) throw new Error('Cicilan tidak ditemukan.');

  var existing = sheet.getRange(rowIdx, 1, 1, 12).getValues()[0];
  var totalHarga = payload.totalHarga !== undefined ? toNum_(payload.totalHarga) : toNum_(existing[COL_CICILAN.TOTAL_HARGA]);
  var dp = payload.dp !== undefined ? Math.max(0, toNum_(payload.dp)) : toNum_(existing[COL_CICILAN.DP]);
  var tenor = payload.tenor !== undefined ? Math.max(1, Math.floor(toNum_(payload.tenor))) : Math.max(1, toNum_(existing[COL_CICILAN.TENOR]));
  if (dp >= totalHarga) throw new Error('DP harus lebih kecil dari Total Harga.');

  var cicilanPerBulan = Math.round((totalHarga - dp) / tenor);
  var sudahBayarBulan = toNum_(existing[COL_CICILAN.SUDAH_BAYAR_BULAN]);
  var totalTerbayar = toNum_(existing[COL_CICILAN.TOTAL_TERBAYAR]);
  var status = (sudahBayarBulan >= tenor || totalTerbayar >= totalHarga) ? 'LUNAS' : 'Berjalan';

  var updated = [
    existing[COL_CICILAN.ID],
    sanitizeText_(payload.namaCicilan || existing[COL_CICILAN.NAMA_CICILAN]),
    totalHarga,
    dp,
    tenor,
    cicilanPerBulan,
    sudahBayarBulan,
    totalTerbayar,
    formatDateYmd_(payload.tanggalJatuhTempo || existing[COL_CICILAN.TANGGAL_JATUH_TEMPO]),
    String(payload.dompetDefaultId !== undefined ? payload.dompetDefaultId : existing[COL_CICILAN.DOMPET_DEFAULT_ID]),
    status,
    existing[COL_CICILAN.DIBUAT_PADA]
  ];
  sheet.getRange(rowIdx, 1, 1, 12).setValues([updated]);
  return { item: mapCicilanRow_(updated) };
}

function deleteCicilan_(payload) {
  var ss = getSs_();
  var sheet = getSheetOrFail_(ss, SHEETS.CICILAN);
  var rowIdx = findRowIndexById_(sheet, payload.id);
  if (rowIdx === -1) throw new Error('Cicilan tidak ditemukan.');
  sheet.deleteRow(rowIdx);
  return { deletedId: payload.id };
}

function bayarCicilan_(payload) {
  var ss = getSs_();
  var cicilanSheet = getSheetOrFail_(ss, SHEETS.CICILAN);
  var trxSheet = getSheetOrFail_(ss, SHEETS.TRANSAKSI);

  var rowIdx = findRowIndexById_(cicilanSheet, payload.id);
  if (rowIdx === -1) throw new Error('Data cicilan tidak ditemukan.');

  var existing = cicilanSheet.getRange(rowIdx, 1, 1, 12).getValues()[0];
  var statusNow = String(existing[COL_CICILAN.STATUS]);
  var totalHarga = toNum_(existing[COL_CICILAN.TOTAL_HARGA]);
  var tenor = Math.max(1, toNum_(existing[COL_CICILAN.TENOR]));
  var cicilanPerBulan = toNum_(existing[COL_CICILAN.CICILAN_PER_BULAN]);
  var sudahBayarBulan = toNum_(existing[COL_CICILAN.SUDAH_BAYAR_BULAN]);
  var totalTerbayar = toNum_(existing[COL_CICILAN.TOTAL_TERBAYAR]);

  if (statusNow === 'LUNAS' || sudahBayarBulan >= tenor || totalTerbayar >= totalHarga) {
    throw new Error('Cicilan ini sudah berstatus LUNAS.');
  }

  var dompetId = String(payload.dompetId || existing[COL_CICILAN.DOMPET_DEFAULT_ID] || '').trim();
  if (!dompetId) throw new Error('Dompet sumber pembayaran wajib dipilih.');

  var nextBulan = sudahBayarBulan + 1;
  var sisaSebelum = Math.max(0, totalHarga - totalTerbayar);
  var nominalBayar = (nextBulan >= tenor) ? sisaSebelum : Math.min(cicilanPerBulan, sisaSebelum);
  if (nominalBayar <= 0) throw new Error('Tidak ada sisa cicilan yang perlu dibayar.');

  var newTotalTerbayar = totalTerbayar + nominalBayar;
  var isLunas = nextBulan >= tenor || newTotalTerbayar >= totalHarga;
  var nextDueDate = isLunas
    ? formatDateYmd_(existing[COL_CICILAN.TANGGAL_JATUH_TEMPO])
    : addOneMonthYmd_(existing[COL_CICILAN.TANGGAL_JATUH_TEMPO]);

  existing[COL_CICILAN.SUDAH_BAYAR_BULAN] = nextBulan;
  existing[COL_CICILAN.TOTAL_TERBAYAR] = newTotalTerbayar;
  existing[COL_CICILAN.TANGGAL_JATUH_TEMPO] = nextDueDate;
  existing[COL_CICILAN.DOMPET_DEFAULT_ID] = dompetId;
  existing[COL_CICILAN.STATUS] = isLunas ? 'LUNAS' : 'Berjalan';

  cicilanSheet.getRange(rowIdx, 1, 1, 12).setValues([existing]);

  // Otomatis masuk ke Pengeluaran & memotong saldo dompet
  var namaCicilan = cleanDisplayText_(existing[COL_CICILAN.NAMA_CICILAN]);
  var trxId = generateNextId_(trxSheet, 'TRX');
  var trxRow = [
    trxId,
    formatDateYmd_(payload.tanggal),
    'Pengeluaran',
    'Cicilan',
    dompetId,
    '',
    nominalBayar,
    sanitizeText_('Bayar Cicilan ' + namaCicilan + ' (' + nextBulan + '/' + tenor + ')'),
    sanitizeText_(payload.profilNama || 'Keluarga'),
    String(existing[COL_CICILAN.ID]),
    new Date().toISOString()
  ];
  trxSheet.appendRow(trxRow);

  var dompet = recalculateAllWallets_(ss);
  return {
    cicilan: mapCicilanRow_(existing),
    transaksi: mapTransaksiRow_(trxRow),
    dompet: dompet
  };
}

function revertCicilanPayment_(ss, cicilanId, nominal, isDp) {
  var sheet = getSheetOrFail_(ss, SHEETS.CICILAN);
  var rowIdx = findRowIndexById_(sheet, cicilanId);
  if (rowIdx === -1) return;

  var existing = sheet.getRange(rowIdx, 1, 1, 12).getValues()[0];
  var totalHarga = toNum_(existing[COL_CICILAN.TOTAL_HARGA]);
  var tenor = Math.max(1, toNum_(existing[COL_CICILAN.TENOR]));
  var nextSudah = isDp ? toNum_(existing[COL_CICILAN.SUDAH_BAYAR_BULAN]) : Math.max(0, toNum_(existing[COL_CICILAN.SUDAH_BAYAR_BULAN]) - 1);
  var nextTotal = Math.max(0, toNum_(existing[COL_CICILAN.TOTAL_TERBAYAR]) - nominal);

  existing[COL_CICILAN.SUDAH_BAYAR_BULAN] = nextSudah;
  existing[COL_CICILAN.TOTAL_TERBAYAR] = nextTotal;
  existing[COL_CICILAN.STATUS] = (nextSudah >= tenor || nextTotal >= totalHarga) ? 'LUNAS' : 'Berjalan';
  sheet.getRange(rowIdx, 1, 1, 12).setValues([existing]);
}
