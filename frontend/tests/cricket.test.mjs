import test from 'node:test'
import assert from 'node:assert/strict'
import {boundaryFlight, followView, nearRope, terraceRise} from '../app/flight.ts'

test('bowling boundaries stay on the same side of the pitch through the near rope',()=>{
 for(const runs of [4,6])for(const side of [-1,0,1]){
  let prev=boundaryFlight(0,runs,side,true)
  assert.equal(prev.y,218)
  for(let i=1;i<=200;i++){
   const ball=boundaryFlight(i/200,runs,side,true)
   assert.ok(ball.groundY>prev.groundY)
   assert.ok((ball.x-prev.x)*side>=0)
   assert.ok(Math.hypot(ball.x-prev.x,ball.y-prev.y)<18)
   assert.ok(ball.h>=0)
   prev=ball
  }
  for(const b of prev.bounces)assert.ok(b.y<nearRope(b.x))
  assert.ok(prev.y>nearRope(prev.x)+(runs===6?70:0))
 }
})

test('sixes land in the stands and fours bounce past the rope',()=>{
 for(const side of [-1,0,1]){
  const six=boundaryFlight(1,6,side)
  assert.ok(six.y<157+terraceRise(six.x))
  assert.equal(six.bounces.length,0)
  const four=boundaryFlight(1,4,side)
  assert.ok(four.y<193+terraceRise(four.x))
  for(const bounce of four.bounces){
   assert.ok(bounce.y>193+terraceRise(bounce.x))
   assert.equal(boundaryFlight(bounce.t,4,side).h,0)
  }
 }
})

test('tracking keeps the ball in view on phones and desktop and resets at the crease',()=>{
 for(const bowling of [true,false])for(const runs of [4,6])for(const side of [-1,0,1]){
  for(let i=0;i<=100;i++){
   const t=i/100
   const {x,y,radius,groundY}=boundaryFlight(t,runs,side,bowling)
   const cameraY=runs===4?groundY-(bowling?18:34):y
   const [left,top,w,h]=followView(x,cameraY,t,runs,0,bowling)
   for(const aspect of [.86,1.6,1200/550]){
    const scale=Math.min(w/aspect,h)
    assert.ok(Math.abs(x-left-w/2)+radius<scale*aspect/2)
    assert.ok(Math.abs(y-top-h/2)+radius<scale/2)
   }
   if(i===100){
    assert.ok(w<(bowling?540:420))
    assert.deepEqual(followView(x,cameraY,t,runs,1,bowling),[0,0,1200,550])
   }
  }
 }
})
import {nextBall,readBall,playStroke,releasePlan,score,swing,contact,bowlDelivery,bowlScore,buildInningsCard,createBracket,advanceBracket,emptyCareer,firstInningsScore,getBadges,getBatHand,getBowlArm,getFull15Squad,playerOfTheMatch,squads,teams,createTournament,recordTournamentMatch} from '../app/cricket.ts'
import {AUCTION_CONFIG,buildAuctionPool,buildTeamRoster,maxSafeBid,retentionCost,toCustomSquad} from '../app/auction.ts'

