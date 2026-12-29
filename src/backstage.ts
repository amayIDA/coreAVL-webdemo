import * as T from 'three'

const vertexShader = `
varying vec3 p;
void main(){
 p=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`

export function surface(label: string, noise: T.Texture) {
  return new T.ShaderMaterial({
    vertexShader,
    side: T.DoubleSide,
    defines: { [label.toUpperCase()]: 1 },
    uniforms: { grain: { value: noise } },
    fragmentShader: `
  varying vec3 p;
  uniform sampler2D grain;
  void main(){
    vec3 n=normalize(cross(dFdx(p),dFdy(p)));
    vec3 v=normalize(cameraPosition-p);
    float edge=pow(1.-clamp(dot(n,v),0.,1.),3.);
    vec3 warm=vec3(1.,.46,.24),red=vec3(1.,.014,.009);
    vec3 L=vec3(sign(p.x)*3.21,3.16,22.65)-p;
    vec3 R=vec3(sign(p.x)*2.45,clamp(p.y,.1,4.3),17.21)-p;
    vec3 halfV=normalize(v+normalize(L));
    float grainLevel=texture2D(grain,(p.xy+p.zy)*5.).r;
    float k=.57+grainLevel*.74;
    float hot=pow(max(0.,dot(n,halfV)),32.);
    float diffuse=max(.04,dot(n,normalize(L)));
    float glow=1./(.22+dot(L,L));
    float spill=1./(.27+dot(R,R)*.42);
    float rim=pow(max(0.,dot(n,normalize(v+normalize(R)))),24.);
    vec3 col=(warm*(.037*diffuse+.086*hot)*glow+red*(.017+.096*rim)*spill)*k;
    col+=vec3(.001,.00035,.0004)+edge*vec3(.018,.003,.002);
    #ifdef WALL
      col=(warm*(.081*diffuse+.07*hot)*glow+red*.033*spill)*k;
    #endif
    #ifdef NICKEL
      col=col*1.22+warm*(.92*hot+.072*edge+.024*max(n.y,0.))*(glow+.15)
        +red*(rim*.47+.05*edge+.18*max(n.y,0.))*spill;
    #endif
    #ifdef RUBBER
      col=.28*col+warm*.17*hot*glow;
    #endif
    #ifdef VELVET
      col=red*(.001+.045*pow(max(0.,dot(n,normalize(R))),2.)*spill)*(.65+.35*k);
    #endif
    #ifdef SIGNAL
      col=vec3(1.,.042,.026);
    #endif
    #ifdef GUIDE
      col=vec3(.56,.057,.014);
    #endif
    #ifdef DIODE
      col=vec3(.28,.003,.001);
    #endif
    #ifdef BULB
      col=vec3(1.,.84,.56);
    #endif
    #ifdef RIG
      col=warm*(.065+.26*edge+.12*max(0.,-n.y));
    #endif
    #ifdef PIN
      col=vec3(1.,.88,.61);
    #endif
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`,
  })
}

export function ghostLight(scene: T.Scene, noise: T.Texture) {
  const light = new T.Mesh(
    new T.PlaneGeometry(24, 14),
    new T.ShaderMaterial({
      vertexShader,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { grain: { value: noise }, strength: { value: 1 }, clock: { value: 0 } },
      fragmentShader: `
    varying vec3 p;
    uniform float strength,clock;
    uniform sampler2D grain;
    void main(){
      float h=5.3-p.y;
      float grainLevel=texture2D(grain,p.xy*.06+clock*.008).r;
      float beam=exp(-abs(p.x)/(1.+.57*max(h,0.)))*exp(-abs(h)*.63)*smoothstep(-1.2,.0,h);
      float dust=exp(-.018*p.x*p.x-.047*(p.y-2.5)*(p.y-2.5));
      float wings=exp(-1.5*abs(abs(p.x)-6.8))*exp(-p.y*.7);
      vec3 glow=vec3(1.,.54,.32)*(.55*beam+.091*dust)+vec3(.17,.008,.002)*wings;
      gl_FragColor=vec4(glow*strength*(.75+.53*grainLevel)*smoothstep(.4,1.3,p.y),1.);
      #include <colorspace_fragment>
    }`,
    }),
  )
  light.position.set(0, 5, -15.9)
  const veil = light.clone()
  veil.material = light.material.clone()
  veil.material.uniforms.grain.value = noise
  veil.position.z = -8
  scene.add(light, veil)
  return (t: number, a: number) => {
    light.visible = t < 4
    light.material.uniforms.strength.value = 1 - T.MathUtils.smoothstep(t, 1.7, 4)
    light.material.uniforms.clock.value = a
    veil.visible = light.visible
    veil.material.uniforms.strength.value = light.material.uniforms.strength.value * 0.24
    veil.material.uniforms.clock.value = a
  }
}

export const reflections = `
 float zone=entrance*smoothstep(-13.,7.,floorPos.z)*(1.-smoothstep(2.1,3.4,abs(floorPos.x)));
 vec2 uvFloor=floorPos.xz;
 float ripple=texture2D(grain,mat2(.53,.36,-.73,2.81)*uvFloor+grainLevel*.072).r;
 float contact=smoothstep(1.72,2.23,abs(floorPos.x))*smoothstep(17.8,19.26,floorPos.z);
 zone*=1.-.92*contact;
 float x=abs(floorPos.x+.134*(ripple-.5));
 float stripe=exp(-7.*x)+.48*exp(-1.7*x);

 float distanceZ=max(0.,cameraPosition.z-floorPos.z);
 float jamb=exp(-12.*abs(x-distanceZ*.186))*smoothstep(15.,17.3,floorPos.z);
 float amber=exp(-4.6*abs(x-distanceZ*.414));
 float rim=exp(-9.*abs(x-distanceZ*.103))*.14;
 float path=exp(-2.2*x)*exp(-.3*abs(floorPos.z-11.5));
 vec3 reflection=vec3(.95,.016,.007)*(.82*stripe*smoothstep(11.,23.,floorPos.z)+1.47*jamb)
       +vec3(1.,.53,.28)*(.008+amber*.27+rim*.82+path*.68);
 outgoingLight+=zone*(.055+.23*grainLevel+.95*ripple*ripple)*reflection;
`
