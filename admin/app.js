// Aplikasi admin PT Gantengnyajatim. Data dan tanda tangan ada di server (Apps Script), bukan di halaman ini.
const EXEC = 'https://script.google.com/macros/s/AKfycbztwE2Xf-h2NkceQTCaCrZe4ZeuaIE4TWUvSyYuDmroBKAAv5UQHJIWQ_Gn2oqcC_Hf/exec'; // link /exec dari Apps Script

const $ = s => document.querySelector(s), isi = $('#isi');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const angka = s => Number(String(s).replace(/\D/g, '')) || 0;
const acak = () => crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2);
const simpanan = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { } } };

let S = { token: simpanan.get('gj_token'), pengguna: null, ttd: {}, driver: [] };
const ttdGambar = {}; // disimpan selama halaman terbuka saja

function kabar(t) { const e = $('#info'); e.textContent = t; e.hidden = false; clearTimeout(kabar.t); kabar.t = setTimeout(() => { e.hidden = true; }, 3500); }

// ---------- Server ----------
async function kirim(d) {
  let r;
  try { r = await fetch(EXEC, { method: 'POST', body: JSON.stringify(d) }); }
  catch (e) { throw new Error('Tidak tersambung. Periksa internet, lalu coba lagi.'); }
  try { return await r.json(); } catch (e) { throw new Error('Server belum menjawab dengan benar. Coba lagi sebentar.'); }
}
async function minta(aksi, d = {}) {
  let r = await kirim({ ...d, aksi, token: S.token });
  if (r.masuk) { await masuk('Sesi sudah habis. Masuk lagi, isian tidak hilang.'); r = await kirim({ ...d, aksi, token: S.token }); }
  if (!r.ok) throw new Error(r.error || 'Gagal. Coba lagi.');
  return r;
}
function pasangAwal(r) {
  S.pengguna = r.pengguna; S.ttd = r.ttd; S.driver = r.driver;
  $('#ddriver').innerHTML = r.driver.map(x => `<option value="${esc(x.nama)}">`).join('');
}

// ---------- Masuk ----------
let namaMasuk = simpanan.get('gj_nama') || '', selesaiMasuk = null;
function tandaiNama() { document.querySelectorAll('#nama button').forEach(b => b.setAttribute('aria-pressed', b.textContent === namaMasuk)); }
$('#nama').onclick = e => { if (e.target.tagName === 'BUTTON') { namaMasuk = e.target.textContent; tandaiNama(); $('#pin').focus(); } };
function masuk(pesan) {
  $('#pesanMasuk').textContent = pesan || ''; $('#gmasuk').textContent = ''; $('#pin').value = ''; $('#tirai').hidden = false; tandaiNama();
  return new Promise(ok => { selesaiMasuk = ok; });
}
$('#fmasuk').onsubmit = async e => {
  e.preventDefault(); const b = e.submitter || $('#fmasuk .pri'), g = $('#gmasuk'); g.textContent = '';
  if (!namaMasuk) { g.textContent = 'Pilih nama dulu.'; return; }
  b.disabled = true; b.textContent = 'Memeriksa...';
  try {
    const r = await kirim({ aksi: 'masuk', nama: namaMasuk, pin: $('#pin').value });
    if (!r.ok) throw new Error(r.error);
    S.token = r.token; simpanan.set('gj_token', r.token); simpanan.set('gj_nama', namaMasuk); pasangAwal(r);
    $('#tirai').hidden = true; $('#keluar').hidden = !!layar.kembali; selesaiMasuk();
  } catch (x) { g.textContent = x.message; } finally { b.disabled = false; b.textContent = 'Masuk'; }
};
$('#keluar').onclick = () => { kirim({ aksi: 'keluar', token: S.token }).catch(() => { }); simpanan.set('gj_token', null); location.reload(); };

// ---------- Kerangka layar ----------
const layar = { kembali: null, no: 0 };
function buka(judul, html, kembali) {
  layar.kembali = kembali || null; layar.no++;
  $('#judul').textContent = judul; isi.innerHTML = html; $('#kembali').hidden = !kembali; $('#keluar').hidden = !!kembali || !S.pengguna; scrollTo(0, 0);
}
$('#kembali').onclick = () => layar.kembali && layar.kembali();
addEventListener('popstate', () => { if (layar.kembali) { history.pushState(1, ''); layar.kembali(); } });
history.pushState(1, '');

