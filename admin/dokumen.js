// Pembuat PDF dan teks: invoice, kuitansi, SPJ, tagihan agen, rekap pengeluaran driver
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const ribu = n => Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+$)/g, '.');
const rp = n => (n < 0 ? '-' : '') + 'Rp' + ribu(n);
const tglP = s => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return d + ' ' + BLN[m - 1] + ' ' + y; };
const tglS = s => { if (!s) return ''; const [, m, d] = s.split('-').map(Number); return d + ' ' + BLN[m - 1].slice(0, 3); };
const tglH = s => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return HARI[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] + ', ' + tglP(s); };
const hariIni = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
const namaBerkas = s => String(s).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');

function terbilang(n) {
  const S = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];
  const b = Math.floor;
  const f = x => x < 12 ? S[x] : x < 20 ? S[x - 10] + ' Belas' : x < 100 ? S[b(x / 10)] + ' Puluh ' + S[x % 10]
    : x < 200 ? 'Seratus ' + f(x - 100) : x < 1e3 ? S[b(x / 100)] + ' Ratus ' + f(x % 100)
    : x < 2e3 ? 'Seribu ' + f(x - 1e3) : x < 1e6 ? f(b(x / 1e3)) + ' Ribu ' + f(x % 1e3)
    : x < 1e9 ? f(b(x / 1e6)) + ' Juta ' + f(x % 1e6) : f(b(x / 1e9)) + ' Miliar ' + f(x % 1e9);
  n = Math.round(n);
  return n > 0 ? (f(n) + ' Rupiah').replace(/\s+/g, ' ').trim() : '';
}

const ALAMAT = 'Jl. Joyo Agung No. 103, Kota Malang', TELP = '0853 3609 2066';
const OR = [240, 122, 34], INK = [26, 26, 26], GREY = [107, 114, 128], LINE = [209, 213, 219];

let aset = null;
async function muatAset() {
  if (aset) return;
  const b64 = async u => {
    const r = await fetch(u); if (!r.ok) throw new Error('Gagal memuat ' + u);
    const a = new Uint8Array(await r.arrayBuffer()); let s = '';
    for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192));
    return btoa(s);
  };
  const [n, b, l] = await Promise.all([b64('DejaVuSans.ttf'), b64('DejaVuSans-Bold.ttf'), b64('logo-gelap.png')]);
  aset = { n, b, logo: 'data:image/png;base64,' + l };
}

