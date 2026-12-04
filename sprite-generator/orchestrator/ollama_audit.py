"""Text-only blind audit when the Ollama model cannot inspect PNGs."""
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image
from providers.ollama import chat
from orchestrator.pipeline import dump,read

def descriptors(folder):
    spec=read(folder/'spec.json')
    manifest=read(folder/'manifest.json')
    width,height=spec['cell']
    action,clip=next(iter(manifest['actions'].items()))
    with Image.open(folder/clip['sheet']) as image:
        whole=np.array(image.convert('RGBA'))
    counts=[]
    partial=0
    abrupt=0
    biggest_color=0
    maximum_centroid=0
    for j in range(8):
        previous=None
        for i in range(8):
            frame=whole[j*height:(j+1)*height,i*width:(i+1)*width]
            mask=frame[:,:,3]>0
            count=int(mask.sum())
            counts.append(count)
            partial+=int(((frame[:,:,3]>0)&(frame[:,:,3]<255)).sum())
            if count:
                coords=np.argwhere(mask)
                pos=coords.mean(0)
                color=frame[mask][:,:3].astype(float).mean(0)
                if previous:
                    old,old_color,old_count=previous
                    maximum_centroid=max(maximum_centroid,float(np.linalg.norm(pos-old)))
                    biggest_color=max(biggest_color,float(np.linalg.norm(color-old_color)))
                    abrupt=max(abrupt,abs(count-old_count))
                previous=(pos,color,count)
    return {'case':folder.name,'action':action,'alpha_partial_pixels':partial,'smallest_area':min(counts),
            'largest_area':max(counts),'max_area_change':abrupt,'max_color_distance':round(biggest_color,1),
            'max_centroid_shift':round(maximum_centroid,1)}

def audit(folders):
    cases=[descriptors(folder) for folder in folders]
    ids=[case['case'] for case in cases]
    schema={'type':'object','required':ids,'additionalProperties':False,
            'properties':{case:{'type':'boolean'} for case in ids}}
    prompt=('Audit original procedural sprite sheets from blind numeric descriptions. '
            'Return true for a confirmed defect, false otherwise. Required: frames must not be blank; '
            'binary alpha only; abrupt centroid shifts in idle over 5 pixels violate spatial stability; '
            'large abrupt palette or size changes in idle can indicate defects. Hit may change abruptly. '
            'Report only the JSON object keyed by case. Data: '+json.dumps(cases))
    verdicts,metrics=chat(prompt,schema,num_predict=2600)
    if set(verdicts)!=set(ids) or any(type(x) is not bool for x in verdicts.values()):
        raise ValueError('Dictamen incompleto de Ollama.')
    return {'verdicts':verdicts,'metrics':metrics,'method':'blind descriptors with Pillow/NumPy; no visual input'}

if __name__=='__main__':
    result=audit(sorted(Path(sys.argv[1]).glob('case-*')))
    dump(Path(sys.argv[2]),result)
    print(json.dumps(result,indent=2))
