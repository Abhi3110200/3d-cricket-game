export const target=24
export const balls=12
export const lives=3
export const contact=0.80
export const deliverySpeeds=[1600,1450,1750,1380,1520,1260,1450,1320,1580,1190,1510,1240]

export type Mode='bat'|'bowl'
export type Format='quick'|'tournament'
export type DeliveryType='fast'|'yorker'|'bouncer'|'spin'
export type StadiumTheme='night'|'sunset'|'day'
export type Difficulty='easy'|'pro'|'legend'
export const difficultyConfig:Record<Difficulty,{label:string,speedMult:number,windowMult:number}>={
 easy:{label:'Easy',speedMult:1.18,windowMult:1.25},
 pro:{label:'Pro',speedMult:1,windowMult:1},
 legend:{label:'Legend',speedMult:.82,windowMult:.8},
}

export type Team={id:string,code:string,name:string,color:string}
export const teams:Team[]=[
 {id:'mum',code:'MUM',name:'Mumbai Strikers',color:'#2563eb'},
 {id:'blr',code:'BLR',name:'Bengaluru Blazers',color:'#dc2626'},
 {id:'che',code:'CHE',name:'Chennai Kings',color:'#eab308'},
 {id:'del',code:'DEL',name:'Delhi Titans',color:'#0284c7'},
 {id:'kol',code:'KOL',name:'Kolkata Knights',color:'#7c3aed'},
 {id:'hyd',code:'HYD',name:'Hyderabad Risers',color:'#ea580c'},
 {id:'raj',code:'RAJ',name:'Rajasthan Royals',color:'#db2777'},
 {id:'pun',code:'PUN',name:'Punjab Lions',color:'#16a34a'},
]

export type BracketMatch={a:Team|null,b:Team|null,winner:Team|null,summary?:string}
export type Bracket={qf:BracketMatch[],sf:BracketMatch[],final:BracketMatch,stage:0|1|2}

export function createBracket(userTeamId:string):Bracket{
 const user=teams.find(t=>t.id===userTeamId)??teams[0]
 const others=teams.filter(t=>t.id!==user.id)
 // Deterministic-friendly shuffle using Math.random
 for(let i=others.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1))
  ;[others[i],others[j]]=[others[j],others[i]]
 }
 return {
  qf:[
   {a:user,b:others[0],winner:null},
   {a:others[1],b:others[2],winner:null},
   {a:others[3],b:others[4],winner:null},
   {a:others[5],b:others[6],winner:null},
  ],
  sf:[
   {a:null,b:null,winner:null},
   {a:null,b:null,winner:null},
  ],
  final:{a:null,b:null,winner:null},
  stage:0,
 }
}

function simAiMatch(m:BracketMatch):BracketMatch{
 if(!m.a||!m.b)return m
 const winA=Math.random()<.5
 const winner=winA?m.a:m.b
 const wRuns=16+Math.floor(Math.random()*13)
 const lRuns=Math.max(8,wRuns-1-Math.floor(Math.random()*7))
 return {...m,winner,summary:`${winner.code} won (${wRuns}-${lRuns})`}
}

export function advanceBracket(prev:Bracket,userTeam:Team,userWon:boolean,summary:string):Bracket{
 const qf=prev.qf.map(m=>({...m}))
 const sf=prev.sf.map(m=>({...m}))
 let final={...prev.final}
 if(prev.stage===0){
  const opp=qf[0].b!
  qf[0]={...qf[0],winner:userWon?userTeam:opp,summary}
  qf[1]=simAiMatch(qf[1])
  qf[2]=simAiMatch(qf[2])
  qf[3]=simAiMatch(qf[3])
  sf[0]={a:qf[0].winner,b:qf[1].winner,winner:null}
  sf[1]={a:qf[2].winner,b:qf[3].winner,winner:null}
  return {qf,sf,final,stage:userWon?1:0}
 }
 if(prev.stage===1){
  const opp=sf[0].b!
  sf[0]={...sf[0],winner:userWon?userTeam:opp,summary}
  sf[1]=simAiMatch(sf[1])
  final={a:sf[0].winner,b:sf[1].winner,winner:null}
  return {qf,sf,final,stage:userWon?2:1}
 }
 const opp=final.b!
 final={...final,winner:userWon?userTeam:opp,summary}
 return {qf,sf,final,stage:2}
}

export function currentOpponent(bracket:Bracket):Team{
 if(bracket.stage===0)return bracket.qf[0].b??teams[1]
 if(bracket.stage===1)return bracket.sf[0].b??teams[2]
 return bracket.final.b??teams[3]
}

