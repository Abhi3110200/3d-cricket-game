// The same swept surfaces feed Three.js or the non-WebGL fallback.
export interface Surface {
 begin():void
 vertex(position:V,normal:V,colour:number):void
 ring(steps:number):void
}
export type V = [number,number,number]
type Vertex = [number,number,number,number,number,number]
export type Ring = [number,number,number?]
export const plus=(a:V,b:V):V=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
export const mul=(a:V,s:number):V=>[a[0]*s,a[1]*s,a[2]*s]
export const mix=(a:V,b:V,t:number)=>plus(mul(a,1-t),mul(b,t))
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=(a:V)=>mul(a,1/(Math.hypot(...a)||1))
const round:Ring[]=Array.from({length:9},(_,i)=>{
 const a=i*Math.PI/8
 return [(1-Math.cos(a))/2,Math.sin(a)]
})

export function renderer(width:number,height:number,scale:number,surface?:Surface){
 const size=surface?0:width*height
 const pixels=new Uint8ClampedArray(size*4)
 const depth=new Float32Array(size)
 function clear(){surface?.begin();pixels.fill(0);depth.fill(-Infinity)}

 function triangle(a:Vertex,b:Vertex,c:Vertex){
  const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1]
  const area=ux*vy-uy*vx
  if(Math.abs(area)<.0001)return
  const left=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])))
  const right=Math.min(width-1,Math.max(a[0],b[0],c[0]))
  const top=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])))
  const bottom=Math.min(height-1,Math.max(a[1],b[1],c[1]))
  for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
   const u=((x-a[0])*vy-(y-a[1])*vx)/area
   const v=((y-a[1])*ux-(x-a[0])*uy)/area
   const w=1-u-v
   if(u<-.00001||v<-.00001||w<-.00001)continue
   const z=w*a[2]+u*b[2]+v*c[2],i=y*width+x
   if(z<depth[i])continue
   depth[i]=z
   for(let k=0;k<3;k++)pixels[i*4+k]=w*a[3+k]+u*b[3+k]+v*c[3+k]
   pixels[i*4+3]=255
  }
 }
 // Swept elliptical cross-sections, with a shared lighting rig.
 function shape(a:V,b:V,rings:Ring[],colour:number,yaw=0,gloss=.15,steps=16){
  const vector=plus(b,mul(a,-1)),len=Math.hypot(...vector)
  const up=unit(vector)
  const side=unit(cross(up,Math.abs(up[2])>.95?[1,0,0]:[0,0,1]))
  const front=cross(side,up)
  const right=plus(mul(side,Math.cos(yaw)),mul(front,Math.sin(yaw)))
  const out=cross(right,up)
  let prev:Vertex[]=[]
  for(let j=0;j<rings.length;j++){
   const [t,rx,rz=rx]=rings[j]
   const lo=rings[Math.max(0,j-1)],hi=rings[Math.min(rings.length-1,j+1)]
   const centre=mix(a,b,t)
   const ring:Vertex[]=[]
   for(let i=0;i<steps;i++){
    const angle=i*2*Math.PI/steps,x=Math.cos(angle),z=Math.sin(angle)
    const p=plus(centre,plus(mul(right,x*rx),mul(out,z*rz)))
    const slope=((hi[1]-lo[1])*x*x+((hi[2]??hi[1])-(lo[2]??lo[1]))*z*z)/Math.max(.01,len*(hi[0]-lo[0]))
    const [nx,ny,nz]=unit(plus(mul(up,-slope),plus(mul(right,x),mul(out,z*rx/(rz||1)))))
    if(surface){
     surface.vertex(p,[nx,ny,nz],colour)
     continue
    }
    const diffuse=Math.max(0,-.53*nx+.69*ny+.49*nz)
    const rim=Math.pow(Math.max(0,.82*nx+.55*ny-.18*nz),4)
    const spec=gloss*Math.pow(Math.max(0,-.31*nx+.4*ny+.86*nz),22)
    const light=(.44+.78*diffuse+.11*ny)*Math.min(1,.64+p[1]/100)
    const glow=spec*240
    ring.push([width/2+p[0]*scale,height-(p[1]+14-p[2]*.095)*scale,p[2]+p[1]*.095,
      (colour>>16)*light+rim*115+glow,((colour>>8)&255)*light+rim*99+glow,(colour&255)*(light+.07)+rim*68+glow+5])
   }
   if(surface){
    if(j)surface.ring(steps)
    continue
   }
   if(j)for(let i=0;i<steps;i++){
    const k=(i+1)%steps
    triangle(prev[i],ring[i],prev[k]);triangle(prev[k],ring[i],ring[k])
   }
   prev=ring
  }
 }
 function oval(c:V,w:number,h:number,d:number,color:number,yaw=0,gloss=.15){
  shape(plus(c,[0,-h,0]),plus(c,[0,h,0]),round.map(([t,r])=>[t,w*r,d*r]),color,yaw,gloss,w>11?14:8)
 }
 function segment(a:V,b:V,r:number,s:number,color:number){
  shape(a,b,[[0,0],[.035,r*.8],[.13,r],[.86,s],[.97,s*.8],[1,0]],color,0,.12,r>5?10:6)
 }
 return {pixels,clear,shape,oval,segment}
}
export type Renderer=ReturnType<typeof renderer>
