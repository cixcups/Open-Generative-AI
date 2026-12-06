'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

const CHECKS = [
  { group: 'Format & ekspor', items: [
    ['portrait', 'Video berformat portrait 9:16'],
    ['resolution', 'Resolusi minimal Full HD 1080 × 1920'],
    ['fps', 'Frame rate sudah diperiksa (target 30 FPS atau sesuai proyek)'],
    ['codec', 'Codec dan format ekspor sudah diperiksa (MP4 / H.264 direkomendasikan)'],
    ['duration', 'Durasi sesuai target Shorts dan naskah'],
  ]},
  { group: 'Karakter & animasi', items: [
    ['identity', 'Kepala putih bulat dan wajah tetap sesuai referensi resmi'],
    ['tufts', 'Tepat dua jambul hitam'],
    ['body', 'Tubuh stickman hitam ramping, sarung tangan dan sepatu putih'],
    ['style', 'Referensi 2D dan 3D tidak tercampur dalam satu produksi'],
    ['motion', 'Gerak sendi, ekspresi, dan perpindahan terasa alami; bukan slideshow'],
    ['integration', 'Karakter menyatu dengan pencahayaan, perspektif, dan lingkungan'],
    ['continuity', 'Posisi, proporsi, kostum, dan detail karakter konsisten antaradegan'],
  ]},
  { group: 'Audio & cerita', items: [
    ['narration', 'Narasi jelas, sinkron, dan tidak terpotong'],
    ['levels', 'Level musik, ambience, dan SFX seimbang; tidak clipping'],
    ['captions', 'Subtitle / teks (jika digunakan) akurat dan mudah dibaca'],
    ['facts', 'Nama tempat, fakta, kutipan, dan sumber sudah diperiksa'],
  ]},
  { group: 'Pemeriksaan akhir', items: [
    ['opening', 'Pembukaan menarik dan tidak membingungkan'],
    ['ending', 'Penutup rapi dan tidak terpotong mendadak'],
    ['watch', 'Seluruh video sudah ditonton dari awal sampai akhir'],
  ]},
];

const CHECK_COUNT = CHECKS.reduce((sum, group) => sum + group.items.length, 0);

function fmtTime(seconds) {
  if (!Number.isFinite(seconds)) return 'Tidak tersedia';
  const min = Math.floor(seconds / 60);
  const sec = Math.floor(seconds % 60);
  return min + ':' + String(sec).padStart(2, '0');
}