export const stageNames=['Quarter-Final','Semi-Final','Grand Final'] as const

export const deliveries:Record<DeliveryType,{name:string,speed:string,duration:number,pitchAt:number,bouncePeak:number,turn:number,idealLength:number,idealLine:number}>={
 fast:{name:'Fast',speed:'145 km/h',duration:1220,pitchAt:.62,bouncePeak:48,turn:0,idealLength:.58,idealLine:-.18},
 yorker:{name:'Yorker',speed:'142 km/h',duration:1180,pitchAt:.84,bouncePeak:16,turn:0,idealLength:.88,idealLine:0},
 bouncer:{name:'Bouncer',speed:'148 km/h',duration:1160,pitchAt:.44,bouncePeak:86,turn:0,idealLength:.22,idealLine:-.08},
 spin:{name:'Spin',speed:'92 km/h',duration:1580,pitchAt:.66,bouncePeak:42,turn:26,idealLength:.62,idealLine:-.25},
}

export function aimZoneLabel(line:number,length:number){
 const lineTxt=line<-.3?'OFF':line>.3?'LEG':'MIDDLE'
 const lenTxt=length>.74?'YORKER':length>.42?'GOOD':'SHORT'
 return `${lineTxt} · ${lenTxt}`
}

export type ShotDir=-1|0|1
export type Shot={runs:number,wicket:boolean,label:string,direction:number,caught?:boolean,noBall?:boolean,delivery?:DeliveryType}
export type BallPlan={type:DeliveryType,line:number,length:number,pace:number}

// Generate once per delivery so the read, bounce and scoring use the same ball.
export function nextBall(previous?:DeliveryType, random=Math.random, spinOver=false):BallPlan{
 const options:DeliveryType[]=['fast','fast','yorker','bouncer']
 const pool:DeliveryType[]=spinOver?['spin']:options.filter(type=>type!==previous || type==='fast')
 const type=pool[Math.floor(random()*pool.length)]
 const length=deliveries[type].idealLength+(random()-.5)*(spinOver?.42:.18)
 const line=spinOver?-.94+random()*1.24:(random()-.5)*(type==='yorker'?.65:1.55)
 const pace=parseInt(deliveries[type].speed)-Math.floor(random()*12)
 return {type,line,length,pace}
}

export function readBall({type,line,length}:BallPlan){
 const turn=deliveries[type].turn/42
 const finish=line+turn
 const height=Math.max(9,Math.min(98,deliveries[type].bouncePeak*.82+(deliveries[type].idealLength-length)*78))
 const onStumps=Math.abs(finish)<.4 && height<58
 const lane:ShotDir=finish<-.28?-1:finish>.28?1:0
 return {finish,height,onStumps,lane}
}

export function playStroke(ball:BallPlan,timing:number,dir:ShotDir,freeHit:boolean,grounded:boolean,window:number):Shot{
 const {lane,onStumps,height}=readBall(ball)
 const mistimed=Math.abs(timing-contact)/window
 const across=Math.abs(lane-dir)
 const name=height>60?'Pull':ball.length>.78?'Dig out':dir===-1?'Cover drive':dir===1?'Flick':'Straight drive'
 const miss={runs:0,wicket:false,direction:lane,label:height>60?'Ducked under it':'Beaten outside the stumps'}
 if(timing>=1.09 || mistimed>.33){
  if(freeHit)return {...miss,label:'Free hit · Not out'}
  return onStumps?{...miss,wicket:true,label:'Bowled!'}:miss
 }
 if(across===2 && !grounded && mistimed>.08){
  return freeHit?{...miss,label:'Free hit · Not out'}:{...miss,wicket:true,caught:true,label:'Across the line · Caught!'}
 }
 const shot=swing(timing,dir,freeHit,grounded,window/(1+across*.32))
 if(shot.wicket && !shot.caught && !onStumps)return miss
 if(shot.wicket || !shot.runs)return shot
 const cap=across===2?1:across===1?2:ball.length>.8?4:6
 const runs=Math.min(cap,shot.runs)
 return {...shot,runs,direction:dir,label:across?`Inside edge · ${runs}`:`${name} · ${runs}`}
}

