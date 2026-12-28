import type {Team} from './cricket'
type SquadMap=Record<string,{batters:string[],bowlers:string[]}>

export type AuctionType='mega'|'mini'
export type PlayerRole='BAT'|'BOWL'|'ALL'|'WK'
export type AuctionSet='Marquee'|'Batters'|'All-Rounders'|'Bowlers'|'Uncapped'

export type AuctionPlayer={
 id:string
 name:string
 role:PlayerRole
 set:AuctionSet
 ovr:number
 basePrice:number // in Crores (Cr)
 trait:string
 country:string
 originTeamId?:string
}

export const AUCTION_CONFIG:Record<AuctionType,{label:string,purse:number,maxRetain:number,squadSize:number,desc:string}>={
 mega:{
  label:'Mega Auction',
  purse:120,
  maxRetain:5,
  squadSize:15,
  desc:'₹120 Cr purse · Retain up to 5 stars · Full 8-franchise live paddle bidding to build a 15-player squad.',
 },
 mini:{
  label:'Mini Auction',
  purse:55,
  maxRetain:10,
  squadSize:15,
  desc:'₹55 Cr purse · Retain up to 10 players · Release players to boost your purse & sign marquee replacements.',
 },
}

// IPL-style Mega Retention Slabs (Cr)
export const RETENTION_SLABS=[18,14,11,8,4,4,4,3,3,2]

export function retentionCost(count:number):number{
 let total=0
 for(let i=0;i<count;i++)total+=RETENTION_SLABS[i]??3
 return total
}

export function buildTeamRoster(teamId:string,squads:SquadMap):AuctionPlayer[]{
 const sq=squads[teamId]??Object.values(squads)[0]
 const bats=sq.batters.slice(0,6).map((name,i)=>({
  id:`${teamId}-b${i}`,
  name,
  role:(i===1?'WK':i===3?'ALL':'BAT') as PlayerRole,
  set:(i<2?'Marquee':i===3?'All-Rounders':'Batters') as AuctionSet,
  ovr:95-i*2,
  basePrice:i<2?2:i<4?1.5:1,
  trait:i===0?'Powerplay Blaster':i===1?'Keeper-Finisher':i===2?'Spin Destroyer':i===3?'Clutch All-Rounder':i===4?'Middle-Order Anchor':'Impact Sub',
  country:'IND',
  originTeamId:teamId,
 }))
 const bowls=sq.bowlers.slice(0,3).map((name,i)=>({
  id:`${teamId}-w${i}`,
  name,
  role:'BOWL' as PlayerRole,
  set:(i===0?'Marquee':'Bowlers') as AuctionSet,
  ovr:94-i*3,
  basePrice:i===0?2:1.5,
  trait:i===0?'Death Yorker Ace':i===1?'Express Pace':'Mystery Spinner',
  country:'IND',
  originTeamId:teamId,
 }))
 // Add 2 uncapped squad players so Mini Auction has 11 retainable players
 const extras:AuctionPlayer[]=[
  {id:`${teamId}-u1`,name:`A. Verma`,role:'ALL',set:'Uncapped',ovr:82,basePrice:.5,trait:'Young Finisher',country:'IND',originTeamId:teamId},
  {id:`${teamId}-u2`,name:`R. Kumar`,role:'BOWL',set:'Uncapped',ovr:81,basePrice:.5,trait:'Skiddy Seam',country:'IND',originTeamId:teamId},
 ]
 return [...bats,...bowls,...extras]
}

