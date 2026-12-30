import {memo,useLayoutEffect,useRef} from 'react'
import {renderer} from './mesh'
import {renderThreePlayer} from './three-player'
import {drawPlayer,type Pose} from './player-model'

// Reuse poses across deliveries and between fielders with the same uniform.
const frames=new Map<string,HTMLCanvasElement>()
const maxBytes=24*1024*1024
let bytes=0

// Composite a transparent, depth-tested 3D render at each athlete's world
// position. The SVG camera can still layer the stumps, ball and particles.
const Model=memo(function Model({role,back,color,phase,follow}:Pose){
 const ref=useRef<HTMLCanvasElement>(null)
 const buffer=useRef<ReturnType<typeof renderer>|null>(null)
 const density=role==='field'?.5:role==='bat'&&back?1:.75
 const width=304*density,height=272*density
 useLayoutEffect(()=>{
   const target=ref.current
   const ctx=target?.getContext('2d')
   if(!target||!ctx)return
   ctx.clearRect(0,0,width,height)
   const key=[role,back,color,phase,follow].join(':')
   const cached=frames.get(key)
   if(cached){
    frames.delete(key);frames.set(key,cached)
    ctx.drawImage(cached,0,0)
    return
   }
   const pose={role,back,color,phase,follow}
   const canvas=renderThreePlayer(pose)
   const image=document.createElement('canvas')
   image.width=width
   image.height=height
   const frame=image.getContext('2d')
   if(!frame)return
   if(canvas){
    frame.drawImage(canvas,0,0,width,height)
   }else{
    const scene=buffer.current??(buffer.current=renderer(width,height,density))
    drawPlayer(scene,pose)
    frame.putImageData(new ImageData(scene.pixels.slice(),width,height),0,0)
   }
   ctx.drawImage(image,0,0)
   frames.set(key,image)
   bytes+=width*height*4
   while(bytes>maxBytes){
    const oldest=frames.entries().next().value
    if(!oldest)break
    bytes-=oldest[1].width*oldest[1].height*4
    frames.delete(oldest[0])
   }
 },[role,back,color,phase,follow,width,height,density])
 return <foreignObject x={-152} y={-258} width={304} height={272} pointerEvents="none">
  <canvas ref={ref} width={width} height={height} style={{display:'block',width:304,height:272}}/>
 </foreignObject>
})

function Player({x,y,scale,flip,...pose}:Pose&{x:number,y:number,scale:number,flip:boolean}){
 return <g transform={`translate(${x} ${y}) scale(${flip?-scale:scale} ${scale})`}>
  <ellipse cy="2" rx="59" ry="10" fill="#09132d" opacity=".25"/>
  <ellipse cy="1" rx="38" ry="6" fill="#0a1025" opacity=".34"/>
  <Model {...pose}/>
 </g>
}

type BatProps={shift:number,angle:number,leftHanded:boolean,color:string}
export function Batter({angle,leftHanded,color,shift}:BatProps){
 return <Player role="bat" back color={color} phase={Math.round(angle/3)*3} follow={0}
  x={(leftHanded?659:541)+shift} y={510} scale={.89} flip={leftHanded}/>
}
export function BatterFar({angle,leftHanded,color,shift}:BatProps){
 return <Player role="bat" back={false} color={color} phase={Math.round(angle/3)*3} follow={0}
  x={(leftHanded?626:574)+shift} y={240} scale={.37} flip={leftHanded}/>
}

type BowlProps={phase:number,follow:number,leftArm:boolean,color:string}
const step=(n:number)=>Math.round(n*36)/36
export function Bowler({phase:p,follow:f,leftArm,color}:BowlProps){
 return <Player role="bowl" back={false} color={color} phase={step(p)} follow={step(f)}
  x={600+(leftArm?-1:1)*(24+10*p+4*f)} y={216+30*p+10*f} scale={.38+.10*p+.03*f} flip={leftArm}/>
}
export function BowlerBack({phase:p,follow:f,bowlSide,leftArm,color}:BowlProps&{bowlSide:'left'|'right'}){
 return <Player role="bowl" back color={color} phase={step(p)} follow={step(f)}
  x={600+(bowlSide==='left'?-1:1)*(58-12*p-4*f)} y={522-54*p-18*f} scale={.91-.13*p-.05*f} flip={leftArm}/>
}
export function Fielder({x,y,scale,flip,back,color,stride,reach}:{
 x:number,y:number,scale:number,flip:boolean,back:boolean,color:string,stride:number,reach:number
}){
 return <Player role="field" back={back} color={color} phase={Math.round(stride*6)/6} follow={Math.round(reach*8)/8}
 x={x} y={y} scale={scale*.61} flip={flip}/>
}