export function releasePlan(type:DeliveryType,line:number,length:number,timing:number):BallPlan{
 const error=timing-contact
 return {type,line:Math.max(-1,Math.min(1,line+error*.85)),
  length:Math.max(0,Math.min(1,length-error*.95)),pace:parseInt(deliveries[type].speed)}
}
export function swing(progress:number,aimDir?:ShotDir,freeHit=false,safeShot=false,windowMult=1):Shot{
 const delta=progress-contact
 const error=Math.abs(delta)/windowMult
 const naturalDir=Math.sign(delta)||1
 const direction=aimDir!==undefined?aimDir:naturalDir
 if(safeShot){
  // Safe ground shot: wider protection against catches, caps at a crisp boundary 4!
  if(error<=.09)return {runs:4,wicket:false,label:'Classy ground 4!',direction:direction===0?naturalDir:direction}
  if(error<=.19)return {runs:2,wicket:false,label:'Safe two runs',direction:direction===0?naturalDir:direction}
  if(error<=.30)return {runs:1,wicket:false,label:'Safe single',direction:direction===0?naturalDir:direction}
  if(freeHit)return {runs:0,wicket:false,label:'Free Hit · Not Out!',direction:naturalDir,caught:false}
  if(progress>=1.09)return {runs:0,wicket:true,label:'Bowled!',direction:naturalDir,caught:false}
  return {runs:0,wicket:false,label:'Defended · Dot',direction:naturalDir,caught:false}
 }
 if(error<=.052)return {runs:6,wicket:false,label:freeHit?'FREE HIT · MASSIVE 6!':'Perfect hit!',direction:aimDir??0}
 if(error<=.112)return {runs:4,wicket:false,label:freeHit?'FREE HIT · BOUNDARY!':'Boundary!',direction:direction===0?naturalDir:direction}
 if(error<=.18)return {runs:2,wicket:false,label:'Two runs',direction:direction===0?naturalDir:direction}
 if(error<=.245)return {runs:1,wicket:false,label:'Single',direction:direction===0?naturalDir:direction}
 if(freeHit)return {runs:0,wicket:false,label:'Free Hit · Not Out!',direction:naturalDir,caught:false}
 if(progress>=1.09)return {runs:0,wicket:true,label:'Bowled!',direction:naturalDir,caught:false}
 if(error<=.34)return {runs:0,wicket:true,label:delta<0?'Early edge · Caught!':'Late edge · Caught!',direction:naturalDir,caught:true}
 return {runs:0,wicket:true,label:delta<0?'Too early!':'Too late!',direction:naturalDir,caught:false}
}

export function bowlDelivery(timing:number,type:DeliveryType,ballIndex:number,line=deliveries[type].idealLine,length=deliveries[type].idealLength,freeHit=false,repeats=0,roll=Math.random()):Shot{
 const ball=releasePlan(type,line,length,timing)
 const {onStumps,lane,height}=readBall(ball)
 const direction=lane || (ballIndex%2===0?1:-1)
 const noBall=timing>=1.09
 const profile=deliveries[type]
 // A batter can anticipate repeated deliveries. Missing the intended length
 // or serving a half-volley makes clean contact more likely.
 const penalty=Math.abs(timing-contact)*1.6+Math.abs(ball.length-profile.idealLength)*.6+
  Math.abs(ball.line-profile.idealLine)*.18+Math.min(3,repeats)*.055
 const attack=roll+penalty
 const edge=height>60 || !onStumps || (type!=='yorker' && ballIndex%2===1)
 if(!noBall && !freeHit && attack<.23){
  return {runs:0,wicket:true,caught:edge,direction,delivery:type,
   label:edge?(height>60?'Top edge · Caught!':'Edged · Caught!'):type==='yorker'?'Yorked! Bowled!':'Clean bowled!'}
 }
 const runs=attack<.55?0:attack<.86?1:attack<1.13?2:attack<1.44?4:6
 const label=noBall?`No ball · ${runs} + 1 · Free hit`:runs===0?(height>60?'Ducked · Dot ball':'Defended · Dot ball'):
  runs===6?'Launched for six!':runs===4?'Driven for four!':runs===2?'In the gap · 2':'Worked away · 1'
 return {runs,wicket:false,label,direction,noBall,delivery:type}
}

// Shot.runs is the batter's score. The no-ball penalty belongs to the team.
function deliveryRuns(shot:Shot){return shot.runs+(shot.noBall?1:0)}

function inningsTotals(history:Shot[],totalBalls=balls){
 const runs=history.reduce((total,hit)=>total+deliveryRuns(hit),0)
 const wickets=history.filter(hit=>hit.wicket).length
 const left=totalBalls-history.filter(hit=>!hit.noBall).length
 return {runs,wickets,left}
}

export function firstInningsScore(history:Shot[],totalBalls=balls,maxWickets=lives){
 const {runs,wickets,left}=inningsTotals(history,totalBalls)
 const finished=wickets>=maxWickets||left===0
 return {runs,wickets,left,finished,targetToSet:runs+1}
}