const GLOBAL_POOL:AuctionPlayer[]=[
 // Marquee Set
 {id:'gp-1',name:'B. Stokes',role:'ALL',set:'Marquee',ovr:95,basePrice:2,trait:'Big-Match Finisher',country:'ENG'},
 {id:'gp-2',name:'J. Buttler',role:'WK',set:'Marquee',ovr:95,basePrice:2,trait:'Explosive Opener',country:'ENG'},
 {id:'gp-3',name:'R. Khan',role:'BOWL',set:'Marquee',ovr:96,basePrice:2,trait:'Mystery Leg-Spin',country:'AFG'},
 {id:'gp-4',name:'N. Pooran',role:'WK',set:'Marquee',ovr:94,basePrice:2,trait:'Six-Hitting Machine',country:'WI'},
 {id:'gp-5',name:'M. Starc',role:'BOWL',set:'Marquee',ovr:93,basePrice:2,trait:'150 km/h Left-Arm',country:'AUS'},
 {id:'gp-6',name:'K. Rabada',role:'BOWL',set:'Marquee',ovr:92,basePrice:2,trait:'Bounce & Pace',country:'SA'},
 {id:'gp-7',name:'G. Maxwell',role:'ALL',set:'Marquee',ovr:92,basePrice:2,trait:'360° Power Hitter',country:'AUS'},
 {id:'gp-8',name:'T. Boult',role:'BOWL',set:'Marquee',ovr:92,basePrice:2,trait:'Powerplay Swinger',country:'NZ'},
 // Batters Set
 {id:'gp-9',name:'D. Warner',role:'BAT',set:'Batters',ovr:90,basePrice:1.5,trait:'Aggressive Opener',country:'AUS'},
 {id:'gp-10',name:'F. du Plessis',role:'BAT',set:'Batters',ovr:89,basePrice:1.5,trait:'Captain & Anchor',country:'SA'},
 {id:'gp-11',name:'D. Miller',role:'BAT',set:'Batters',ovr:90,basePrice:1.5,trait:'Death Over Finisher',country:'SA'},
 {id:'gp-12',name:'R. Rossouw',role:'BAT',set:'Batters',ovr:87,basePrice:1,trait:'Left-Hand Striker',country:'SA'},
 {id:'gp-13',name:'H. Brook',role:'BAT',set:'Batters',ovr:89,basePrice:1.5,trait:'Clean Ball Striker',country:'ENG'},
 {id:'gp-14',name:'K. Williamson',role:'BAT',set:'Batters',ovr:88,basePrice:1.5,trait:'Classic Anchor',country:'NZ'},
 {id:'gp-15',name:'P. Shaw',role:'BAT',set:'Batters',ovr:85,basePrice:1,trait:'Powerplay Dasher',country:'IND'},
 {id:'gp-16',name:'S. Sarfaraz',role:'BAT',set:'Batters',ovr:84,basePrice:.75,trait:'Spin Sweeper',country:'IND'},
 // All-Rounders Set
 {id:'gp-17',name:'S. Curran',role:'ALL',set:'All-Rounders',ovr:90,basePrice:2,trait:'Death All-Rounder',country:'ENG'},
 {id:'gp-18',name:'C. Green',role:'ALL',set:'All-Rounders',ovr:90,basePrice:2,trait:'Tall Pace All-Rounder',country:'AUS'},
 {id:'gp-19',name:'W. Hasaranga',role:'ALL',set:'All-Rounders',ovr:90,basePrice:1.5,trait:'Googly Specialist',country:'SL'},
 {id:'gp-20',name:'G. Phillips',role:'ALL',set:'All-Rounders',ovr:89,basePrice:1.5,trait:'Electric Fielder & Bat',country:'NZ'},
 {id:'gp-21',name:'M. Santner',role:'ALL',set:'All-Rounders',ovr:87,basePrice:1,trait:'Economical Left-Arm',country:'NZ'},
 {id:'gp-22',name:'J. Holder',role:'ALL',set:'All-Rounders',ovr:86,basePrice:1,trait:'Steep Bounce & Sixes',country:'WI'},
 {id:'gp-23',name:'D. Hooda',role:'ALL',set:'All-Rounders',ovr:84,basePrice:.75,trait:'Off-Spin & Big Hits',country:'IND'},
 {id:'gp-24',name:'S. Thakur',role:'ALL',set:'All-Rounders',ovr:85,basePrice:1,trait:'Partnership Breaker',country:'IND'},
 // Bowlers Set
 {id:'gp-25',name:'M. Siraj',role:'BOWL',set:'Bowlers',ovr:89,basePrice:1.5,trait:'Seam & Fire',country:'IND'},
 {id:'gp-26',name:'A. Zampa',role:'BOWL',set:'Bowlers',ovr:88,basePrice:1.5,trait:'Wicket-Taking Leggie',country:'AUS'},
 {id:'gp-27',name:'L. Ferguson',role:'BOWL',set:'Bowlers',ovr:88,basePrice:1.5,trait:'152 km/h Rocket',country:'NZ'},
 {id:'gp-28',name:'A. Nortje',role:'BOWL',set:'Bowlers',ovr:89,basePrice:1.5,trait:'Express Pace',country:'SA'},
 {id:'gp-29',name:'M. Wood',role:'BOWL',set:'Bowlers',ovr:89,basePrice:1.5,trait:'Raw Thunderbolt',country:'ENG'},
 {id:'gp-30',name:'U. Malik',role:'BOWL',set:'Bowlers',ovr:85,basePrice:1,trait:'155 km/h Tearaway',country:'IND'},
 {id:'gp-31',name:'R. Chahar',role:'BOWL',set:'Bowlers',ovr:84,basePrice:.75,trait:'Sharp Leg-Break',country:'IND'},
 {id:'gp-32',name:'P. Krishna',role:'BOWL',set:'Bowlers',ovr:86,basePrice:1,trait:'Hit-The-Deck Pacer',country:'IND'},
 // Uncapped & Depth Set
 {id:'gp-33',name:'A. Raghuvanshi',role:'BAT',set:'Uncapped',ovr:82,basePrice:.5,trait:'Fearless Young Bat',country:'IND'},
 {id:'gp-34',name:'S. Rizvi',role:'BAT',set:'Uncapped',ovr:82,basePrice:.5,trait:'Six-Hitting Finisher',country:'IND'},
 {id:'gp-35',name:'M. Yadav',role:'BOWL',set:'Uncapped',ovr:84,basePrice:.5,trait:'150+ km/h Sensation',country:'IND'},
 {id:'gp-36',name:'V. Arora',role:'BOWL',set:'Uncapped',ovr:81,basePrice:.5,trait:'Outswing Specialist',country:'IND'},
 {id:'gp-37',name:'N. Sindhu',role:'ALL',set:'Uncapped',ovr:80,basePrice:.5,trait:'Left-Arm All-Rounder',country:'IND'},
 {id:'gp-38',name:'K. Tyagi',role:'BOWL',set:'Uncapped',ovr:81,basePrice:.5,trait:'Yorker Prodigy',country:'IND'},
 {id:'gp-39',name:'R. Minz',role:'WK',set:'Uncapped',ovr:81,basePrice:.5,trait:'Big-Hitting Keeper',country:'IND'},
 {id:'gp-40',name:'A. Kamboj',role:'BOWL',set:'Uncapped',ovr:80,basePrice:.5,trait:'Hard-Length Seam',country:'IND'},
]