// Kertas A4, satuan mm, tepi 15
class Kertas {
  constructor(judul) {
    const d = this.d = new jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
    d.addFileToVFS('n.ttf', aset.n); d.addFont('n.ttf', 'DV', 'normal');
    d.addFileToVFS('b.ttf', aset.b); d.addFont('b.ttf', 'DV', 'bold');
    d.setProperties({ title: judul, author: 'PT Gantengnyajatim' });
    this.y = 12; this.kaki = true;
  }
  f(size = 10, bold = false, warna = INK) {
    this.d.setFont('DV', bold ? 'bold' : 'normal'); this.d.setFontSize(size); this.d.setTextColor(...warna);
    this.lh = size * 0.3528 * 1.42; return this;
  }
  pecah(t, w) { return String(t == null ? '' : t).replace(/\r/g, '').split('\n').flatMap(x => this.d.splitTextToSize(x || ' ', w)); }
  tinggi(t, w) { return this.pecah(t, w).length * this.lh; }
  // Tulis teks mulai sisi atas y, hasilnya tinggi teks
  teks(t, x, y, w, align = 'left') {
    const b = this.pecah(t, w), px = align === 'right' ? x + w : align === 'center' ? x + w / 2 : x;
    b.forEach((s, i) => this.d.text(s, px, y + this.lh * (i + 0.74), { align }));
    return b.length * this.lh;
  }
  garis(x1, x2, y, tebal, warna) { this.d.setDrawColor(...warna); this.d.setLineWidth(tebal); this.d.line(x1, y, x2, y); }
  muat(h) { if (this.y + h <= 277) return false; this.d.addPage(); this.y = 15; return true; }
  gambar(g, x, y, w, h) {
    if (!g) return;
    const p = this.d.getImageProperties(g); let hh = h, ww = h * p.width / p.height;
    if (ww > w) { ww = w; hh = w * p.height / p.width; }
    this.d.addImage(g, 'PNG', x + (w - ww) / 2, y + (h - hh) / 2, ww, hh);
  }
  kop(kontak) {
    this.gambar(aset.logo, 15, this.y, 15, 15);
    this.f(17, true).teks('PT.GANTENGNYAJATIM', 60, this.y, 135, 'right');
    this.f(9).teks(ALAMAT, 60, this.y + 8.6, 135, 'right');
    this.f(9, false, GREY).teks(kontak || 'Contact Person: ' + TELP, 60, this.y + 13.2, 135, 'right');
    this.y += 21; this.garis(15, 195, this.y, 0.7, OR);
  }
  judul(t, size = 16) { this.f(size, true); this.y += this.teks(t, 15, this.y, 180, 'center'); }
  info(rows, wl = 36) {
    rows.forEach(([k, v]) => {
      this.f(10); const h = this.tinggi(v, 176 - wl); this.muat(h);
      this.f(10, true).teks(k, 15, this.y, wl); this.f(10).teks(':', 15 + wl, this.y, 4);
      this.teks(v, 19 + wl, this.y, 176 - wl); this.y += h + 1.2;
    });
  }
  // kolom: {j: judul, w: lebar, a: rata}. Sel boleh teks atau {t, bold, warna}
  tabel(kolom, rows) {
    const d = this.d, pad = rows.length > 8 ? 1.4 : 2.3;
    const kepala = () => {
      const h = 5 + pad * 2; let x = 15; d.setFillColor(...INK); d.rect(15, this.y, 180, h, 'F');
      kolom.forEach(k => { this.f(9.5, true, [255, 255, 255]).teks(k.j, x + 1, this.y + (h - this.lh) / 2, k.w - 2, 'center'); x += k.w; });
      this.y += h;
    };
    this.muat(25); kepala();
    rows.forEach(r => {
      const sel = r.map((s, i) => { const o = s && typeof s === 'object' ? { ...s } : { t: s == null ? '' : s }; this.f(9.5, o.bold); o.h = this.tinggi(o.t, kolom[i].w - 4); return o; });
      const h = Math.max(...sel.map(s => s.h)) + pad * 2; let x = 15;
      if (this.muat(h)) kepala();
      if (r.arsir) { d.setFillColor(243, 244, 246); d.rect(15, this.y, 180, h, 'F'); }
      sel.forEach((s, i) => {
        const k = kolom[i]; this.f(9.5, s.bold, s.warna || INK).teks(s.t, x + 2, this.y + (h - s.h) / 2, k.w - 4, k.a);
        d.setDrawColor(...LINE); d.setLineWidth(0.2); d.rect(x, this.y, k.w, h); x += k.w;
      });
      this.y += h;
    });
  }
  selesai() {
    if (this.kaki) for (let i = 1; i <= this.d.getNumberOfPages(); i++) {
      this.d.setPage(i); this.f(8, false, GREY).teks('GANTENGNYAJATIM  •  ' + ALAMAT + '  •  ' + TELP, 15, 283, 180, 'center');
    }
    return this.d.output('blob');
  }
}