export function score(history:Shot[],matchTarget=target,totalBalls=balls,maxWickets=lives){
 const {runs,wickets,left}=inningsTotals(history,totalBalls)
 const won=runs>=matchTarget
 return {runs,wickets,left,won,finished:won||wickets>=maxWickets||left===0,need:Math.max(0,matchTarget-runs)}
}

export function bowlScore(history:Shot[],matchTarget=target,totalBalls=balls,maxWickets=lives){
 const {runs,wickets,left}=inningsTotals(history,totalBalls)
 const lost=runs>=matchTarget
 const won=!lost&&(wickets>=maxWickets||left===0)
 return {runs,wickets,left,won,finished:won||lost,need:Math.max(0,matchTarget-runs)}
}

export function commentary(shot:Shot|undefined,batTeam:string,bowlTeam:string,delivery:DeliveryType){
 if(!shot)return `${batTeam} at the crease — ${bowlTeam} steaming in under the floodlights.`
 if(shot.wicket&&shot.caught)return `EDGED AND TAKEN! Sharp catch by ${bowlTeam} off the ${delivery} delivery!`
 if(shot.wicket)return `TIMBER! ${bowlTeam} shatters the stumps — huge breakthrough!`
 if(shot.noBall)return `No ball! ${shot.runs} off the bat + 1 extra. Free hit next.`
 if(shot.runs===6)return `MASSIVE SIX! ${batTeam} sends it into the stands!`
 if(shot.runs===4)return `CRACKED FOR FOUR! Races across the outfield and over the rope!`
 if(shot.runs===2)return `Good placement into the gap — ${batTeam} hustles back for two.`
 if(shot.runs===1)return `Tight bowling from ${bowlTeam}, just a single tucked away.`
 return `BEATEN! Golden dot ball from ${bowlTeam} — building pressure!`
}

export type BatterRow={name:string,runs:number,balls:number,fours:number,sixes:number,out:boolean,howOut:string}
export type BowlerRow={name:string,balls:number,runs:number,wickets:number}
export type InningsCard={batTeam:Team,bowlTeam:Team,runs:number,wickets:number,balls:number,batters:BatterRow[],bowlers:BowlerRow[],overLogs:Shot[][]}

export const squads:Record<string,{batters:string[],bowlers:string[]}>={
 mum:{batters:['R. Sharma','S. Yadav','T. Varma','H. Pandya','N. Dhir','I. Kishan'],bowlers:['J. Bumrah','T. Boult','D. Chahar']},
 blr:{batters:['V. Kohli','P. Salt','R. Patidar','L. Livingstone','J. Sharma','T. David'],bowlers:['J. Hazlewood','B. Kumar','Y. Dayal']},
 che:{batters:['R. Gaikwad','D. Conway','S. Dube','M. Dhoni','R. Jadeja','R. Ravindra'],bowlers:['M. Pathirana','N. Ahmad','K. Ahmed']},
 del:{batters:['K. Rahul','J. Fraser','A. Porel','T. Stubbs','A. Patel','A. Sharma'],bowlers:['M. Starc','K. Yadav','T. Natarajan']},
 kol:{batters:['S. Narine','Q. de Kock','A. Rahane','V. Iyer','R. Singh','A. Russell'],bowlers:['V. Chakravarthy','H. Rana','S. Johnson']},
 hyd:{batters:['T. Head','A. Sharma','I. Kishan','N. Reddy','H. Klaasen','A. Manohar'],bowlers:['P. Cummins','M. Shami','H. Patel']},
 raj:{batters:['Y. Jaiswal','S. Samson','R. Parag','D. Jurel','S. Hetmyer','N. Rana'],bowlers:['J. Archer','S. Sharma','M. Theekshana']},
 pun:{batters:['P. Singh','S. Iyer','M. Stoinis','G. Maxwell','S. Singh','N. Wadhera'],bowlers:['A. Singh','Y. Chahal','M. Jansen']},
}

