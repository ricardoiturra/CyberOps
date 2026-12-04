"""Ground truth with editable synthetic defects. No production references are used."""
import argparse
import json
import tempfile
import time
from copy import deepcopy
from pathlib import Path
import numpy as np
from PIL import Image
from orchestrator.pipeline import ROOT, read, dump
from providers.procedural import render
from validators.opencv import validate

def case_image(spec,design,kind):
    w,h=spec['cell']
    image=Image.new('RGBA',(w*8,h*8))
    for row in range(8):
        for i in range(8):
            action='hit' if kind=='legitimate_hit' else 'idle'
            cell=render(spec,design,action,row,i,8)
            if (row,i)==(2,3) or (kind=='bad_cycle' and (row,i)==(2,7)):
                if kind in ('shift','bad_cycle','jump'):
                    shift=Image.new('RGBA',(w,h));shift.paste(cell,(17,8 if kind=='jump' else 0));cell=shift
                elif kind=='missing': cell=Image.new('RGBA',(w,h))
                elif kind=='scale': cell=cell.resize((64,64),Image.Resampling.NEAREST).resize((120,120),Image.Resampling.NEAREST)
                elif kind=='alpha':
                    cell.putalpha(cell.getchannel('A').point(lambda a:120 if a else 0))
                elif kind=='orientation': cell=render(spec,design,action,7,i,8)
                elif kind=='anatomy':
                    array=np.asarray(cell).copy();array[h*3//4:,:w//2]=0;cell=Image.fromarray(array)
                elif kind=='color':
                    rgba=np.asarray(cell).copy();rgba[:,:,:3]=rgba[:,:,:3][:,:,::-1];cell=Image.fromarray(rgba)
            image.paste(cell,(i*w,row*h))
    return image

def scores(rows):
    tp=sum(r['defect'] and r['rejected'] for r in rows);fp=sum(not r['defect'] and r['rejected'] for r in rows)
    fn=sum(r['defect'] and not r['rejected'] for r in rows);tn=len(rows)-tp-fp-fn
    def rate(a,b): return round(a/b,4) if b else None
    return {'tp':tp,'fp':fp,'fn':fn,'tn':tn,'precision':rate(tp,tp+fp),'recall':rate(tp,tp+fn),
            'false_approval_rate':rate(fn,tp+fn),'false_rejection_rate':rate(fp,tn+fp),
            'mean_seconds':round(sum(r['seconds'] for r in rows)/len(rows),4)}

def benchmark(export=None,predictions=None):
    spec=read(ROOT/'technical-specs/constructor.json')
    plan={'shell':'#48525b','steel':'#507577','light':'#cbd6c7','accent':'#ffff93','body_width':16,'tool_length':15}
    contract=read(ROOT/'contracts/classes.json')
    rows=[]
    with tempfile.TemporaryDirectory() as tmp:
        for kind in ('clean','legitimate_hit','shift','missing','scale','alpha','orientation','anatomy','color','bad_cycle','jump'):
            folder=Path(tmp)/kind;folder.mkdir()
            action='hit' if kind=='legitimate_hit' else 'idle'
            patch=deepcopy(contract)
            patch['classes'][spec['class']]['required']=[action]
            rule=patch['actions'].get(action,patch['actions']['default'])
            manifest={**spec,'actions':{action:{'sheet':'clip.png','frames':8,'frame_ms':[rule['ms']]*8,'loop':rule['loop']}}}
            case_image(spec,plan,kind).save(folder/'clip.png')
            result=validate(folder,manifest,spec,patch)
            rows.append({'case':kind,'defect':kind not in ('clean','legitimate_hit'),
                         'rejected':bool(result['critical'] or result['major']),'seconds':result['seconds'],
                         'rules':sorted(set(f['rule'] for f in result['findings']))})
            if export:
                dest=export/f'case-{len(rows):02d}';dest.mkdir(parents=True,exist_ok=True)
                (dest/'clip.png').write_bytes((folder/'clip.png').read_bytes())
                for file,value in [('manifest.json',manifest),('spec.json',spec),('contract.json',patch),('metrics.json',result)]:
                    dump(dest/file,value)
    variants={'C':{'state':'measured','summary':scores(rows)}}
    predictions=predictions or {}
    for key in ('A','B','D'):
        value=predictions.get(key)
        if value is None:
            variants[key]={'state':'not_measured'}
            continue
        if set(value)!=set(r['case'] for r in rows):
            raise ValueError('Faltan dictámenes de '+key)
        measured=[{**r,'rejected':bool(value[r['case']]['rejected']) or (key=='D' and r['rejected']),
                   'seconds':float(value[r['case']]['seconds'])+(r['seconds'] if key=='D' else 0)} for r in rows]
        variants[key]={'state':'measured','summary':scores(measured)}
    return {'cases':rows,'experiments':variants}

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--export',type=Path)
    parser.add_argument('--predictions',type=Path)
    parser.add_argument('--output',type=Path,default=ROOT/'reports/benchmark.json')
    args=parser.parse_args()
    report=benchmark(args.export,read(args.predictions) if args.predictions else None)
    dump(args.output,report)
    assert not report['cases'][0]['rejected']
    assert next(r for r in report['cases'] if r['case']=='missing')['rejected']
    assert next(r for r in report['cases'] if r['case']=='alpha')['rejected']
    print(json.dumps(report['experiments'],indent=2))