export default function QualityControlPage() {
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState('');
  const [metadata, setMetadata] = useState(null);
  const [checks, setChecks] = useState({});
  const [notes, setNotes] = useState('');
  const [project, setProject] = useState('Episode Bang Stick');
  const [notice, setNotice] = useState('');
  const videoRef = useRef(null);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const checkedCount = Object.values(checks).filter(Boolean).length;
  const percent = Math.round((checkedCount / CHECK_COUNT) * 100);
  const autoFindings = useMemo(() => {
    if (!metadata) return [];
    const findings = [];
    if (metadata.width && metadata.height) {
      if (metadata.width < 1080 || metadata.height < 1920) findings.push('Resolusi di bawah target 1080 × 1920.');
      if (Math.abs(metadata.width / metadata.height - 9 / 16) > 0.015) findings.push('Rasio video tidak sesuai 9:16.');
    }
    if (metadata.duration > 60.1) findings.push('Durasi lebih dari 60 detik; periksa kembali target Shorts.');
    if (metadata.duration < 1) findings.push('Durasi video sangat pendek atau metadata belum terbaca benar.');
    if (findings.length === 0) findings.push('Metadata dasar tidak menunjukkan masalah format yang terdeteksi.');
    return findings;
  }, [metadata]);

  function chooseFile(event) {
    const selected = event.target.files?.[0];
    if (!selected) return;
    if (url) URL.revokeObjectURL(url);
    setFile(selected);
    setUrl(URL.createObjectURL(selected));
    setMetadata(null);
    setChecks({});
    setNotice('File diproses di browser perangkat ini; tidak diunggah.');
  }

  function onMetadata() {
    const video = videoRef.current;
    if (!video) return;
    setMetadata({
      width: video.videoWidth,
      height: video.videoHeight,
      duration: video.duration,
      ratio: video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 0,
    });
  }

  function toggle(id, value) {
    setChecks((current) => ({ ...current, [id]: value }));
  }

  const report = useMemo(() => {
    const lines = [
      'BANG STICK AI STUDIO — QUALITY CONTROL REPORT',
      'Proyek: ' + project,
      'File: ' + (file?.name || 'Belum dipilih'),
      'Ukuran file: ' + (file ? (file.size / 1024 / 1024).toFixed(2) + ' MB' : 'Tidak tersedia'),
      'Metadata: ' + (metadata ? metadata.width + ' × ' + metadata.height + ', ' + fmtTime(metadata.duration) + ', rasio ' + metadata.ratio.toFixed(3) : 'Belum terbaca'),
      'Pemeriksaan checklist: ' + checkedCount + '/' + CHECK_COUNT + ' (' + percent + '%)',
      '',
      'HASIL OTOMATIS:',
      ...autoFindings.map((finding) => '- ' + finding),
      '',
      'CHECKLIST:',
      ...CHECKS.flatMap((group) => [group.group, ...group.items.map(([id, label]) => (checks[id] ? '[x] ' : '[ ] ') + label)]),
      '',
      'Catatan revisi: ' + (notes || '-'),
      '',
      'FPS, codec, kualitas audio, sinkronisasi, dan konsistensi karakter harus diperiksa dengan pemutar/editor dan penilaian visual. Browser tidak dapat memastikan semua aspek ini hanya dari metadata.',
      'Laporan ini bukan sertifikat kelulusan dan tidak mengunggah atau memublikasikan video.',
    ];
    return lines.join('\n');
  }, [project, file, metadata, checkedCount, percent, autoFindings, checks, notes]);

  async function copyReport() {
    try {
      await navigator.clipboard.writeText(report);
      setNotice('Laporan QC berhasil disalin.');
    } catch {
      setNotice('Clipboard tidak tersedia. Coba ekspor laporan.');
    }
  }

  function exportReport() {
    const blob = new Blob([report], { type: 'text/plain;charset=utf-8' });
    const downloadUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = downloadUrl;
    anchor.download = 'bang-stick-qc-report.txt';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(downloadUrl);
    setNotice('Laporan QC berhasil diekspor.');
  }

  return (
    <main className="min-h-screen bg-[#07090d] text-white">
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        <a href="/studio" className="text-sm text-cyan-300 hover:text-cyan-200">← Kembali ke Studio</a>
        <header className="mt-7">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-cyan-300">Bang Stick AI Studio</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Quality Control Studio</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-white/60">Periksa metadata video dan jalankan checklist kualitas sebelum hasil dikirim untuk persetujuan final.</p>
        </header>

        <section className="mt-7 rounded-2xl border border-white/10 bg-white/[0.035] p-4 sm:p-6">
          <label className="block text-xs font-semibold text-white/60">Nama proyek
            <input value={project} onChange={(event) => setProject(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-black/25 px-3 py-3 text-sm text-white outline-none focus:border-cyan-300/50" />
          </label>
          <label className="mt-4 block text-xs font-semibold text-white/60">Pilih video final untuk diperiksa (opsional)
            <input type="file" accept="video/mp4,video/webm,video/quicktime,video/*" onChange={chooseFile} className="mt-2 block w-full rounded-xl border border-white/10 bg-black/25 p-3 text-xs text-white file:mr-3 file:rounded-lg file:border-0 file:bg-cyan-300 file:px-3 file:py-2 file:text-xs file:font-bold file:text-black" />
          </label>
          <p className="mt-2 text-xs leading-5 text-white/40">Video hanya dibaca secara lokal untuk pratinjau dan metadata. Tidak dikirim ke server atau layanan AI.</p>
          {file && <div className="mt-4 rounded-xl border border-white/10 bg-black/20 p-3"><p className="break-all text-sm font-bold">{file.name}</p><p className="mt-1 text-xs text-white/45">{(file.size / 1024 / 1024).toFixed(2)} MB · {file.type || 'Jenis file tidak diketahui'}</p></div>}
          {url && <video ref={videoRef} src={url} controls playsInline onLoadedMetadata={onMetadata} className="mt-4 max-h-[420px] w-full rounded-xl bg-black" />}
          {metadata && <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[['Resolusi', metadata.width + ' × ' + metadata.height], ['Durasi', fmtTime(metadata.duration)], ['Rasio', metadata.ratio.toFixed(3)], ['FPS', 'Periksa manual']].map(([label, value]) => <div key={label} className="rounded-xl bg-white/5 p-3"><p className="text-[11px] text-white/40">{label}</p><p className="mt-1 text-sm font-bold">{value}</p></div>)}
          </div>}
        </section>

        {metadata && <section className="mt-5 rounded-2xl border border-cyan-300/20 bg-cyan-300/[0.04] p-4 sm:p-5">
          <h2 className="font-bold">Pemeriksaan metadata otomatis</h2>
          <ul className="mt-3 space-y-2 text-sm text-white/70">{autoFindings.map((finding) => <li key={finding} className="flex gap-2"><span className="text-cyan-200">•</span>{finding}</li>)}</ul>
          <p className="mt-3 text-xs leading-5 text-white/40">Deteksi ini hanya membaca dimensi dan durasi dari browser. Ini bukan pemeriksaan FPS, codec, bitrate, audio, atau mutu visual.</p>
        </section>}

        <section className="mt-7">
          <div className="flex items-end justify-between gap-3"><div><h2 className="text-xl font-black">Checklist kualitas</h2><p className="mt-1 text-xs text-white/45">Centang setelah benar-benar memeriksa hasilnya.</p></div><p className="text-xl font-black text-cyan-200">{percent}%</p></div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-cyan-300 transition-all" style={{ width: percent + '%' }} /></div>
          <p className="mt-2 text-xs text-white/40">{checkedCount} dari {CHECK_COUNT} pemeriksaan ditandai selesai. Persentase ini bukan penilaian otomatis mutu video.</p>
          <div className="mt-5 grid gap-4">
            {CHECKS.map((group) => <section key={group.group} className="rounded-2xl border border-white/10 bg-[#10141c] p-4 sm:p-5">
              <h3 className="font-bold">{group.group}</h3>
              <div className="mt-3 space-y-3">{group.items.map(([id, label]) => <label key={id} className="flex cursor-pointer items-start gap-3 text-sm leading-5 text-white/75"><input type="checkbox" checked={Boolean(checks[id])} onChange={(event) => toggle(id, event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-cyan-300" /><span>{label}</span></label>)}</div>
            </section>)}
          </div>
        </section>

        <section className="mt-7 rounded-2xl border border-white/10 bg-white/[0.035] p-4 sm:p-6">
          <label className="block text-sm font-bold">Catatan temuan dan revisi
            <textarea rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Contoh: gerakan tangan adegan 3 kaku; suara hujan terlalu keras; judul penutup terpotong…" className="mt-2 w-full rounded-xl border border-white/10 bg-black/25 px-3 py-3 text-sm leading-6 text-white outline-none focus:border-cyan-300/50" />
          </label>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" onClick={copyReport} className="rounded-xl bg-cyan-300 px-4 py-3 text-xs font-black text-black hover:bg-cyan-200">Salin laporan QC</button>
            <button type="button" onClick={exportReport} className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-bold text-white hover:bg-white/10">Ekspor laporan .txt</button>
          </div>
          {notice && <p role="status" className="mt-3 text-xs text-cyan-200">{notice}</p>}
        </section>

        <section className="mt-6 rounded-2xl border border-amber-300/20 bg-amber-300/[0.045] p-4">
          <p className="text-sm font-bold text-amber-100">Penting sebelum video dinyatakan siap</p>
          <p className="mt-2 text-xs leading-5 text-white/60">Checklist ini membantu pemeriksaan, tetapi tidak bisa menilai semua hal secara otomatis. FPS, codec, bitrate, kejernihan audio, sinkronisasi, kehalusan animasi, dan kesesuaian karakter tetap memerlukan pemeriksaan editor serta penonton. Persetujuan final tetap dilakukan terpisah di Production Workflow.</p>
        </section>
      </div>
    </main>
  );
}