export function buildInningsCard(history:Shot[],batTeam:Team,bowlTeam:Team,customSquads?:Record<string,{batters:string[],bowlers:string[]}>):InningsCard{
 const sqBat=customSquads?.[batTeam.id]?.batters??squads[batTeam.id]?.batters??['Batter 1','Batter 2','Batter 3','Batter 4','Batter 5','Batter 6']
 const sqBowl=customSquads?.[bowlTeam.id]?.bowlers??squads[bowlTeam.id]?.bowlers??['Bowler 1','Bowler 2','Bowler 3']
 const batters:BatterRow[]=[]
 const bowlerMap=new Map<string,BowlerRow>()
 let batIdx=0
 const ensureBatter=(i:number)=>{
  if(!batters[i])batters[i]={name:sqBat[i%sqBat.length],runs:0,balls:0,fours:0,sixes:0,out:false,howOut:'not out'}
  return batters[i]
 }
 if(history.length>0)ensureBatter(0)
 const overLogs:Shot[][]=[]
 let legalBalls=0
 history.forEach(shot=>{
  const overIdx=Math.floor(legalBalls/6)
  if(!overLogs[overIdx])overLogs[overIdx]=[]
  overLogs[overIdx].push(shot)
  const bName=sqBowl[overIdx%sqBowl.length]
  let bRow=bowlerMap.get(bName)
  if(!bRow){bRow={name:bName,balls:0,runs:0,wickets:0};bowlerMap.set(bName,bRow)}
  if(!shot.noBall){legalBalls++;bRow.balls++}
  bRow.runs+=deliveryRuns(shot)
  const cur=ensureBatter(batIdx)
  cur.balls++
  cur.runs+=shot.runs
  if(shot.runs===4)cur.fours++
  if(shot.runs===6)cur.sixes++
  if(shot.wicket){
   bRow.wickets++
   cur.out=true
   cur.howOut=shot.caught?`c Fielder b ${bName}`:`b ${bName}`
   batIdx++
  }
 })
 const {runs,wickets}=inningsTotals(history)
 return {batTeam,bowlTeam,runs,wickets,balls:legalBalls,batters,bowlers:Array.from(bowlerMap.values()),overLogs}
}

export type BatterLeader={name:string,team:Team,runs:number,balls:number,fours:number,sixes:number}
export type BowlerLeader={name:string,team:Team,wickets:number,runs:number,balls:number}
export type Standing={team:Team,played:number,won:number,lost:number,pts:number,nrr:number}
export type LeagueFixture={opp:Team,venue?:'H'|'A',result:'pending'|'won'|'lost',summary?:string}
export type Tournament={
 userTeam:Team
 phase:'league'|'q1'|'q2'|'elim'|'final'|'done'
 round:number
 fixtures:LeagueFixture[]
 standings:Standing[]
 q1:BracketMatch
 q2:BracketMatch
 elim:BracketMatch
 final:BracketMatch
 qualified:boolean
 champion:Team|null
 topBatters:BatterLeader[]
 topBowlers:BowlerLeader[]
}

export function createTournament(userTeamId:string):Tournament{
 const userTeam=teams.find(t=>t.id===userTeamId)??teams[0]
 const others=teams.filter(t=>t.id!==userTeam.id)
 for(let i=others.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1))
  ;[others[i],others[j]]=[others[j],others[i]]
 }
 const homeLeg:LeagueFixture[]=others.map(opp=>({opp,venue:'H',result:'pending'}))
 const awayLeg:LeagueFixture[]=[...others].reverse().map(opp=>({opp,venue:'A',result:'pending'}))
 return {
  userTeam,
  phase:'league',
  round:0,
  fixtures:[...homeLeg,...awayLeg],
  standings:teams.map(team=>({team,played:0,won:0,lost:0,pts:0,nrr:0})),
  q1:{a:null,b:null,winner:null},
  q2:{a:null,b:null,winner:null},
  elim:{a:null,b:null,winner:null},
  final:{a:null,b:null,winner:null},
  qualified:false,
  champion:null,
  topBatters:[],
  topBowlers:[],
 }
}

function sortStandings(list:Standing[]):Standing[]{
 return [...list].sort((a,b)=>b.pts-a.pts||b.nrr-a.nrr)
}

export function tournamentNextOpponent(t:Tournament):Team{
 const total=t.fixtures.length||14
 if(t.phase==='league')return t.fixtures[Math.min(t.round,total-1)].opp
 const pickOpp=(m:BracketMatch|undefined)=>m?(m.a?.id===t.userTeam.id?(m.b??teams[1]):(m.a??teams[1])):teams[1]
 if(t.phase==='q1')return pickOpp(t.q1)
 if(t.phase==='q2')return pickOpp(t.q2)
 if(t.phase==='elim')return pickOpp(t.elim)
 if(t.phase==='final')return pickOpp(t.final)
 return t.fixtures[0].opp
}

export function tournamentStageLabel(t:Tournament):string{
 const total=t.fixtures.length||14
 if(t.phase==='league')return `League ${Math.min(t.round+1,total)}/${total}`
 if(t.phase==='q1')return 'Qualifier 1'
 if(t.phase==='q2')return 'Qualifier 2'
 if(t.phase==='elim')return 'Eliminator 1'
 if(t.phase==='final')return 'Grand Final'
 return t.champion?.id===t.userTeam.id?'Champions':'Tournament Over'
}

