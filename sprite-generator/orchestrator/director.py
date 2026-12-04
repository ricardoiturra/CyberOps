import json
import re
from providers.ollama import chat

SCHEMA={'type':'object','additionalProperties':False,
        'required':['shell','steel','light','accent','body_width','tool_length'],
        'properties':{**{key:{'type':'string','pattern':'^#[0-9A-Fa-f]{6}$'} for key in ('shell','steel','light','accent')},
        'body_width':{'type':'integer','minimum':14,'maximum':23},
        'tool_length':{'type':'integer','minimum':10,'maximum':19}}}

def direct(spec,seed):
    plan,metrics=chat('Output a procedural pixel-art design as JSON for this original insect. '
        'Use separate mid-dark shell, steel, light plate and welding accent. The shell should be visibly lighter than #171B29; avoid black and pure RGB primaries. A viable style is slate shell #4A566B, steel #697F89, plate #B3C7C8, amber accent #F5B950. '
        'Candidate seed '+str(seed)+'. Technical brief: '+json.dumps(spec),SCHEMA)
    for key,(low,high) in {'body_width':(14,23),'tool_length':(10,19)}.items():
        if type(plan.get(key)) is not int or not low<=plan[key]<=high:
            raise ValueError('Valor de diseño fuera de contrato: '+key)
    for key in ('shell','steel','light','accent'):
        if not re.fullmatch(r'#[0-9A-Fa-f]{6}',plan.get(key,'')):
            raise ValueError('Color no válido: '+key)
    return plan,metrics