// ---------- Invoice ----------
async function pdfInvoice(v, t, ttd) {
  await muatAset();
  const k = new Kertas('Invoice ' + v.no);
  k.kop(); k.y += 8; k.judul('INVOICE', 18); k.y += 7;
  const y0 = k.y;
  k.f(10, true).teks('Invoice No', 15, y0, 24); k.teks('Tanggal', 110, y0, 20);
  k.f(10).teks(':', 39, y0, 4); k.teks(v.no, 43, y0, 62); k.teks(':', 130, y0, 4); k.teks(tglH(v.tanggal), 134, y0, 61);
  k.y += 6.4;
  k.f(10, true).teks('Bill To', 15, k.y, 24); k.f(10).teks(':', 39, k.y, 4);
  k.y += k.teks(v.customer, 43, k.y, 150) + 1;
  if (v.cc) k.y += k.teks(v.cc, 43, k.y, 150) + 1;
  k.y += 5;
  const tot = v.item.reduce((s, x) => s + x.tarif * x.qty, 0);
  k.tabel([{ j: 'Item', w: 14, a: 'center' }, { j: 'Description', w: 86 }, { j: 'Price', w: 30, a: 'right' }, { j: 'Jumlah', w: 18, a: 'center' }, { j: 'Amount', w: 32, a: 'right' }],
    v.item.map((x, i) => [i + 1, x.uraian, rp(x.tarif), x.qty, rp(x.tarif * x.qty)]));
  k.muat(78); k.y += 4;
  const y1 = k.y;
  k.f(10, true).teks('Terbilang', 15, y1, 24); const tb = k.f(10).teks(terbilang(tot), 39, y1, 80);
  k.f(10, true).teks('Sub Total', 125, y1, 35); k.f(10).teks(rp(tot), 155, y1, 38, 'right');
  k.garis(125, 195, y1 + 6.6, 0.35, INK);
  k.f(10, true).teks('Total', 125, y1 + 8.2, 30); k.f(10.5, true).teks(rp(tot), 155, y1 + 8.2, 38, 'right');
  const y2 = k.y = y1 + Math.max(tb, 13) + 10; let y = y2;
  k.f(9.5, true); y += k.teks('Informasi Pembayaran', 15, y, 100); k.f(9.5);
  ['Harga belum termasuk pajak', 'Pembayaran paling lambat 14 hari kerja', 'Pembayaran ke rekening ' + (v.ttd === 'PT' ? 'perusahaan:' : 'berikut:'),
    'Bank Name : ' + t.bankNama, 'Bank Account : ' + t.bankNo, 'Harap konfirmasi dengan mengirimkan bukti pembayaran.'].forEach(s => { y += k.teks(s, 15, y, 101); });
  k.f(9, true).teks('PT. GANTENGNYAJATIM GROUP INDONESIA', 117, y2, 78, 'center');
  k.gambar(ttd, 121, y2 + 6, 70, 27); k.f(10, true).teks(t.nama, 117, y2 + 34, 78, 'center');
  k.y = Math.max(y, y2 + 39) + 8; k.f(9.5, false, GREY).teks('Terima kasih  •  #MELAYANIMELEBIHIHARAPAN', 15, k.y, 180);
  return k.selesai();
}

// ---------- Kuitansi ----------
async function pdfKuitansi(v, t, ttd) {
  await muatAset();
  const k = new Kertas('Kuitansi ' + v.no);
  k.kop(); k.y += 8; k.judul('KUITANSI', 18); k.y += 8;
  const isi = (a, b, bold) => {
    k.f(10.5).teks(a, 15, k.y, 44); k.teks(':', 60, k.y, 4);
    k.y += k.f(10.5, bold).teks(b, 66, k.y, 129) + 1.4; k.garis(66, 195, k.y, 0.2, LINE); k.y += 4;
  };
  isi('No. Kuitansi', v.no); isi('Sudah terima dari', v.dari, true); isi('Uang sejumlah', terbilang(v.jumlah)); isi('Untuk pembayaran', v.untuk);
  if (v.unit) isi('Unit', v.unit);
  if (v.driver) isi('Driver', v.driver);
  if (v.ket) isi('Keterangan', v.ket);
  k.muat(55); k.y += 6; const y = k.y;
  k.d.setDrawColor(...INK); k.d.setLineWidth(0.5); k.d.rect(15, y + 8, 68, 14);
  k.f(15, true).teks(rp(v.jumlah), 15, y + 11.2, 68, 'center');
  k.f(10).teks('Malang, ' + tglP(v.tanggal), 117, y, 78, 'center'); k.teks('Penerima,', 117, y + 5.5, 78, 'center');
  k.gambar(ttd, 121, y + 11.5, 70, 27); k.f(10, true).teks(t.nama, 117, y + 40, 78, 'center');
  if (t.jabatan) k.f(9.5).teks(t.jabatan, 117, y + 45, 78, 'center');
  return k.selesai();
}