export function recordTournamentMatch(prev:Tournament,userWon:boolean,marginRuns:number,summary:string,matchCards?:InningsCard[]):Tournament{
 const standings=prev.standings.map(s=>({...s}))
 const fixtures=prev.fixtures.map(f=>({...f}))
 let q1={...(prev.q1??{a:null,b:null,winner:null})}
 let q2={...(prev.q2??{a:null,b:null,winner:null})}
 let elim={...(prev.elim??{a:null,b:null,winner:null})}
 let final={...prev.final}
 const batMap=new Map<string,BatterLeader>((prev.topBatters??[]).map(b=>[`${b.team.id}:${b.name}`,{...b}]))
 const bowlMap=new Map<string,BowlerLeader>((prev.topBowlers??[]).map(b=>[`${b.team.id}:${b.name}`,{...b}]))

 const addBat=(team:Team,name:string,runs:number,b:number,fours:number,sixes:number)=>{
  const k=`${team.id}:${name}`
  const cur=batMap.get(k)??{name,team,runs:0,balls:0,fours:0,sixes:0}
  cur.runs+=runs;cur.balls+=b;cur.fours+=fours;cur.sixes+=sixes
  batMap.set(k,cur)
 }
 const addBowl=(team:Team,name:string,wkts:number,runs:number,b:number)=>{
  const k=`${team.id}:${name}`
  const cur=bowlMap.get(k)??{name,team,wickets:0,runs:0,balls:0}
  cur.wickets+=wkts;cur.runs+=runs;cur.balls+=b
  bowlMap.set(k,cur)
 }
 if(matchCards){
  matchCards.forEach(card=>{
   card.batters.forEach(b=>addBat(card.batTeam,b.name,b.runs,b.balls,b.fours,b.sixes))
   card.bowlers.forEach(b=>addBowl(card.bowlTeam,b.name,b.wickets,b.runs,b.balls))
  })
 }
 const simStatsForAi=(a:Team,b:Team)=>{
  ;[a,b].forEach((tm,idx)=>{
   const opp=idx===0?b:a
   const batName=(squads[tm.id]?.batters??['Batter 1'])[Math.floor(Math.random()*2)]
   const r=10+Math.floor(Math.random()*16)
   addBat(tm,batName,r,6+Math.floor(Math.random()*5),Math.floor(r/6),Math.floor(r/8))
   const bowlName=(squads[opp.id]?.bowlers??['Bowler 1'])[Math.floor(Math.random()*2)]
   addBowl(opp,bowlName,Math.floor(Math.random()*3),8+Math.floor(Math.random()*10),6)
  })
 }
 const getLeaders=()=>({
  topBatters:Array.from(batMap.values()).sort((a,b)=>b.runs-a.runs||b.sixes-a.sixes).slice(0,8),
  topBowlers:Array.from(bowlMap.values()).sort((a,b)=>b.wickets-a.wickets||(a.runs/Math.max(1,a.balls))-(b.runs/Math.max(1,b.balls))).slice(0,8),
 })

 const applyResult=(winId:string,loseId:string,margin:number)=>{
  const w=standings.find(s=>s.team.id===winId)
  const l=standings.find(s=>s.team.id===loseId)
  const delta=Number((Math.max(1,margin)/6).toFixed(2))
  if(w){w.played++;w.won++;w.pts+=2;w.nrr=Number((w.nrr+delta).toFixed(2))}
  if(l){l.played++;l.lost++;l.nrr=Number((l.nrr-delta).toFixed(2))}
 }

 if(prev.phase==='league'){
  const cur=fixtures[prev.round]
  cur.result=userWon?'won':'lost'
  cur.summary=summary
  applyResult(userWon?prev.userTeam.id:cur.opp.id,userWon?cur.opp.id:prev.userTeam.id,Math.abs(marginRuns)||2)

  // Simulate the other 3 AI vs AI league matches in this round
  const rest=teams.filter(tm=>tm.id!==prev.userTeam.id&&tm.id!==cur.opp.id)
  for(let i=rest.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1))
   ;[rest[i],rest[j]]=[rest[j],rest[i]]
  }
  for(let i=0;i<rest.length;i+=2){
   const a=rest[i],b=rest[i+1]
   const aWins=Math.random()<.5
   applyResult(aWins?a.id:b.id,aWins?b.id:a.id,1+Math.floor(Math.random()*9))
   simStatsForAi(a,b)
  }

  const sorted=sortStandings(standings)
  const leaders=getLeaders()
  const totalLeague=fixtures.length
  if(prev.round<totalLeague-1){
   return {...prev,round:prev.round+1,fixtures,standings:sorted,...leaders}
  }
  const rank=sorted.findIndex(s=>s.team.id===prev.userTeam.id)
  const qualified=rank>=0&&rank<4
  // Q1: #1 vs #2 (winner -> Final, loser -> Eliminator 1) | Q2: #3 vs #4 (winner -> Eliminator 1)
  q1={a:sorted[0].team,b:sorted[1].team,winner:null}
  q2={a:sorted[2].team,b:sorted[3].team,winner:null}
  elim={a:null,b:null,winner:null}
  return {
   ...prev,
   phase:!qualified?'done':rank<2?'q1':'q2',
   round:totalLeague,
   fixtures,
   standings:sorted,
   q1,q2,elim,final,
   qualified,
   ...leaders,
  }
 }

 if(prev.phase==='q1'){
  // User played Q1 (#1 vs #2)
  const opp=q1.a?.id===prev.userTeam.id?q1.b!:q1.a!
  const q1Winner=userWon?prev.userTeam:opp
  const q1Loser=userWon?opp:prev.userTeam
  q1={...q1,winner:q1Winner,summary}
  // Simulate Q2 (#3 vs #4)
  if(q2.a&&q2.b)simStatsForAi(q2.a,q2.b)
  q2=simAiMatch(q2)
  elim={a:q1Loser,b:q2.winner,winner:null}
  if(userWon){
   // User won Q1 -> directly to Final! Simulate Eliminator 1 (Loser Q1 vs Winner Q2)
   if(elim.a&&elim.b)simStatsForAi(elim.a,elim.b)
   elim=simAiMatch(elim)
   final={a:q1Winner,b:elim.winner,winner:null}
   return {...prev,phase:'final',q1,q2,elim,final,...getLeaders()}
  }
  // User lost Q1 -> second chance in Eliminator 1 vs Winner Q2!
  final={a:q1Winner,b:null,winner:null}
  return {...prev,phase:'elim',q1,q2,elim,final,...getLeaders()}
 }

 if(prev.phase==='q2'){
  // User played Q2 (#3 vs #4)
  const opp=q2.a?.id===prev.userTeam.id?q2.b!:q2.a!
  const q2Winner=userWon?prev.userTeam:opp
  q2={...q2,winner:q2Winner,summary}
  // Simulate Q1 (#1 vs #2)
  if(q1.a&&q1.b)simStatsForAi(q1.a,q1.b)
  q1=simAiMatch(q1)
  const q1Loser=q1.winner?.id===q1.a?.id?q1.b:q1.a
  elim={a:q1Loser,b:q2Winner,winner:null}
  final={a:q1.winner,b:null,winner:null}
  return {...prev,phase:userWon?'elim':'done',q1,q2,elim,final,...getLeaders()}
 }

 if(prev.phase==='elim'){
  // User played Eliminator 1 (Loser Q1 vs Winner Q2)
  const opp=elim.a?.id===prev.userTeam.id?elim.b!:elim.a!
  const elimWinner=userWon?prev.userTeam:opp
  elim={...elim,winner:elimWinner,summary}
  final={a:final.a??q1.winner,b:elimWinner,winner:null}
  return {...prev,phase:userWon?'final':'done',q1,q2,elim,final,...getLeaders()}
 }

 if(prev.phase==='final'){
  const opp=final.a?.id===prev.userTeam.id?final.b!:final.a!
  const champion=userWon?prev.userTeam:opp
  final={...final,winner:champion,summary}
  return {...prev,phase:'done',q1,q2,elim,final,champion,...getLeaders()}
 }
 return prev
}

