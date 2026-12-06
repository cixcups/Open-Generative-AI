'use client';

import { useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'bang-stick-production-workflow-v1';
const STATUS_OPTIONS = ['Belum mulai', 'Sedang dikerjakan', 'Menunggu review', 'Selesai'];
const DEFAULT_STAGES = [
  { id: 'script', title: 'Naskah & riset', detail: 'Kunci ide, naskah, sumber, dan pemeriksaan fakta.', owner: 'Penulis / peneliti' },
  { id: 'scenes', title: 'Breakdown adegan', detail: 'Tetapkan durasi, komposisi, dialog, dan kesinambungan tiap adegan.', owner: 'Sutradara' },
  { id: 'references', title: 'Referensi karakter & visual', detail: 'Pilih referensi resmi Bang Stick 2D atau 3D. Jangan mencampur keduanya.', owner: 'Art director' },
  { id: 'assets', title: 'Aset gambar & latar', detail: 'Siapkan karakter, latar, properti, dan elemen visual per adegan.', owner: 'Desain visual' },
  { id: 'animation', title: 'Animasi & gerak kamera', detail: 'Periksa gerakan sendi, ekspresi, timing, kamera, dan integrasi karakter ke lingkungan.', owner: 'Animator' },
  { id: 'edit', title: 'Editing & audio', detail: 'Susun klip, pacing, musik, ambience, SFX, subtitle, dan level audio.', owner: 'Editor' },
  { id: 'review', title: 'Review kualitas final', detail: 'Cek format 9:16, resolusi, frame rate, konsistensi karakter, audio, dan hasil ekspor.', owner: 'Quality reviewer' },
];

const createInitial = () => ({
  title: 'Episode Baru',
  notes: '',
  stages: DEFAULT_STAGES.map((stage) => ({ ...stage, status: 'Belum mulai', notes: '' })),
  finalApproved: false,
  approvedAt: '',
});

function safeProject(value) {
  if (!value || typeof value !== 'object') return createInitial();
  const saved = Array.isArray(value.stages) ? value.stages : [];
  return {
    ...createInitial(),
    ...value,
    stages: DEFAULT_STAGES.map((stage) => {
      const previous = saved.find((item) => item.id === stage.id) || {};
      return { ...stage, ...previous };
    }),
    finalApproved: value.finalApproved === true,
  };
}

export default function ProductionWorkflowPage() {
  const [project, setProject] = useState(createInitial);
  const [hydrated, setHydrated] = useState(false);
  const [notice, setNotice] = useState('');
  const [savedAt, setSavedAt] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setProject(safeProject(JSON.parse(raw)));
    } catch {
      setNotice('Data workflow lokal tidak dapat dibaca. Proyek baru dibuka.');
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
      setSavedAt(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
    } catch {
      setNotice('Penyimpanan browser tidak tersedia. Ekspor JSON sebagai cadangan.');
    }
  }, [project, hydrated]);

  const completed = project.stages.filter((stage) => stage.status === 'Selesai').length;
  const progress = Math.round((completed / DEFAULT_STAGES.length) * 100);
  const updateStage = (id, key, value) => setProject((current) => ({
    ...current,
    finalApproved: key === 'status' ? false : current.finalApproved,
    approvedAt: key === 'status' ? '' : current.approvedAt,
    stages: current.stages.map((stage) => stage.id === id ? { ...stage, [key]: value } : stage),
  }));

  const brief = useMemo(() => [
    'BANG STICK AI STUDIO — WORKFLOW PRODUKSI',
    'Proyek: ' + project.title,
    'Catatan umum: ' + project.notes,
    ...project.stages.map((stage, index) => [
      (index + 1) + '. ' + stage.title + ' — ' + stage.status,
      'Penanggung jawab: ' + stage.owner,
      'Catatan: ' + (stage.notes || '-'),
    ].join('\n')),
    'Persetujuan video final: ' + (project.finalApproved ? 'DISETUJUI PEMILIK KANAL' : 'BELUM DISETUJUI'),
    'ATURAN: tidak ada unggah atau publikasi otomatis. Persetujuan ini hanya catatan lokal.',
  ].join('\n\n'), [project]);

  async function copyBrief() {
    try {
      await navigator.clipboard.writeText(brief);
      setNotice('Ringkasan workflow berhasil disalin.');
    } catch {
      setNotice('Clipboard tidak tersedia di browser ini.');
    }
  }

  function exportProject() {
    const blob = new Blob([JSON.stringify({ ...project, exportedAt: new Date().toISOString() }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'bang-stick-workflow-' + (project.title || 'episode').replace(/[^a-z0-9-_]+/gi, '-').toLowerCase() + '.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setNotice('Cadangan workflow JSON dibuat.');
  }

  function setApproval(checked) {
    setProject((current) => ({
      ...current,
      finalApproved: checked,
      approvedAt: checked ? new Date().toISOString() : '',
    }));
  }

  return (
    <main className="min-h-screen bg-[#07090d] text-white">
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <a href="/studio" className="text-sm text-cyan-300 hover:text-cyan-200">← Kembali ke Studio</a>
          <span className="text-[11px] text-white/40">{hydrated ? (savedAt ? 'Tersimpan lokal • ' + savedAt : 'Menyiapkan penyimpanan…') : 'Memuat…'}</span>
        </div>

        <header className="mt-7">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-cyan-300">Bang Stick AI Studio</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Production Workflow</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-white/60">Papan kendali produksi dari naskah sampai pemeriksaan video final. Status dan catatan disimpan di browser perangkat ini.</p>
        </header>

        <section className="mt-7 rounded-2xl border border-white/10 bg-white/[0.035] p-4 sm:p-6">
          <label className="block text-xs font-semibold text-white/60">Nama proyek / episode
            <input value={project.title} onChange={(event) => setProject((current) => ({ ...current, title: event.target.value }))} className="mt-2 w-full rounded-xl border border-white/10 bg-black/25 px-3 py-3 text-sm text-white outline-none focus:border-cyan-300/50" placeholder="Contoh: Episode 006 — Misteri..." />
          </label>
          <label className="mt-4 block text-xs font-semibold text-white/60">Catatan produksi umum
            <textarea rows={2} value={project.notes} onChange={(event) => setProject((current) => ({ ...current, notes: event.target.value }))} className="mt-2 w-full rounded-xl border border-white/10 bg-black/25 px-3 py-3 text-sm leading-6 text-white outline-none focus:border-cyan-300/50" placeholder="Target rilis, arahan khusus, kendala, dan catatan penting…" />
          </label>
          <div className="mt-5 flex items-end justify-between gap-3">
            <div><p className="text-sm font-bold">Kemajuan produksi</p><p className="mt-1 text-xs text-white/45">{completed} dari {DEFAULT_STAGES.length} tahap selesai</p></div>
            <p className="text-2xl font-black tabular-nums text-cyan-200">{progress}%</p>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-cyan-300 transition-all" style={{ width: progress + '%' }} /></div>
        </section>

        <section className="mt-7">
          <div className="mb-4"><h2 className="text-xl font-black">Tahapan produksi</h2><p className="mt-1 text-xs text-white/45">Perbarui status dan tambahkan catatan untuk setiap tahap.</p></div>
          <div className="grid gap-3">
            {project.stages.map((stage, index) => (
              <article key={stage.id} className="rounded-2xl border border-white/10 bg-[#10141c] p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5 text-xs font-black text-cyan-200">{String(index + 1).padStart(2, '0')}</span>
                    <div><h3 className="font-bold">{stage.title}</h3><p className="mt-1 text-xs leading-5 text-white/50">{stage.detail}</p><p className="mt-2 text-[11px] text-white/35">Peran: {stage.owner}</p></div>
                  </div>
                  <select aria-label={'Status ' + stage.title} value={stage.status} onChange={(event) => updateStage(stage.id, 'status', event.target.value)} className="min-w-[155px] rounded-lg border border-white/10 bg-[#090d13] px-3 py-2 text-xs font-semibold text-white">
                    {STATUS_OPTIONS.map((status) => <option key={status}>{status}</option>)}
                  </select>
                </div>
                <textarea rows={2} aria-label={'Catatan ' + stage.title} value={stage.notes} onChange={(event) => updateStage(stage.id, 'notes', event.target.value)} placeholder="Catatan, tautan aset, atau hal yang perlu diperbaiki…" className="mt-4 w-full rounded-xl border border-white/10 bg-black/25 px-3 py-3 text-xs leading-5 text-white outline-none focus:border-cyan-300/50" />
              </article>
            ))}
          </div>
        </section>

        <section className="mt-7 rounded-2xl border border-amber-300/20 bg-amber-300/[0.045] p-4 sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-200">Gerbang persetujuan manusia</p>
          <h2 className="mt-2 text-xl font-black">Persetujuan video final</h2>
          <p className="mt-2 text-sm leading-6 text-white/60">Centang hanya setelah kamu menonton dan menyetujui hasil video final. Mengubah status tahapan produksi akan menghapus tanda persetujuan ini agar video diperiksa ulang.</p>
          <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-black/20 p-4">
            <input type="checkbox" checked={project.finalApproved} onChange={(event) => setApproval(event.target.checked)} className="mt-1 h-4 w-4 accent-cyan-300" />
            <span><strong className="block text-sm">Saya menyetujui video final</strong><span className="mt-1 block text-xs leading-5 text-white/45">Persetujuan ini hanya dicatat di perangkat ini. Tidak ada tombol unggah, penjadwalan, atau publikasi otomatis.</span></span>
          </label>
          {project.finalApproved && <p className="mt-3 text-xs text-cyan-200">Persetujuan dicatat pada {new Date(project.approvedAt).toLocaleString('id-ID')}.</p>}
        </section>

        <section className="mt-7 rounded-2xl border border-white/10 bg-white/[0.035] p-4 sm:p-6">
          <h2 className="font-bold">Ekspor dan serahkan</h2>
          <p className="mt-2 text-sm leading-6 text-white/55">Salin ringkasan untuk koordinasi produksi atau simpan cadangan JSON. Papan ini belum terhubung otomatis dengan generator, editor video, atau platform publikasi.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" onClick={copyBrief} className="rounded-xl bg-cyan-300 px-4 py-3 text-xs font-black text-black hover:bg-cyan-200">Salin ringkasan</button>
            <button type="button" onClick={exportProject} className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-bold text-white hover:bg-white/10">Ekspor JSON</button>
          </div>
          {notice && <p role="status" className="mt-3 text-xs text-cyan-200">{notice}</p>}
        </section>

        <p className="mt-8 border-t border-white/10 pt-4 text-xs leading-5 text-white/35">Penyimpanan lokal pada browser ini. Data dapat hilang jika data situs/browser dihapus; ekspor JSON secara berkala. Tidak ada API, biaya kredit, upload, atau publikasi yang dijalankan oleh papan ini.</p>
      </div>
    </main>
  );
}
