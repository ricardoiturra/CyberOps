import argparse
import csv
import hashlib
import importlib
import json
import re
import shutil
import time
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageDraw
from providers.ollama import models
from validators.opencv import validate

ROOT=Path(__file__).resolve().parents[1]
ART=ROOT/'artifacts'

def read(path): return json.loads(Path(path).read_text())
def dump(path,data):
    path=Path(path)
    temporary=path.with_suffix(path.suffix+'.tmp')
    temporary.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    temporary.replace(path)

def event(folder,state,**data):
    with (folder/'events.jsonl').open('a') as f:
        f.write(json.dumps({'time':datetime.now(timezone.utc).isoformat(),'candidate':folder.parent.name,
                            'revision':folder.name,'state':state,**data},ensure_ascii=False)+'\n')
    dump(folder/'state.json',{'state':state})
def state(path): return read(path/'state.json')['state']
def sha(path): return hashlib.sha256(path.read_bytes()).hexdigest()

def generate(candidate,spec,contract,plan,model_metrics,backend,fixture=None,prior=None,targets=None):
    render=importlib.import_module(backend).render
    cfg=contract['classes'][spec['class']]
    base=ART/'candidates'/candidate
    index=0 if prior is None else int(prior.name[1:])+1
    folder=base/f'r{index}'
    folder.mkdir(parents=True)
    w,h=spec['cell']
    m={'cell':spec['cell'],'pivot':spec['pivot'],'directions':spec['directions'],'actions':{}}
    dump(folder/'spec.json',spec); dump(folder/'contract.json',contract)
    dump(folder/'generation.json',{'pipeline_version':1,'contract_version':contract['version'],
         'plan':plan,'model_metrics':model_metrics,'backend':backend,'fixture':fixture})
    t=time.monotonic()
    for action in cfg['required']:
        rule=contract['actions'].get(action,contract['actions']['default'])
        count=rule['frames']
        m['actions'][action]={'variant':action,'frames':count,'frame_ms':[rule['ms']]*count,
                              'loop':rule['loop'],'sheet':action+'.png'}
        raw=folder/('raw-'+action+'.png')
        if prior:
            with Image.open(prior/('raw-'+action+'.png')) as old: sheet=old.convert('RGBA')
        else:
            sheet=Image.new('RGBA',(w*count,h*len(spec['directions'])))
        for row,direction in enumerate(spec['directions']):
            if targets is not None and (action,direction) not in targets and (action,None) not in targets: continue
            for i in range(count):
                image=render(spec,plan,action,row,i,count)
                if fixture=='missing' and (action,direction,i)==('idle','W',3):
                    image=Image.new('RGBA',(w,h))
                if fixture=='shift' and (action,direction,i)==('idle','W',3):
                    offset=Image.new('RGBA',(w,h)); offset.paste(image,(22,0)); image=offset
                sheet.paste(image,(i*w,row*h))
        sheet.save(raw)
    event(folder,'GENERATED',seconds=round(time.monotonic()-t,3),backend=backend,model=model_metrics)
    for clip in m['actions'].values():
        with Image.open(folder/('raw-'+clip['sheet'])) as raw:
            raw.convert('RGBA').save(folder/clip['sheet'])
    dump(folder/'manifest.json',m)
    event(folder,'NORMALIZED',hashes={a:sha(folder/c['sheet']) for a,c in m['actions'].items()})
    result=validate(folder,m,spec,contract)
    dump(folder/'metrics.json',result)
    event(folder,'VALIDATION_FAILED' if result['critical'] or result['major'] else 'AUDIT_PENDING',
          seconds=result['seconds'],scores=result['scores'],critical=result['critical'],major=result['major'])
    if prior:
        previous=read(prior/'metrics.json')
        old={(f['rule'],f['action'],f['direction'],f['frame']) for f in previous['findings'] if f['severity']!='observation'}
        new={(f['rule'],f['action'],f['direction'],f['frame']) for f in result['findings'] if f['severity']!='observation'}
        diff={'resolved':sorted(old-new,key=str),'regressions':sorted(new-old,key=str),'retained':sorted(new&old,key=str)}
        dump(folder/'comparison.json',diff)
        if new and (len(new)>=len(old) or diff['regressions']):
            quarantine(folder,'Sin mejora determinista o con regresiones.')
    return folder

