'use client';

import { useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'bang-stick-script-room-v1';
const blankScene = () => ({ id: `scene-${Date.now()}-${Math.random().toString(36).slice(2)}`, duration: '0–5 dtk', narration: '', visual: '', motion: '', audio: '' });
const initialProject = {
  title: 'Episode Baru',
  topic: '',
  format: 'YouTube Shorts 9:16',
  style: '2D',
  targetDuration: '60 detik',
  narrationMode: 'Opsional — belum ditentukan',
  researchNotes: '',
  script: '',
  scenes: [blankScene()],
};

function Field({ label, value, onChange, placeholder, rows = 1 }) {
  const shared = 'mt-2 w-full rounded-xl border border-white/10 bg-black/25 px-3 py-3 text-sm text-white outline-none transition focus:border-cyan-300/50';
  return <label className="block text-xs font-semibold text-white/60">{label}{rows > 1
    ? <textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={shared + ' resize-y leading-6'} />
    : <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={shared} />}</label>;
}

export default function ScriptRoomPage() {
  const [project, setProject] = useState(initialProject);
  const [hydrated, setHydrated] = useState(false);
  const [savedAt, setSavedAt] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setProject({ ...initialProject, ...JSON.parse(raw) });
    } catch {
      setNotice('Data lokal tidak dapat dibaca. Proyek baru dibuka.');
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
      setSavedAt(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
    } catch {
      setNotice('Penyimpanan browser penuh atau tidak tersedia. Ekspor proyek sebagai cadangan.');
    }
  }, [project, hydrated]);

  const update = (key, value) => setProject((current) => ({ ...current, [key]: value }));
  const sceneCount = project.scenes.length;
  const brief = useMemo(() => {
    const sceneText = project.scenes.map((scene, index) =>
      `ADEGAN ${index + 1} — ${scene.duration}\nNarasi: ${scene.narration}\nVisual: ${scene.visual}\nGerakan karakter/kamera: ${scene.motion}\nAudio/SFX: ${scene.audio}`
    ).join('\n\n');
    return `BANG STICK AI STUDIO — BRIEF PRODUKSI\nJudul: ${project.title}\nTopik: ${project.topic}\nFormat: ${project.format}\nGaya karakter: ${project.style}\nTarget durasi: ${project.targetDuration}\nNarasi: ${project.narrationMode}\n\nCATATAN RISET/FAKTA\n${project.researchNotes}\n\nNASKAH UTAMA\n${project.script}\n\nBREAKDOWN ADEGAN\n${sceneText}\n\nATURAN: Pertahankan desain resmi Bang Stick. Jangan campur gaya 2D dan 3D. Animasi harus bergerak nyata dan halus, bukan slideshow. Jangan unggah/publikasikan tanpa persetujuan pemilik kanal.`;
  }, [project]);

  async function copyBrief() {
    try {
      await navigator.clipboard.writeText(brief);
      setNotice('Brief produksi berhasil disalin.');
    } catch { setNotice('Clipboard tidak tersedia di browser ini.'); }
  }

  function exportProject() {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(project.title || 'bang-stick-project').replace(/[^a-z0-9-_]+/gi, '-').toLowerCase()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setNotice('Cadangan proyek JSON berhasil dibuat.');
  }

  function updateScene(id, key, value) {
    setProject((current) => ({ ...current, scenes: current.scenes.map((scene) => scene.id === id ? { ...scene, [key]: value } : scene) }));
  }

  return (
    <main className="min-h-screen bg-[#07090d] text-white">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <a href="/studio" className="text-sm text-cyan-300 hover:text-cyan-200">← Kembali ke Studio</a>
          <span className="text-[11px] text-white/40">{hydrated ? (savedAt ? `Tersimpan lokal • ${savedAt}` : 'Menyiapkan penyimpanan…') : 'Memuat…'}</span>
        </div>
        <header className="mt-7 max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-cyan-300">Bang Stick AI Studio</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Script Room</h1>
          <p className="mt-3 text-sm leading-6 text-white/60">Ruang kerja naskah dan breakdown adegan Shorts. Perubahan tersimpan otomatis di browser perangkat ini; tidak ada proses AI atau API yang dijalankan.</p>
        </header>

        <section className="mt-7 grid gap-4 rounded-2xl border border-white/10 bg-white/[0.035] p-4 sm:grid-cols-2 sm:p-6">
          <div className="sm:col-span-2"><h2 className="font-bold">Identitas proyek</h2></div>
          <Field label="Judul episode" value={project.title} onChange={(v) => update('title', v)} placeholder="Contoh: Misteri Pasar Setan" />
          <Field label="Topik / lokasi / tema" value={project.topic} onChange={(v) => update('topic', v)} placeholder="Apa inti cerita episode ini?" />
          <label className="block text-xs font-semibold text-white/60">Format video<select value={project.format} onChange={(e) => update('format', e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#10141c] px-3 py-3 text-sm text-white"><option>YouTube Shorts 9:16</option><option>YouTube 16:9</option><option>Format khusus</option></select></label>
          <label className="block text-xs font-semibold text-white/60">Gaya karakter<select value={project.style} onChange={(e) => update('style', e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#10141c] px-3 py-3 text-sm text-white"><option>2D</option><option>3D</option></select></label>
          <Field label="Target durasi" value={project.targetDuration} onChange={(v) => update('targetDuration', v)} placeholder="60 detik" />
          <label className="block text-xs font-semibold text-white/60">Audio narasi<select value={project.narrationMode} onChange={(e) => update('narrationMode', e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#10141c] px-3 py-3 text-sm text-white"><option>Opsional — belum ditentukan</option><option>Narasi tersedia</option><option>Tanpa narasi</option><option>Naskah narasi akan dibuat terpisah</option></select></label>
          <div className="sm:col-span-2"><Field label="Catatan riset dan pemeriksaan fakta" value={project.researchNotes} onChange={(v) => update('researchNotes', v)} placeholder="Sumber, fakta yang sudah diverifikasi, hal yang masih perlu dicek…" rows={3} /></div>
          <div className="sm:col-span-2"><Field label="Naskah utama" value={project.script} onChange={(v) => update('script', v)} placeholder="Tulis naskah lengkap di sini…" rows={8} /></div>
        </section>

        <section className="mt-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><h2 className="text-xl font-black">Breakdown adegan</h2><p className="mt-1 text-xs text-white/45">{sceneCount} adegan • isi visual, gerakan, narasi, dan audio secara terpisah.</p></div>
            <button type="button" onClick={() => setProject((current) => ({ ...current, scenes: [...current.scenes, blankScene()] }))} className="rounded-xl bg-cyan-300 px-4 py-2.5 text-xs font-black text-black hover:bg-cyan-200">＋ Tambah adegan</button>
          </div>
          <div className="mt-4 grid gap-4">
            {project.scenes.map((scene, index) => (
              <article key={scene.id} className="rounded-2xl border border-white/10 bg-[#10141c] p-4 sm:p-5">
                <div className="mb-4 flex items-center justify-between gap-3"><h3 className="font-bold">Adegan {index + 1}</h3><button type="button" disabled={sceneCount === 1} onClick={() => setProject((current) => ({ ...current, scenes: current.scenes.filter((item) => item.id !== scene.id) }))} className="text-xs text-red-300 disabled:opacity-30">Hapus adegan</button></div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Rentang waktu" value={scene.duration} onChange={(v) => updateScene(scene.id, 'duration', v)} placeholder="00:00–00:05" />
                  <Field label="Narasi / dialog" value={scene.narration} onChange={(v) => updateScene(scene.id, 'narration', v)} placeholder="Kalimat yang terdengar pada adegan ini" />
                  <div className="sm:col-span-2"><Field label="Visual / komposisi gambar" value={scene.visual} onChange={(v) => updateScene(scene.id, 'visual', v)} placeholder="Lokasi, pencahayaan, sudut kamera, ekspresi…" rows={3} /></div>
                  <div className="sm:col-span-2"><Field label="Gerakan karakter dan kamera" value={scene.motion} onChange={(v) => updateScene(scene.id, 'motion', v)} placeholder="Gerak sendi, langkah, gestur, ekspresi, pergerakan kamera…" rows={2} /></div>
                  <div className="sm:col-span-2"><Field label="Musik / ambience / SFX" value={scene.audio} onChange={(v) => updateScene(scene.id, 'audio', v)} placeholder="Musik, ambience, efek suara, atau diam…" rows={2} /></div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-7 rounded-2xl border border-cyan-300/20 bg-cyan-300/[0.045] p-4 sm:p-6">
          <h2 className="font-bold">Serahkan brief ke tahap produksi</h2>
          <p className="mt-2 text-sm leading-6 text-white/55">Salin brief lengkap untuk dipakai pada tahap pembuatan aset dan animasi, atau ekspor cadangan proyek. Ini belum mengirim data ke generator.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" onClick={copyBrief} className="rounded-xl bg-cyan-300 px-4 py-3 text-xs font-black text-black hover:bg-cyan-200">Salin brief produksi</button>
            <button type="button" onClick={exportProject} className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-bold text-white hover:bg-white/10">Ekspor proyek JSON</button>
          </div>
          {notice && <p role="status" className="mt-3 text-xs text-cyan-200">{notice}</p>}
        </section>
        <p className="mt-8 border-t border-white/10 pt-4 text-xs leading-5 text-white/35">Penyimpanan hanya pada browser ini. Hapus data situs dapat menghapus proyek. Ekspor JSON secara berkala untuk cadangan. Tidak ada upload otomatis, pemanggilan API, atau publikasi.</p>
      </div>
    </main>
  );
}
