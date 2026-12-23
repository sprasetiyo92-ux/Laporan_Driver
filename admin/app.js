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
  S.pengguna = r.pengguna; S.ttd = r.ttd; pasangDriver(r.driver);
}
function pasangDriver(d) { S.driver = d; $('#ddriver').innerHTML = d.map(x => `<option value="${esc(x.nama)}">`).join(''); }

// ---------- Masuk ----------
let namaMasuk = simpanan.get('gj_nama') || '', selesaiMasuk = null;
function tandaiNama() { document.querySelectorAll('#nama button').forEach(b => b.setAttribute('aria-pressed', b.textContent === namaMasuk)); }
$('#nama').onclick = e => { if (e.target.tagName === 'BUTTON') { namaMasuk = e.target.textContent; tandaiNama(); $('#pin').focus(); } };
function masuk(pesan) {
  $('#pesanMasuk').textContent = pesan || ''; $('#pesanMasuk').hidden = !pesan; $('#gmasuk').textContent = ''; $('#pin').value = ''; $('#tirai').hidden = false; tandaiNama();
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
    $('#tirai').hidden = true; selesaiMasuk();
  } catch (x) { g.textContent = x.message; } finally { b.disabled = false; b.textContent = 'Masuk'; }
};
const keluar = () => { kirim({ aksi: 'keluar', token: S.token }).catch(() => { }); simpanan.set('gj_token', null); location.reload(); };
$('#keluar').onclick = keluar;

