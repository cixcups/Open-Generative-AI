'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

const DB = 'bang-stick-rig-blueprints';
const REQUIRED = ['head','torso','upperArmL','lowerArmL','gloveL','upperArmR','lowerArmR','gloveR','upperLegL','lowerLegL','shoeL','upperLegR','lowerLegR','shoeR'];
const W = 1080, H = 1920, FPS = 30, DURATION = 15;
const clone = p => ({ x:p.x, y:p.y });
const dist = (a,b) => Math.hypot(b.x-a.x,b.y-a.y);
const angle = (a,b) => Math.atan2(b.y-a.y,b.x-a.x);
function solve(root,target,l1,l2,bend) {
  const dx=target.x-root.x,dy=target.y-root.y,d=Math.hypot(dx,dy)||.0001;
  const min=Math.abs(l1-l2)+.001,max=Math.max(min,l1+l2-.001),c=Math.max(min,Math.min(max,d));
  const along=(l1*l1-l2*l2+c*c)/(2*c),height=Math.sqrt(Math.max(0,l1*l1-along*along)),s=bend<0?-1:1;
  return {x:root.x+dx/d*along-dy/d*height*s,y:root.y+dy/d*along+dx/d*height*s};
}
function openDb() {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB,2);
    req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error);
  });
}
async function loadLocal() {
  const db=await openDb();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(['rigs','meshes'],'readonly');
    const a=tx.objectStore('rigs').getAll(),b=tx.objectStore('meshes').getAll();
    tx.oncomplete=()=>{db.close();resolve({rigs:a.result||[],meshes:b.result||[]});};
    tx.onerror=()=>{db.close();reject(tx.error);};
  });
}
function paintBackground(ctx,t) {
  const g=ctx.createLinearGradient(0,0,W,H);
  g.addColorStop(0,'#080d20');g.addColorStop(.52,'#17233d');g.addColorStop(1,'#05070e');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  const glow=ctx.createRadialGradient(W*.72,H*.28,20,W*.72,H*.28,850);
  glow.addColorStop(0,'rgba(80,125,190,.30)');glow.addColorStop(1,'rgba(20,35,70,0)');
  ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
  ctx.save();ctx.globalAlpha=.2;ctx.strokeStyle='#a8c4e8';ctx.lineWidth=2;
  for(let i=0;i<12;i++){const x=((i*137+Math.sin(t*.15+i)*22)%W+W)%W;const y=(i*211)%H;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-12,y+70);ctx.stroke();}
  ctx.restore();
  const floor=ctx.createLinearGradient(0,H*.72,0,H);
  floor.addColorStop(0,'rgba(8,12,22,0)');floor.addColorStop(1,'rgba(1,3,8,.9)');
  ctx.fillStyle=floor;ctx.fillRect(0,H*.7,W,H*.3);
}
function drawImage(ctx,img,layer,basePivot,newPivot,rotation,scale,ox,oy) {
  if(!img||!layer)return;
  ctx.save();
  ctx.translate(newPivot.x-basePivot.x,newPivot.y-basePivot.y);
  ctx.translate(basePivot.x,basePivot.y);ctx.rotate(rotation);ctx.translate(-basePivot.x,-basePivot.y);
  ctx.drawImage(img,ox+(layer.left??0)*scale,oy+(layer.top??0)*scale,layer.width*scale,layer.height*scale);
  ctx.restore();
}
function drawCharacter(ctx,rig,layers,images,t) {
  const iw=rig.width,ih=rig.height,scale=Math.min(760/iw,1120/ih);
  const ox=W*.5-iw*scale*.5,oy=H*.54-ih*scale*.5;
  const P=Object.fromEntries(Object.entries(rig.points).map(([k,v])=>[k,{x:ox+v.x*iw*scale,y:oy+v.y*ih*scale}]));
  const s=Math.sin(t*Math.PI*2*1.15),c=Math.cos(t*Math.PI*2*1.15);
  const amp=.045;
  const targets={wristL:{x:P.wristL.x+iw*scale*amp*s,y:P.wristL.y+ih*scale*.025*(1-c)},wristR:{x:P.wristR.x-iw*scale*amp*s,y:P.wristR.y-ih*scale*.035*Math.max(0,s)},ankleL:{x:P.ankleL.x-iw*scale*amp*s,y:P.ankleL.y-ih*scale*.04*Math.max(0,s)},ankleR:{x:P.ankleR.x+iw*scale*amp*s,y:P.ankleR.y-ih*scale*.04*Math.max(0,-s)}};
  const pose={};
  for(const side of ['L','R']){
    const ar=P['shoulder'+side],am=P['elbow'+side],ae=P['wrist'+side],at=targets['wrist'+side];
    const lr=P.hip,lm=P['knee'+side],le=P['ankle'+side],lt=targets['ankle'+side];
    const elbow=solve(ar,at,dist(ar,am),dist(am,ae),side==='L'?-1:1);
    const knee=solve(lr,lt,dist(lr,lm),dist(lm,le),side==='L'?-1:1);
    pose['arm'+side]={elbow,target:at,upper:angle(ar,elbow)-angle(ar,am),lower:angle(elbow,at)-angle(am,ae)};
    pose['leg'+side]={knee,target:lt,upper:angle(lr,knee)-angle(lr,lm),lower:angle(knee,lt)-angle(lm,le)};
  }
  const layerBy=Object.fromEntries(layers.map(l=>[l.key,l]));
  const turn=t*Math.PI*2;
  ctx.save();ctx.translate(Math.sin(turn)*5,Math.abs(Math.sin(turn*2))*(-9));
  ctx.save();ctx.globalAlpha=.38;ctx.filter='blur(28px)';ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(W*.5,H*.84,190,36,0,0,Math.PI*2);ctx.fill();ctx.restore();
  drawImage(ctx,images.torso,layerBy.torso,P.hip,P.hip,Math.sin(turn)*.025,scale,ox,oy);
  for(const side of ['L','R']){
    const q=pose['leg'+side];
    drawImage(ctx,images['upperLeg'+side],layerBy['upperLeg'+side],P.hip,P.hip,q.upper,scale,ox,oy);
    drawImage(ctx,images['lowerLeg'+side],layerBy['lowerLeg'+side],P['knee'+side],q.knee,q.lower,scale,ox,oy);
    drawImage(ctx,images['shoe'+side],layerBy['shoe'+side],P['ankle'+side],q.target,q.lower,scale,ox,oy);
  }
  for(const side of ['L','R']){
    const q=pose['arm'+side];
    drawImage(ctx,images['upperArm'+side],layerBy['upperArm'+side],P['shoulder'+side],P['shoulder'+side],q.upper,scale,ox,oy);
    drawImage(ctx,images['lowerArm'+side],layerBy['lowerArm'+side],P['elbow'+side],q.elbow,q.lower,scale,ox,oy);
    drawImage(ctx,images['glove'+side],layerBy['glove'+side],P['wrist'+side],q.target,q.lower,scale,ox,oy);
  }
  drawImage(ctx,images.head,layerBy.head,P.neck,P.neck,Math.sin(turn*.5)*.035,scale,ox,oy);
  ctx.restore();
}
export default function RendererPage() {
  const canvasRef=useRef(null),rafRef=useRef(0),recorderRef=useRef(null),streamRef=useRef(null);
  const [rigs,setRigs]=useState([]),[meshes,setMeshes]=useState([]);
  const [rigId,setRigId]=useState(''),[meshId,setMeshId]=useState('');
  const [rig,setRig]=useState(null),[mesh,setMesh]=useState(null),[images,setImages]=useState({});
  const [status,setStatus]=useState('Memeriksa aset lokal…'),[ready,setReady]=useState(false),[recording,setRecording]=useState(false);
  const [elapsed,setElapsed]=useState(0),[error,setError]=useState('');
  useEffect(()=>{loadLocal().then(({rigs:r,meshes:m})=>{setRigs(r);setMeshes(m);const rr=r.find(x=>x.style==='2D'&&x.points?.shoulderL&&x.points?.wristL);const mm=m.find(x=>x.extractedLayers?.length);if(rr)setRigId(rr.id);if(mm)setMeshId(mm.id);if(!rr||!mm)setStatus('Aset lokal belum lengkap.');}).catch(e=>{setError(e.message||'Gagal membaca IndexedDB.');setStatus('Gagal membaca aset.');});},[]);
  useEffect(()=>{setRig(rigs.find(x=>x.id===rigId)||null);},[rigs,rigId]);
  useEffect(()=>{setMesh(meshes.find(x=>x.id===meshId)||null);},[meshes,meshId]);
  useEffect(()=>{
    let cancelled=false;const urls={},loaded={};
    async function run(){
      if(!mesh?.extractedLayers?.length){setImages({});setReady(false);return;}
      try{
        for(const layer of mesh.extractedLayers){if(!layer.blob)continue;const url=URL.createObjectURL(layer.blob);urls[layer.key]=url;const img=new Image();img.src=url;await img.decode();loaded[layer.key]=img;}
        if(cancelled)return;setImages(loaded);
        const missing=REQUIRED.filter(k=>!loaded[k]);
        if(missing.length){setError('Layer belum lengkap: '+missing.join(', '));setReady(false);}
        else if(!rig||rig.width!==mesh.dimensions?.width||rig.height!==mesh.dimensions?.height){setError('Rig dan mesh harus memakai gambar sumber dan dimensi yang sama.');setReady(false);}
        else {setError('');setReady(true);setStatus('Aset siap. Preview animasi aktif.');}
      }catch(e){if(!cancelled){setError(e.message||'Gagal memuat PNG layer.');setReady(false);}}
    }
    run();return()=>{cancelled=true;Object.values(urls).forEach(URL.revokeObjectURL);};
  },[mesh,rig]);
  useEffect(()=>{
    if(!ready||!rig)return;
    const canvas=canvasRef.current,ctx=canvas?.getContext('2d');if(!ctx)return;
    let start=performance.now();
    const draw=now=>{const t=(now-start)/1000;paintBackground(ctx,t);drawCharacter(ctx,rig,mesh.extractedLayers,images,t);rafRef.current=requestAnimationFrame(draw);};
    rafRef.current=requestAnimationFrame(draw);return()=>cancelAnimationFrame(rafRef.current);
  },[ready,rig,mesh,images]);
  useEffect(()=>()=>{if(recorderRef.current?.state==='recording')recorderRef.current.stop();streamRef.current?.getTracks().forEach(t=>t.stop());},[]);
  async function exportWebm(){
    const canvas=canvasRef.current;
    if(!ready||!canvas||recording)return;
    const mime=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));
    if(!mime){setError('Browser ini tidak mendukung ekspor WebM melalui MediaRecorder.');return;}
    const stream=canvas.captureStream(FPS);streamRef.current=stream;
    const chunks=[];const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:12000000});recorderRef.current=recorder;
    recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};
    recorder.onstop=()=>{const blob=new Blob(chunks,{type:'video/webm'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='BangStick_Test_15s_1080x1920.webm';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);stream.getTracks().forEach(t=>t.stop());setRecording(false);setElapsed(DURATION);setStatus('WebM selesai dibuat.');};
    recorder.start(500);setRecording(true);setElapsed(0);setStatus('Merekam 15 detik…');
    const started=performance.now();
    const timer=()=>{const seconds=(performance.now()-started)/1000;setElapsed(Math.min(DURATION,seconds));if(seconds>=DURATION){recorder.stop();return;}requestAnimationFrame(timer);};
    requestAnimationFrame(timer);
  }
  const compatible=!!(rig&&mesh&&rig.width===mesh.dimensions?.width&&rig.height===mesh.dimensions?.height);
  return <main className="min-h-screen bg-[#080a10] text-white"><div className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
    <nav className="flex flex-wrap gap-4 text-xs font-semibold text-cyan-300"><a href="/animation-studio">← Animation Studio</a><a href="/animation-studio/rigging/skinning">Skinning & IK</a><a href="/animation-studio/rigging/extract">Layer Extraction</a></nav>
    <header className="mt-7"><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Bang Stick AI Studio · Render Lab</p><h1 className="mt-2 text-3xl font-black sm:text-4xl">2D Animation Renderer</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-white/60">Renderer uji berbasis aset resmi yang tersimpan di browser ini. Preview vertikal 1080×1920, 30 FPS; ekspor klip WebM 15 detik tanpa narasi.</p></header>
    <section className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="rounded-2xl border border-white/10 bg-[#111620] p-3 sm:p-4"><div className="mx-auto max-w-[360px] overflow-hidden rounded-xl border border-white/10 bg-black"><canvas ref={canvasRef} width={W} height={H} className="block h-auto w-full" /></div><p className="mt-3 text-center text-[11px] text-white/45">Preview real-time · 9:16 · 1080×1920 · 30 FPS</p></div>
      <aside className="rounded-2xl border border-white/10 bg-[#111620] p-4">
        <h2 className="font-bold">Aset karakter resmi 2D</h2>
        <label className="mt-4 block text-xs text-white/60">Rig<select value={rigId} onChange={e=>setRigId(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 p-3 text-sm text-white"><option value="">Pilih rig…</option>{rigs.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <label className="mt-3 block text-xs text-white/60">Mesh + 14 layer<select value={meshId} onChange={e=>setMeshId(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 p-3 text-sm text-white"><option value="">Pilih layer…</option>{meshes.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <div className="mt-4 rounded-xl border border-white/10 bg-black/20 p-3 text-xs leading-5 text-white/65"><p>Rig dan mesh: {compatible?'dimensi cocok':'belum cocok'}</p><p>Layer tersedia: {Object.keys(images).length}/14</p><p>Ekspor: WebM · 15 detik · tanpa audio</p></div>
        {error&&<p role="alert" className="mt-3 text-xs leading-5 text-red-300">{error}</p>}
        <p role="status" className="mt-3 text-xs text-cyan-200">{status}</p>
        <button disabled={!ready||recording} onClick={exportWebm} className="mt-4 w-full rounded-xl bg-cyan-300 px-4 py-3 text-sm font-black text-black disabled:opacity-30">{recording?'Merekam '+elapsed.toFixed(1)+' / 15 dtk':'Ekspor klip uji WebM 15 detik'}</button>
        {recording&&<div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-cyan-300" style={{width:(elapsed/DURATION*100)+'%'}}/></div>}
        <p className="mt-3 text-[11px] leading-5 text-white/40">MP4 belum dibuat di browser. Setelah WebM berhasil, konversi MP4 dapat dijalankan pada tahap berikutnya. Hasil tetap perlu diperiksa untuk celah sambungan dan kualitas gerak.</p>
      </aside>
    </section>
    <section className="mt-5 rounded-2xl border border-amber-300/20 bg-amber-300/[.04] p-4"><h2 className="text-sm font-bold text-amber-100">Penting sebelum uji</h2><p className="mt-2 text-xs leading-6 text-white/60">Aset rig dan 14 PNG layer tersimpan di IndexedDB perangkat/browser, bukan di GitHub. Buka aplikasi dari browser dan perangkat yang sama tempat aset dibuat. Jika data browser dihapus atau berpindah perangkat, aset perlu dimasukkan ulang. Renderer ini memakai cutout kaku dan IK dasar; belum memperbaiki piksel tubuh yang tertutup pada gambar sumber.</p></section>
  </div></main>;
}
