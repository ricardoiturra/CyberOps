"""Original parametric artwork. Backend protocol: render(spec, plan, action, row, frame, count)."""
from math import cos,sin,pi
from PIL import Image,ImageDraw

def render(spec,plan,action,row,frame,count):
    w,h=spec['cell']
    px,py=spec['pivot']
    image=Image.new('RGBA',(w,h))
    draw=ImageDraw.Draw(image)
    phase=frame*2*pi/count
    progress=frame/max(1,count-1)
    angle=row*pi/4
    c,s=cos(angle),sin(angle)
    shell,steel,light,accent=(plan[k] for k in ('shell','steel','light','accent'))
    outline='#171b29'
    width=plan['body_width']
    lowering=(round(progress*7) if action=='destroy' else 3 if action=='hit' and frame in (2,3) else 0)
    bob=round(sin(phase))-(lowering if action=='destroy' else 0)
    abort=action=='interrupt'
    if abort: bob+=[0,4,7,4,1,0,0,0][frame]
    def project(p):
        x,y,z=p
        if abort: y-=[0,3,7,5,3,1,0,0][frame]
        return round(px+x*c-y*s),round(py+.55*(x*s+y*c)-z)
    def path(points,color,width=2):
        draw.line(list(map(project,points)),fill=color,width=width)
    def poly(points,color):
        draw.polygon(list(map(project,points)),fill=color,outline=outline)
    def orb(point,rx,ry,color):
        x,y=project(point)
        draw.ellipse((x-rx,y-ry,x+rx,y+ry),fill=color,outline=outline,width=2)
    for side in sorted((-1,1),key=lambda side:side*s):
        for index,y in enumerate((-12,0,12)):
            swing=round(5*sin(phase+pi*(index%2+(side>0)))) if action=='move' else 0
            toe=(side*(width+13),y+swing+3,1+max(0,swing))
            leg=[(side*(width-3),y,15+bob),(side*(width+7),y+swing,12+bob),toe]
            path(leg,outline,10)
            path(leg,steel,6)
            orb(leg[1],3,3,light)
            path([toe,(toe[0]+2*side,toe[1]+4,toe[2])],outline,5)
    orb((0,-10,20+bob),width,15,shell)
    poly([(-width+3,-14,20+bob),(-width+7,-23,23+bob),(width-7,-23,23+bob),
          (width-3,-14,26+bob),(width-4,3,23+bob),(-width+4,3,23+bob)],steel)
    for y in (-18,-12,-6):
        path([(-width+9,y,25+bob),(width-9,y,25+bob)],light,2)
    orb((0,10,20+bob),13,12,shell)
    poly([(-11,2,24+bob),(-8,14,28+bob),(8,14,28+bob),(11,2,26+bob)],light)
    if c>-.1:
        for x in (-5,5):
            orb((x,17,21+bob),3,2,accent)
    for x in (-6,6):
        path([(x,10,26+bob),(x*1.7,17,35+bob),(x*1.8,20,36+bob)],outline,3)
        orb((x*1.8,20,36+bob),2,2,accent)
    reach=0
    if action=='build': reach=6+round(3*sin(phase))
    if action=='build_start': reach=round(6*progress)
    if action=='build_end': reach=round(6*(1-progress))
    if action=='interrupt': reach=6 if frame<2 else max(0,6-2*(frame-1))
    tool=plan['tool_length']
    tip=(width+5,15+reach,9+bob)
    arm=[(width-2,5,18+bob),(width+5,8,15+bob),tip]
    path(arm,outline,8)
    path(arm,steel,5)
    path([tip,(tip[0],tip[1]+tool*.5,tip[2]-4)],light,5)
    sparks=((action=='build' and frame%3!=2) or
            (action=='build_start' and frame==count-1) or
            (action=='build_end' and frame<2) or (action=='interrupt' and frame==0))
    if row==4:
        # The forward weld head is occluded from north, so the visible rear
        # actuator and the outside welding plume communicate the same phase.
        panel_z=29+bob
        poly([(width-10,-17,panel_z),(width-1,-17,panel_z),
              (width-1,-5,panel_z),(width-10,-5,panel_z)],outline)
        for band in range(3):
            if reach>0 and (frame+band)%4!=0:
                path([(width-8,-15+band*4,panel_z),(width-3,-15+band*4,panel_z)],accent,3)
        plume=(width+6,15+reach,12+round(2*reach)+(round(sin(phase)) if reach else 0))
        path([(width-2,5,18+bob),(width+5,8,15+bob),plume],outline,8)
        path([(width-2,5,18+bob),(width+5,8,15+bob),plume],steel,5)
        orb(plume,5,4,light)
        if sparks:
            for offset in (-1,1):
                path([plume,(plume[0]+offset*(6+frame%3),plume[1]+2,plume[2]+6)],accent,3)
    if sparks:
        for side in (-1,1):
            path([(tip[0],tip[1]+tool*.5,tip[2]-4),
                  (tip[0]+side*(3+frame%3),tip[1]+tool*.5+3,1)],accent,2)
    if abort and 1<=frame<=4:
        alarm='#ee725a'
        orb((0,-6,37+bob),5,3,alarm)
        for side in (-1,1):
            path([(side*8,-6,35+bob),(side*14,-8,39+bob)],alarm,2)
            orb((side*14,-8,39+bob),2,2,'#ffd1a1')
    if action in ('hit','destroy') and frame in (2,3,4):
        path([(-9,9,30+bob),(-3,13,25+bob),(2,11,27+bob),(8,15,21+bob)],accent,2)
    return image