const SET_ORDER:Record<AuctionSet,number>={Marquee:0,Batters:1,'All-Rounders':2,Bowlers:3,Uncapped:4}

export function buildAuctionPool(type:AuctionType,userTeamId:string,retainedIds:string[],releasedFromUser:AuctionPlayer[],allTeams:Team[],squads:SquadMap):AuctionPlayer[]{
 const set=new Set(retainedIds)
 const pool:AuctionPlayer[]=[...releasedFromUser.filter(p=>!set.has(p.id))]
 const seenNames=new Set(pool.map(p=>p.name))
 if(type==='mega'){
  // Stars released by the other 7 franchises enter the Mega Auction pool
  allTeams.filter(t=>t.id!==userTeamId).forEach(t=>{
   buildTeamRoster(t.id,squads).slice(0,4).forEach(p=>{
    if(!seenNames.has(p.name)){seenNames.add(p.name);pool.push(p)}
   })
  })
 }
 GLOBAL_POOL.forEach(p=>{
  if(!seenNames.has(p.name)){seenNames.add(p.name);pool.push(p)}
 })
 // Shuffle within each set, then sort cleanly by Set order (Marquee -> Batters -> All-Rounders -> Bowlers -> Uncapped)
 for(let i=pool.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1))
  ;[pool[i],pool[j]]=[pool[j],pool[i]]
 }
 return pool.sort((a,b)=>SET_ORDER[a.set]-SET_ORDER[b.set]||b.ovr-a.ovr)
}