// ---------- Kerangka layar ----------
const layar = { kembali: null, no: 0, aktif: '', kotor: false };
const IKON = {
  beranda: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>',
  invoice: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h7"/>',
  kuitansi: '<path d="M5 3v18l2.3-1.6L9.700 21l2.300-1.600L14.300 21l2.400-1.600L19 21V3z"/><path d="M9 8h6M9 12h6"/>',
  spj: '<path d="M4 16V7a1 1 0 0 1 1-1h9v10M14 10h3.500L20 13v3h-2M4 16h2M10 16h4"/><circle cx="8" cy="17" r="2"/><circle cx="16" cy="17" r="2"/>',
  tagihan: '<path d="M4 7h15a1 1 0 0 1 1 1v11H5a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2h11v3"/><circle cx="16" cy="13.500" r="1"/>',
  rekap: '<path d="M5 20V10M12 20V4M19 20v-7"/>'
};
const ikon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${IKON[k]}</svg>`;
// Layar utama (dari menu) tidak memakai tombol kembali di halaman, karena menunya selalu terlihat
function buka(judul, html, kembali) {
  layar.kembali = kembali || null; layar.no++; layar.kotor = false;
  $('#judul').textContent = judul; $('#atasAksi').innerHTML = ''; isi.innerHTML = html; $('#kembali').hidden = !kembali || kembali === menu;
  $('#sisi').hidden = !S.pengguna;
  document.querySelectorAll('#nav button').forEach(b => { b.dataset.k === layar.aktif ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  scrollTo(0, 0);
}
function atasAksi(teks, fn) { $('#atasAksi').innerHTML = '<button class="pri"></button>'; const b = $('#atasAksi button'); b.textContent = teks; b.onclick = fn; }
const bolehPindah = () => !layar.kotor || confirm('Isian belum disimpan. Tetap pindah?');
isi.addEventListener('input', e => { if (e.target.closest('form')) layar.kotor = true; });
addEventListener('beforeunload', e => { if (layar.kotor) e.preventDefault(); });
$('#kembali').onclick = () => { if (layar.kembali && bolehPindah()) layar.kembali(); };
addEventListener('popstate', () => { if (layar.kembali) { history.pushState(1, ''); if (bolehPindah()) layar.kembali(); } });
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
    const kertas = $('.kartas'); if (kertas) kertas.innerHTML = `<iframe class="kertas" title="Pratinjau PDF" src="${matchMedia('(min-width:900px)').matches ? url + '#toolbar=0&navpanes=0&view=FitH' : 'about:blank'}"></iframe>`;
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
const MENU = [['invoice', 'Invoice', () => daftarInvoice()], ['kuitansi', 'Kuitansi', () => daftarKuitansi()], ['spj', 'SPJ', () => layarSpj(hariIni())],
  ['tagihan', 'Tagihan', () => layarTagihan()], ['rekap', 'Driver', () => boleh('rekap') ? layarRekap() : layarDriver()]];
const boleh = k => S.pengguna.akses.includes(k);
function gambarNav() {
  const m = [['beranda', 'Beranda', menu]].concat(MENU.filter(x => boleh(x[0]) || x[0] === 'rekap' && boleh('spj')));
  $('#siapa').textContent = S.pengguna.nama;
  $('#nav').innerHTML = m.map(x => `<button data-k="${x[0]}">${ikon(x[0])}<span>${x[1]}</span></button>`).join('');
  document.querySelectorAll('#nav button').forEach((b, i) => { b.onclick = () => { if (bolehPindah()) m[i][2](); }; });
}
function menu() {
  layar.aktif = 'beranda'; if (!$('#nav').children.length || $('#siapa').textContent !== S.pengguna.nama) gambarNav();
  const jam = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', hourCycle: 'h23' }).format(new Date());
  const salam = jam < 4 || jam >= 18 ? 'malam' : jam < 11 ? 'pagi' : jam < 15 ? 'siang' : 'sore';
  // Mulai sore, jadwal yang perlu disiapkan adalah jadwal besok
  const besok = jam >= 15, tgl = besok ? new Date(Date.parse(hariIni() + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10) : hariIni();
  const blok = (k, judul, tombol) => boleh(k) ? `<section class="kartu" id="b_${k}"><div class="kepalaKartu"><h2>${judul}</h2><button class="teks">${tombol}</button></div><div class="isiBlok"><p class="ket" style="margin:0">Memuat...</p></div></section>` : '';
  const kiri = blok('invoice', 'Invoice terakhir', 'Lihat semua'), kanan = blok('spj', 'Jadwal ' + (besok ? 'besok' : 'hari ini') + ', ' + tglS(tgl), 'Buka jadwal') + blok('tagihan', 'Sisa tagihan agen', 'Buka tagihan');
  buka('Selamat ' + salam + ', ' + S.pengguna.nama, `<div class="cepat">${[['invoice', 'Buat invoice', formInvoice], ['kuitansi', 'Buat kuitansi', pilihInvoice], ['spj', 'Buat SPJ', () => layarSpj(tgl)]].filter(x => boleh(x[0])).map((x, i) => `<button ${i ? '' : 'class="pri"'} data-k="${x[0]}">${ikon(x[0])}${x[1]}</button>`).join('')}</div>
    <div class="${kiri && kanan ? 'belah awal' : ''}">${kiri ? `<div>${kiri}</div>` : ''}<div>${kanan}</div></div><button class="lebar" id="keluarHp">Keluar</button>`);
  const klik = { invoice: () => formInvoice(), kuitansi: pilihInvoice, spj: () => layarSpj(tgl) };
  isi.querySelectorAll('.cepat button').forEach(b => { b.onclick = klik[b.dataset.k]; }); $('#keluarHp').onclick = keluar;
  const no = layar.no, isiBlok = async (k, ambil, daftar, baris, buka1, lanjut, kosong) => {
    if (!boleh(k)) return; $('#b_' + k + ' .kepalaKartu button').onclick = lanjut; const el = $('#b_' + k + ' .isiBlok');
    try {
      const d = daftar(await ambil()); if (no !== layar.no) return;
      el.innerHTML = d.length ? `<div class="daftar">${d.map((x, i) => `<button data-i="${i}">${baris(x)}</button>`).join('')}</div>` : `<p class="ket" style="margin:0">${kosong}</p>`;
      el.querySelectorAll('button').forEach(b => { b.onclick = () => buka1(d[+b.dataset.i]); });
    } catch (e) { if (no === layar.no) el.innerHTML = `<p class="ket" style="margin:0">${esc(e.message)}</p>`; }
  };
  isiBlok('invoice', () => minta('invoiceDaftar'), r => { isiCustomer(r.invoice); return r.invoice.slice(0, 7); }, barisInvoice, x => lihatInvoice(x), daftarInvoice, 'Belum ada invoice.');
  isiBlok('spj', () => minta('jadwal', { tanggal: tgl }), r => r.jadwal.map(x => ({ ...x, spj: r.spj.find(y => y.nama.toLowerCase() === x.driver.toLowerCase()) })), barisJadwal, x => x.spj ? lihatSpj(x.spj) : formSpj(dariJadwal(x, tgl)), () => layarSpj(tgl), 'Belum ada jadwal di sheet.');
  isiBlok('tagihan', () => minta('tagihan'), r => r.agen, x => `<span><b>${esc(x.agen)}</b></span><em>${rp(x.sisa)}</em>`, lihatAgen, layarTagihan, 'Belum ada agen.');
}
const barisJadwal = x => `<span><b>${esc(x.driver)}</b><small>${esc([x.unit, x.order].filter(Boolean).join(', '))}</small></span>${x.spj ? '<span class="ada">SPJ sudah ada</span>' : ''}`;
function dariJadwal(x, tgl) { const d = S.driver.find(y => y.nama.toLowerCase() === x.driver.toLowerCase()); return { tanggal: tgl, nama: x.driver, hp: d ? d.hp : '', unit: x.unit, agen: x.order, exclude: '-' }; }

// ---------- Invoice ----------
function isiCustomer(list) { $('#dcust').innerHTML = [...new Set(list.map(x => x.customer))].filter(Boolean).slice(0, 200).map(x => `<option value="${esc(x)}">`).join(''); }
const barisInvoice = x => `<span><b>${esc(x.customer)}</b><small>${esc(x.no)}, ${tglP(x.tanggal)}</small></span><em>${rp(x.total)}</em>`;
function daftarInvoice() {
  layar.aktif = 'invoice';
  muat('Invoice', menu, () => minta('invoiceDaftar'), r => {
    isiCustomer(r.invoice);
    isi.innerHTML = '<input class="cari" id="cari" type="search" placeholder="Cari nama, nomor, atau rute" aria-label="Cari invoice"><div id="hasil"></div>';
    atasAksi('Buat invoice', () => formInvoice()); cari(r.invoice, barisInvoice, x => lihatInvoice(x));
  });
}
function formInvoice(v, salinan) {
  layar.aktif = 'invoice';
  const ubah = v && !salinan; v = v || { tanggal: hariIni(), customer: '', cc: '', ttd: '', item: [{ uraian: '', tarif: 0, qty: 1 }] };
  const tanya = () => ubah ? lihatInvoice(v) : daftarInvoice(); const rid = acak();
  buka(ubah ? 'Ubah ' + v.no : 'Invoice baru', `<form class="belah"><div>
    <div class="kartu"><label for="cust">Customer (Bill To)</label><input id="cust" list="dcust" value="${esc(v.customer)}" placeholder="Nama orang atau perusahaan" autocomplete="off">
    <div class="dua"><div><label for="cc">CC atau alamat</label><input id="cc" value="${esc(v.cc)}" placeholder="Boleh kosong"></div><div><label for="tgl">Tanggal invoice</label><input id="tgl" type="date" value="${v.tanggal}"></div></div></div>
    <div class="kartu"><h2>Item</h2><div id="item"></div><button type="button" class="teks" id="tambah">Tambah item</button></div></div>
    <div class="kartu tetap"><div class="jml"><span>Total</span><span id="total"></span></div><p class="ket" id="terb"></p>
    ${pilihTtd(v.ttd)}<p class="galat" role="alert"></p><button class="pri lebar">${ubah ? 'Simpan perubahan' : 'Simpan dan buat PDF'}</button></div></form>`, tanya);
  const box = $('#item');
  const tambah = x => {
    const e = document.createElement('div'); e.className = 'it'; const id = acak();
    e.innerHTML = `<label for="u${id}">Uraian</label><textarea id="u${id}" class="u" placeholder="Sewa Innova Reborn Malang - Surabaya tanggal ...">${esc(x.uraian)}</textarea>
      <div class="dua"><div><label for="h${id}">Harga satuan (Rp)</label><input id="h${id}" class="h uang" value="${x.tarif ? ribu(x.tarif) : ''}"></div><div><label for="q${id}">Jumlah unit / hari</label><input id="q${id}" class="q" type="number" min="1" step="1" inputmode="numeric" value="${x.qty}"></div></div><button type="button" class="teks bad hapus">Hapus item</button>`;
    box.append(e); formatUang(e); e.querySelector('.hapus').onclick = () => { e.remove(); hitung(); }; hitung();
  };
  const ambil = () => [...box.querySelectorAll('.it')].map(e => ({ uraian: e.querySelector('.u').value.trim(), tarif: angka(e.querySelector('.h').value), qty: Number(e.querySelector('.q').value) || 0 }));
  const hitung = () => { const t = ambil().reduce((s, x) => s + x.tarif * x.qty, 0); $('#total').textContent = rp(t); $('#terb').textContent = terbilang(t); box.querySelectorAll('.hapus').forEach(b => { b.hidden = box.children.length < 2; }); };
  v.item.forEach(tambah); $('#tambah').onclick = () => tambah({ uraian: '', tarif: 0, qty: 1 });
  const f = isi.querySelector('form'); f.oninput = hitung; f.addEventListener('hitung', hitung); aturPilih('#ttd', rekening); rekening();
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
  layar.aktif = 'invoice';
  buka(v.no, `<div class="belah"><div class="kartas"></div><div><div class="kartu"><dl><dt>Customer</dt><dd>${esc(v.customer)}${v.cc ? '<br>' + esc(v.cc) : ''}</dd><dt>Tanggal</dt><dd>${tglH(v.tanggal)}</dd></dl>
    <table style="margin-top:12px">${v.item.map(x => `<tr><td>${esc(x.uraian)}<div class="ket" style="margin:0">${x.qty} x ${rp(x.tarif)}</div></td><td class="n">${rp(x.tarif * x.qty)}</td></tr>`).join('')}</table><div class="jml"><span>Total</span><span>${rp(v.total)}</span></div></div>
    <div id="bagianTtd">${v.ttd ? '' : pilihTtd('')}</div>${v.ttd ? tombolPdf : '<div id="pdf" class="aksi"></div>'}
    <div class="aksi">${boleh('kuitansi') ? '<button id="kw">Buat kuitansi</button>' : ''}<button id="ubah">Ubah</button><button id="salin">Salin jadi invoice baru</button></div></div></div>`, daftarInvoice);
  const pdf = kode => { $('#pdf').innerHTML = '<p class="ket">Menyiapkan PDF...</p>'; const x = { ...v, ttd: kode }; siapkanPdf(async () => pdfInvoice(x, S.ttd[kode], await ambilTtd(kode)), 'Invoice-' + namaBerkas(v.customer).slice(0, 40) + '-' + namaBerkas(v.no) + '.pdf', baru); };
  if (v.ttd && S.ttd[v.ttd]) pdf(v.ttd); else { if (v.ttd) { $('#bagianTtd').innerHTML = pilihTtd(''); $('#pdf').innerHTML = ''; } aturPilih('#ttd', k => { rekening(); pdf(k); }); rekening(); }
  if ($('#kw')) $('#kw').onclick = () => formKuitansi({ tanggal: hariIni(), dari: v.customer, untuk: v.item.map(x => x.uraian).join('; ') + ' (Invoice ' + v.no + ')', jumlah: v.total, unit: '', driver: '', ket: '', ttd: v.ttd || nilaiPilih('#ttd') }, () => lihatInvoice(v));
  $('#ubah').onclick = () => formInvoice(v); $('#salin').onclick = () => formInvoice({ ...v, tanggal: hariIni() }, true);
}

// ---------- Kuitansi ----------
function daftarKuitansi() {
  layar.aktif = 'kuitansi';
  muat('Kuitansi', menu, () => minta('kuitansiDaftar'), r => {
    isi.innerHTML = '<input class="cari" id="cari" type="search" placeholder="Cari nama atau nomor" aria-label="Cari kuitansi"><div id="hasil"></div>';
    atasAksi('Buat kuitansi', pilihInvoice);
    cari(r.kuitansi, x => `<span><b>${esc(x.dari)}</b><small>${esc(x.no)}, ${tglP(x.tanggal)}</small></span><em>${rp(x.jumlah)}</em>`, x => lihatKuitansi(x));
  });
}
function pilihInvoice() {
  layar.aktif = 'kuitansi';
  muat('Pilih invoice', daftarKuitansi, () => minta('invoiceDaftar'), r => {
    isiCustomer(r.invoice); isi.innerHTML = '<p class="ket" style="margin:0 0 14px">Pilih invoice yang dibayar. Kalau tidak ada invoicenya, <button class="teks" id="kosong" style="min-height:32px;padding:0">isi sendiri</button></p><input class="cari" id="cari" type="search" placeholder="Cari nama, nomor, atau rute" aria-label="Cari invoice"><div id="hasil"></div>';
    $('#kosong').onclick = () => formKuitansi({ tanggal: hariIni(), dari: '', untuk: '', jumlah: 0, unit: '', driver: '', ket: '', ttd: '' }, pilihInvoice);
    cari(r.invoice, barisInvoice, v => formKuitansi({ tanggal: hariIni(), dari: v.customer, untuk: v.item.map(x => x.uraian).join('; ') + ' (Invoice ' + v.no + ')', jumlah: v.total, unit: '', driver: '', ket: '', ttd: v.ttd }, pilihInvoice));
  });
}
function formKuitansi(v, kembali) {
  layar.aktif = 'kuitansi';
  const rid = acak();
  buka(v.no ? 'Ubah ' + v.no : 'Kuitansi baru', `<form class="belah"><div class="kartu">
    <label for="dr">Sudah terima dari</label><input id="dr" list="dcust" value="${esc(v.dari)}" autocomplete="off">
    <div class="dua"><div><label for="jm">Jumlah (Rp)</label><input id="jm" class="uang" value="${v.jumlah ? ribu(v.jumlah) : ''}"></div><div><label for="tgl">Tanggal</label><input id="tgl" type="date" value="${v.tanggal}"></div></div><p class="ket" id="terb"></p>
    <label for="ut">Untuk pembayaran</label><textarea id="ut">${esc(v.untuk)}</textarea>
    <div class="dua"><div><label for="un">Unit</label><input id="un" value="${esc(v.unit)}" placeholder="Boleh kosong"></div><div><label for="dv">Driver</label><input id="dv" list="ddriver" value="${esc(v.driver)}" placeholder="Boleh kosong" autocomplete="off"></div></div>
    <label for="kt">Keterangan</label><input id="kt" value="${esc(v.ket)}" placeholder="Boleh kosong, misalnya DP atau pelunasan"></div>
    <div class="kartu tetap">${pilihTtd(v.ttd)}<p class="galat" role="alert"></p><button class="pri lebar">${v.no ? 'Simpan perubahan' : 'Simpan dan buat PDF'}</button></div></form>`, kembali);
  const f = isi.querySelector('form'), h = () => { $('#terb').textContent = terbilang(angka($('#jm').value)); }; formatUang(f); f.addEventListener('hitung', h); h(); aturPilih('#ttd', rekening); rekening();
  f.onsubmit = e => { e.preventDefault(); proses(f.querySelector('.pri'), async () => {
    const d = { no: v.no || '', tanggal: $('#tgl').value, dari: $('#dr').value.trim(), untuk: $('#ut').value.trim(), jumlah: angka($('#jm').value), unit: $('#un').value, driver: $('#dv').value, ket: $('#kt').value, ttd: nilaiPilih('#ttd') };
    if (!d.dari || !d.untuk || !d.jumlah) throw new Error('Isi nama, jumlah, dan untuk pembayaran apa.'); if (!d.tanggal) throw new Error('Tanggal belum diisi.'); if (!d.ttd) throw new Error('Pilih tanda tangan.');
    d.rid = rid + '_' + JSON.stringify(d).split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
    const r = await minta('kuitansiSimpan', d); kabar(r.kuitansi.no + ' tersimpan.'); lihatKuitansi(r.kuitansi, true);
  }); };
}
function lihatKuitansi(v, baru) {
  layar.aktif = 'kuitansi';
  const kode = S.ttd[v.ttd] ? v.ttd : '';
  buka(v.no, `<div class="belah"><div class="kartas"></div><div><div class="kartu"><dl><dt>Dari</dt><dd>${esc(v.dari)}</dd><dt>Tanggal</dt><dd>${tglH(v.tanggal)}</dd><dt>Untuk</dt><dd>${esc(v.untuk)}</dd>${v.unit ? `<dt>Unit</dt><dd>${esc(v.unit)}</dd>` : ''}${v.driver ? `<dt>Driver</dt><dd>${esc(v.driver)}</dd>` : ''}${v.ket ? `<dt>Keterangan</dt><dd>${esc(v.ket)}</dd>` : ''}</dl><div class="jml"><span>Jumlah</span><span>${rp(v.jumlah)}</span></div></div>
    ${v.jumlah > 5e6 ? '<p class="ket">Jumlahnya di atas Rp5.000.000, jadi kuitansi ini perlu meterai Rp10.000.</p>' : ''}${kode ? tombolPdf : pilihTtd('') + '<div id="pdf" class="aksi"></div>'}<div class="aksi"><button id="ubah">Ubah</button></div></div></div>`, daftarKuitansi);
  const pdf = k => { $('#pdf').innerHTML = '<p class="ket">Menyiapkan PDF...</p>'; siapkanPdf(async () => pdfKuitansi(v, S.ttd[k], await ambilTtd(k)), 'Kuitansi-' + namaBerkas(v.dari).slice(0, 40) + '-' + namaBerkas(v.no) + '.pdf', baru); };
  if (kode) pdf(kode); else { aturPilih('#ttd', k => { rekening(); pdf(k); }); rekening(); }
  $('#ubah').onclick = () => formKuitansi(v, () => lihatKuitansi(v));
}

// ---------- SPJ ----------
function layarSpj(tgl) {
  layar.aktif = 'spj';
  muat('Surat Perintah Jalan', menu, () => minta('jadwal', { tanggal: tgl }), r => {
    isi.innerHTML = `<div style="max-width:260px"><label for="tgl" style="margin-top:0">Tanggal jalan</label><input id="tgl" type="date" value="${tgl}"></div>
      <h2>Jadwal ${tglH(tgl)}</h2>${r.catatan.map(x => `<p class="ket" style="margin:0 0 10px">${esc(x)}</p>`).join('')}<div id="hasil"></div>
      ${r.spj.length ? `<h2>SPJ yang sudah dibuat</h2><div class="daftar" id="ada">${r.spj.map((x, i) => `<button data-i="${i}"><span><b>${esc(x.nama)}</b><small>${esc([x.unit, x.agen].filter(Boolean).join(', '))}</small></span></button>`).join('')}</div>` : ''}`;
    atasAksi('Isi sendiri', () => formSpj({ tanggal: tgl, exclude: '-' })); $('#atasAksi button').className = '';
    $('#tgl').onchange = e => { if (e.target.value) layarSpj(e.target.value); };
    cari(r.jadwal.map(x => ({ ...x, spj: r.spj.find(y => y.nama.toLowerCase() === x.driver.toLowerCase()) })), barisJadwal, x => formSpj(dariJadwal(x, tgl)));
    isi.querySelectorAll('#ada button').forEach(b => { b.onclick = () => lihatSpj(r.spj[+b.dataset.i]); });
  });
}
function formSpj(v) {
  layar.aktif = 'spj';
  const rid = acak(), i = (k, l, p = '', x = '') => `<div><label for="s_${k}">${l}</label><input id="s_${k}" value="${esc(v[k])}" placeholder="${p}" ${x}></div>`, t = (k, l, p = '') => `<label for="s_${k}">${l}</label><textarea id="s_${k}" placeholder="${p}">${esc(v[k])}</textarea>`;
  buka(v.id ? 'Ubah SPJ' : 'SPJ ' + tglP(v.tanggal), `<form class="belah"><div class="kartu"><div class="dua spj">${i('nama', 'Nama driver', '', 'list="ddriver" autocomplete="off"')}${i('hp', 'No driver', '+62', 'inputmode="tel"')}${i('unit', 'Unit')}${i('agen', 'Agen')}${i('tamu', 'Tamu')}${i('wa', 'No WA tamu', '+62')}${i('jam', 'Jam jemput', '06.00 WIB')}${i('durasi', 'Durasi', '1 hari')}</div></div>
    <div class="kartu">${t('lokasi', 'Lokasi penjemputan', 'Nama tempat, lalu link Maps di baris bawahnya')}${t('rute', 'Rute', 'Baris pertama rute utama, baris berikutnya jadi poin')}
    <div class="dua">${i('include', 'Include', 'BBM, driver')}${i('exclude', 'Exclude')}</div><p class="galat" role="alert"></p><button class="pri lebar">Simpan dan buat SPJ</button></div></form>`, () => v.id ? lihatSpj(v) : layarSpj(v.tanggal));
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
  layar.aktif = 'spj';
  const teks = teksSpj(v), hp = String(v.hp || '').replace(/\D/g, '').replace(/^0/, '62');
  buka('SPJ ' + v.nama, `<div class="belah"><div class="kartas"></div><div>${hp ? '<button class="pri lebar" id="wa" style="margin:0">Kirim WA ke driver</button>' : ''}<div class="aksi"><button id="salin">Salin teks</button><button id="ubah">Ubah</button></div>${tombolPdf}<div class="kartu" style="margin-top:14px"><pre>${esc(teks)}</pre></div></div></div>`, () => layarSpj(v.tanggal));
  if (hp) $('#wa').onclick = () => open('https://wa.me/' + hp + '?text=' + encodeURIComponent(teks), '_blank');
  $('#salin').onclick = () => salin(teks); $('#ubah').onclick = () => formSpj(v);
  siapkanPdf(() => pdfSpj(v), 'SPJ-' + v.tanggal + '-' + namaBerkas(v.nama) + '.pdf', baru);
}

// ---------- Tagihan agen ----------
const tabTagihan = k => boleh('buku') ? `<div class="pilih d2 tab" id="tab" role="group" aria-label="Bagian tagihan"><button data-v="agen" aria-pressed="${k === 'agen'}">Agen</button><button data-v="buku" aria-pressed="${k === 'buku'}">Investor dan unit</button></div>` : '';
function aturTabTagihan() { document.querySelectorAll('#tab button').forEach(b => { b.onclick = () => { if (bolehPindah()) b.dataset.v === 'buku' ? layarBuku() : layarTagihan(); }; }); }
function layarBuku() {
  layar.aktif = 'tagihan';
  muat('Investor dan unit', menu, () => mintaBaru('bukuDaftar', {}), r => {
    isi.innerHTML = tabTagihan('buku') + '<input class="cari" id="cari" type="search" placeholder="Cari nama atau bulan" aria-label="Cari tab"><div id="hasil"></div><p class="ket">Diambil langsung dari sheet Investor dll. Di sini hanya bisa dilihat.</p>';
    aturTabTagihan(); cari(r.tab, x => `<span><b>${esc(x.nama)}</b></span>`, lihatBuku);
  });
}
function lihatBuku(x) {
  layar.aktif = 'tagihan';
  muat(x.nama, layarBuku, () => mintaBaru('bukuBaca', { id: x.id }), ({ buku: v }) => {
    const n = y => typeof y === 'number' ? rp(y) : esc(y), pendek = s => esc(String(s).replace(/^\w+, /, '').replace(/^0?(\d+) (\p{L}{3})\p{L}* \d{4}$/u, '$1 $2')), u = v.unit, k = v.kas;
    const ring = v.ringkas.concat(k ? [{ label: 'Kas masuk', nilai: k.masuk }, { label: 'Kas keluar', nilai: k.keluar }, { label: 'Saldo kas', nilai: k.saldo }] : []);
    const kosong = !u && !k && !v.biaya.length;
    isi.innerHTML = `${ring.length ? `<div class="kartu"><dl>${ring.map(y => `<dt>${esc(y.label)}</dt><dd class="r ${y.nilai < 0 ? 'bad' : ''}"><b>${rp(y.nilai)}</b></dd>`).join('')}</dl></div>` : ''}
      ${kosong ? '<p class="ket" style="margin:0">Susunan tab ini belum bisa ditampilkan di aplikasi. Buka langsung di Google Sheets.</p>' : ''}
      ${u ? `<div class="kartu"><h2>Pemasukan unit</h2><div class="gulir"><table><tr><th>Tanggal</th>${u.kolom.map(y => `<th class="n">${esc(y)}</th>`).join('')}</tr>${u.baris.map(b => `<tr><td style="white-space:nowrap">${pendek(b[0])}</td>${b.slice(1).map(y => `<td class="n ${typeof y === 'number' ? '' : 'redup'}">${n(y)}</td>`).join('')}</tr>`).join('')}${u.total ? `<tr class="tebal"><td>Jumlah</td>${u.total.map(y => `<td class="n">${n(y)}</td>`).join('')}</tr>` : ''}</table></div></div>` : ''}
      ${v.biaya.length ? `<div class="kartu"><h2>Rincian</h2><table>${v.biaya.map(y => `<tr><td>${esc(y.ket)}</td><td class="n">${n(y.jumlah)}</td></tr>`).join('')}</table></div>` : ''}
      ${k ? `<div class="kartu"><h2>Catatan kas, terbaru di atas</h2><div class="gulir"><table><tr><th>Tanggal</th><th>Keterangan</th><th class="n">Jumlah</th><th class="n">Saldo</th></tr>${k.baris.map(b => `<tr><td style="white-space:nowrap">${pendek(b.tanggal)}</td><td >${esc(b.ket)}</td><td class="n" ${b.masuk ? 'style="color:var(--ok)"' : ''}>${[b.masuk && '+' + rp(b.masuk), b.keluar && '-' + rp(b.keluar)].filter(Boolean).join('<br>')}</td><td class="n ${b.saldo < 0 ? 'bad' : ''}">${rp(b.saldo)}</td></tr>`).join('')}</table></div>${k.jumlah > k.baris.length ? `<p class="ket">Menampilkan ${k.baris.length} dari ${k.jumlah} catatan.</p>` : ''}</div>` : ''}`;
    atasAksi('Buka sheet', () => open(v.link, '_blank', 'noopener')); $('#atasAksi button').className = '';
  });
}
function layarTagihan() {
  layar.aktif = 'tagihan';
  muat('Tagihan agen', menu, () => minta('tagihan'), r => {
    isi.innerHTML = `${tabTagihan('agen')}<div class="belah"><div id="hasil"></div><form class="kartu"><h2>Tambah agen</h2><label for="ag">Nama agen</label><input id="ag" autocomplete="off"><p class="galat" role="alert"></p><button class="lebar">Tambah agen</button></form></div>`;
    aturTabTagihan(); cari(r.agen, x => `<span><b>${esc(x.agen)}</b><small>Tagihan ${rp(x.tagihan)}, dibayar ${rp(x.bayar)}</small></span><em>${rp(x.sisa)}</em>`, lihatAgen);
    const f = isi.querySelector('form'), rid = acak(); f.onsubmit = e => { e.preventDefault(); proses(f.querySelector('button'), async () => { const n = $('#ag').value.trim(); if (!n) throw new Error('Nama agen belum diisi.'); lihatAgen((await minta('tagihanBaru', { agen: n, rid: rid + n })).agen); }); };
  });
}
function lihatAgen(v) {
  layar.aktif = 'tagihan';
  const b = urutTagihan(v.baris), rid = acak(); let sisa = 0;
  const rinci = b.length ? `<table><tr><th>Tanggal</th><th>Keterangan</th><th class="n">Jumlah</th><th class="n lebarsaja">Sisa</th><th></th></tr>${b.map((x, i) => { sisa += x.tagihan - x.bayar; return `<tr><td style="white-space:nowrap">${tglS(x.tanggal)}</td><td>${esc(x.ket)}</td><td class="n" ${x.bayar ? 'style="color:var(--ok)"' : ''}>${x.bayar ? '-' + rp(x.bayar) : rp(x.tagihan)}</td><td class="n lebarsaja">${rp(sisa)}</td><td class="n"><button class="teks bad hapus" data-i="${i}" style="min-height:26px;padding:0;font-size:14px">Hapus</button></td></tr>`; }).join('')}</table>` : '<p class="ket" style="margin:0">Belum ada catatan.</p>';
  buka(v.agen, `<div class="belah"><div><div class="kartu"><dl><dt>Total tagihan</dt><dd class="r">${rp(v.tagihan)}</dd><dt>Sudah dibayar</dt><dd class="r">${rp(v.bayar)}</dd></dl><div class="jml"><span>Sisa tagihan</span><span>${rp(v.sisa)}</span></div>
    ${b.length ? tombolPdf + '<div class="aksi"><button id="salin">Salin teks WA</button></div>' : ''}</div><div class="kartu lebarsaja"><h2>Rincian</h2>${rinci}</div></div>
    <form class="kartu tetap"><h2>Catat baru</h2><div class="pilih d2" id="jenis" role="group" aria-label="Jenis catatan"><button type="button" data-v="tagihan" aria-pressed="true">Tagihan</button><button type="button" data-v="bayar" aria-pressed="false">Transfer masuk</button></div>
    <div class="dua"><div><label for="tgl">Tanggal</label><input id="tgl" type="date" value="${hariIni()}"></div><div><label for="jm">Jumlah (Rp)</label><input id="jm" class="uang"></div></div><label for="kt">Keterangan</label><input id="kt" placeholder="Driver, rute, atau unit"><p class="galat" role="alert"></p><button class="pri lebar">Simpan</button></form>
    </div><div class="kartu hpsaja" style="margin-top:14px"><h2>Rincian</h2>${rinci.replace(/lebarsaja/g, 'lebarsaja')}</div>`, layarTagihan);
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

// ---------- Driver: daftar dan pengeluaran ----------
const tabDriver = k => boleh('rekap') ? `<div class="pilih d2 tab" id="tab" role="group" aria-label="Bagian driver"><button data-v="rekap" aria-pressed="${k === 'rekap'}">Pengeluaran</button><button data-v="daftar" aria-pressed="${k === 'daftar'}">Daftar driver</button></div>` : '';
function aturTab() { document.querySelectorAll('#tab button').forEach(b => { b.onclick = () => { if (bolehPindah()) b.dataset.v === 'daftar' ? layarDriver() : layarRekap(); }; }); }
function layarDriver(v) {
  layar.aktif = 'rekap';
  const rid = acak(), d = [...S.driver].sort((a, b) => a.nama.localeCompare(b.nama));
  buka('Daftar driver', `${tabDriver('daftar')}<div class="belah"><form class="kartu tetap kanan"><h2>${v ? 'Ubah ' + esc(v.nama) : 'Tambah driver'}</h2>
    <label for="dn">Nama driver</label><input id="dn" value="${v ? esc(v.nama) : ''}" autocomplete="off" maxlength="40">
    <label for="dh">Nomor HP (WA)</label><input id="dh" type="tel" inputmode="tel" value="${v ? esc(v.hp) : ''}" placeholder="0812 3456 7890" autocomplete="off">
    <p class="galat" role="alert"></p><button class="pri lebar">${v ? 'Simpan perubahan' : 'Tambah driver'}</button>
    ${v ? '<div class="aksi"><button type="button" id="batal">Batal</button><button type="button" id="hapus" class="bad">Hapus driver</button></div>' : ''}</form>
    <div><input class="cari" id="cari" type="search" placeholder="Cari nama atau nomor" aria-label="Cari driver"><div id="hasil"></div></div></div>`, menu);
  aturTab(); cari(d, x => `<span><b>${esc(x.nama)}</b><small>${esc(x.hp || 'Belum ada nomor')}</small></span><span class="ubah">Ubah</span>`, x => { if (bolehPindah()) layarDriver(x); });
  const f = isi.querySelector('form');
  f.onsubmit = e => { e.preventDefault(); proses(f.querySelector('.pri'), async () => {
    const nama = $('#dn').value.trim(), hp = $('#dh').value.trim();
    if (!nama || !hp) throw new Error('Isi nama dan nomor HP.');
    pasangDriver((await mintaBaru('driverSimpan', { lama: v ? v.nama : '', nama, hp, rid: rid + nama + hp })).driver); kabar(nama + (v ? ' diperbarui.' : ' ditambahkan.')); layarDriver();
  }); };
  if (v) {
    $('#batal').onclick = () => layarDriver();
    $('#hapus').onclick = () => { if (confirm('Hapus ' + v.nama + ' dari daftar driver? SPJ dan laporan lamanya tetap ada.')) proses($('#hapus'), async () => { pasangDriver((await mintaBaru('driverHapus', { nama: v.nama, rid })).driver); kabar(v.nama + ' dihapus dari daftar.'); layarDriver(); }, 'Menghapus...'); };
  }
}
// Perintah yang baru ada di kode server versi terakhir
async function mintaBaru(aksi, d) {
  try { return await minta(aksi, d); }
  catch (e) { throw /tidak dikenal/.test(e.message) ? new Error('Server masih versi lama. Tempel kode terbaru di Apps Script, lalu terapkan sebagai versi baru.') : e; }
}

function layarRekap(simpan) {
  layar.aktif = 'rekap';
  muat('Pengeluaran driver', menu, () => minta('rekap'), r => {
    const bln = [...new Set(r.trip.map(x => x.tanggal.slice(0, 7)))], dr = [...new Set(r.trip.map(x => x.driver))].sort(), s = simpan || { b: bln[0] || '', d: '' };
    isi.innerHTML = `${tabDriver('rekap')}<div class="dua sempit"><div><label for="fb" style="margin-top:0">Bulan</label><select id="fb">${bln.map(b => `<option value="${b}">${BLN[+b.slice(5) - 1]} ${b.slice(0, 4)}</option>`).join('')}</select></div><div><label for="fd" style="margin-top:0">Driver</label><select id="fd"><option value="">Semua driver</option>${dr.map(d => `<option>${esc(d)}</option>`).join('')}</select></div></div>
      <div class="jml" style="margin:20px 0 12px"><span id="nt"></span><span id="tt"></span></div><div id="hasil"></div>`;
    aturTab(); $('#fb').value = s.b; $('#fd').value = s.d;
    const cocok = x => x.tanggal.startsWith($('#fb').value) && (!$('#fd').value || x.driver === $('#fd').value);
    const g = cari(r.trip, x => `<span><b>${esc(x.driver)}</b><small>${tglP(x.tanggal)}${x.unit ? ', ' + esc(x.unit) : ''}${x.order ? ', ' + esc(x.order) : ''}${x.pulang ? '' : ', belum pulang'}</small></span><em>${rp(x.total)}</em>`, x => lihatTrip(x, { b: $('#fb').value, d: $('#fd').value }), cocok);
    const hit = () => { const t = r.trip.filter(cocok); $('#nt').textContent = t.length + ' trip'; $('#tt').textContent = rp(t.reduce((a, x) => a + x.total, 0)); }; hit();
    $('#fb').onchange = $('#fd').onchange = () => { g(); hit(); };
  });
}
function lihatTrip(v, saring) {
  layar.aktif = 'rekap';
  const b = biayaTrip(v), nota = v.nota.filter(u => /^https:\/\//.test(u));
  buka(v.driver + ', ' + tglS(v.tanggal), `<div class="belah"><div class="kartas"></div><div><div class="kartu"><dl>${[['Unit', v.unit], ['Order', v.order], ['Rute', v.rute], ['Kegiatan', v.kegiatan], ['Berangkat', v.berangkat], ['Pulang', v.pulang || 'Belum absen pulang'], ['Kondisi', [v.kondisi, v.kendala].filter(Boolean).join(', ')]].filter(x => x[1]).map(x => `<dt>${x[0]}</dt><dd>${esc(x[1])}</dd>`).join('')}</dl></div>
    <div class="kartu"><table>${b.map(x => `<tr><td>${x.pos}${x.ket ? '<div class="ket" style="margin:0">' + esc(x.ket) + '</div>' : ''}</td><td class="n">${rp(x.jumlah)}</td></tr>`).join('')}</table><div class="jml"><span>Total</span><span>${rp(v.total)}</span></div>${v.saku != null ? `<p class="ket">Saku ${rp(v.saku)}, ${v.saku >= v.total ? 'sisa' : 'kurang'} ${rp(Math.abs(v.saku - v.total))}</p>` : ''}</div>
    ${tombolPdf}${nota.length ? `<div class="aksi">${nota.map((u, i) => `<button class="nota" data-i="${i}">Nota ${i + 1}</button>`).join('')}</div>` : ''}</div></div>`, () => layarRekap(saring));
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