test('batters read line, bounce and turn before committing to a stroke',()=>{
 const off={type:'fast',line:-.7,length:.58,pace:141}
 const short={type:'bouncer',line:0,length:.22,pace:145}
 const full={type:'yorker',line:0,length:.88,pace:140}
 assert.equal(playStroke(off,contact,-1,false,false,1).runs,6)
 assert.equal(playStroke(off,contact,1,false,false,1).runs,1)
 assert.equal(playStroke(short,1.1,0,false,false,1).wicket,false)
 assert.equal(playStroke(full,1.1,0,false,false,1).wicket,true)
 assert.equal(playStroke(full,contact,0,false,false,1).runs,4)
 assert.equal(readBall({...off,type:'spin'}).lane,0)
 assert.ok(readBall(short).height>readBall(full).height)
 assert.equal(nextBall('spin',()=>.99).type,'bouncer')
 assert.equal(nextBall('spin',()=>.99,true).type,'spin')
})
test('bowling punishes predictable lengths and separates release from batter response',()=>{
 const bowl=(repeat,roll)=>bowlDelivery(contact,'yorker',1,0,.88,false,repeat,roll)
 assert.equal(bowl(0,.14).wicket,true)
 assert.equal(bowl(3,.14).wicket,false)
 assert.equal(bowl(0,.68).runs,1)
 assert.equal(bowlDelivery(1.1,'fast',1,0,.58,false,0,.02).runs,1)
 assert.ok(releasePlan('fast',0,.58,.95).length<.58)
 assert.ok(releasePlan('fast',0,.58,.65).length>.58)
})
test('timing rewards accuracy on either side of contact',()=>{
 for(const sign of [-1,1]){
  assert.deepEqual([0,.09,.15,.21,.27].map(n=>swing(contact+sign*n).runs),[6,4,2,1,0])
 }
})
test('an untouched ball costs a wicket',()=>{
 assert.equal(swing(1.1).label,'Bowled!')
 assert.equal(score(Array(3).fill(swing(1.1))).finished,true)
})
test('four sixes win immediately',()=>{
 const state=score(Array(4).fill(swing(contact)))
 assert.equal(state.won,true)
 assert.equal(state.finished,true)
 assert.equal(state.left,8)
})
test('two overs end the innings and the last ball can win',()=>{
 assert.equal(score(Array(11).fill(swing(.59))).finished,false)
 assert.equal(score(Array(12).fill(swing(.59))).finished,true)
 assert.equal(score(Array(12).fill(swing(.65))).won,true)
})
test('accurate yorker beats a mistimed stroke and three wickets win immediately',()=>{
 const wicketBall=bowlDelivery(contact,'yorker',0,0,.88,false,0,.03)
 assert.equal(wicketBall.wicket,true)
 assert.equal(wicketBall.runs,0)
 const state=bowlScore([wicketBall,wicketBall,wicketBall])
 assert.equal(state.won,true)
 assert.equal(state.finished,true)
})
test('bowling mode loses if AI reaches target and wins if defended for 12 balls',()=>{
 const sixBall=bowlDelivery(1.1,'fast',0,0,.58,false,0,.95)
 assert.equal(sixBall.runs,6)
 assert.equal(bowlScore(Array(4).fill(sixBall)).won,false)
 assert.equal(bowlScore(Array(4).fill(sixBall)).finished,true)
 const dotBall=bowlDelivery(contact+.09,'spin',1,undefined,undefined,false,0,.12)
 assert.equal(dotBall.runs,0)
 assert.equal(dotBall.wicket,false)
 assert.equal(bowlScore(Array(12).fill(dotBall)).won,true)
 assert.equal(bowlScore(Array(12).fill(dotBall)).finished,true)
})
test('consecutive no-balls after five legal deliveries keep the same bowler and free hit',()=>{
 const dot=bowlDelivery(contact+.09,'fast',0,undefined,undefined,false,0,.12)
 const nb=bowlDelivery(1.1,'fast',5,0,.58,false,0,.95)
 const repeat=bowlDelivery(1.1,'fast',6,0,.58,true,0,.95)
 const shots=[...Array(5).fill(dot),nb,repeat]
 for(const state of [firstInningsScore(shots,6),score(shots,20,6),bowlScore(shots,20,6)]){
  assert.equal(state.left,1)
  assert.equal(state.finished,false)
  assert.equal(state.runs,14)
 }
 const free=bowlDelivery(contact,'yorker',7,undefined,undefined,repeat.noBall,0,.03)
 assert.equal(free.wicket,false)
 shots.push(free)
 assert.equal(firstInningsScore(shots,6).finished,true)
 assert.equal(bowlScore(shots,20,6).won,true)
 const card=buildInningsCard([...shots,dot],teams[0],teams[1])
 assert.equal(card.balls,7)
 assert.deepEqual(card.overLogs.map(over=>over.length),[8,1])
 assert.deepEqual(card.bowlers.map(b=>b.balls),[6,1])
 assert.equal(card.bowlers[0].runs,14)
 assert.equal(card.batters[0].runs,12)
})
test('no-ball extra can win a chase without using a legal delivery',()=>{
 const nb=bowlDelivery(1.1,'fast',0,0,.58,false,0,.95)
 assert.equal(score([nb],7,6).won,true)
 assert.equal(bowlScore([nb],7,6).finished,true)
 assert.equal(bowlScore([nb],7,6).left,6)
 assert.equal(buildInningsCard([nb],teams[0],teams[1]).balls,0)
})
test('mistimed swings and bouncers can result in Caught dismissals',()=>{
 const batCatch=swing(contact+.28)
 assert.equal(batCatch.wicket,true)
 assert.equal(batCatch.caught,true)
 const bouncerCatch=bowlDelivery(contact,'bouncer',0,undefined,undefined,false,0,.05)
 assert.equal(bouncerCatch.wicket,true)
 assert.equal(bouncerCatch.caught,true)
})
test('8-team bracket advances through QF -> SF -> Final and 1st innings sets real target',()=>{
 const b0=createBracket('mum')
 assert.equal(b0.qf.length,4)
 assert.equal(b0.qf[0].a?.id,'mum')
 const b1=advanceBracket(b0,teams[0],true,'MUM won')
 assert.equal(b1.stage,1)
 assert.equal(b1.sf[0].a?.id,'mum')
 assert.ok(b1.sf[0].b)
 const b2=advanceBracket(b1,teams[0],true,'MUM won')
 assert.equal(b2.stage,2)
 assert.equal(b2.final.a?.id,'mum')
 const inn1=firstInningsScore([swing(contact),swing(contact)])
 assert.equal(inn1.runs,12)
 assert.equal(inn1.targetToSet,13)
})
test('8-team league plays 14 matches then Q1 (#1v#2), Q2 (#3v#4), Eliminator 1 (Loser Q1 v Winner Q2), and Final',()=>{
 let t=createTournament('kol')
 assert.equal(t.fixtures.length,14)
 assert.equal(t.standings.length,8)
 for(let i=0;i<14;i++){
  t=recordTournamentMatch(t,true,6,`Won M${i+1}`)
 }
 // Winning all 14 finishes #1 -> enters Qualifier 1 (#1 vs #2)
 assert.equal(t.phase,'q1')
 assert.equal(t.qualified,true)
 assert.equal(t.standings[0].played,14)
 // Test Path 1: Winning Q1 goes DIRECTLY to Grand Final!
 const directFinal=recordTournamentMatch(t,true,4,'Won Q1')
 assert.equal(directFinal.phase,'final')
 assert.equal(directFinal.final.a?.id,'kol')
 // Test Path 2: Losing Q1 drops to Eliminator 1 vs Winner of Q2, then winning Eliminator 1 reaches Final!
 const toElim=recordTournamentMatch(t,false,2,'Lost Q1')
 assert.equal(toElim.phase,'elim')
 assert.equal(toElim.elim.a?.id,'kol')
 assert.equal(toElim.elim.b?.id,toElim.q2.winner?.id)
 const wonElim=recordTournamentMatch(toElim,true,5,'Won Elim 1')
 assert.equal(wonElim.phase,'final')
 const champ=recordTournamentMatch(wonElim,true,6,'Won Final')
 assert.equal(champ.phase,'done')
 assert.equal(champ.champion?.id,'kol')
})
test('scorecard builds batting & bowling stats and tournament tracks Orange & Purple Caps',()=>{
 const shots=[swing(contact),swing(contact+.09),swing(1.1)]
 const card=buildInningsCard(shots,teams[0],teams[1])
 assert.equal(card.runs,10)
 assert.equal(card.wickets,1)
 assert.equal(card.batters[0].runs,10)
 assert.equal(card.batters[0].sixes,1)
 assert.equal(card.batters[0].fours,1)
 assert.equal(card.bowlers[0].wickets,1)
 let t=createTournament('mum')
 t=recordTournamentMatch(t,true,4,'MUM won',[card])
 assert.ok(t.topBatters.length>0)
 assert.ok(t.topBowlers.length>0)
})
test('shot direction aims batting hits and playerOfTheMatch picks top performer',()=>{
 assert.equal(swing(contact,-1).direction,-1)
 assert.equal(swing(contact,1).direction,1)
 const c1=buildInningsCard([swing(contact),swing(contact),swing(contact)],teams[0],teams[1])
 const potm=playerOfTheMatch([c1])
 assert.ok(potm)
 assert.equal(potm?.team.id,'mum')
})
test('Free Hit protects batter from wickets and late bowling release triggers No-Ball',()=>{
 const safe=swing(1.1,0,true)
 assert.equal(safe.wicket,false)
 assert.equal(safe.runs,0)
 const noBall=bowlDelivery(1.1,'fast',0,0,.58,false,0,.95)
 assert.equal(noBall.noBall,true)
 const fhDot=bowlDelivery(contact,'yorker',0,0,.88,true,0,.02)
 assert.equal(fhDot.wicket,false)
})
test('Safe ground shot avoids catches and Career badges unlock on milestones',()=>{
 const safeEdge=swing(contact+.28,1,false,true)
 assert.equal(safeEdge.wicket,false)
 assert.equal(safeEdge.runs,1)
 const safePerfect=swing(contact,0,false,true)
 assert.equal(safePerfect.runs,4)
 const badges=getBadges({...emptyCareer,wins:1,sixes:12,wickets:6,cups:1})
 assert.equal(badges.filter(b=>b.unlocked).length,4)
})
test('Mega/Mini auction uses 120 Cr purse, 15-player squad, retention slabs, and safe bidding',()=>{
 assert.equal(AUCTION_CONFIG.mega.purse,120)
 assert.equal(AUCTION_CONFIG.mega.squadSize,15)
 assert.equal(AUCTION_CONFIG.mega.maxRetain,5)
 assert.equal(retentionCost(2),32)
 assert.equal(retentionCost(5),55)
 assert.equal(maxSafeBid(65,5,15),60.5)
 const roster=buildTeamRoster('mum',squads)
 const pool=buildAuctionPool('mega','mum',[roster[0].id],roster.slice(1),teams,squads)
 assert.ok(pool.length>=40)
 assert.equal(pool.some(p=>p.id===roster[0].id),false)
 const custom=toCustomSquad(roster)
 assert.ok(custom.batters.length>=4)
 assert.ok(custom.bowlers.length>=3)
})
test('player handedness (LHB/RHB, LA/RA) and 15-player squad for Playing XI work accurately',()=>{
 assert.equal(getBatHand('T. Varma'),'LHB')
 assert.equal(getBatHand('R. Sharma'),'RHB')
 assert.equal(getBowlArm('T. Boult'),'LA')
 assert.equal(getBowlArm('J. Bumrah'),'RA')
 const sq15=getFull15Squad('mum')
 assert.equal(sq15.length,15)
})
