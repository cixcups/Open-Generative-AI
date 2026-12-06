'use client';

import { useEffect, useMemo, useState } from 'react';

const DB = 'bang-stick-rig-blueprints';
function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 2);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function readStores() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['rigs', 'meshes'], 'readonly');
    const a = tx.objectStore('rigs').getAll();
    const b = tx.objectStore('meshes').getAll();
    tx.oncomplete = () => { db.close(); resolve({ rigs: a.result || [], meshes: b.result || [] }); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
const clone = p => ({ x: p.x, y: p.y });
const distance = (a,b) => Math.hypot(b.x-a.x,b.y-a.y);
const angle = (a,b) => Math.atan2(b.y-a.y,b.x-a.x) * 180 / Math.PI;
function solveTwoBone(root, target, l1, l2, bend) {
  let dx = target.x-root.x, dy = target.y-root.y;
  let d = Math.hypot(dx,dy) || 0.0001;
  const min = Math.abs(l1-l2)+0.001, max = Math.max(min, l1+l2-0.001);
  const clamped = Math.max(min,Math.min(max,d));
  const ux=dx/d, uy=dy/d;
  const along=(l1*l1-l2*l2+clamped*clamped)/(2*clamped);
  const height=Math.sqrt(Math.max(0,l1*l1-along*along));
  const sign=bend < 0 ? -1 : 1;
  return { x:root.x+ux*along-uy*height*sign, y:root.y+uy*along+ux*height*sign };
}
function layerByKey(layers) { return Object.fromEntries(layers.map(l=>[l.key,l])); }

export default function SkinningPage() {
  const [rigs,setRigs]=useState([]);
  const [meshes,setMeshes]=useState([]);
  const [rigId,setRigId]=useState('');
  const [meshId,setMeshId]=useState('');
  const [rig,setRig]=useState(null);
  const [mesh,setMesh]=useState(null);
  const [urls,setUrls]=useState({});
  const [targets,setTargets]=useState(null);
  const [headTurn,setHeadTurn]=useState(0);
  const [torsoTurn,setTorsoTurn]=useState(0);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [motion,setMotion]=useState('');
  const [timeline,setTimeline]=useState([]);
  const [timelineTime,setTimelineTime]=useState(0);
  const [timelinePlaying,setTimelinePlaying]=useState(false);

  useEffect(()=>{readStores().then(data=>{
    setRigs(data.rigs); setMeshes(data.meshes);
    const r=data.rigs.find(x=>x.style==='2D' && x.points?.shoulderL && x.points?.wristL);
    const m=data.meshes.find(x=>x.extractedLayers?.length);
    if(r) setRigId(r.id); if(m) setMeshId(m.id);
  }).catch(e=>setError(e.message||'Gagal membaca blueprint lokal.'));},[]);
  useEffect(()=>{setRig(rigs.find(x=>x.id===rigId)||null);},[rigs,rigId]);
  useEffect(()=>{setMesh(meshes.find(x=>x.id===meshId)||null);},[meshes,meshId]);
  useEffect(()=>{
    const next={};
    for(const layer of mesh?.extractedLayers||[]) if(layer.blob) next[layer.key]=URL.createObjectURL(layer.blob);
    setUrls(next);
    return ()=>Object.values(next).forEach(URL.revokeObjectURL);
  },[mesh]);
  useEffect(()=>{
    if(!rig?.points) return;
    const p=rig.points;
    setTargets({
      wristL:clone(p.wristL), wristR:clone(p.wristR),
      ankleL:clone(p.ankleL), ankleR:clone(p.ankleR),
    });
    setHeadTurn(0);setTorsoTurn(0);
  },[rigId,rig]);
  useEffect(()=>{
    if(!motion||!rig?.points) return undefined;
    let frame=0, start=0;
    const base=rig.points;
    const tick=(now)=>{
      if(!start) start=now;
      const t=(now-start)/1000, w=2*Math.PI*(motion==='run'?2.2:motion==='walk'?1.25:motion==='jump'?0.8:1);
      const s=Math.sin(t*w), c=Math.cos(t*w);
      const amp=motion==='run'?0.13:motion==='walk'?0.075:motion==='jump'?0.035:0.015;
      const next={};
      for(const side of ['L','R']){
        const sign=side==='L'?1:-1;
        next['wrist'+side]={x:base['wrist'+side].x+(motion==='point'&&side==='R'?0.18:motion==='point'?0:amp*s*sign),y:base['wrist'+side].y+(motion==='point'&&side==='R'?-0.12:motion==='jump'?-0.12*Math.max(0,s):amp*(1-c)*0.18)};
        next['ankle'+side]={x:base['ankle'+side].x+(motion==='point'?0:amp*s*-sign),y:base['ankle'+side].y-(motion==='jump'?0.16*Math.max(0,s):motion==='idle'?0:0.045*Math.max(0,s*sign))};
      }
      setTargets(next);
      setHeadTurn(motion==='point'?8:Math.sin(t*w*.5)*4);
      setTorsoTurn(motion==='run'?s*8:motion==='walk'?s*4:motion==='point'?-5:0);
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[motion,rig]);
  function sampleTimeline(frames,time){
    if(!frames.length)return null;
    const sorted=[...frames].sort((a,b)=>a.time-b.time);
    if(time<=sorted[0].time)return sorted[0];
    if(time>=sorted[sorted.length-1].time)return sorted[sorted.length-1];
    let a=sorted[0],b=sorted[sorted.length-1];
    for(let i=0;i<sorted.length-1;i++){if(time>=sorted[i].time&&time<=sorted[i+1].time){a=sorted[i];b=sorted[i+1];break;}}
    const t=(time-a.time)/Math.max(.001,b.time-a.time),e=t*t*(3-2*t);
    const mix=(x,y)=>x+(y-x)*e;
    const targets={};
    for(const key of ['wristL','wristR','ankleL','ankleR'])targets[key]={x:mix(a.targets[key].x,b.targets[key].x),y:mix(a.targets[key].y,b.targets[key].y)};
    return {targets,headTurn:mix(a.headTurn,b.headTurn),torsoTurn:mix(a.torsoTurn,b.torsoTurn)};
  }
  useEffect(()=>{
    if(!timelinePlaying||timeline.length<1)return undefined;
    let raf=0,last=0;
    const end=Math.max(0,...timeline.map(k=>k.time));
    const tick=(now)=>{
      if(!last)last=now;
      const next=timelineTime+(now-last)/1000;last=now;
      if(next>=end){setTimelineTime(end);const sample=sampleTimeline(timeline,end);if(sample){setTargets(sample.targets);setHeadTurn(sample.headTurn);setTorsoTurn(sample.torsoTurn);}setTimelinePlaying(false);return;}
      setTimelineTime(next);
      const sample=sampleTimeline(timeline,next);if(sample){setTargets(sample.targets);setHeadTurn(sample.headTurn);setTorsoTurn(sample.torsoTurn);}
      raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(raf);
  },[timelinePlaying]);
  const layers=mesh?.extractedLayers||[];
  const byKey=useMemo(()=>layerByKey(layers),[layers]);
  const compatible=!!(rig&&mesh&&rig.width===mesh.dimensions?.width&&rig.height===mesh.dimensions?.height);
  const required=['head','torso','upperArmL','lowerArmL','gloveL','upperArmR','lowerArmR','gloveR','upperLegL','lowerLegL','shoeL','upperLegR','lowerLegR','shoeR'];
  const missing=required.filter(k=>!byKey[k]);
  const ready=compatible&&missing.length===0&&targets;
  const W=rig?.width||mesh?.dimensions?.width||1000, H=rig?.height||mesh?.dimensions?.height||1000;
  const pose=useMemo(()=>{
    if(!rig?.points||!targets) return null;
    const p=Object.fromEntries(Object.entries(rig.points).map(([key,v])=>[key,{x:v.x*W,y:v.y*H}])), result={};
    for(const side of ['L','R']){
      const armRoot=p['shoulder'+side], armMid=p['elbow'+side], armEnd=p['wrist'+side], armTarget={x:targets['wrist'+side].x*W,y:targets['wrist'+side].y*H};
      const legRoot=p.hip, legMid=p['knee'+side], legEnd=p['ankle'+side], legTarget={x:targets['ankle'+side].x*W,y:targets['ankle'+side].y*H};
      const armA=distance(armRoot,armMid), armB=distance(armMid,armEnd);
      const legA=distance(legRoot,legMid), legB=distance(legMid,legEnd);
      const armBend=side==='L'?-1:1, legBend=side==='L'?-1:1;
      const elbow=solveTwoBone(armRoot,armTarget,armA,armB,armBend);
      const knee=solveTwoBone(legRoot,legTarget,legA,legB,legBend);
      result['arm'+side]={elbow,target:armTarget,upper:angle(armRoot,elbow)-angle(armRoot,armMid),lower:angle(elbow,armTarget)-angle(armMid,armEnd)};
      result['leg'+side]={knee,target:legTarget,upper:angle(legRoot,knee)-angle(legRoot,legMid),lower:angle(knee,legTarget)-angle(legMid,legEnd)};
    }
    return result;
  },[rig,targets,W,H]);
  function moveTarget(key,axis,value){
    setTargets(old=>({...old,[key]:{...old[key],[axis]:Number(value)/100}}));
    setMessage('');
  }
  function saveTimelineKey(){
    if(!targets)return;
    const frame={id:'ikf-'+Date.now(),time:Number(timelineTime.toFixed(2)),targets:JSON.parse(JSON.stringify(targets)),headTurn,torsoTurn};
    setTimeline(old=>[...old.filter(k=>Math.abs(k.time-frame.time)>.04),frame].sort((a,b)=>a.time-b.time));
    setMessage('Keyframe IK tersimpan pada '+frame.time.toFixed(2)+' detik.');
  }
  function removeTimelineKey(id){setTimeline(old=>old.filter(k=>k.id!==id));}
  function exportTimeline(){
    const data={project:'Bang Stick Official 2D IK Animation',version:1,rigId,meshId,coordinateSystem:'normalized-0-to-1',interpolation:'smoothstep',duration:Math.max(0,...timeline.map(k=>k.time)),frames:[...timeline].sort((a,b)=>a.time-b.time)};
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='bang-stick-ik-animation.json';a.click();URL.revokeObjectURL(url);
    setMessage('Animasi IK diekspor sebagai JSON.');
  }
  function reset(){
    if(!rig?.points)return;
    const p=rig.points;
    setMotion('');setTimelinePlaying(false);setTimelineTime(0);
    setTargets({wristL:clone(p.wristL),wristR:clone(p.wristR),ankleL:clone(p.ankleL),ankleR:clone(p.ankleR)});
    setHeadTurn(0);setTorsoTurn(0);setMessage('Pose dikembalikan ke posisi blueprint.');
  }
  function exportPose(){
    if(!pose)return;
    const data={project:'Bang Stick Official 2D IK Pose',rigId,meshId,targets,headTurn,torsoTurn,pose,coordinateSystem:'source-image-pixels',status:'2d-cutout-forward-kinematics-with-two-bone-ik'};
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='bang-stick-ik-pose.json';a.click();URL.revokeObjectURL(url);
    setMessage('Pose IK diekspor sebagai JSON.');
  }
  function drawLayer(key,transform){
    const layer=byKey[key], url=urls[key];
    if(!layer||!url)return null;
    return <image key={key} href={url} x={layer.left??0} y={layer.top??0} width={layer.width} height={layer.height} preserveAspectRatio="none" transform={transform||undefined}/>;
  }
  function rot(pivot,deg){return 'rotate('+deg+' '+pivot.x+' '+pivot.y+')';}
  function moveAndRotate(oldPivot,newPivot,deg){return 'translate('+(newPivot.x-oldPivot.x)+' '+(newPivot.y-oldPivot.y)+') rotate('+deg+' '+oldPivot.x+' '+oldPivot.y+')';}
  const p=rig?.points;
  const P=p?Object.fromEntries(Object.entries(p).map(([key,v])=>[key,{x:v.x*W,y:v.y*H}])):null;
  return <main className="min-h-screen bg-[#080a10] text-white"><div className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
    <nav className="flex flex-wrap gap-4 text-xs font-semibold text-cyan-300"><a href="/animation-studio">← Animation Studio</a><a href="/animation-studio/rigging">Rigging Setup</a><a href="/animation-studio/rigging/mesh">Mesh Segmentation</a><a href="/animation-studio/rigging/extract">Layer Extraction</a><a href="/animation-studio/keyframes">Keyframe Lab</a></nav>
    <header className="mt-7"><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Bang Stick AI Studio · 2D skeletal motion</p><h1 className="mt-2 text-3xl font-black sm:text-4xl">Skinning & Inverse Kinematics</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-white/60">Hubungkan layer PNG transparan dengan titik sendi dari blueprint rig. Geser target tangan dan kaki; sistem menghitung posisi siku dan lutut dengan solver two-bone IK.</p></header>
    <section className="mt-6 grid gap-4 md:grid-cols-2">
      <label className="text-xs font-semibold text-white/60">Pilih blueprint rig 2D tersimpan<select value={rigId} onChange={e=>setRigId(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-[#111620] p-3 text-sm text-white"><option value="">Pilih rig…</option>{rigs.map(r=><option key={r.id} value={r.id}>{r.name} · {r.imageName}</option>)}</select></label>
      <label className="text-xs font-semibold text-white/60">Pilih hasil layer extraction<select value={meshId} onChange={e=>setMeshId(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-[#111620] p-3 text-sm text-white"><option value="">Pilih layer…</option>{meshes.map(m=><option key={m.id} value={m.id}>{m.name} · {m.imageName}</option>)}</select></label>
    </section>
    {rig&&mesh&&!compatible&&<p className="mt-3 rounded-xl border border-red-300/20 bg-red-300/5 p-3 text-xs text-red-200">Ukuran gambar rig dan mesh tidak cocok. Gunakan gambar sumber yang sama untuk kedua blueprint.</p>}
    {rig&&mesh&&compatible&&missing.length>0&&<p className="mt-3 rounded-xl border border-amber-300/20 bg-amber-300/5 p-3 text-xs leading-5 text-amber-100">Layer belum lengkap: {missing.join(', ')}. Blueprint lama dengan satu layer per lengan/kaki belum mendukung IK dua segmen. Buat ulang Mesh Segmentation menggunakan 14 bagian tubuh, lalu ekstrak ulang layer.</p>}
    {!rig&&<p className="mt-4 rounded-xl border border-dashed border-white/15 p-5 text-sm text-white/45">Belum ada blueprint rig tersimpan. Tandai dan simpan 13 titik pada halaman Official 2D Rigging Setup.</p>}
    {!mesh&&<p className="mt-3 rounded-xl border border-dashed border-white/15 p-5 text-sm text-white/45">Belum ada layer transparan tersimpan. Selesaikan Mesh Segmentation dan Layer Extraction terlebih dahulu.</p>}
    {ready&&<div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,.8fr)]">
      <section className="rounded-2xl border border-white/10 bg-[#111620] p-3 sm:p-4"><div className="flex items-center justify-between gap-2"><h2 className="font-bold">Preview cutout rig</h2><span className="text-[10px] text-emerald-300">2-bone IK aktif</span></div>
        <div className="mt-3 overflow-hidden rounded-xl bg-[linear-gradient(45deg,#202938_25%,transparent_25%,transparent_75%,#202938_75%),linear-gradient(45deg,#202938_25%,#111827_25%,#111827_75%,#202938_75%)] bg-[length:22px_22px] bg-[position:0_0,11px_11px]">
          <svg viewBox={'0 0 '+W+' '+H} className="h-auto max-h-[72vh] w-full" role="img" aria-label="Preview layer Bang Stick dengan perhitungan inverse kinematics">
            {drawLayer('torso',rot(P.hip,torsoTurn))}
            {drawLayer('upperLegL',rot(P.hip,pose.legL.upper))}{drawLayer('lowerLegL',moveAndRotate(P.kneeL,pose.legL.knee,pose.legL.lower))}{drawLayer('shoeL',moveAndRotate(P.ankleL,pose.legL.target,pose.legL.lower))}
            {drawLayer('upperLegR',rot(P.hip,pose.legR.upper))}{drawLayer('lowerLegR',moveAndRotate(P.kneeR,pose.legR.knee,pose.legR.lower))}{drawLayer('shoeR',moveAndRotate(P.ankleR,pose.legR.target,pose.legR.lower))}
            {drawLayer('upperArmL',rot(P.shoulderL,pose.armL.upper))}{drawLayer('lowerArmL',moveAndRotate(P.elbowL,pose.armL.elbow,pose.armL.lower))}{drawLayer('gloveL',moveAndRotate(P.wristL,pose.armL.target,pose.armL.lower))}
            {drawLayer('upperArmR',rot(P.shoulderR,pose.armR.upper))}{drawLayer('lowerArmR',moveAndRotate(P.elbowR,pose.armR.elbow,pose.armR.lower))}{drawLayer('gloveR',moveAndRotate(P.wristR,pose.armR.target,pose.armR.lower))}
            {drawLayer('head',rot(P.neck,headTurn))}
            <g fill="#22d3ee" stroke="#082f49" strokeWidth={Math.max(1,W/700)} opacity=".85">
              {['L','R'].map(s=><g key={s}><circle cx={pose['arm'+s].elbow.x} cy={pose['arm'+s].elbow.y} r={W*.008}/><circle cx={pose['leg'+s].knee.x} cy={pose['leg'+s].knee.y} r={W*.008}/></g>)}
            </g>
          </svg>
        </div><p className="mt-3 text-[11px] leading-5 text-white/40">Preview menggunakan potongan PNG dari karakter sumber. Area yang tertutup pada gambar asli tidak direkonstruksi otomatis; periksa kemungkinan celah di sekitar sendi.</p>
      </section>
      <aside className="rounded-2xl border border-white/10 bg-[#111620] p-4">
        <h2 className="font-bold">Preset gerakan 2D</h2><p className="mt-1 text-xs text-white/45">Uji gerakan sendi otomatis pada rig cutout yang dipilih.</p>
        <div className="mt-3 grid grid-cols-2 gap-2">{[["idle","Idle"],["walk","Berjalan"],["run","Berlari"],["jump","Melompat"],["point","Menunjuk"]].map(([key,label])=><button key={key} onClick={()=>setMotion(motion===key?"":key)} className={"rounded-lg border px-3 py-2 text-xs font-bold "+(motion===key?"border-cyan-300 bg-cyan-300 text-black":"border-white/15 bg-white/5 text-white")}>{motion===key?"■ ":"▶ "}{label}</button>)}</div>
        <p className="mt-2 text-[10px] text-white/40">{motion?"Preset aktif: "+motion+". Tekan tombol yang sama untuk berhenti.":"Pilih preset untuk melihat gerakan otomatis."}</p><div className="my-4 border-t border-white/10 pt-4"></div>
        <div className="mb-5 rounded-xl border border-cyan-300/20 bg-cyan-300/[.04] p-3">
          <div className="flex items-center justify-between gap-2"><h2 className="font-bold">Timeline IK terpadu</h2><span className="text-[10px] text-cyan-200">{timeline.length} keyframe</span></div>
          <p className="mt-1 text-[11px] text-white/45">Simpan pose sendi aktual, lalu putar interpolasi antar-keyframe pada rig karakter.</p>
          <label className="mt-3 block text-xs text-white/60">Waktu: {timelineTime.toFixed(2)} detik<input type="range" min="0" max="10" step=".05" value={timelineTime} onChange={e=>{setTimelinePlaying(false);setMotion("");setTimelineTime(Number(e.target.value));}} className="mt-2 w-full accent-cyan-300"/></label>
          <div className="mt-3 flex flex-wrap gap-2"><button onClick={saveTimelineKey} className="rounded-lg bg-cyan-300 px-3 py-2 text-xs font-black text-black">＋ Simpan keyframe</button><button onClick={()=>{setMotion("");setTimelinePlaying(true);}} disabled={timeline.length<1} className="rounded-lg border border-white/15 px-3 py-2 text-xs font-bold disabled:opacity-30">▶ Putar timeline</button><button onClick={()=>setTimelinePlaying(false)} className="rounded-lg border border-white/15 px-3 py-2 text-xs font-bold">Ⅱ Jeda</button><button onClick={exportTimeline} disabled={!timeline.length} className="rounded-lg border border-white/15 px-3 py-2 text-xs font-bold disabled:opacity-30">Ekspor animasi</button></div>
          <div className="mt-3 space-y-1">{[...timeline].sort((a,b)=>a.time-b.time).map(k=><div key={k.id} className="flex items-center justify-between rounded-lg bg-black/20 px-2 py-2 text-[11px]"><button onClick={()=>{setTimelinePlaying(false);setTimelineTime(k.time);setTargets(k.targets);setHeadTurn(k.headTurn);setTorsoTurn(k.torsoTurn);}} className="text-cyan-200">◆ {k.time.toFixed(2)}s · pose IK</button><button onClick={()=>removeTimelineKey(k.id)} className="text-red-300">Hapus</button></div>)}</div>
        </div>
        <h2 className="font-bold">Kontrol target IK</h2><p className="mt-1 text-xs text-white/45">Geser target ujung tangan dan kaki. Siku/lutut dihitung otomatis.</p>
        <div className="mt-4 space-y-4">{[['wristL','Target tangan kiri'],['wristR','Target tangan kanan'],['ankleL','Target kaki kiri'],['ankleR','Target kaki kanan']].map(([key,label])=><div key={key} className="rounded-xl border border-white/10 bg-black/20 p-3"><div className="text-xs font-bold">{label}</div>{['x','y'].map(axis=><label key={axis} className="mt-3 block text-[11px] text-white/55"><span className="flex justify-between"><span>{axis.toUpperCase()}</span><b>{Math.round(targets[key][axis]*100)}%</b></span><input type="range" min="0" max="100" value={Math.round(targets[key][axis]*100)} onChange={e=>moveTarget(key,axis,e.target.value)} className="mt-1 w-full accent-cyan-300"/></label>)}</div>)}</div>
        <label className="mt-4 block text-xs text-white/60">Rotasi kepala <b className="float-right text-cyan-200">{headTurn}°</b><input type="range" min="-30" max="30" value={headTurn} onChange={e=>setHeadTurn(Number(e.target.value))} className="mt-2 w-full accent-cyan-300"/></label>
        <label className="mt-4 block text-xs text-white/60">Rotasi badan <b className="float-right text-cyan-200">{torsoTurn}°</b><input type="range" min="-20" max="20" value={torsoTurn} onChange={e=>setTorsoTurn(Number(e.target.value))} className="mt-2 w-full accent-cyan-300"/></label>
        <div className="mt-5 grid grid-cols-2 gap-2"><button onClick={reset} className="rounded-lg border border-white/15 px-3 py-3 text-xs font-bold">Reset pose</button><button onClick={exportPose} className="rounded-lg bg-cyan-300 px-3 py-3 text-xs font-black text-black">Ekspor pose JSON</button></div>
        {message&&<p role="status" className="mt-3 text-xs text-emerald-300">{message}</p>}
      </aside>
    </div>}
    <section className="mt-5 rounded-2xl border border-amber-300/20 bg-amber-300/[.04] p-4"><h2 className="text-sm font-bold text-amber-100">Batas implementasi saat ini</h2><p className="mt-2 text-xs leading-6 text-white/60">Engine ini menerapkan rigid cutout forward kinematics dan solver two-bone IK untuk siku/lutut. Ini bukan mesh skinning elastis: setiap potongan PNG berputar sebagai bagian kaku, belum ada weight painting, deformasi vertex, rekonstruksi piksel tersembunyi, interpolasi keyframe, atau ekspor MP4. Gunakan pose sumber yang netral dan pisahkan 14 bagian dengan akurat.</p></section>
  </div></main>;
}
