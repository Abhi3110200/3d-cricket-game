import {mix,mul,plus,type V,type Renderer} from './mesh'

export type Pose={
 role:'bat'|'bowl'|'field'
 back:boolean
 color:string
 phase:number
 follow:number
}
const navy=0x132343, white=0xf3f8ff,skin=0xb3653b,hair=0x20182a,steel=0x8799ae
const clamp=(t:number)=>Math.min(1,Math.max(0,t))
const shade=(c:number,k:number)=>((c>>16)*k<<16)|(((c>>8)&255)*k<<8)|((c&255)*k|0)

export function drawPlayer(r:Renderer,{role,back,color,phase,follow}:Pose){
 const {segment,oval,shape}=r
 r.clear()
 const bat=role==='bat',field=role==='field',bowl=role==='bowl'
 const blue=parseInt(color.slice(1),16)||0x2753db
 const dark=shade(blue,.46),accent=blue===0xeab308?navy:0xffda57
 const turn=bat?clamp((phase-32)/119):0
 const stride=bowl?Math.sin(phase*23+follow*4)*(1-clamp((phase-.52)*3)):field?phase:0
 const jump=bowl?Math.sin(clamp((phase-.53)/.32)*Math.PI)*16+Math.abs(stride)*4:0
 const tilt=bowl?follow:0
 const facing=back?-1:1
 const yaw=bat?.54-turn*.72:field?.3:stride*.23+tilt*.46
 const bent=bat?7:field?10:tilt*6
 const hip:V=[bat?-7+turn*10:0,90-bent+jump,0]
 const neck:V=[bat?6+turn*4:tilt*14,hip[1]+61-tilt*9,facing*(bat?8:field?18:6+tilt*30)]
 function local(base:V,x:number,y:number,z:number,a=yaw):V{
  return plus(base,[x*Math.cos(a)+z*Math.sin(a),y,facing*(z*Math.cos(a)-x*Math.sin(a))])
 }

 // Articulated trousers, shin pads and trainers.
 for(const side of [-1,1]){
  const step=side*stride
  const ankle:V=[side*(bat?33:field?24:13),9+(bat?0:Math.max(0,-step)*24+jump),facing*(bat?-side*17:side*26*stride)]
  const knee:V=[side*(bat?28:field?21:10)+(bat?10:0),48-bent*.55+jump+Math.max(0,step)*14,facing*(16+step*19)]
  const thigh=local(hip,side*12,3,0)
  segment(thigh,knee,15,11,dark)
  oval(knee,11,11,11,dark)
  segment(knee,ankle,11,8,dark)
  segment(plus(thigh,[side*12,0,3]),plus(knee,[side*10,0,3]),2.3,1.4,blue)
  if(bat){
   const a=plus(ankle,[3,1,5]),b=plus(knee,[3,6,5])
   segment(a,b,12,14,white)
   for(const offset of [-7,0,7])segment(plus(a,[offset,2,8]),plus(b,[offset,0,10]),3.1,3.5,white)
   for(const f of [.24,.69]){
    const p=mix(a,b,f)
    segment(plus(p,[-11,0,11]),plus(p,[11,-1,11]),1.5,1.5,steel)
   }
  }
  const shoe=plus(ankle,[side*4,-2,facing*6])
  oval(plus(shoe,[0,-5,0]),13,3,19,navy,side*.6)
  oval(shoe,12,7,19,white,side*.6)
  segment(plus(shoe,[-10,-2,9]),plus(shoe,[9,2,10]),2,2,blue)
 }

 // Jersey and shoulder panels.
 shape(plus(hip,[0,-9,0]),neck,[[0,15,12],[.07,24,16],[.16,25,18],[.24,22,16],[.64,27,19],[.83,31,18],[.91,29,16],[1,11,10]],blue,-yaw*facing)
 const waist=mix(hip,neck,.09)
 oval(waist,25,3,18,dark,-yaw*facing)
 segment(plus(neck,[0,-4,0]),plus(neck,[0,14,0]),10,10,skin)
 oval(neck,15,4,13,accent)
 for(const s of [-1,1]){
  segment(local(neck,s*10,0,0),local(neck,s*30,-9,0),3,4,accent)
  segment(local(hip,s*22,7,-2),local(neck,s*25,-18,-2),2,3,dark)
 }
 // Raised jersey numerals on the back.
 if(back){
  const patch=mix(hip,neck,.55)
  const digit=(x:number,y:number)=>local(patch,x,y,-19+Math.abs(x)*.13)
  for(const [x,y,u,v] of [[-10,-9,-10,9],[-10,9,-2,9],[-2,9,-2,-9],[-2,-9,-10,-9],[2,9,12,9],[12,9,5,-10]]){
   segment(digit(x,y),digit(u,v),1.85,1.85,white)
  }
 }else{
  oval(local(neck,-11,-19,17),4,5,2,accent)
  segment(local(neck,-16,-28,17),local(neck,15,-26,19),1.6,1.6,white)
 }

 // Face, ears, hair and moulded batting helmet.
 const head=local(neck,0,20,4)
 const look=bat?(back?1.02:.31):yaw*.75
 const at=(x:number,y:number,z:number)=>local(head,x,y,z,look)
 oval(head,15,19,16,skin)
 oval(at(0,-7,1),13,13,14,0x56332c)
 oval(at(0,-4,4),13,11,13,skin)
 for(const s of [-1,1]){
  oval(at(s*14,-1,0),3,5,3,skin)
  oval(at(s*6,1,14),2.9,1.9,2,white)
  oval(at(s*6,1,15.4),1.35,1.6,1.2,hair)
  segment(at(s*2,4,15),at(s*10,5,12),1.3,1.3,hair)
 }
 oval(at(0,-3,16),2.8,4,3,skin)
 segment(at(-4,-10,13),at(4,-10,13),.9,.9,hair)
 oval(at(0,10,-3),16.5,13,17,hair)
 oval(at(0,2,-9),15.5,14,10,hair)
 if(bat||field){
  const shell=bat?navy:blue
  oval(at(0,11,0),19,15,19,shell,0,.6)
  oval(at(0,7,13),19,2.3,17,shell,-look*facing,.38)
  oval(at(0,6,0),19.6,1.5,19.6,accent)
  if(bat){
   for(const s of [-1,1]){
    oval(at(16*s,0,0),5,11,7,navy,-look*facing,.36)
    oval(at(20*s,0,0),2,3,2,steel)
    segment(at(17*s,3,4),at(s*15,-17,16),1,1,steel)
    segment(at(15*s,-17,16),at(8*s,-20,19),1,1,steel)
    for(const y of [-5,-11,-17]){
     segment(at(18*s,y+3,6),at(13*s,y,19),.9,.9,steel)
     segment(at(13*s,y,19),at(0,y,23),.9,.9,steel)
    }
   }
  }
 }

 const grip:V=[39+turn*13,hip[1]+24+turn*12,back?-9:28]
 const rad=(phase-20)*Math.PI/180
 const axis:V=[Math.sin(rad),Math.cos(rad),0]
 const blade=(d:number)=>plus(grip,mul(axis,d))
 if(bat){
  segment(blade(-17),blade(31),3.3,3.4,navy)
  shape(blade(18),blade(95),[[0,3],[.13,10,4],[.93,10,5],[.99,9,4],[1,0]],0xffda91,.32,.28)
  shape(blade(33),blade(55),[[0,10.5,5.2],[.88,10.5,5.4],[1,10.4,5.4]],blue,.32)
  segment(plus(blade(35),[0,0,6]),plus(blade(51),[0,0,6]),2.2,2.2,white)
 }
 for(const side of [-1,1]){
  const shoulder=local(neck,side*26,-10,0)
  let elbow:V,hand:V
  if(bat){
   hand=blade(side*8)
   elbow=side<0?local(neck,-19,-37,32):plus(grip,[2,5,back?25:-11])
  }else if(field){
   elbow=local(shoulder,side*9,-25,12)
   hand=local(shoulder,-side*14,follow*76-43,32)
  }else{
   const throwing=back?side===1:side===-1
   const amount=clamp((phase-.52)/.48)
   const angle=throwing?Math.PI*(1-amount)+tilt*2.95:Math.PI*(.62+amount*.41)
   const reach=throwing?amount:Math.sin(amount*Math.PI)
   elbow=plus(shoulder,[side*6+tilt*5,Math.cos(angle)*32,facing*(Math.sin(angle)*22+stride*side*20)])
   hand=plus(elbow,[-side*(9+tilt*18),reach*31+11-tilt*62,facing*19])
  }
  const sleeve=mix(shoulder,elbow,.62)
  oval(shoulder,11,11,12,blue)
  segment(shoulder,sleeve,12,10,blue)
  segment(mix(shoulder,elbow,.51),sleeve,10.5,10.5,accent)
  segment(sleeve,elbow,8.8,7,skin)
  oval(elbow,7,7,7,skin)
  segment(elbow,hand,8,5,skin)
  oval(hand,bat?9:6,bat?8:7,bat?9:6,bat?white:skin)
  if(bat){
   for(const dy of [-4,0,4])segment(plus(hand,[-6,dy,6]),plus(hand,[6,dy,6]),2,2,white)
   segment(mix(elbow,hand,.64),mix(elbow,hand,.78),8,8,navy)
  }
 }
}
