const el=id=>document.getElementById(id);
const options=(element,items)=>element.replaceChildren(...items.map(([id,label])=>new Option(label,id)));
const actionNames={idle:'Reposo',move:'Marcha',build_start:'Inicio de construcción',build:'Construcción',
  build_end:'Fin de construcción',interrupt:'Interrupción',hit:'Daño',destroy:'Destrucción',fire:'Disparo'};
const images=new Map();
const path=id=>'/r/'+id;
const read=async url=>{
  const response=await fetch(url);
  if(!response.ok) throw Error('No se pudo cargar '+url);
  return response.json();
};
async function room(){
  const list=await read('/candidates');
  const versions=list.map(item=>[item.candidate+'/'+item.revision,
    item.candidate+' '+item.revision+' · '+item.state]);
  if(!versions.length) throw Error('Crea un candidato para iniciar la revisión.');
  options(el('candidate'),versions);
  options(el('comparison'),[['','Sin comparación'],...versions]);
  const ready=list.find(item=>item.state==='HUMAN_REVIEW_PENDING') ?? list.at(-1);
  el('candidate').value=ready.candidate+'/'+ready.revision;
  let current,comparison,playing=true,rotating=false,frame=0,elapsed=0,angleTime=0,previous=0,queued='',request=0;
  function img(id,clip){
    const route=path(id)+'/'+clip.sheet;
    if(!images.has(route)){const image=new Image();image.src=route;images.set(route,image);}
    return images.get(route);
  }
  function setState(value){
    el('review-state').textContent=value;
    for(const button of el('review').querySelectorAll('button')) button.disabled=value!=='HUMAN_REVIEW_PENDING';
  }
  async function update(){
    const id=el('candidate').value;
    const stamp=++request;
    const [manifest,validation,record,audit]=await Promise.all([
      read(path(id)+'/manifest.json'),read(path(id)+'/metrics.json'),read(path(id)+'/state.json'),
      read(path(id)+'/audit.json').catch(()=>null),
    ]);
    if(stamp!==request)return;
    current={id,manifest};
    options(el('action'),Object.keys(manifest.actions).map(a=>[a,actionNames[a]??a]));
    options(el('transition'),[['','Sin transición'],...Object.keys(manifest.actions).map(a=>[a,actionNames[a]??a])]);
    options(el('direction'),manifest.directions.map(d=>[d,d]));
    frame=0;elapsed=0;queued='';
    setState(record.state);
    el('scores').textContent='OpenCV: '+validation.critical+' críticos, '+validation.major+' mayores. '+(audit?'Codex: '+audit.verdict:'Auditoría pendiente');
    el('metrics').textContent=JSON.stringify({puntuaciones:validation.scores,auditor:audit,openCV:validation.findings,
      transiciones:validation.state_transitions,medidas:validation.actions},null,2);
    el('evidence').replaceChildren(...validation.findings.filter(f=>f.file).map(f=>{
      const link=document.createElement('a');
      link.href=path(id)+'/'+f.file;
      link.target='_blank';link.rel='noopener';
      link.textContent=f.action+' '+f.direction+' '+f.frame;
      return link;
    }));
  }
  el('candidate').onchange=()=>update().catch(error=>el('status').textContent=error.message);
  el('comparison').onchange=async ()=>{
    const id=el('comparison').value;
    try {
      const manifest=id ? await read(path(id)+'/manifest.json') : null;
      if(el('comparison').value===id) comparison=manifest ? {id,manifest} : null;
    } catch(error){ el('status').textContent=error.message; }
  };
  const play=value=>{playing=value;el('play').textContent=playing?'Pausar':'Reproducir';};
  el('play').onclick=()=>play(!playing);
  el('rotate').onclick=()=>{rotating=!rotating;el('rotate').setAttribute('aria-pressed',String(rotating));};
  el('action').onchange=()=>{frame=0;elapsed=0;queued='';};
  el('run').onclick=()=>{frame=0;elapsed=0;queued=el('transition').value;play(true);};
  function step(by) {
    const count=current.manifest.actions[el('action').value].frames;
    frame=(frame+by+count)%count;
    elapsed=0;play(false);
  }
  el('prev').onclick=()=>step(-1);el('next').onclick=()=>step(1);
  const context=canvas=>{
    const ctx=canvas.getContext('2d');
    ctx.imageSmoothingEnabled=false;
    ctx.fillStyle=el('background').value;
    ctx.fillRect(0,0,256,256);
    return ctx;
  };
  function draw(ctx,record,opacity){
    const m=record.manifest,clip=m.actions[el('action').value];
    const row=m.directions.indexOf(el('direction').value);
    if(!clip||row<0)return;
    const bitmap=img(record.id,clip);
    if(!bitmap.complete||!bitmap.naturalWidth)return;
    const [w,h]=m.cell;
    const zoom=Number(el('zoom').value)*Math.min(1,200/Math.max(w,h));
    const x=128-m.pivot[0]*zoom,y=188-m.pivot[1]*zoom;
    ctx.globalAlpha=opacity;
    ctx.drawImage(bitmap,Math.min(frame,clip.frames-1)*w,row*h,w,h,x,y,w*zoom,h*zoom);
    ctx.globalAlpha=1;
    if(el('anchor').checked){
      ctx.strokeStyle='#ffb955';ctx.beginPath();ctx.moveTo(119,188);ctx.lineTo(137,188);
      ctx.moveTo(128,179);ctx.lineTo(128,197);ctx.stroke();
    }
  }
  function tick(now){
    const delta=Math.min(50,now-previous);previous=now;
    if(rotating){
      angleTime+=delta;
      if(angleTime>=650){angleTime-=650;el('direction').selectedIndex=(el('direction').selectedIndex+1)%el('direction').length;}
    }
    const clip=current.manifest.actions[el('action').value];
    if(playing){
      elapsed+=delta*el('speed').valueAsNumber;
      if(elapsed>=clip.frame_ms[frame]){
        elapsed-=clip.frame_ms[frame];frame++;
        if(frame===clip.frames){
          if(queued){el('action').value=queued;queued='';frame=0;}
          else if(clip.loop)frame=0;
          else{frame=clip.frames-1;play(false);}
        }
      }
    }
    el('frame').value='Fotograma '+(frame+1)+' / '+current.manifest.actions[el('action').value].frames;
    const left=context(el('left'));
    draw(left,current,1);
    if(comparison&&el('overlay').checked)draw(left,comparison,.5);
    el('right').hidden=!comparison||el('overlay').checked;
    if(!el('right').hidden)draw(context(el('right')),comparison,1);
    requestAnimationFrame(tick);
  }
  el('review').onsubmit=async event=>{
    event.preventDefault();
    const [candidate,revision]=current.id.split('/');
    try{
      const response=await fetch('/review',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({candidate,revision,decision:event.submitter.value,notes:el('notes').value,
          action:el('action').value,direction:el('direction').value})});
      const result=await response.json();
      if(!response.ok)throw Error(result.error);
      setState(result.state);el('status').textContent='Decisión registrada.';el('review').reset();
    }catch(error){el('status').textContent=error.message;}
  };
  await update();
  requestAnimationFrame(tick);
}
room().catch(error=>el('status').textContent=error.message);