def quarantine(folder,reason):
    event(folder,'QUARANTINED',reason=reason)
    destination=ART/'quarantine'/folder.parent.name/folder.name
    destination.parent.mkdir(parents=True,exist_ok=True)
    shutil.copytree(folder,destination)

def bundle(folder):
    dest=ART/'blind'/folder.parent.name/folder.name
    dest.mkdir(parents=True,exist_ok=False)
    for file in ('manifest.json','spec.json','contract.json','metrics.json'):
        shutil.copy2(folder/file,dest/file)
    shutil.copytree(folder/'evidence',dest/'evidence')
    m=read(folder/'manifest.json')
    w,h=m['cell']
    overview=Image.new('RGB',(w*4,h*4),'#272a37')
    draw=ImageDraw.Draw(overview)
    for j,(action,clip) in enumerate(m['actions'].items()):
        shutil.copy2(folder/clip['sheet'],dest/clip['sheet'])
        if j<8:
            with Image.open(folder/clip['sheet']) as img:
                for sample,row in enumerate((1,4)):
                    frame=img.crop((w*3,row*h,w*4,(row+1)*h))
                    x=(j%2*2+sample)*w;y=(j//2)*h
                    overview.paste(frame,(x,y),frame)
                    draw.text((x+5,y+4),action+' '+m['directions'][row],fill='white')
    overview.save(dest/'overview.png')
    return dest

def ingest(folder,audit):
    if state(folder)!='AUDIT_PENDING': raise ValueError('El candidato debe superar primero la validación.')
    if audit['verdict'] not in ('pass','reject'): raise ValueError('Dictamen inválido.')
    fields={'id','rule','action','frame','direction','evidence','severity','confidence','recommendation'}
    if any(not fields <= set(f) or f['severity'] not in ('critical','major','observation') or
           not 0<=f['confidence']<=1 for f in audit['findings']):
        raise ValueError('Hallazgo incompleto.')
    for key in ('anatomy','aesthetic'):
        if not 0<=audit['scores'][key]<=100: raise ValueError('Puntuación fuera de rango.')
    reject=audit['verdict']=='reject' or any(f['severity'] in ('critical','major') for f in audit['findings'])
    dump(folder/'audit.json',audit)
    event(folder,'ADVERSARIAL_REJECTED' if reject else 'HUMAN_REVIEW_PENDING',
          scores=audit['scores'],source=audit['source'],findings=len(audit['findings']))

def repair(folder):
    if state(folder) not in ('ADVERSARIAL_REJECTED','VALIDATION_FAILED','CORRECTION_PENDING'):
        raise ValueError('No hay una corrección pendiente.')
    if int(folder.name[1:])>=3:
        quarantine(folder,'Tres ciclos agotados.')
        return folder
    cfg=read(folder/'generation.json')
    metrics=read(folder/'metrics.json')
    findings=metrics['findings']+(read(folder/'audit.json')['findings'] if (folder/'audit.json').exists() else [])
    human=folder/'human.json'
    if human.exists() and read(human).get('decision')=='correct':
        findings+=read(human).get('findings',[])
    confirmed=[f for f in findings if f['severity']!='observation']
    targets={(f['action'],f['direction']) for f in confirmed}
    if any('acciones' in f['rule'] and f['action'] in ('build_start','interrupt') for f in confirmed):
        targets.update({('build_start',None),('build_end',None),('interrupt',None)})
    dump(folder/'corrections.json',confirmed)
    event(folder,'CORRECTION_PENDING',targets=sorted(targets,key=str))
    if not targets or not (cfg['fixture'] or any(f['rule']=='clipping_border' or f['action'] in ('build_start','build_end','interrupt','build') for f in confirmed)):
        quarantine(folder,'El backend procedural carece de una transformación para este hallazgo.')
        return folder
    return generate(folder.parent.name,read(folder/'spec.json'),read(folder/'contract.json'),
                    cfg['plan'],cfg['model_metrics'],cfg['backend'],prior=folder,targets=targets)

def review(folder,decision,notes,action=None,direction=None):
    if state(folder)!='HUMAN_REVIEW_PENDING': raise ValueError('Pendiente de superar las validaciones y la auditoría.')
    if decision not in ('approve','reject','correct') or not notes.strip():
        raise ValueError('Decisión inválida o nota vacía.')
    findings=[]
    if decision=='correct':
        manifest=read(folder/'manifest.json')
        if action not in manifest['actions'] or direction not in manifest['directions']:
            raise ValueError('Indica la acción y la dirección de la corrección.')
        findings=[{'rule':'human_request','action':action,'direction':direction,'severity':'major',
                   'evidence':notes,'recommendation':notes}]
    dump(folder/'human.json',{'decision':decision,'notes':notes,'findings':findings})
    event(folder,{'approve':'HUMAN_APPROVED','reject':'HUMAN_REJECTED','correct':'CORRECTION_PENDING'}[decision],notes=notes)

def promote(folder):
    if state(folder)!='HUMAN_APPROVED' or read(folder/'human.json')['decision']!='approve':
        raise ValueError('La promoción requiere aprobación humana.')
    normalized=next(row for row in map(json.loads,(folder/'events.jsonl').read_text().splitlines()) if row['state']=='NORMALIZED')
    for action,clip in read(folder/'manifest.json')['actions'].items():
        if sha(folder/clip['sheet'])!=normalized['hashes'][action]: raise ValueError('Artefacto modificado después de validar.')
    dest=ART/'approved'/folder.parent.name/folder.name
    dest.parent.mkdir(parents=True,exist_ok=True)
    shutil.copytree(folder,dest)
    event(dest,'PRODUCTION_READY',source=str(folder.relative_to(ART)))
    event(folder,'PRODUCTION_READY',destination=str(dest.relative_to(ART)))
    return dest

def main():
    parser=argparse.ArgumentParser()
    sub=parser.add_subparsers(dest='cmd',required=True)
    sub.add_parser('models')
    gen=sub.add_parser('generate')
    gen.add_argument('name');gen.add_argument('--seed',type=int,default=1);gen.add_argument('--plan',type=Path)
    gen.add_argument('--backend',default='providers.procedural')
    gen.add_argument('--fixture',choices=['missing','shift'])
    gen.add_argument('--spec',type=Path,default=ROOT/'technical-specs/constructor.json')
    for cmd in ('bundle','audit','repair','promote'):
        p=sub.add_parser(cmd);p.add_argument('folder',type=Path)
        if cmd=='audit': p.add_argument('report',type=Path)
    p=sub.add_parser('report');p.add_argument('output',type=Path)
    args=parser.parse_args()
    if args.cmd=='models': print(json.dumps(models(),indent=2));return
    if args.cmd=='generate':
        if not re.fullmatch(r'[a-z0-9][a-z0-9_-]{0,60}',args.name): raise ValueError('Identificador inválido.')
        spec=read(args.spec)
        if args.plan:
            saved=read(args.plan);plan,metrics=saved['design'],saved['metrics']
        else:
            from orchestrator.director import direct
            plan,metrics=direct(spec,args.seed)
        print(generate(args.name,spec,read(ROOT/'contracts/classes.json'),plan,metrics,args.backend,args.fixture))
    elif args.cmd=='report':
        with args.output.open('w',newline='') as f:
            writer=csv.writer(f);writer.writerow(['candidate','revision','state','critical','major','validation_seconds'])
            for m in sorted((ART/'candidates').glob('*/*/metrics.json')):
                r=read(m);writer.writerow([m.parent.parent.name,m.parent.name,state(m.parent),r['critical'],r['major'],r['seconds']])
    elif args.cmd=='bundle': print(bundle(args.folder))
    elif args.cmd=='audit': ingest(args.folder,read(args.report))
    elif args.cmd=='repair': print(repair(args.folder))
    elif args.cmd=='promote': print(promote(args.folder))

if __name__=='__main__': main()