// ---------- SPJ ----------
const SPJ = [['nama', 'Nama Driver', '👨‍✈️'], ['hp', 'No Driver', '📱'], ['unit', 'Unit', '🚐'], ['tamu', 'Tamu', '👥'], ['wa', 'No WA Tamu', '📱'],
  ['lokasi', 'Lokasi Penjemputan', '📍'], ['jam', 'Jam', '⏱️'], ['rute', 'Rute', '🗺️'], ['durasi', 'Durasi', '📅'], ['agen', 'Agen', '👉'], ['include', 'Include', '✅'], ['exclude', 'Exclude', '❌']];

// Baris pertama jadi isi utama. Di Rute, baris berikutnya jadi poin (kecuali link).
// Di isian lain, baris yang diawali "-" jadi poin.
function barisSpj(k, v) {
  v = v || (k === 'exclude' ? '-' : '');
  return String(v).split('\n').map(s => s.trim()).filter(Boolean).map((s, i) => {
    const m = /^[-•]\s+(.*)/.exec(s);
    return m ? { poin: true, t: m[1] } : { poin: k === 'rute' && i > 0 && !/^https?:/.test(s), t: s };
  });
}
function teksSpj(v) {
  const o = ['_*SURAT PERINTAH JALAN*_', 'Tanggal : ' + tglH(v.tanggal), ''];
  SPJ.forEach(([k, l, ic]) => {
    const b = barisSpj(k, v[k]), awal = b.length && !b[0].poin ? b.shift().t : ''; let dalam = false;
    o.push((ic + ' ' + l + ' : ' + awal).trimEnd());
    b.forEach(x => { if (x.poin) dalam = true; o.push((x.poin ? '    • ' : dalam ? '      ' : '    ') + x.t); });
  });
  return o.join('\n');
}
async function pdfSpj(v) {
  await muatAset();
  const k = new Kertas('Surat Perintah Jalan'); k.kaki = false;
  k.gambar(aset.logo, 15, k.y, 15, 15); k.f(15, true).teks('PT GANTENGNYAJATIM', 34, k.y + 4, 150);
  k.y += 20; k.garis(15, 195, k.y, 0.45, INK); k.y += 10;
  k.judul('SURAT PERINTAH JALAN', 15); const w = k.d.getTextWidth('SURAT PERINTAH JALAN'); k.garis(105 - w / 2, 105 + w / 2, k.y - 0.6, 0.4, INK);
  k.y += 2; k.f(10); k.y += k.teks('Tanggal : ' + tglH(v.tanggal), 15, k.y, 180, 'center') + 6;
  SPJ.forEach(([key, l]) => {
    let dalam = false; const b = barisSpj(key, v[key]); if (!b.length) b.push({ t: ' ' });
    k.muat(8); k.f(10, true).teks(l, 15, k.y, 48); k.f(10).teks(':', 63, k.y, 4);
    b.forEach(x => {
      if (x.poin) dalam = true;
      const ind = dalam ? 4 : 0, link = /^https?:\/\/\S+$/.test(x.t); k.f(10, false, link ? [29, 78, 216] : INK);
      const h = k.tinggi(x.t, 128 - ind); k.muat(h);
      if (x.poin) k.teks('•', 67, k.y, 4);
      k.teks(x.t, 67 + ind, k.y, 128 - ind);
      if (link) k.d.link(67 + ind, k.y, 128 - ind, h, { url: x.t });
      k.y += h;
    });
    k.y += 2;
  });
  k.muat(48); k.y += 12; k.f(10);
  k.teks('Driver', 15, k.y, 90, 'center'); k.teks('Admin / Operasional', 105, k.y, 90, 'center');
  k.teks('( ' + v.nama + ' )', 15, k.y + 28, 90, 'center'); k.teks('( ............................ )', 105, k.y + 28, 90, 'center');
  return k.selesai();
}