export type PotmAward={name:string,team:Team,stat:string}
export function playerOfTheMatch(cards:InningsCard[]):PotmAward|null{
 let best:PotmAward|null=null
 let bestPts=-1
 cards.forEach(card=>{
  card.batters.forEach(b=>{
   const pts=b.runs+b.sixes*3+b.fours*1.5+(b.out?0:2)
   if(pts>bestPts&&b.balls>0){
    bestPts=pts
    best={name:b.name,team:card.batTeam,stat:`${b.runs}${b.out?'':'*'} (${b.balls}b)`}
   }
  })
  card.bowlers.forEach(b=>{
   const econ=b.balls?(b.runs/b.balls)*6:12
   const pts=b.wickets*18+Math.max(0,12-econ)*1.4
   if(pts>bestPts&&b.balls>0){
    bestPts=pts
    best={name:b.name,team:card.bowlTeam,stat:`${b.wickets}/${b.runs} (${Math.floor(b.balls/6)}.${b.balls%6} ov)`}
   }
  })
 })
 return best
}

export type CareerStats={
 matches:number
 wins:number
 runs:number
 fours:number
 sixes:number
 wickets:number
 catches:number
 bestInnings:number
 cups:number
 hatTricks:number
}

export const emptyCareer:CareerStats={
 matches:0,wins:0,runs:0,fours:0,sixes:0,wickets:0,catches:0,bestInnings:0,cups:0,hatTricks:0
}

