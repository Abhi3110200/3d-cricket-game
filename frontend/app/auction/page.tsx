'use client'
import Link from 'next/link'
import {useRouter} from 'next/navigation'
import {useEffect,useRef,useState} from 'react'
import {ArrowLeft,Check,Flame,Gavel,Hand,ShieldCheck,SkipForward,Sparkles,Trophy,Volume2,VolumeX} from 'lucide-react'
import {squads,teams,type Team} from '../cricket'
import {
 AUCTION_CONFIG,RETENTION_SLABS,buildAuctionPool,buildTeamRoster,initAiFranchises,
 maxSafeBid,nextBidIncrement,pickAiBidder,retentionCost,toCustomSquad,
 type AiFranchise,type AuctionPlayer,type AuctionType
} from '../auction'

type Step='mode'|'retention'|'bidding'|'summary'
type BoughtItem={player:AuctionPlayer,price:number,retained:boolean}

export default function AuctionPage(){
 const router=useRouter()
 const [step,setStep]=useState<Step>('mode')
 const [team,setTeam]=useState<Team>(teams[0])
 const [auctionType,setAuctionType]=useState<AuctionType>('mega')
 const [roster,setRoster]=useState<AuctionPlayer[]>(()=>buildTeamRoster(teams[0].id,squads))
 const [retainedIds,setRetainedIds]=useState<string[]>([])
 const [sound,setSound]=useState(true)

 // Live Auction Hall state
 const [pool,setPool]=useState<AuctionPlayer[]>([])
 const [lotIdx,setLotIdx]=useState(0)
 const [mySquad,setMySquad]=useState<BoughtItem[]>([])
 const [myPurse,setMyPurse]=useState(120)
 const [ais,setAis]=useState<AiFranchise[]>([])
 const [currentBid,setCurrentBid]=useState(2)
 const [bidder,setBidder]=useState<Team|null>(null)
 const [ticksLeft,setTicksLeft]=useState(5)
 const [bidLog,setBidLog]=useState<string[]>([])
 const [lotStatus,setLotStatus]=useState<'open'|'sold'|'unsold'>('open')
 const timerRef=useRef<number|null>(null)
 const audioRef=useRef<AudioContext|null>(null)

 const cfg=AUCTION_CONFIG[auctionType]
 const retainSpend=retentionCost(retainedIds.length)
 const purseAfterRetain=Number((cfg.purse-retainSpend).toFixed(2))
 const currentPlayer=pool[lotIdx]

 function sfx(kind:'bid'|'gavel'|'unsold'){
  if(!sound||typeof window==='undefined'||!window.AudioContext)return
  const ctx=audioRef.current??(audioRef.current=new AudioContext())
  if(ctx.state==='suspended')void ctx.resume()
  const now=ctx.currentTime
  if(kind==='bid'){
   const o=ctx.createOscillator(),g=ctx.createGain()
   o.type='triangle';o.frequency.setValueAtTime(640,now);o.frequency.exponentialRampToValueAtTime(920,now+.08)
   g.gain.setValueAtTime(.09,now);g.gain.exponentialRampToValueAtTime(.001,now+.09)
   o.connect(g).connect(ctx.destination);o.start(now);o.stop(now+.1)
   return
  }
  if(kind==='gavel'){
   ;[0,.14].forEach((d,i)=>{
    const o=ctx.createOscillator(),g=ctx.createGain()
    o.type='triangle';o.frequency.setValueAtTime(i===0?210:160,now+d);o.frequency.exponentialRampToValueAtTime(55,now+d+.11)
    g.gain.setValueAtTime(.22,now+d);g.gain.exponentialRampToValueAtTime(.001,now+d+.12)
    o.connect(g).connect(ctx.destination);o.start(now+d);o.stop(now+d+.13)
   })
   return
  }
  const o=ctx.createOscillator(),g=ctx.createGain()
  o.type='sine';o.frequency.setValueAtTime(260,now);o.frequency.exponentialRampToValueAtTime(140,now+.14)
  g.gain.setValueAtTime(.09,now);g.gain.exponentialRampToValueAtTime(.001,now+.15)
  o.connect(g).connect(ctx.destination);o.start(now);o.stop(now+.16)
 }

 useEffect(()=>()=>{void audioRef.current?.close()},[])

 function pickTeam(t:Team){
  setTeam(t);setRoster(buildTeamRoster(t.id,squads));setRetainedIds([])
 }
 function goToRetention(type:AuctionType){
  setAuctionType(type)
  const r=buildTeamRoster(team.id,squads)
  setRoster(r)
  setRetainedIds(r.slice(0,type==='mega'?3:6).map(p=>p.id))
  setStep('retention')
 }
 function toggleRetain(id:string){
  setRetainedIds(prev=>{
   if(prev.includes(id))return prev.filter(x=>x!==id)
   if(prev.length>=cfg.maxRetain)return prev
   return [...prev,id]
  })
 }
 function startAuctionHall(){
  const retainedPlayers=roster.filter(p=>retainedIds.includes(p.id))
  const releasedPlayers=roster.filter(p=>!retainedIds.includes(p.id))
  const initialSquad:BoughtItem[]=retainedPlayers.map((p,i)=>({
   player:p,price:RETENTION_SLABS[i]??3,retained:true,
  }))
  const nextPool=buildAuctionPool(auctionType,team.id,retainedIds,releasedPlayers,teams,squads)
  const nextAis=initAiFranchises(auctionType,team.id,teams)
  setMySquad(initialSquad)
  setMyPurse(purseAfterRetain)
  setAis(nextAis)
  setPool(nextPool)
  setLotIdx(0)
  if(initialSquad.length>=cfg.squadSize||nextPool.length===0){setStep('summary');return}
  const first=nextPool[0]
  setCurrentBid(first.basePrice)
  setBidder(null)
  setTicksLeft(5)
  setLotStatus('open')
  setBidLog([`SET: ${first.set.toUpperCase()} — ${first.name} opens at ₹${first.basePrice.toFixed(2)} Cr`])
  setStep('bidding')
 }

 function moveToNextLot(nextSquad:BoughtItem[],nextAis:AiFranchise[],idx:number){
  if(nextSquad.length>=cfg.squadSize||idx+1>=pool.length){
   const finalSquad=[...nextSquad]
   const used=new Set(finalSquad.map(x=>x.player.id))
   for(const p of pool){
    if(finalSquad.length>=cfg.squadSize)break
    if(!used.has(p.id)){finalSquad.push({player:p,price:Math.min(.5,p.basePrice),retained:false});used.add(p.id)}
   }
   setMySquad(finalSquad)
   setStep('summary')
   return
  }
  const nextP=pool[idx+1]
  setLotIdx(idx+1)
  setCurrentBid(nextP.basePrice)
  setBidder(null)
  setTicksLeft(5)
  setLotStatus('open')
  setAis(nextAis)
  setBidLog([`LOT #${idx+2} (${nextP.set}) — ${nextP.name} at ₹${nextP.basePrice.toFixed(2)} Cr`])
 }

 function finalizeLot(winner:Team|null,price:number){
  if(!currentPlayer||lotStatus!=='open')return
  if(!winner){
   setLotStatus('unsold');sfx('unsold')
   setBidLog(prev=>[`UNSOLD — ${currentPlayer.name}`,...prev.slice(0,6)])
   window.setTimeout(()=>moveToNextLot(mySquad,ais,lotIdx),850)
   return
  }
  setLotStatus('sold');sfx('gavel')
  setBidLog(prev=>[`🔨 SOLD! ${currentPlayer.name} → ${winner.code} for ₹${price.toFixed(2)} Cr`,...prev.slice(0,6)])
  if(winner.id===team.id){
   const nextSquad=[...mySquad,{player:currentPlayer,price,retained:false}]
   setMySquad(nextSquad)
   setMyPurse(p=>Number(Math.max(0,p-price).toFixed(2)))
   window.setTimeout(()=>moveToNextLot(nextSquad,ais,lotIdx),1000)
  }else{
   const nextAis=ais.map(a=>a.team.id===winner.id?{...a,purse:Number(Math.max(0,a.purse-price).toFixed(2)),count:a.count+1}:a)
   setAis(nextAis)
   window.setTimeout(()=>moveToNextLot(mySquad,nextAis,lotIdx),1000)
  }
 }

 function raisePaddle(jump=false){
  if(!currentPlayer||lotStatus!=='open')return
  if(bidder?.id===team.id)return
  const inc=jump?2:nextBidIncrement(currentBid)
  const amt=bidder?Number((currentBid+inc).toFixed(2)):(jump?Number((currentPlayer.basePrice+2).toFixed(2)):currentPlayer.basePrice)
  const cap=maxSafeBid(myPurse,mySquad.length,cfg.squadSize)
  if(amt>cap)return
  sfx('bid')
  setCurrentBid(amt);setBidder(team);setTicksLeft(5)
  setBidLog(prev=>[`✋ ${team.code} ${jump?'JUMP BIDS':'raises paddle'} → ₹${amt.toFixed(2)} Cr`,...prev.slice(0,6)])
 }

 function passLot(){
  if(!currentPlayer||lotStatus!=='open')return
  if(!bidder){
   const aiPick=pickAiBidder(currentPlayer,currentPlayer.basePrice-.5,null,ais,cfg.squadSize)
   finalizeLot(aiPick?aiPick.bidder.team:null,currentPlayer.basePrice)
  }else{
   finalizeLot(bidder,currentBid)
  }
 }

 function autoComplete(){
  const filled=[...mySquad]
  let purseLeft=myPurse
  const used=new Set(filled.map(x=>x.player.id))
  for(let i=lotIdx;i<pool.length&&filled.length<cfg.squadSize;i++){
   const p=pool[i]
   if(used.has(p.id))continue
   const cap=maxSafeBid(purseLeft,filled.length,cfg.squadSize)
   const price=Math.min(cap,Math.max(p.basePrice,Number((p.basePrice+(p.ovr>90?3:1)).toFixed(2))))
   const safeP=Math.max(.5,price)
   filled.push({player:p,price:safeP,retained:false})
   purseLeft=Number(Math.max(0,purseLeft-safeP).toFixed(2))
   used.add(p.id)
  }
  setMySquad(filled);setMyPurse(purseLeft);setStep('summary')
 }

 function saveSquadAndPlay(){
  const custom=toCustomSquad(mySquad.map(x=>x.player),mySquad.map(x=>x.price),mySquad.map(x=>x.retained))
  try{
   const prev=JSON.parse(localStorage.getItem('box-custom-squads-v1')||'{}')
   prev[team.id]=custom
   localStorage.setItem('box-custom-squads-v1',JSON.stringify(prev))
   localStorage.setItem('box-active-team',team.id)
   localStorage.setItem('box-start-after-auction',team.id)
  }catch{}
  router.push('/')
 }

 useEffect(()=>{
  if(step!=='bidding'||lotStatus!=='open'||!currentPlayer)return
  timerRef.current=window.setTimeout(()=>{
   if(ticksLeft>=3&&Math.random()<(bidder?0.58:0.8)){
    const aiReply=pickAiBidder(currentPlayer,bidder?currentBid:currentPlayer.basePrice-.5,bidder?.id??null,ais,cfg.squadSize)
    if(aiReply){
     const amt=bidder?aiReply.amount:currentPlayer.basePrice
     sfx('bid')
     setCurrentBid(amt);setBidder(aiReply.bidder.team);setTicksLeft(5)
     setBidLog(prev=>[`✋ ${aiReply.bidder.team.code} raises paddle → ₹${amt.toFixed(2)} Cr`,...prev.slice(0,6)])
     return
    }
   }
   if(ticksLeft<=1)finalizeLot(bidder,currentBid)
   else setTicksLeft(t=>t-1)
  },850)
  return ()=>{if(timerRef.current)window.clearTimeout(timerRef.current)}
 },[step,lotStatus,ticksLeft,currentBid,bidder,lotIdx])

 const nextAmt=currentPlayer?(bidder?Number((currentBid+nextBidIncrement(currentBid)).toFixed(2)):currentPlayer.basePrice):0
 const jumpAmt=currentPlayer?(bidder?Number((currentBid+2).toFixed(2)):Number((currentPlayer.basePrice+2).toFixed(2))):0
 const userCap=maxSafeBid(myPurse,mySquad.length,cfg.squadSize)
 const canBid=lotStatus==='open'&&bidder?.id!==team.id&&nextAmt<=userCap&&mySquad.length<cfg.squadSize
 const canJump=lotStatus==='open'&&bidder?.id!==team.id&&jumpAmt<=userCap&&mySquad.length<cfg.squadSize
 const countRole=(r:AuctionPlayer['role'])=>mySquad.filter(x=>x.player.role===r).length
 const allFranchises=[{team,purse:myPurse,count:mySquad.length,isUser:true},...ais.map(a=>({...a,isUser:false}))]
 const summarySquad=toCustomSquad(mySquad.map(x=>x.player),mySquad.map(x=>x.price),mySquad.map(x=>x.retained))

 return <main className="auctionPage">
  <header className="auctionHeader">
   <div className="brand"><Gavel size={30}/>BOX<span>AUCTION HALL</span></div>
   <div className="headerButtons">
    <Link href="/" className="navLinkBtn"><ArrowLeft size={16}/><span>Back to Match</span></Link>
    <button aria-label={sound?'Mute sound':'Enable sound'} onClick={()=>setSound(!sound)}>{sound?<Volume2/>:<VolumeX/>}</button>
   </div>
  </header>

  {step==='mode'&&<section className="hallCard">
   <small>IPL-Style Live Franchise Auction · 15-Player Squad</small>
   <h1>Select Franchise & Auction Format</h1>
   <p className="modalSub">Retain your core stars, manage your ₹120 Cr Mega Auction purse, and raise your paddle live against 7 rival franchises.</p>
   <small className="sectionLbl">1. Choose Your Franchise</small>
   <div className="auctionTeamRow">
    {teams.map(t=><button key={t.id} className={'teamChip'+(team.id===t.id?' active':'')} onClick={()=>pickTeam(t)}>
     <span className="miniBadge" style={{background:t.color}}>{t.code}</span>{t.name}
    </button>)}
   </div>
   <small className="sectionLbl">2. Choose Auction Mode</small>
   <div className="modeCards">
    <button className="modeCard featured" onClick={()=>goToRetention('mega')}>
     <Trophy className="cardIcon"/>
     <strong>Mega Auction · ₹120 Cr</strong>
     <span>{AUCTION_CONFIG.mega.desc}</span>
    </button>
    <button className="modeCard" onClick={()=>goToRetention('mini')}>
     <Gavel className="cardIcon"/>
     <strong>Mini Auction · ₹55 Cr</strong>
     <span>{AUCTION_CONFIG.mini.desc}</span>
    </button>
   </div>
  </section>}

  {step==='retention'&&<section className="hallCard">
   <div className="modalTop">
    <div>
     <small>{cfg.label} · {team.name} · Target 15 Players</small>
     <h1>Player Retention Desk (Max {cfg.maxRetain})</h1>
    </div>
    <button className="backBtn" onClick={()=>setStep('mode')}>← Change Format</button>
   </div>
   <div className="purseBar">
    <span>Total Purse: <b>₹{cfg.purse} Cr</b></span>
    <span>Retained: <b>{retainedIds.length}/{cfg.maxRetain}</b></span>
    <span>Retention Deduction: <b>₹{retainSpend} Cr</b></span>
    <span className="purseLeft">Remaining Purse: <b>₹{purseAfterRetain.toFixed(2)} Cr</b></span>
   </div>
   <div className="retainGrid fourCol">
    {roster.map(p=>{
     const idx=retainedIds.indexOf(p.id)
     const isRet=idx>=0
     const slab=isRet?(RETENTION_SLABS[idx]??3):(RETENTION_SLABS[retainedIds.length]??3)
     return <button key={p.id} className={'retainCard'+(isRet?' retained':'')} onClick={()=>toggleRetain(p.id)}>
      <div className="retainTop">
       <span className={'roleTag '+p.role.toLowerCase()}>{p.role}</span>
       <span className="ovrTag">OVR {p.ovr}</span>
      </div>
      <b>{p.name}</b>
      <small>{p.trait} · {p.country}</small>
      <div className="retainFoot">
       <span>{isRet?`Retained · ₹${slab} Cr`:`Release (Retain ₹${slab} Cr)`}</span>
       {isRet&&<ShieldCheck size={16}/>}
      </div>
     </button>
    })}
   </div>
   <div className="modalFooter" style={{marginTop:18}}>
    <button className="action" onClick={startAuctionHall}>
     <Gavel size={20}/> Enter Live Auction Hall (₹{purseAfterRetain.toFixed(2)} Cr)
    </button>
   </div>
  </section>}

  {step==='bidding'&&currentPlayer&&<section className="hallLive">
   {/* All 8 Franchise Tables with Live Raised Paddles */}
   <div className="franchiseTables" aria-label="8 Franchise Bidding Tables">
    {allFranchises.map(f=>{
     const isLeading=bidder?.id===f.team.id
     return <div key={f.team.id} className={'fTable'+(f.isUser?' mine':'')+(isLeading?' leading':'')}>
      <div className="fTop">
       <span className="miniBadge" style={{background:f.team.color}}>{f.team.code}</span>
       <b>{f.isUser?'YOU':f.team.code}</b>
       {isLeading&&<span className="paddleUp">✋ BID</span>}
      </div>
      <div className="fMeta">
       <span>₹{f.purse.toFixed(1)} Cr</span>
       <em>{f.count}/{cfg.squadSize}</em>
      </div>
     </div>
    })}
   </div>

   <div className="hallGrid">
    {/* Center Broadcast Podium */}
    <div className={'podiumCard'+(lotStatus==='sold'?' soldFlash':lotStatus==='unsold'?' unsoldFlash':'')}>
     <div className="podiumTop">
      <span className="setPill">SET · {currentPlayer.set.toUpperCase()}</span>
      <span className="lotPill">LOT #{lotIdx+1} OF {pool.length}</span>
     </div>
     <div className="podiumHero">
      <div className="playerCrest" style={{borderColor:bidder?.color??'#38bdf8'}}>
       <span>{currentPlayer.name.split(' ').map(s=>s[0]).join('')}</span>
       <small>{currentPlayer.country}</small>
      </div>
      <div className="playerInfo">
       <div className="retainTop" style={{justifyContent:'flex-start',gap:10}}>
        <span className={'roleTag '+currentPlayer.role.toLowerCase()}>{currentPlayer.role}</span>
        <span className="ovrTag">OVR {currentPlayer.ovr}</span>
        <span className="baseTag">Base ₹{currentPlayer.basePrice.toFixed(2)} Cr</span>
       </div>
       <h2>{currentPlayer.name}</h2>
       <p>{currentPlayer.trait}</p>
      </div>
     </div>

     <div className="bidBox bigBid">
      <div>
       <small>{bidder?'Current Bid':'Opening Base Price'}</small>
       <strong>₹{currentBid.toFixed(2)} Cr</strong>
      </div>
      <div>
       <small>Paddle Raised By</small>
       {bidder
        ?<div className="highBidder"><span className="miniBadge" style={{background:bidder.color}}>{bidder.code}</span><b>{bidder.name}</b></div>
        :<div className="highBidder"><em>Waiting for opening paddle…</em></div>}
      </div>
     </div>

     <div className="gavelTrack"><i style={{width:`${(ticksLeft/5)*100}%`}}/></div>
     <div className="gavelBanner">
      {lotStatus==='sold'?`🔨 SOLD TO ${bidder?.name.toUpperCase()} FOR ₹${currentBid.toFixed(2)} CR!`
       :lotStatus==='unsold'?`UNSOLD — ${currentPlayer.name}`
       :ticksLeft===1?'🔨 GOING TWICE… LAST CHANCE!'
       :ticksLeft===2?'🔨 GOING ONCE…'
       :`LIVE BIDDING · Gavel in ${ticksLeft}s`}
     </div>

     <div className="auctionBtns">
      <button className="action" disabled={!canBid} onClick={()=>raisePaddle(false)}>
       <Hand size={20}/> {bidder?.id===team.id?'You Hold Highest Bid':`Raise Paddle · ₹${nextAmt.toFixed(2)} Cr`}
      </button>
      <button className="action jumpBtn" disabled={!canJump} onClick={()=>raisePaddle(true)}>
       <Flame size={19}/> Jump ₹{jumpAmt.toFixed(2)} Cr
      </button>
      <button className="action alt" disabled={lotStatus!=='open'} onClick={passLot}>
       <SkipForward size={18}/> Pass
      </button>
      <button className="backBtn" onClick={autoComplete}>⚡ Auto-Finish 15</button>
     </div>
    </div>

    {/* Right Live Squad & Bid Log Sidebar */}
    <aside className="hallSidebar">
     <div className="squadCounters">
      <span>BAT <b>{countRole('BAT')}</b></span>
      <span>WK <b>{countRole('WK')}</b></span>
      <span>ALL <b>{countRole('ALL')}</b></span>
      <span>BOWL <b>{countRole('BOWL')}</b></span>
     </div>
     <small className="sectionLbl">Live Auctioneer Feed</small>
     <div className="bidTicker">
      {bidLog.map((line,i)=><div key={i} className={i===0?'latest':''}>{line}</div>)}
     </div>
     <small className="sectionLbl" style={{marginTop:12}}>{team.name} Squad ({mySquad.length}/{cfg.squadSize}) · ₹{myPurse.toFixed(2)} Cr left</small>
     <div className="miniSquadList tall">
      {mySquad.map(item=><div key={item.player.id} className="miniSquadRow">
       <span className={'roleTag '+item.player.role.toLowerCase()}>{item.player.role}</span>
       <b>{item.player.name}</b>
       <em>₹{item.price.toFixed(2)}Cr{item.retained?' (R)':''}</em>
      </div>)}
     </div>
    </aside>
   </div>
  </section>}

  {step==='summary'&&<section className="hallCard">
   <div className="modalTop">
    <div>
     <small>{cfg.label} Complete · {team.name} ({mySquad.length} Players)</small>
     <h1>Your 15-Player Franchise Squad</h1>
    </div>
    <span className="ovrPill"><Sparkles size={15}/> Squad OVR {summarySquad.avgOvr} · ₹{myPurse.toFixed(2)} Cr Left</span>
   </div>
   <div className="retainGrid fourCol">
    {mySquad.map((item,i)=><div key={item.player.id} className="retainCard retained">
     <div className="retainTop">
      <span className={'roleTag '+item.player.role.toLowerCase()}>{item.player.role}</span>
      <span className="ovrTag">#{i+1} · OVR {item.player.ovr}</span>
     </div>
     <b>{item.player.name}</b>
     <small>{item.player.trait} · {item.player.country}</small>
     <div className="retainFoot">
      <span>{item.retained?'Retained':'Bought'} · ₹{item.price.toFixed(2)} Cr</span>
      <Check size={16}/>
     </div>
    </div>)}
   </div>
   <div className="modalFooter" style={{marginTop:20,gap:10}}>
    <button className="backBtn" onClick={()=>setStep('mode')}>Run New Auction</button>
    <button className="action" onClick={saveSquadAndPlay}>
     <Check size={20}/> Save 15-Player Squad & Play Match
    </button>
   </div>
  </section>}
 </main>
}