// ---------- Tagihan agen ----------
const urutTagihan = b => b.map((x, i) => ({ ...x, i })).sort((a, c) => a.tanggal.localeCompare(c.tanggal) || a.i - c.i);
const periode = b => { if (!b.length) return '-'; const a = b[0].tanggal, z = b[b.length - 1].tanggal; return a === z ? tglP(a) : tglP(a) + ' - ' + tglP(z); };
async function pdfTagihan(v) {
  await muatAset();
  const k = new Kertas('Rekap Tagihan ' + v.agen), b = urutTagihan(v.baris); let sisa = 0;
  k.kop('Contact Person: Prast  |  ' + TELP); k.y += 4;
  k.f(9.5, false, GREY); k.y += k.teks('Malang, ' + tglP(hariIni()), 15, k.y, 180, 'right') + 4;
  k.judul('REKAP TAGIHAN', 15); k.y += 5; k.info([['Kepada', v.agen], ['Periode', periode(b)]], 28); k.y += 4;
  const total = ['', '', 'TOTAL', rp(v.tagihan), rp(v.bayar), rp(v.sisa)].map(t => ({ t, bold: true })); total.arsir = true;
  k.tabel([{ j: 'No', w: 10, a: 'center' }, { j: 'Tanggal', w: 20, a: 'center' }, { j: 'Keterangan', w: 54 }, { j: 'Tagihan', w: 33, a: 'right' }, { j: 'Dibayar', w: 30, a: 'right' }, { j: 'Sisa', w: 33, a: 'right' }],
    b.map((x, i) => { sisa += x.tagihan - x.bayar; return [i + 1, tglS(x.tanggal), x.ket, x.tagihan ? rp(x.tagihan) : '', x.bayar ? { t: rp(x.bayar), warna: [21, 128, 61] } : '', rp(sisa)]; }).concat([total]));
  k.muat(55); k.y += 6; k.d.setDrawColor(...INK); k.d.setLineWidth(0.45); k.d.rect(15, k.y, 180, 13);
  k.f(11, true).teks('SISA TAGIHAN', 19, k.y + 3.8, 80); k.f(14, true).teks(rp(v.sisa), 100, k.y + 3, 91, 'right'); k.y += 18; k.f(9.5);
  ['Mohon konfirmasi apabila ada perbedaan data.', 'Harap kirimkan bukti transfer setelah pembayaran.'].forEach(s => { k.y += k.teks('•  ' + s, 15, k.y, 180); });
  k.y += 8; k.f(10).teks('Hormat kami,\nPT. GANTENGNYAJATIM', 115, k.y, 80, 'center');
  return k.selesai();
}
function teksTagihan(v) {
  const b = urutTagihan(v.baris), o = ['*REKAP TAGIHAN ' + v.agen.toUpperCase() + '*', 'Periode ' + periode(b), ''];
  b.filter(x => x.tagihan).forEach(x => o.push(tglS(x.tanggal) + '  ' + x.ket + '  ' + rp(x.tagihan)));
  o.push('', 'Total tagihan : ' + rp(v.tagihan));
  b.filter(x => x.bayar).forEach(x => o.push(x.ket + ' ' + tglS(x.tanggal) + ' : ' + rp(x.bayar)));
  o.push('Total dibayar : ' + rp(v.bayar), '', '*Sisa tagihan : ' + rp(v.sisa) + '*', '', 'Terima kasih.');
  return o.join('\n');
}