export type Badge={id:string,icon:string,title:string,desc:string,unlocked:boolean}
export function getBadges(c:CareerStats):Badge[]{
 return [
  {id:'win1',icon:'🏏',title:'First Victory',desc:'Win your first 2-innings match',unlocked:c.wins>=1},
  {id:'six10',icon:'💥',title:'Six Machine',desc:'Smash 10 career sixes',unlocked:c.sixes>=10},
  {id:'wkt5',icon:'🎯',title:'Lethal Bowler',desc:'Take 5 career wickets',unlocked:c.wickets>=5},
  {id:'best30',icon:'🔥',title:'Power Striker',desc:'Score 30+ in a single innings',unlocked:c.bestInnings>=30},
  {id:'hat',icon:'🎩',title:'Hat-Trick Hero',desc:'Take 3 wickets in 3 balls',unlocked:c.hatTricks>=1},
  {id:'cup',icon:'🏆',title:'Cup Champion',desc:'Win the 8-Team Tournament Cup',unlocked:c.cups>=1},
 ]
}

export type BatHand='RHB'|'LHB'
export type BowlArm='RA'|'LA'

const LEFT_HAND_BATTERS=new Set([
 'T. Varma','I. Kishan','S. Dube','R. Jadeja','D. Conway','R. Ravindra',
 'Q. de Kock','V. Iyer','R. Singh','S. Narine','T. Head','A. Sharma',
 'Y. Jaiswal','S. Hetmyer','N. Rana','N. Pooran','B. Stokes','D. Warner',
 'D. Miller','R. Rossouw','S. Curran','A. Patel','A. Porel','N. Wadhera',
 'M. Santner','N. Sindhu','R. Minz',
])

const LEFT_ARM_BOWLERS=new Set([
 'T. Boult','M. Starc','A. Singh','K. Yadav','T. Natarajan','Y. Dayal',
 'K. Ahmed','M. Jansen','R. Jadeja','M. Santner','S. Curran','S. Johnson',
 'A. Patel','N. Ahmad',
])

export function getBatHand(name:string):BatHand{
 return LEFT_HAND_BATTERS.has(name)?'LHB':'RHB'
}

export function getBowlArm(name:string):BowlArm{
 return LEFT_ARM_BOWLERS.has(name)?'LA':'RA'
}

export type SquadSlot={name:string,role:'BAT'|'WK'|'ALL'|'BOWL',ovr:number,hand:BatHand,arm:BowlArm}

export function getFull15Squad(teamId:string,customRoster?:{name:string,role:'BAT'|'WK'|'ALL'|'BOWL',ovr:number}[]):SquadSlot[]{
 if(customRoster&&customRoster.length>=11){
  return customRoster.slice(0,15).map(p=>({name:p.name,role:p.role,ovr:p.ovr,hand:getBatHand(p.name),arm:getBowlArm(p.name)}))
 }
 const sq=squads[teamId]??squads.mum
 const base:SquadSlot[]=[
  ...sq.batters.map((name,i)=>({name,role:(i===1?'WK':i===3?'ALL':'BAT') as SquadSlot['role'],ovr:94-i*2,hand:getBatHand(name),arm:getBowlArm(name)})),
  ...sq.bowlers.map((name,i)=>({name,role:'BOWL' as SquadSlot['role'],ovr:93-i*3,hand:getBatHand(name),arm:getBowlArm(name)})),
 ]
 const reserves:[string,SquadSlot['role'],number][]=[
  ['S. Rizvi','BAT',82],['A. Raghuvanshi','BAT',82],['R. Minz','WK',81],
  ['N. Sindhu','ALL',81],['M. Yadav','BOWL',84],['K. Tyagi','BOWL',81],
 ]
 reserves.forEach(([name,role,ovr])=>{
  if(base.length<15&&!base.some(x=>x.name===name)){
   base.push({name,role,ovr,hand:getBatHand(name),arm:getBowlArm(name)})
  }
 })
 return base.slice(0,15)
}
