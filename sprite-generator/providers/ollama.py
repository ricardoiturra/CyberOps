import json
import os
import time
from urllib.request import Request, urlopen

ENDPOINT=os.getenv('OLLAMA_HOST','http://localhost:11434').rstrip('/')
TIMEOUT=float(os.getenv('OLLAMA_TIMEOUT','120'))

def request(path,data=None):
    body=json.dumps(data).encode() if data is not None else None
    req=Request(ENDPOINT+path,body,{'Content-Type':'application/json'})
    with urlopen(req,timeout=TIMEOUT) as response:
        return json.load(response)

def models():
    result=[]
    for entry in request('/api/tags')['models']:
        caps=entry.get('capabilities')
        if not caps:
            caps=request('/api/show',{'model':entry['name']}).get('capabilities',[])
        result.append({'name':entry['name'],'capabilities':caps,'digest':entry.get('digest')})
    return result

def model():
    configured=os.getenv('OLLAMA_MODEL')
    selected=next((m for m in models() if 'completion' in m['capabilities'] and
                  (m['name']==configured if configured else 'deepseek' in m['name'].lower())),None)
    if not selected:
        raise RuntimeError('Instala DeepSeek en Ollama o selecciona un modelo de texto mediante OLLAMA_MODEL.')
    return selected

def chat(prompt,schema,images=None,num_predict=768):
    selected=model()
    if images and 'vision' not in selected['capabilities']:
        raise RuntimeError('El modelo seleccionado no admite imágenes.')
    message={'role':'user','content':prompt}
    if images: message['images']=images
    t=time.monotonic()
    data=request('/api/chat',{'model':selected['name'],'stream':False,'format':schema,
        'think':False,'options':{'temperature':0,'num_predict':num_predict},'messages':[message]})
    metrics={'model':selected,'seconds':round(time.monotonic()-t,3),
             'input_tokens':data.get('prompt_eval_count'),'output_tokens':data.get('eval_count')}
    try:
        return json.loads(data['message']['content']),metrics
    except (ValueError,KeyError) as error:
        raise RuntimeError(f"Ollama no devolvió JSON válido: {metrics}; cierre={data.get('done_reason')}") from error