// Muat data lalu tampilkan, kecuali pengguna sudah pindah layar
async function muat(judul, kembali, ambil, tampil) {
  buka(judul, '<p class="ket">Memuat...</p>', kembali); const no = layar.no;
  try { const r = await ambil(); if (no === layar.no) tampil(r); }
  catch (e) { if (no !== layar.no) return; isi.innerHTML = `<p class="galat">${esc(e.message)}</p><button class="lebar">Coba lagi</button>`; isi.querySelector('button').onclick = () => muat(judul, kembali, ambil, tampil); }
}
// Tombol dengan status proses; pesan salah tampil di .galat
async function proses(b, kerja, teks = 'Menyimpan...') {
  const lama = b.textContent, g = isi.querySelector('.galat'); if (g) g.textContent = ''; b.disabled = true; b.textContent = teks;
  try { await kerja(); } catch (e) { if (g) { g.textContent = e.message; g.scrollIntoView({ block: 'center' }); } else kabar(e.message); }
  finally { b.disabled = false; b.textContent = lama; }
}
function formatUang(root) { root.querySelectorAll('.uang').forEach(i => { i.inputMode = 'numeric'; i.oninput = () => { const n = angka(i.value); i.value = n ? ribu(n) : ''; i.dispatchEvent(new CustomEvent('hitung', { bubbles: true })); }; }); }
const pilihTtd = v => `<label id="lttd">Tanda tangan dan rekening</label><div class="pilih" id="ttd" role="group" aria-labelledby="lttd">${[['PT', 'Amin (PT)'], ['Pras', 'Pras'], ['Erfiet', 'Erfiet']].map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${k === v}">${l}</button>`).join('')}</div><p class="ket" id="rek"></p>`;
function aturPilih(sel, fn) { const el = $(sel); el.onclick = e => { const b = e.target.closest('button'); if (!b) return; el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); fn && fn(b.dataset.v); }; }
const nilaiPilih = sel => { const b = $(sel + ' [aria-pressed=true]'); return b ? b.dataset.v : ''; };
function rekening() { const t = S.ttd[nilaiPilih('#ttd')]; $('#rek').textContent = t ? t.nama + ', ' + t.bankNo : 'Pilih dulu penanda tangannya.'; }
function cari(items, baris, klik, saring) {
  const box = $('#hasil'), inp = $('#cari'); let batas = 40;
  const gambar = () => {
    const q = inp ? inp.value.toLowerCase().trim() : '', d = items.filter(x => (!saring || saring(x)) && (!q || JSON.stringify(x).toLowerCase().includes(q)));
    box.innerHTML = d.length ? `<div class="daftar">${d.slice(0, batas).map((x, i) => `<button data-i="${i}">${baris(x)}</button>`).join('')}</div>${d.length > batas ? '<button class="lebar" id="lagi">Tampilkan lebih banyak</button>' : ''}` : '<p class="ket">Tidak ada data.</p>';
    box.querySelectorAll('.daftar button').forEach(b => { b.onclick = () => klik(d[+b.dataset.i]); });
    const l = $('#lagi'); if (l) l.onclick = () => { batas += 60; gambar(); };
  };
  if (inp) inp.oninput = gambar; gambar(); return gambar;
}
async function salin(t) {
  try { await navigator.clipboard.writeText(t); }
  catch (e) { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }
  kabar('Teks disalin.');
}

// ---------- PDF: unduh, bagikan, arsip ke Drive ----------
const tombolPdf = '<div class="aksi" id="pdf"><p class="ket">Menyiapkan PDF...</p></div>';
async function ambilTtd(kode) { return ttdGambar[kode] || (ttdGambar[kode] = (await minta('arsip', { ambilTtd: kode })).gambar); }
async function siapkanPdf(buat, nama, arsipkan) {
  const box = $('#pdf'), no = layar.no;
  try {
    const blob = await buat(); if (no !== layar.no) return;
    const file = new File([blob], nama, { type: 'application/pdf' }), url = URL.createObjectURL(blob);
    const bisa = navigator.canShare && navigator.canShare({ files: [file] });
    box.innerHTML = `${bisa ? '<button class="pri" id="bagi">Kirim PDF</button>' : ''}<button id="unduh" ${bisa ? '' : 'class="pri"'}>Unduh PDF</button><button id="lihat">Lihat PDF</button>`;
    if (bisa) $('#bagi').onclick = () => navigator.share({ files: [file], title: nama }).catch(() => { });
    $('#unduh').onclick = () => { const a = document.createElement('a'); a.href = url; a.download = nama; document.body.append(a); a.click(); a.remove(); };
    $('#lihat').onclick = () => open(url, '_blank');
    if (arsipkan) {
      const b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
      minta('arsip', { pdf: b64, nama }).catch(() => kabar('PDF jadi, tetapi salinan ke Drive gagal. Unduh PDF-nya untuk disimpan.'));
    }
  } catch (e) {
    if (no !== layar.no) return;
    box.innerHTML = `<p class="galat">PDF gagal dibuat: ${esc(e.message)}</p><button>Coba lagi</button>`; box.querySelector('button').onclick = () => siapkanPdf(buat, nama, arsipkan);
  }
}

// ---------- Menu ----------
const MENU = [['invoice', 'Invoice', 'Buat, ubah, atau cetak ulang', () => daftarInvoice()], ['kuitansi', 'Kuitansi', 'Dari invoice atau isi sendiri', () => daftarKuitansi()],
  ['spj', 'Surat Perintah Jalan', 'Dari jadwal driver, siap dikirim lewat WA', () => layarSpj(hariIni())], ['tagihan', 'Tagihan agen', 'Catat tagihan dan transfer, lihat sisa', () => layarTagihan()],
  ['rekap', 'Pengeluaran driver', 'Dari laporan aplikasi driver', () => layarRekap()]];
function menu() {
  const m = MENU.filter(x => S.pengguna.akses.includes(x[0]));
  buka('Admin Gantengnyajatim', `<h2>Halo, ${esc(S.pengguna.nama)}</h2><div class="daftar menu">${m.map((x, i) => `<button data-i="${i}"><span><b>${x[1]}</b><small>${x[2]}</small></span></button>`).join('')}</div>`);
  isi.querySelectorAll('.menu button').forEach(b => { b.onclick = m[+b.dataset.i][3]; });
}

// ---------- Invoice ----------
function isiCustomer(list) { $('#dcust').innerHTML = [...new Set(list.map(x => x.customer))].filter(Boolean).slice(0, 200).map(x => `<option value="${esc(x)}">`).join(''); }
const barisInvoice = x => `<span><b>${esc(x.customer)}</b><small>${esc(x.no)}, ${tglP(x.tanggal)}</small></span><em>${rp(x.total)}</em>`;
function daftarInvoice() {
  muat('Invoice', menu, () => minta('invoiceDaftar'), r => {
    isiCustomer(r.invoice);
    isi.innerHTML = `<button class="pri lebar" id="baru" style="margin-top:0">Buat invoice baru</button><h2>Invoice terakhir</h2><input id="cari" type="search" placeholder="Cari nama, nomor, atau rute" aria-label="Cari invoice"><div id="hasil" style="margin-top:12px"></div>`;
    $('#baru').onclick = () => formInvoice(); cari(r.invoice, barisInvoice, x => lihatInvoice(x));
  });
}
function formInvoice(v, salinan) {
  const ubah = v && !salinan; v = v || { tanggal: hariIni(), customer: '', cc: '', ttd: '', item: [{ uraian: '', tarif: 0, qty: 1 }] };
  const tanya = () => { if (!kotor || confirm('Isian belum disimpan. Tetap kembali?')) (ubah ? lihatInvoice(v) : daftarInvoice()); }; let kotor = false; const rid = acak();
  buka(ubah ? 'Ubah ' + v.no : 'Invoice baru', `<form>
    <label for="cust" style="margin-top:0">Customer (Bill To)</label><input id="cust" list="dcust" value="${esc(v.customer)}" placeholder="Nama orang atau perusahaan" autocomplete="off">
    <div class="dua"><div><label for="cc">CC atau alamat</label><input id="cc" value="${esc(v.cc)}" placeholder="Boleh kosong"></div><div><label for="tgl">Tanggal invoice</label><input id="tgl" type="date" value="${v.tanggal}"></div></div>
    <h2>Item</h2><div id="item"></div><button type="button" class="teks" id="tambah">Tambah item</button>
    <div class="jml"><span>Total</span><span id="total"></span></div><p class="ket" id="terb"></p>
    ${pilihTtd(v.ttd)}<p class="galat" role="alert"></p><button class="pri lebar">${ubah ? 'Simpan perubahan' : 'Simpan dan buat PDF'}</button></form>`, tanya);
  const box = $('#item');
  const tambah = x => {
    const e = document.createElement('div'); e.className = 'kartu it'; const id = acak();
    e.innerHTML = `<label for="u${id}">Uraian</label><textarea id="u${id}" class="u" placeholder="Sewa Innova Reborn Malang - Surabaya tanggal ...">${esc(x.uraian)}</textarea>
      <div class="dua"><div><label for="h${id}">Harga satuan (Rp)</label><input id="h${id}" class="h uang" value="${x.tarif ? ribu(x.tarif) : ''}"></div><div><label for="q${id}">Jumlah unit / hari</label><input id="q${id}" class="q" type="number" min="1" step="1" inputmode="numeric" value="${x.qty}"></div></div><button type="button" class="teks bad hapus">Hapus item</button>`;
    box.append(e); formatUang(e); e.querySelector('.hapus').onclick = () => { e.remove(); hitung(); }; hitung();
  };
  const ambil = () => [...box.querySelectorAll('.it')].map(e => ({ uraian: e.querySelector('.u').value.trim(), tarif: angka(e.querySelector('.h').value), qty: Number(e.querySelector('.q').value) || 0 }));
  const hitung = () => { const t = ambil().reduce((s, x) => s + x.tarif * x.qty, 0); $('#total').textContent = rp(t); $('#terb').textContent = terbilang(t); box.querySelectorAll('.hapus').forEach(b => { b.hidden = box.children.length < 2; }); };
  v.item.forEach(tambah); $('#tambah').onclick = () => tambah({ uraian: '', tarif: 0, qty: 1 });
  const f = isi.querySelector('form'); f.oninput = () => { kotor = true; hitung(); }; f.addEventListener('hitung', hitung); aturPilih('#ttd', () => { kotor = true; rekening(); }); rekening();
  f.onsubmit = e => { e.preventDefault(); proses(f.querySelector('.pri'), async () => {
    const d = { no: ubah ? v.no : '', customer: $('#cust').value.trim(), cc: $('#cc').value.trim(), tanggal: $('#tgl').value, ttd: nilaiPilih('#ttd'), item: ambil(), rid };
    if (!d.customer) throw new Error('Customer belum diisi.'); if (!d.tanggal) throw new Error('Tanggal belum diisi.');
    if (d.item.some(x => !x.uraian || !x.tarif || !(x.qty > 0))) throw new Error('Lengkapi uraian, harga, dan jumlah di setiap item.');
    if (!d.ttd) throw new Error('Pilih tanda tangan dan rekening.');
    // Isian yang diubah setelah gagal terkirim dianggap kiriman baru
    d.rid = rid + '_' + JSON.stringify(d).split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
    const r = await minta('invoiceSimpan', d); kabar(r.invoice.no + ' tersimpan.'); lihatInvoice(r.invoice, true);
  }); };
}
function lihatInvoice(v, baru) {
  buka(v.no, `<div class="kartu" style="margin-top:0"><dl><dt>Customer</dt><dd>${esc(v.customer)}${v.cc ? '<br>' + esc(v.cc) : ''}</dd><dt>Tanggal</dt><dd>${tglH(v.tanggal)}</dd></dl></div>
    <div class="kartu gulir"><table>${v.item.map(x => `<tr><td>${esc(x.uraian)}<br><small class="ket">${x.qty} x ${rp(x.tarif)}</small></td><td class="n">${rp(x.tarif * x.qty)}</td></tr>`).join('')}</table><div class="jml"><span>Total</span><span>${rp(v.total)}</span></div></div>
    <div id="bagianTtd">${v.ttd ? '' : pilihTtd('')}</div>${v.ttd ? tombolPdf : '<div id="pdf" class="aksi"></div>'}
    <div class="aksi">${S.pengguna.akses.includes('kuitansi') ? '<button id="kw">Buat kuitansi</button>' : ''}<button id="ubah">Ubah</button><button id="salin">Salin jadi invoice baru</button></div>`, daftarInvoice);
  const pdf = kode => { $('#pdf').innerHTML = '<p class="ket">Menyiapkan PDF...</p>'; const x = { ...v, ttd: kode }; siapkanPdf(async () => pdfInvoice(x, S.ttd[kode], await ambilTtd(kode)), 'Invoice-' + namaBerkas(v.customer).slice(0, 40) + '-' + namaBerkas(v.no) + '.pdf', baru); };
  if (v.ttd && S.ttd[v.ttd]) pdf(v.ttd); else { if (v.ttd) { $('#bagianTtd').innerHTML = pilihTtd(''); $('#pdf').innerHTML = ''; } aturPilih('#ttd', k => { rekening(); pdf(k); }); rekening(); }
  if ($('#kw')) $('#kw').onclick = () => formKuitansi({ tanggal: hariIni(), dari: v.customer, untuk: v.item.map(x => x.uraian).join('; ') + ' (Invoice ' + v.no + ')', jumlah: v.total, unit: '', driver: '', ket: '', ttd: v.ttd || nilaiPilih('#ttd') }, () => lihatInvoice(v));
  $('#ubah').onclick = () => formInvoice(v); $('#salin').onclick = () => formInvoice({ ...v, tanggal: hariIni() }, true);
}

// ---------- Kuitansi ----------
function daftarKuitansi() {
  muat('Kuitansi', menu, () => minta('kuitansiDaftar'), r => {
    isi.innerHTML = `<button class="pri lebar" id="dari" style="margin-top:0">Buat dari invoice</button><button class="lebar" id="kosong" style="margin-top:10px">Isi sendiri</button><h2>Kuitansi terakhir</h2><input id="cari" type="search" placeholder="Cari nama atau nomor" aria-label="Cari kuitansi"><div id="hasil" style="margin-top:12px"></div>`;
    $('#kosong').onclick = () => formKuitansi({ tanggal: hariIni(), dari: '', untuk: '', jumlah: 0, unit: '', driver: '', ket: '', ttd: '' }, daftarKuitansi);
    $('#dari').onclick = pilihInvoice;
    cari(r.kuitansi, x => `<span><b>${esc(x.dari)}</b><small>${esc(x.no)}, ${tglP(x.tanggal)}</small></span><em>${rp(x.jumlah)}</em>`, x => lihatKuitansi(x));
  });
}
function pilihInvoice() {
  muat('Pilih invoice', daftarKuitansi, () => minta('invoiceDaftar'), r => {
    isiCustomer(r.invoice); isi.innerHTML = '<input id="cari" type="search" placeholder="Cari nama, nomor, atau rute" aria-label="Cari invoice"><div id="hasil" style="margin-top:12px"></div>';
    cari(r.invoice, barisInvoice, v => formKuitansi({ tanggal: hariIni(), dari: v.customer, untuk: v.item.map(x => x.uraian).join('; ') + ' (Invoice ' + v.no + ')', jumlah: v.total, unit: '', driver: '', ket: '', ttd: v.ttd }, pilihInvoice));
  });
}
function formKuitansi(v, kembali) {
  const rid = acak();
  buka(v.no ? 'Ubah ' + v.no : 'Kuitansi baru', `<form>
    <label for="dr" style="margin-top:0">Sudah terima dari</label><input id="dr" list="dcust" value="${esc(v.dari)}" autocomplete="off">
    <div class="dua"><div><label for="jm">Jumlah (Rp)</label><input id="jm" class="uang" value="${v.jumlah ? ribu(v.jumlah) : ''}"></div><div><label for="tgl">Tanggal</label><input id="tgl" type="date" value="${v.tanggal}"></div></div><p class="ket" id="terb"></p>
    <label for="ut">Untuk pembayaran</label><textarea id="ut">${esc(v.untuk)}</textarea>
    <div class="dua"><div><label for="un">Unit</label><input id="un" value="${esc(v.unit)}" placeholder="Boleh kosong"></div><div><label for="dv">Driver</label><input id="dv" list="ddriver" value="${esc(v.driver)}" placeholder="Boleh kosong" autocomplete="off"></div></div>
    <label for="kt">Keterangan</label><input id="kt" value="${esc(v.ket)}" placeholder="Boleh kosong, misalnya DP atau pelunasan">
    ${pilihTtd(v.ttd)}<p class="galat" role="alert"></p><button class="pri lebar">${v.no ? 'Simpan perubahan' : 'Simpan dan buat PDF'}</button></form>`, kembali);
  const f = isi.querySelector('form'), h = () => { $('#terb').textContent = terbilang(angka($('#jm').value)); }; formatUang(f); f.addEventListener('hitung', h); h(); aturPilih('#ttd', rekening); rekening();
  f.onsubmit = e => { e.preventDefault(); proses(f.querySelector('.pri'), async () => {
    const d = { no: v.no || '', tanggal: $('#tgl').value, dari: $('#dr').value.trim(), untuk: $('#ut').value.trim(), jumlah: angka($('#jm').value), unit: $('#un').value, driver: $('#dv').value, ket: $('#kt').value, ttd: nilaiPilih('#ttd') };
    if (!d.dari || !d.untuk || !d.jumlah) throw new Error('Isi nama, jumlah, dan untuk pembayaran apa.'); if (!d.tanggal) throw new Error('Tanggal belum diisi.'); if (!d.ttd) throw new Error('Pilih tanda tangan.');
    d.rid = rid + '_' + JSON.stringify(d).split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
    const r = await minta('kuitansiSimpan', d); kabar(r.kuitansi.no + ' tersimpan.'); lihatKuitansi(r.kuitansi, true);
  }); };
}
function lihatKuitansi(v, baru) {
  const kode = S.ttd[v.ttd] ? v.ttd : '';
  buka(v.no, `<div class="kartu" style="margin-top:0"><dl><dt>Dari</dt><dd>${esc(v.dari)}</dd><dt>Tanggal</dt><dd>${tglH(v.tanggal)}</dd><dt>Untuk</dt><dd>${esc(v.untuk)}</dd>${v.unit ? `<dt>Unit</dt><dd>${esc(v.unit)}</dd>` : ''}${v.driver ? `<dt>Driver</dt><dd>${esc(v.driver)}</dd>` : ''}${v.ket ? `<dt>Keterangan</dt><dd>${esc(v.ket)}</dd>` : ''}</dl><div class="jml"><span>Jumlah</span><span>${rp(v.jumlah)}</span></div></div>
    ${v.jumlah > 5e6 ? '<p class="ket">Jumlahnya di atas Rp5.000.000, jadi kuitansi ini perlu meterai Rp10.000.</p>' : ''}${kode ? tombolPdf : pilihTtd('') + '<div id="pdf" class="aksi"></div>'}<div class="aksi"><button id="ubah">Ubah</button></div>`, daftarKuitansi);
  const pdf = k => { $('#pdf').innerHTML = '<p class="ket">Menyiapkan PDF...</p>'; siapkanPdf(async () => pdfKuitansi(v, S.ttd[k], await ambilTtd(k)), 'Kuitansi-' + namaBerkas(v.dari).slice(0, 40) + '-' + namaBerkas(v.no) + '.pdf', baru); };
  if (kode) pdf(kode); else { aturPilih('#ttd', k => { rekening(); pdf(k); }); rekening(); }
  $('#ubah').onclick = () => formKuitansi(v, () => lihatKuitansi(v));
}

// ---------- SPJ ----------
function layarSpj(tgl) {
  muat('Surat Perintah Jalan', menu, () => minta('jadwal', { tanggal: tgl }), r => {
    isi.innerHTML = `<label for="tgl" style="margin-top:0">Tanggal jalan</label><input id="tgl" type="date" value="${tgl}">
      ${r.spj.length ? `<h2>SPJ yang sudah dibuat</h2><div class="daftar" id="ada">${r.spj.map((x, i) => `<button data-i="${i}"><span><b>${esc(x.nama)}</b><small>${esc([x.unit, x.agen].filter(Boolean).join(', '))}</small></span></button>`).join('')}</div>` : ''}
      <h2>Jadwal ${tglH(tgl)}</h2>${r.catatan.map(x => `<p class="ket">${esc(x)}</p>`).join('')}<div id="hasil"></div><button class="lebar" id="kosong">Isi sendiri tanpa jadwal</button>`;
    $('#tgl').onchange = e => { if (e.target.value) layarSpj(e.target.value); };
    const awal = x => { const d = S.driver.find(y => y.nama.toLowerCase() === x.driver.toLowerCase()); return { tanggal: tgl, nama: x.driver, hp: d ? d.hp : '', unit: x.unit, agen: x.order, exclude: '-' }; };
    cari(r.jadwal, x => `<span><b>${esc(x.driver)}</b><small>${esc([x.unit, x.order].filter(Boolean).join(', '))}</small></span>${r.spj.some(y => y.nama.toLowerCase() === x.driver.toLowerCase()) ? '<small>Sudah ada SPJ</small>' : ''}`, x => formSpj(awal(x)));
    isi.querySelectorAll('#ada button').forEach(b => { b.onclick = () => lihatSpj(r.spj[+b.dataset.i]); });
    $('#kosong').onclick = () => formSpj({ tanggal: tgl, exclude: '-' });
  });
}
function formSpj(v) {
  const rid = acak(), i = (k, l, p = '', x = '') => `<div><label for="s_${k}">${l}</label><input id="s_${k}" value="${esc(v[k])}" placeholder="${p}" ${x}></div>`, t = (k, l, p = '') => `<label for="s_${k}">${l}</label><textarea id="s_${k}" placeholder="${p}">${esc(v[k])}</textarea>`;
  buka(v.id ? 'Ubah SPJ' : 'SPJ ' + tglP(v.tanggal), `<form><div class="dua">${i('nama', 'Nama driver', '', 'list="ddriver" autocomplete="off"')}${i('hp', 'No driver', '+62', 'inputmode="tel"')}${i('unit', 'Unit')}${i('agen', 'Agen')}${i('tamu', 'Tamu')}${i('wa', 'No WA tamu', '+62')}${i('jam', 'Jam jemput', '06.00 WIB')}${i('durasi', 'Durasi', '1 hari')}</div>
    ${t('lokasi', 'Lokasi penjemputan', 'Nama tempat, lalu link Maps di baris bawahnya')}${t('rute', 'Rute', 'Baris pertama rute utama, baris berikutnya jadi poin')}
    <div class="dua">${i('include', 'Include', 'BBM, driver')}${i('exclude', 'Exclude')}</div><p class="galat" role="alert"></p><button class="pri lebar">Simpan dan buat SPJ</button></form>`, () => v.id ? lihatSpj(v) : layarSpj(v.tanggal));
  $('#s_nama').onchange = e => { const d = S.driver.find(y => y.nama.toLowerCase() === e.target.value.trim().toLowerCase()); if (d) $('#s_hp').value = d.hp; };
  const f = isi.querySelector('form');
  f.onsubmit = e => { e.preventDefault(); proses(f.querySelector('.pri'), async () => {
    const x = {}; SPJ.forEach(([k]) => { x[k] = $('#s_' + k).value.trim(); });
    if (!x.nama || !x.unit) throw new Error('Isi nama driver dan unit.');
    const d = { tanggal: v.tanggal, id: v.id || '', isi: x }; d.rid = rid + '_' + JSON.stringify(d).split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
    lihatSpj((await minta('spjSimpan', d)).spj, true);
  }); };
}
function lihatSpj(v, baru) {
  const teks = teksSpj(v), hp = String(v.hp || '').replace(/\D/g, '').replace(/^0/, '62');
  buka('SPJ ' + v.nama, `<div class="aksi" style="margin-top:0">${hp ? '<button class="pri" id="wa">Kirim WA ke driver</button>' : ''}<button id="salin">Salin teks</button></div>${tombolPdf}<pre>${esc(teks)}</pre><div class="aksi"><button id="ubah">Ubah</button></div>`, () => layarSpj(v.tanggal));
  if (hp) $('#wa').onclick = () => open('https://wa.me/' + hp + '?text=' + encodeURIComponent(teks), '_blank');
  $('#salin').onclick = () => salin(teks); $('#ubah').onclick = () => formSpj(v);
  siapkanPdf(() => pdfSpj(v), 'SPJ-' + v.tanggal + '-' + namaBerkas(v.nama) + '.pdf', baru);
}

// ---------- Tagihan agen ----------
function layarTagihan() {
  muat('Tagihan agen', menu, () => minta('tagihan'), r => {
    isi.innerHTML = `<div id="hasil"></div><h2>Tambah agen</h2><form><label for="ag" style="margin-top:0">Nama agen</label><input id="ag" autocomplete="off"><p class="galat" role="alert"></p><button class="lebar">Tambah agen</button></form>`;
    cari(r.agen, x => `<span><b>${esc(x.agen)}</b><small>Tagihan ${rp(x.tagihan)}, dibayar ${rp(x.bayar)}</small></span><em>${rp(x.sisa)}</em>`, lihatAgen);
    const f = isi.querySelector('form'), rid = acak(); f.onsubmit = e => { e.preventDefault(); proses(f.querySelector('button'), async () => { const n = $('#ag').value.trim(); if (!n) throw new Error('Nama agen belum diisi.'); lihatAgen((await minta('tagihanBaru', { agen: n, rid: rid + n })).agen); }); };
  });
}
function lihatAgen(v) {
  const b = urutTagihan(v.baris), rid = acak(); let sisa = 0;
  buka(v.agen, `<div class="kartu" style="margin-top:0"><dl><dt>Total tagihan</dt><dd class="r">${rp(v.tagihan)}</dd><dt>Sudah dibayar</dt><dd class="r">${rp(v.bayar)}</dd></dl><div class="jml"><span>Sisa tagihan</span><span>${rp(v.sisa)}</span></div></div>
    <h2>Catat baru</h2><form><div class="pilih d2" id="jenis" role="group" aria-label="Jenis catatan"><button type="button" data-v="tagihan" aria-pressed="true">Tagihan</button><button type="button" data-v="bayar" aria-pressed="false">Transfer masuk</button></div>
    <div class="dua"><div><label for="tgl">Tanggal</label><input id="tgl" type="date" value="${hariIni()}"></div><div><label for="jm">Jumlah (Rp)</label><input id="jm" class="uang"></div></div><label for="kt">Keterangan</label><input id="kt" placeholder="Driver, rute, atau unit"><p class="galat" role="alert"></p><button class="pri lebar">Simpan</button></form>
    <h2>Kirim rekap</h2>${b.length ? tombolPdf + '<div class="aksi"><button id="salin">Salin teks WA</button></div>' : '<p class="ket">Belum ada catatan.</p>'}
    ${b.length ? `<h2>Rincian</h2><div class="kartu gulir"><table><tr><th>Tanggal</th><th>Keterangan</th><th class="n">Jumlah</th><th class="n lebarsaja">Sisa</th><th></th></tr>${b.map((x, i) => { sisa += x.tagihan - x.bayar; return `<tr><td style="white-space:nowrap">${tglS(x.tanggal)}</td><td>${esc(x.ket)}</td><td class="n">${x.bayar ? '-' + rp(x.bayar) : rp(x.tagihan)}</td><td class="n lebarsaja">${rp(sisa)}</td><td><button class="teks bad hapus" data-i="${i}" style="min-height:32px;padding:0">Hapus</button></td></tr>`; }).join('')}</table></div>` : ''}`, layarTagihan);
  const f = isi.querySelector('form'); formatUang(f);
  aturPilih('#jenis', j => { const k = $('#kt'); if (j === 'bayar' && !k.value) k.value = 'Transfer ' + v.agen; else if (j !== 'bayar' && k.value === 'Transfer ' + v.agen) k.value = ''; });
  f.onsubmit = e => { e.preventDefault(); proses(f.querySelector('.pri'), async () => {
    const d = { agen: v.agen, jenis: nilaiPilih('#jenis'), tanggal: $('#tgl').value, jumlah: angka($('#jm').value), ket: $('#kt').value.trim() };
    if (!d.tanggal || !d.jumlah || !d.ket) throw new Error('Isi tanggal, jumlah, dan keterangan.');
    d.rid = rid + '_' + JSON.stringify(d).split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
    const r = await minta('tagihanTambah', d); kabar('Tersimpan.'); lihatAgen(r.agen);
  }); };
  isi.querySelectorAll('.hapus').forEach(t => { t.onclick = () => { const x = b[+t.dataset.i]; if (confirm('Hapus "' + x.ket + '" ' + rp(x.tagihan || x.bayar) + ' dari tagihan ' + v.agen + '?')) proses(t, async () => { const r = await minta('tagihanHapus', { agen: v.agen, baris: x, rid: acak() }); kabar('Baris dihapus.'); lihatAgen(r.agen); }, 'Menghapus...'); }; });
  if (b.length) { $('#salin').onclick = () => salin(teksTagihan(v)); siapkanPdf(() => pdfTagihan(v), 'Rekap-Tagihan-' + namaBerkas(v.agen) + '-' + hariIni() + '.pdf'); }
}

// ---------- Pengeluaran driver ----------
function layarRekap(simpan) {
  muat('Pengeluaran driver', menu, () => minta('rekap'), r => {
    const bln = [...new Set(r.trip.map(x => x.tanggal.slice(0, 7)))], dr = [...new Set(r.trip.map(x => x.driver))].sort(), s = simpan || { b: bln[0] || '', d: '' };
    isi.innerHTML = `<div class="dua"><div><label for="fb" style="margin-top:0">Bulan</label><select id="fb">${bln.map(b => `<option value="${b}">${BLN[+b.slice(5) - 1]} ${b.slice(0, 4)}</option>`).join('')}</select></div><div><label for="fd" style="margin-top:0">Driver</label><select id="fd"><option value="">Semua driver</option>${dr.map(d => `<option>${esc(d)}</option>`).join('')}</select></div></div>
      <div class="jml" style="padding-bottom:12px"><span id="nt"></span><span id="tt"></span></div><div id="hasil"></div>`;
    $('#fb').value = s.b; $('#fd').value = s.d;
    const cocok = x => x.tanggal.startsWith($('#fb').value) && (!$('#fd').value || x.driver === $('#fd').value);
    const g = cari(r.trip, x => `<span><b>${esc(x.driver)}</b><small>${tglP(x.tanggal)}${x.unit ? ', ' + esc(x.unit) : ''}${x.order ? ', ' + esc(x.order) : ''}${x.pulang ? '' : ', belum pulang'}</small></span><em>${rp(x.total)}</em>`, x => lihatTrip(x, { b: $('#fb').value, d: $('#fd').value }), cocok);
    const hit = () => { const t = r.trip.filter(cocok); $('#nt').textContent = t.length + ' trip'; $('#tt').textContent = rp(t.reduce((a, x) => a + x.total, 0)); }; hit();
    $('#fb').onchange = $('#fd').onchange = () => { g(); hit(); };
  });
}
function lihatTrip(v, saring) {
  const b = biayaTrip(v), nota = v.nota.filter(u => /^https:\/\//.test(u));
  buka(v.driver + ', ' + tglS(v.tanggal), `<div class="kartu" style="margin-top:0"><dl>${[['Unit', v.unit], ['Order', v.order], ['Rute', v.rute], ['Kegiatan', v.kegiatan], ['Berangkat', v.berangkat], ['Pulang', v.pulang || 'Belum absen pulang'], ['Kondisi', [v.kondisi, v.kendala].filter(Boolean).join(', ')]].filter(x => x[1]).map(x => `<dt>${x[0]}</dt><dd>${esc(x[1])}</dd>`).join('')}</dl></div>
    <div class="kartu gulir"><table>${b.map(x => `<tr><td>${x.pos}${x.ket ? '<br><small class="ket">' + esc(x.ket) + '</small>' : ''}</td><td class="n">${rp(x.jumlah)}</td></tr>`).join('')}</table><div class="jml"><span>Total</span><span>${rp(v.total)}</span></div>${v.saku != null ? `<p class="ket">Saku ${rp(v.saku)}, ${v.saku >= v.total ? 'sisa' : 'kurang'} ${rp(Math.abs(v.saku - v.total))}</p>` : ''}</div>
    ${tombolPdf}${nota.length ? `<div class="aksi">${nota.map((u, i) => `<button class="nota" data-i="${i}">Nota ${i + 1}</button>`).join('')}</div>` : ''}`, () => layarRekap(saring));
  isi.querySelectorAll('.nota').forEach(t => { t.onclick = () => open(nota[+t.dataset.i], '_blank', 'noopener'); });
  siapkanPdf(() => pdfRekap(v), 'Rekap-Pengeluaran-' + namaBerkas(v.driver) + '-' + v.tanggal + '.pdf');
}

// ---------- Mulai ----------
(async () => {
  if (!EXEC) { buka('Admin Gantengnyajatim', '<p>Aplikasi ini belum tersambung ke server.</p>'); return; }
  buka('Admin Gantengnyajatim', '<p class="ket">Memuat...</p>');
  try {
    if (!S.token) await masuk(); else if (!S.pengguna) { const r = await minta('awal'); if (!S.pengguna) pasangAwal(r); }
    menu();
  } catch (e) { isi.innerHTML = `<p class="galat">${esc(e.message)}</p><button class="lebar" onclick="location.reload()">Coba lagi</button>`; }
})();