// ---------- Rekap pengeluaran driver ----------
// Rincian "BBM 54000 (bio solar) [nota]; Tol 490500 [nota]" jadi baris tabel.
// Kalau jumlahnya tidak cocok dengan kolom biaya (sudah dikoreksi di sheet), kolom biaya yang dipakai.
function biayaTrip(v) {
  const kat = '(BBM|Tol|Parkir|Cuci|Makan|Lainnya)', re = new RegExp(kat + ' (\\d+)(?: \\((.*?)\\))?( \\[nota\\])?(?=; ' + kat + ' \\d|$)', 'g');
  const out = [], jml = {}; let m;
  while ((m = re.exec(v.rincian || ''))) {
    const n = +m[2]; jml[m[1]] = (jml[m[1]] || 0) + n;
    if (n) out.push({ pos: m[1], ket: m[3] || '', nota: m[4] ? 'Ada' : '-', jumlah: n });
  }
  const pos = Object.keys(v.biaya);
  if (pos.every(k => (jml[k] || 0) === v.biaya[k])) return out;
  return pos.filter(k => v.biaya[k]).map(k => { const x = out.filter(o => o.pos === k);
    return { pos: k, ket: x.map(o => o.ket).filter(Boolean).join(', '), nota: x.some(o => o.nota === 'Ada') ? 'Ada' : '-', jumlah: v.biaya[k] }; });
}
async function pdfRekap(v) {
  await muatAset();
  const k = new Kertas('Rekap pengeluaran ' + v.driver);
  const km = v.kmAwal && v.kmAkhir >= v.kmAwal ? ribu(v.kmAwal) + ' - ' + ribu(v.kmAkhir) + ' (' + ribu(v.kmAkhir - v.kmAwal) + ' km)' : '';
  const tgl = tglP(v.tanggal) + (v.tanggalPulang && v.tanggalPulang !== v.tanggal ? ' - ' + tglP(v.tanggalPulang) : '') + (v.durasi ? ' (' + v.durasi + ')' : '');
  k.kop(); k.y += 7; k.judul('REKAP PENGELUARAN DRIVER', 15); k.y += 6;
  k.info([['Driver', v.driver], ['Unit', v.unit], ['Order', v.order], ['Rute', v.rute], ['Kegiatan', v.kegiatan], ['Tanggal', tgl],
    ['Berangkat / Pulang', (v.berangkat || '-') + ' / ' + (v.pulang || '-')], ['KM', km], ['Kondisi unit', [v.kondisi, v.kendala].filter(Boolean).join(', ')]].filter(x => x[1]), 40);
  k.y += 4; const b = biayaTrip(v);
  k.tabel([{ j: 'No', w: 12, a: 'center' }, { j: 'Pos', w: 30 }, { j: 'Keterangan', w: 88 }, { j: 'Nota', w: 18, a: 'center' }, { j: 'Jumlah', w: 32, a: 'right' }],
    b.length ? b.map((x, i) => [i + 1, x.pos, x.ket, x.nota, rp(x.jumlah)]) : [['', '', 'Belum ada biaya', '', rp(0)]]);
  k.muat(70); k.y += 4; k.garis(105, 195, k.y, 0.35, INK); k.y += 2;
  const s = [['Total pengeluaran', v.total]];
  if (v.saku != null) s.push(['Uang saku diberikan', v.saku], [v.saku >= v.total ? 'Sisa saku' : 'Kurang saku', Math.abs(v.saku - v.total)]);
  s.forEach(([a, n]) => { k.f(10, true).teks(a, 105, k.y, 50); k.teks(rp(n), 153, k.y, 40, 'right'); k.y += 6.5; });
  k.y += 3; k.f(9, false, GREY); k.y += k.teks('Sumber: laporan aplikasi driver' + (v.diperbarui ? ' (dikirim ' + v.diperbarui + ')' : '') + '.', 15, k.y, 180) + 8;
  k.f(10).teks('Driver', 15, k.y, 90, 'center'); k.teks('Admin / Keuangan', 105, k.y, 90, 'center');
  k.teks('(..............................)', 105, k.y + 25, 90, 'center'); k.f(10, true).teks(v.driver, 15, k.y + 25, 90, 'center');
  return k.selesai();
}