export function nextBidIncrement(currentBid:number):number{
 if(currentBid<2)return .25
 if(currentBid<5)return .5
 if(currentBid<15)return 1
 return 1.5
}

export function maxSafeBid(purse:number,currentSquadLen:number,targetSize:number):number{
 const slotsAfterThis=Math.max(0,targetSize-currentSquadLen-1)
 // Reserve ₹0.5 Cr minimum per remaining unfilled squad slot
 return Math.max(0,Number((purse-slotsAfterThis*.5).toFixed(2)))
}

export type AiFranchise={team:Team,purse:number,count:number}

export function initAiFranchises(type:AuctionType,userTeamId:string,allTeams:Team[]):AiFranchise[]{
 return allTeams.filter(t=>t.id!==userTeamId).map(team=>({
  team,
  purse:type==='mega'?64+Math.floor(Math.random()*24):26+Math.floor(Math.random()*18),
  count:type==='mega'?4:9,
 }))
}

export function pickAiBidder(
 player:AuctionPlayer,
 currentBid:number,
 currentBidderId:string|null,
 ais:AiFranchise[],
 targetSize:number
):{bidder:AiFranchise,amount:number}|null{
 const inc=nextBidIncrement(currentBid)
 const nextAmt=Number((currentBid+inc).toFixed(2))
 const baseVal=player.ovr>=93?18:player.ovr>=89?11:player.ovr>=85?6:2.5
 const eligible=ais.filter(ai=>{
  if(ai.team.id===currentBidderId)return false
  if(ai.count>=targetSize)return false
  const cap=maxSafeBid(ai.purse,ai.count,targetSize)
  if(nextAmt>cap)return false
  const willingness=baseVal*(.72+Math.random()*.52)
  return nextAmt<=willingness
 })
 if(eligible.length===0)return null
 const chosen=eligible[Math.floor(Math.random()*eligible.length)]
 return {bidder:chosen,amount:nextAmt}
}

export type CustomSquad={batters:string[],bowlers:string[],avgOvr:number,roster?:{name:string,role:PlayerRole,ovr:number,price:number,retained:boolean}[]}
export function toCustomSquad(players:AuctionPlayer[],prices?:number[],retainedFlags?:boolean[]):CustomSquad{
 const bats=players.filter(p=>p.role==='BAT'||p.role==='WK'||p.role==='ALL').map(p=>p.name)
 const bowls=players.filter(p=>p.role==='BOWL'||p.role==='ALL').map(p=>p.name)
 const fallbackBats=players.map(p=>p.name)
 const fallbackBowls=players.slice().reverse().map(p=>p.name)
 const avgOvr=players.length?Math.round(players.reduce((s,p)=>s+p.ovr,0)/players.length):88
 return {
  batters:bats.length>=4?bats:fallbackBats,
  bowlers:bowls.length>=3?bowls:fallbackBowls,
  avgOvr,
  roster:players.map((p,i)=>({name:p.name,role:p.role,ovr:p.ovr,price:prices?.[i]??p.basePrice,retained:retainedFlags?.[i]??false})),
 }
}
