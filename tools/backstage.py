"""Build the backstage set in venue coordinates, positive Z toward the entrance."""
from math import sin, cos, tau
from mathutils import Vector
from collections import defaultdict

def backstage():
    batches = defaultdict(list)
    def quad(m,a,b,c,d):
        batches[m].extend([a,b,c,c,d,a])
    def box(m,x,y,z,w,h,d):
        lo,hi = x-w/2,x+w/2
        bot,top = y-h/2,y+h/2
        a,b = z-d/2,z+d/2
        for u,v,r,s in [(lo,a,lo,b),(lo,b,hi,b),(hi,b,hi,a),(hi,a,lo,a)]:
            quad(m,(u,bot,v),(r,bot,s),(r,top,s),(u,top,v))
        for t in (bot,top):
            quad(m,(lo,t,a),(lo,t,b),(hi,t,b),(hi,t,a))
    def pipe(m,p,q,r,n=8):
        start,end = Vector(p),Vector(q)
        axis=(end-start).normalized()
        u=axis.orthogonal().normalized()*r
        v=axis.cross(u)
        last=u
        for j in range(1,n+1):
            a=tau*j/n
            curr=u*cos(a)+v*sin(a)
            quad(m,start+last,end+last,end+curr,start+curr)
            last=curr
    def coil(m,x,y,z,r,gauge,plane='xz',n=40):
        for j in range(n):
            def at(a):
                u,v=r*cos(a),r*sin(a)
                return (x+u,y,z+v) if plane=='xz' else (x,y+u,z+v)
            pipe(m,at(j*tau/n),at((j+1)*tau/n),gauge,5)
    steel='Nickel'
    rubber='Rubber'
    black='Shell'
    box(black,0,5.19,24,8,.18,15)
    box(black,0,4.64,16.92,8,1.86,.13)
    box('Signal',0,3.69,17.21,4.94,.021,.027)
    box('Signal',0,.006,23,.031,.01,25)
    for s in (-1,1):
        box(black,6*s,2.4,16.89,7,5.2,.15)
        box('Signal',s*2.45,1.85,17.21,.019,3.70,.027)
        for j in range(8):
            for k in range(5):
                box('Wall',s*3.65,.53+k*1.06,17.8+j*1.82,.15,1.052,1.811)
        for z in (18.3,21.7,24.4,28.6):
            for x in (3.42,3.5):
                pipe(steel,(s*x,0,z),(s*x,5,z),.044)
            for h in (4.76,5.01):
                pipe(steel,(0,h,z),(s*3.54,h,z),.033)
            for j in range(12):
                pipe(steel,(s*.29*j,4.76+.25*(j%2),z),(s*.29*(j+1),5.01-.25*(j%2),z),.014)
        for x in (.68,1.56,1.68,2.18,2.3,3.02,3.13,3.29):
            pipe(steel,(s*x,4.68,17),(s*x,4.68,31),.037)
        # Gather velvet at waist height, with denser folds against the reveal.
        def pleat(u,y):
            gather=.52*max(0,1-abs(y-1.47)/3.4)**3
            return (s*(2.5+gather+u*(1.22-gather)),y,17.36+.095*sin(44*u+y*.28)+.032*sin(91*u)-.12*u)
        for j in range(160):
            for k in range(19):
                u,v=j/160,(j+1)/160
                y,t=k*.27,(k+1)*.27
                quad('Velvet',pleat(u,y),pleat(v,y),pleat(v,t),pleat(u,t))
        # One caged tungsten practical on either side.
        x,y,z=s*3.21,3.16,22.65
        box(steel,s*3.52,y+.17,z,.14,.29,.18)
        pipe(steel,(s*3.5,y+.26,z),(x,y+.26,z),.038)
        pipe(steel,(x,y+.27,z),(x,y+.106,z),.133,20)
        pipe('Bulb',(x,y-.122,z),(x,y+.108,z),.086,20)
        for h in (-.125,-.065,.064,.112):
            coil(steel,x,y+h,z,.103,.007,n=20)
        for j in range(8):
            a=j*tau/8
            pipe(steel,(x+.104*cos(a),y-.128,z+.104*sin(a)),(x+.104*cos(a),y+.12,z+.104*sin(a)),.006)
        for j in range(5):
            coil(rubber,s*(3.54-.032*j),1.91,23.75,.39+.017*j,.019,'yz')
    # Staggered truck pack with an open sight line to the stage.
    for x,z,h,w,d,rack in [(-3.03,26.36,1.45,1,1.46,False),(-2.68,24.48,1.08,1.36,1.66,False),
        (-2.96,22.47,1.68,1.04,1.28,False),(-2.84,19.37,.88,1.12,1.3,False),
        (2.84,24.3,1.02,1.24,1.36,False),(2.78,22.04,1.96,1.03,1.32,True),(3.03,19.4,.82,.89,1.21,False)]:
        box(black,x,.14+h*.5,z,w,h,d)
        for dy in (0,.76*h,h):
            for sign in (-1,1):
                box(steel,x,.14+dy,z+sign*d/2,w,.034,.021)
                box(steel,x+sign*w/2,.14+dy,z,.022,.034,d)
        for i in (-1,1):
            for j in (-1,1):
                X,Z=x+i*w/2,z+j*d/2
                box(steel,X,.14+h*.5,Z,.027,h,.027)
                for y in (.14,.14+h):
                    box(steel,X,y,Z,.082,.081,.082)
                pipe(rubber,(X-.04,.069,Z),(X+.04,.069,Z),.069,12)
                box(steel,X,.14+.76*h,z+j*d*.29,.035,.126,.064)
                box(steel,x+i*w*.32,.14+.76*h,Z,.071,.132,.032)
            box(steel,x+i*.24,.14+.45*h,z+d*.5,.215,.14,.026)
            box(rubber,x+i*.24,.14+.45*h,z+d*.5+.016,.184,.11,.016)
            box(steel,x+i*.24,.14+.47*h,z+d*.5+.026,.156,.021,.016)
        if rack:
            for j in range(13):
                y=.25+.133*j
                box(steel,x-w/2-.018,y,z,.028,.114,1.14)
                box(rubber,x-w/2-.04,y,z,.02,.1,.98)
                for k in range(6):
                    box('Diode',x-w/2-.06,y,z+.08*k-.28,.014,.014,.028)
        if rack or x==-2.68:
            for j in range(5):
                coil(rubber,x+.052*cos(j),h+.19+.044*j,z+.04*sin(j),.43+.032*sin(4*j),.024)
    # Downstage circular truss flies out before the camera passes underneath.
    for h in (4.58,4.87):
        coil('Rig',0,h,5,3.23,.037,n=96)
    for j in range(64):
        a,b=tau*j/64,tau*(j+1)/64
        x,z=3.23*cos(a),5+3.23*sin(a)
        pipe('Rig',(x,4.58+.29*(j%2),z),(3.23*cos(b),4.87-.29*(j%2),5+3.23*sin(b)),.024)
        if j%2==0:
            pipe('Rig',(x,4.42,z),(x,4.58,z),.09)
            pipe('Pin',(x,4.37,z),(x,4.43,z),.06)
    for s in (-1,1):
        for i in range(2):
            x=s*(6.35+1.52*i)
            pipe('Guide',(x,1.42,-11),(x*1.18,3.65,-11),.036)
            pipe('Guide',(x*1.18,3.65,-11),(x*.82,7.33,-11),.036)
            for j in range(4):
                box('Guide',s*(3.9+j*1.54),1.43,-11.42,.29,.07,.14)
    return batches
