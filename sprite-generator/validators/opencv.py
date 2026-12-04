import hashlib
import time
import cv2
import numpy as np

def validate(folder,manifest,spec,contract):
    t=time.monotonic()
    w,h=spec['cell']
    rows=spec['directions']
    if manifest['directions']!=rows or manifest['cell']!=spec['cell'] or manifest['pivot']!=spec['pivot']:
        raise ValueError('Manifiesto incompatible con la ficha.')
    findings=[]
    metrics={}
    evidence=folder/'evidence'
    evidence.mkdir(exist_ok=True)
    def issue(rule,action,row=None,frame=None,observed=None,severity='major',file=None):
        findings.append({'id':f'cv-{len(findings)+1}','rule':rule,'action':action,'direction':row,
                         'frame':frame,'evidence':observed,'file':file,'severity':severity,'confidence':1})
    def change(a,b):
        ma,mb=a['mask'],b['mask']
        union=np.count_nonzero(ma|mb)
        iou=np.count_nonzero(ma&mb)/max(1,union)
        shift=float(np.linalg.norm(np.subtract(a['centroid'],b['centroid'])))
        return {'iou':round(iou,4),'centroid_shift':round(shift,3),
                'area_ratio':round(b['area']/max(1,a['area']),3),
                'mean_color_delta':round(float(np.linalg.norm(np.subtract(a['mean'],b['mean']))),3)}
    rule=contract['classes'][spec['class']]
    fingerprints={}
    endpoints={}
    for action in rule['required']:
        if action not in manifest['actions']: issue('missing_action',action,severity='critical')
    for action,clip in manifest['actions'].items():
        if action not in set(rule['required']+rule['optional']):
            issue('incompatible_action',action,severity='critical')
        threshold=contract['actions'].get(action,contract['actions']['default'])
        file=folder/clip['sheet']
        sheet=cv2.imread(str(file),cv2.IMREAD_UNCHANGED)
        frames=clip['frames']
        if (sheet is None or sheet.shape!=(h*len(rows),w*frames,4) or frames!=threshold['frames']
                or len(clip['frame_ms'])!=frames or any(ms<=0 for ms in clip['frame_ms'])
                or clip['loop']!=threshold['loop']):
            issue('sheet_geometry_or_timing',action,severity='critical')
            continue
        if action in rule.get('visually_distinct',[]):
            digest=hashlib.sha256(sheet.tobytes()).hexdigest()
            if digest in fingerprints:
                issue('duplicate_action',action,observed={'identical_to':fingerprints[digest]},severity='critical')
            fingerprints[digest]=action
        action_rows=[]
        endpoints[action]={}
        for row,direction in enumerate(rows):
            cells=[]
            for j in range(frames):
                cell=sheet[row*h:(row+1)*h,j*w:(j+1)*w]
                alpha=cell[:,:,3]
                mask=alpha>0
                area=int(mask.sum())
                bbox=cv2.boundingRect(mask.astype(np.uint8))
                if not area:
                    issue('missing_frame',action,direction,j,{'area':0},'critical')
                if np.any((alpha>0)&(alpha<255)):
                    issue('nonbinary_alpha',action,direction,j,{'fraction':float(((alpha>0)&(alpha<255)).mean())})
                if area and (bbox[0]==0 or bbox[1]==0 or bbox[0]+bbox[2]==w or bbox[1]+bbox[3]==h):
                    issue('clipping_border',action,direction,j,{'bbox':bbox},'critical')
                moments=cv2.moments(mask.astype(np.uint8))
                centroid=[moments[k]/area for k in ('m10','m01')] if area else [0,0]
                _,_,components,_=cv2.connectedComponentsWithStats(mask.astype(np.uint8))
                small=int(np.count_nonzero(components[1:,cv2.CC_STAT_AREA]<=2))
                if small: issue('isolated_pixels',action,direction,j,{'components':small},'observation')
                visible=cell[mask][:,:3]
                cells.append({'bbox':bbox,'centroid':centroid,'area':area,
                    'foot_offset':[round(centroid[0]-spec['pivot'][0],2),bbox[1]+bbox[3]-spec['pivot'][1]],
                    'mean':visible.mean(0).tolist() if area else [0,0,0],
                    'components':len(components)-1,'small_components':small,'mask':mask,
                    'hash':hashlib.sha256(cell.tobytes()).hexdigest(),'image':cell[:,:,:3]})
            endpoints[action][direction]=(cells[0],cells[-1])
            transitions=[]
            for j in range(frames if clip['loop'] else frames-1):
                a,b=cells[j],cells[(j+1)%frames]
                values=change(a,b)
                values['duplicate']=a['hash']==b['hash']
                values['pixel_change']=round(float(np.mean(np.any(a['image']!=b['image'],axis=2))),4)
                g=[cv2.cvtColor(c['image'],cv2.COLOR_BGR2GRAY) for c in (a,b)]
                flow=cv2.calcOpticalFlowFarneback(*g,None,.5,2,11,2,5,1.2,0)
                values['flow_median']=round(float(np.median(np.linalg.norm(flow[a['mask']|b['mask']],axis=1))),3) if a['area'] or b['area'] else 0
                transitions.append(values)
                if min(a['area'],b['area']) and (values['iou']<threshold['min_iou'] or values['centroid_shift']>threshold['max_shift']):
                    overlay=np.zeros((h,w,3),np.uint8)
                    overlay[:,:,1]=a['mask']*190
                    overlay[:,:,2]=b['mask']*230
                    p1,p2=(tuple(map(round,c['centroid'])) for c in (a,b))
                    cv2.circle(overlay,p1,3,(255,255,255),1)
                    cv2.arrowedLine(overlay,p1,p2,(255,255,255),1,tipLength=.25)
                    name=f'{action}-{direction}-{j}.png'
                    diff=cv2.absdiff(a['image'],b['image'])
                    cv2.imwrite(str(evidence/name),np.hstack([a['image'],b['image'],overlay,diff]))
                    issue('temporal_continuity',action,direction,j,values,'major','evidence/'+name)
            action_rows.append({'direction':direction,'frames':[{k:v for k,v in c.items() if k not in ('mask','image')} for c in cells],
                                'transitions':transitions,'closure':transitions[-1] if clip['loop'] else None})
        adjacency=[]
        for i,entry in enumerate(action_rows):
            adjacent=action_rows[(i+1)%len(rows)]
            ratios=[b['area']/max(1,a['area']) for a,b in zip(entry['frames'],adjacent['frames'])]
            adjacency.append({'from':entry['direction'],'to':adjacent['direction'],
                              'min_area_ratio':round(min(ratios),3),'max_area_ratio':round(max(ratios),3)})
        metrics[action]={'directions':action_rows,'adjacent':adjacency}
    seams=[]
    for transition in spec.get('transitions',[]):
        source,target=transition['from'],transition['to']
        if source not in endpoints or target not in endpoints: continue
        for direction in rows:
            values=change(endpoints[source][direction][1],endpoints[target][direction][0])
            seams.append({'from':source,'to':target,'direction':direction,**values})
            if values['iou']<transition['min_iou'] or values['centroid_shift']>transition['max_shift']:
                issue('state_transition',target,direction,0,{'from':source,**values},
                      transition.get('severity','observation'))
    critical=sum(f['severity']=='critical' for f in findings)
    major=sum(f['severity']=='major' for f in findings)
    actions_ok=len(set(manifest['actions']) & set(rule['required']))
    return {'seconds':round(time.monotonic()-t,3),'critical':critical,'major':major,'findings':findings,'actions':metrics,'state_transitions':seams,
            'scores':{'technical':max(0,100-25*critical),'contract':round(100*actions_ok/len(rule['required'])),
                      'spatial':max(0,100-5*major),'temporal':max(0,100-8*major),
                      'multidirectional':round(100*len(rows)/8)},
            'score_source':'configured deterministic heuristics, not perceptual scores'}
