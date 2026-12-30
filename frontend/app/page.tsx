'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { Award, CircleHelp, ClipboardList, Gavel, LayoutGrid, Moon, Pause, Play, RotateCcw, Sun, Sunset, Swords, Trophy, Volume2, VolumeX, X } from 'lucide-react'
import {Batter,BatterFar,Bowler,BowlerBack} from './players'
import { Fielders, getFielderSpots, Ground, Stumps } from './ground'
import type { CustomSquad } from './auction'
import {
    aimZoneLabel, bowlDelivery, bowlScore, buildInningsCard, commentary, contact, createTournament, deliveries, deliverySpeeds,
    difficultyConfig, emptyCareer, firstInningsScore, getBadges, getBatHand, getBowlArm, getFull15Squad, playerOfTheMatch,
    recordTournamentMatch, score, squads, swing, teams, tournamentNextOpponent, tournamentStageLabel,
    type CareerStats, type DeliveryType, type Difficulty, type Format, type InningsCard, type Mode, type Shot, type ShotDir, type StadiumTheme, type Team, type Tournament
} from './cricket'

const windup = 840
const aimDuration = 1260
const hold = 1480
const clamp = (n: number) => Math.min(1, Math.max(0, n))
const deliveryList: DeliveryType[] = ['fast', 'yorker', 'bouncer', 'spin']
type Phase = 'ready' | 'bowl' | 'aim' | 'deliver' | 'result' | 'break' | 'end'
type Panel = 'rules' | 'pause' | 'reset' | null
type SetupStep = 'none' | 'welcome' | 'team' | 'bracket' | 'toss'
type TossState = 'call' | 'flipping' | 'won' | 'lost'
type CoinFace = 'heads' | 'tails'

function pitchTargetCoords(aimLine: number, aimLength: number) {
    const y = 390 - aimLength * 138
    const frac = (y - 220) / 330
    const halfW = (50 + frac * 138) * .65
    const x = 600 + aimLine * halfW
    return { x, y, rx: 18 + frac * 14, ry: 5 + frac * 4 }
}

type HitBounce = { t: number, x: number, y: number }
function evalArc(u: number, h0: number, peak: number, h1: number) {
    const control = 2 * peak - .5 * (h0 + h1)
    return (1 - u) * (1 - u) * h0 + 2 * (1 - u) * u * control + u * u * h1
}
function hitTrajectory(t: number, runs: number, side: number): { x: number, y: number, groundY: number, h: number, radius: number, bounces: HitBounce[] } {
    const easeOut = (u: number) => 1 - (1 - u) * (1 - u)
    if (runs === 6) {
        if (t < .72) {
            const u = t / .72
            const x = 600 + side * u * 95
            const groundY = 455 - u * 265
            const h = evalArc(u, 34, 255, 48)
            return { x, y: groundY - h, groundY, h, radius: 12 - 6.5 * u, bounces: [] }
        }
        const u = (t - .72) / .28
        const x = 600 + side * (95 - u * 22)
        const groundY = 190 + u * 44
        const h = u < .64 ? evalArc(u / .64, 48, 36, 0) : evalArc((u - .64) / .36, 0, 22, 4)
        return { x, y: groundY - h, groundY, h, radius: 5.5 + u * 1.1, bounces: [{ t: .9, x: 600 + side * 81, y: 218 }] }
    }
    if (runs === 4) {
        const maxX = 435
        const bounces: HitBounce[] = [
            { t: .36, x: 600 + side * maxX * easeOut(.36 / .84), y: 455 - (.36 / .84) * 245 },
            { t: .64, x: 600 + side * maxX * easeOut(.64 / .84), y: 455 - (.64 / .84) * 245 }
        ]
        if (t < .84) {
            const u = t / .84
            const x = 600 + side * maxX * easeOut(u)
            const groundY = 455 - u * 245
            let h = 0
            if (t < .36) h = evalArc(t / .36, 34, 56, 0)
            else if (t < .64) h = evalArc((t - .36) / .28, 0, 34, 0)
            else h = evalArc((t - .64) / .20, 0, 18, 10)
            return { x, y: groundY - h, groundY, h, radius: 12 - 6 * u, bounces }
        }
        const u = (t - .84) / .16
        const x = 600 + side * (maxX - u * 46)
        const groundY = 210 + u * 22
        const h = evalArc(u, 10, 20, 0)
        return { x, y: groundY - h, groundY, h, radius: 6 + u * .6, bounces }
    }
    if (runs === 2) {
        const maxX = 325
        const pos = (k: number) => ({ x: 600 + side * maxX * easeOut(k), y: 455 - k * 195 })
        const bounces: HitBounce[] = [
            { t: .40, ...pos(.40) },
            { t: .72, ...pos(.72) },
            { t: .92, ...pos(.92) }
        ]
        const x = 600 + side * maxX * easeOut(t)
        const groundY = 455 - t * 195
        let h = 0
        if (t < .40) h = evalArc(t / .40, 34, 82, 0)
        else if (t < .72) h = evalArc((t - .40) / .32, 0, 40, 0)
        else if (t < .92) h = evalArc((t - .72) / .20, 0, 18, 0)
        else h = evalArc((t - .92) / .08, 0, 6, 0)
        return { x, y: groundY - h, groundY, h, radius: 12 - 5.4 * t, bounces }
    }
    const maxX = 240
    const pos = (k: number) => ({ x: 600 + side * maxX * easeOut(k), y: 455 - k * 165 })
    const bounces: HitBounce[] = [
        { t: .26, ...pos(.26) },
        { t: .56, ...pos(.56) },
        { t: .80, ...pos(.80) }
    ]
    const x = 600 + side * maxX * easeOut(t)
    const groundY = 455 - t * 165
    let h = 0
    if (t < .26) h = evalArc(t / .26, 34, 40, 0)
    else if (t < .56) h = evalArc((t - .26) / .30, 0, 30, 0)
    else if (t < .80) h = evalArc((t - .56) / .24, 0, 14, 0)
    else h = evalArc((t - .80) / .20, 0, 5, 0)
    return { x, y: groundY - h, groundY, h, radius: 12 - 4.8 * t, bounces }
}

function bowlHitTrajectory(t: number, runs: number, side: number): { x: number, y: number, groundY: number, h: number, radius: number, bounces: HitBounce[] } {
    const easeOut = (u: number) => 1 - (1 - u) * (1 - u)
    const dir = side || 1
    if (runs === 6) {
        const x = 600 + dir * t * 120
        const groundY = 235 + t * 280
        const h = evalArc(t, 18, 220, 90)
        return { x, y: groundY - h, groundY, h, radius: 5.2 + t * 7.2, bounces: [] }
    }
    if (runs === 4) {
        const maxX = 430
        const pos = (k: number) => ({ x: 600 + dir * maxX * easeOut(k), y: 235 + k * 235 })
        const bounces: HitBounce[] = [{ t: .34, ...pos(.34) }, { t: .66, ...pos(.66) }]
        const x = 600 + dir * maxX * easeOut(t)
        const groundY = 235 + t * 235
        const h = t < .34 ? evalArc(t / .34, 18, 44, 0) : t < .66 ? evalArc((t - .34) / .32, 0, 28, 0) : evalArc((t - .66) / .34, 0, 14, 4)
        return { x, y: groundY - h, groundY, h, radius: 5.2 + t * 5.4, bounces }
    }
    const maxX = runs === 2 ? 310 : 220
    const pos = (k: number) => ({ x: 600 + dir * maxX * easeOut(k), y: 235 + k * (runs === 2 ? 185 : 135) })
    const bounces: HitBounce[] = [{ t: .32, ...pos(.32) }, { t: .64, ...pos(.64) }, { t: .88, ...pos(.88) }]
    const x = 600 + dir * maxX * easeOut(t)
    const groundY = 235 + t * (runs === 2 ? 185 : 135)
    const h = t < .32 ? evalArc(t / .32, 18, 36, 0) : t < .64 ? evalArc((t - .32) / .32, 0, 22, 0) : t < .88 ? evalArc((t - .64) / .24, 0, 11, 0) : evalArc((t - .88) / .12, 0, 4, 0)
    return { x, y: groundY - h, groundY, h, radius: 5.2 + t * 3.6, bounces }
}

function Arena({ batColor,bowlColor,mode, delivery, bowlSide, batterLeft, bowlerLeft, aimLine, aimLength, catchSpot, phase, elapsed, duration, shot, impact }: { batColor:string,bowlColor:string,mode: Mode, delivery: DeliveryType, bowlSide: 'left' | 'right', batterLeft: boolean, bowlerLeft: boolean, aimLine: number, aimLength: number, catchSpot: { x: number, y: number } | null, phase: Phase, elapsed: number, duration: number, shot: Shot | undefined, impact: number }) {
    const isBowl = mode === 'bowl'
    const profile = isBowl ? deliveries[delivery] : deliveries.fast
    const struck = phase === 'result'
    const inFlight = phase === 'deliver' || (phase === 'bowl' && elapsed >= windup)
    const progress = struck ? impact : phase === 'deliver' ? elapsed / duration : phase === 'bowl' ? (elapsed - windup) / duration : -1
    const release = struck || phase === 'deliver' ? 1 : phase === 'aim' ? clamp(elapsed / (aimDuration * contact)) : phase === 'bowl' ? clamp(elapsed / windup) : 0
    const follow = struck ? 1 : phase === 'deliver' ? clamp(elapsed / 480) : phase === 'bowl' && elapsed > windup ? clamp((elapsed - windup) / 480) : 0
    const fielderAlert = phase === 'bowl' || phase === 'aim' ? release : struck || phase === 'deliver' ? 1 : 0
    const p = clamp(progress / contact)
    const travel = struck ? clamp(elapsed / 1220) : 0
    const hit = Boolean(struck && shot && !shot.wicket && shot.runs > 0)
    const caught = Boolean(struck && shot && shot.wicket && shot.caught)
    const dotMiss = Boolean(struck && shot && !shot.wicket && shot.runs === 0)
    const side = shot?.direction ?? 0
    const swingAngle = struck && (impact < 1.09 || isBowl) ? Math.min(1, elapsed / 145) : 0
    const angle = 32 + (struck ? Math.sin(swingAngle * Math.PI * .72) * (dotMiss ? 72 : 119) * (1 - clamp((elapsed - 370) / 470)) : inFlight ? p * 18 : 0)

    const targetPt = pitchTargetCoords(aimLine, aimLength)
    const bowlPitchAt = isBowl ? (.28 + aimLength * .54) : profile.pitchAt
    const hitState = hit ? (isBowl ? bowlHitTrajectory(travel, shot!.runs, side) : hitTrajectory(travel, shot!.runs, side)) : null
    const trail1 = hit && travel > .03 ? (isBowl ? bowlHitTrajectory(Math.max(0, travel - .028), shot!.runs, side) : hitTrajectory(Math.max(0, travel - .028), shot!.runs, side)) : null
    const trail2 = hit && travel > .06 ? (isBowl ? bowlHitTrajectory(Math.max(0, travel - .056), shot!.runs, side) : hitTrajectory(Math.max(0, travel - .056), shot!.runs, side)) : null

    let x = 600, y = 421, groundY = 455, radius = 10, heightAboveGround = 34
    let catcherPt: { x: number, y: number, handY: number } | null = null
    if (caught) {
        // Lofted catch landing ANYWHERE in the outfield; nearest of all 4 fielders sprints underneath to grab it!
        const spots = getFielderSpots(mode)
        const tx = catchSpot?.x ?? (side < 0 ? spots[0].x : spots[3].x)
        const ty = catchSpot?.y ?? (side < 0 ? spots[0].y : spots[3].y)
        let nearest = spots[0], bestD = Infinity
        spots.forEach(sp => { const d = Math.hypot(tx - sp.x, ty - sp.y); if (d < bestD) { bestD = d; nearest = sp } })
        const handH = 86 * nearest.s
        catcherPt = { x: tx, y: ty, handY: ty - handH }
        const u = Math.min(1, travel / .62)
        const startGroundY = isBowl ? 236 : 455
        const startH = isBowl ? 18 : 34
        x = 600 + (tx - 600) * u
        groundY = startGroundY + (ty - startGroundY) * u
        heightAboveGround = u < 1 ? evalArc(u, startH, 175, handH) : handH + Math.sin(travel * 14) * 2.5
        y = groundY - heightAboveGround
        radius = (isBowl ? 5.4 : 10) * (1 - u) + (6.8 * nearest.s + 2.2) * u
    } else if (hitState) {
        x = hitState.x; y = hitState.y; groundY = hitState.groundY; radius = isBowl ? hitState.radius : hitState.radius * .86; heightAboveGround = hitState.h
    } else if (isBowl) {
        const releaseX = bowlSide === 'left' ? (bowlerLeft ? 536 : 573) : (bowlerLeft ? 628 : 665)
        const spinTurn = p > bowlPitchAt ? ((p - bowlPitchAt) / (1 - bowlPitchAt)) * profile.turn * .7 : 0
        const endX = 600 + aimLine * 16 - spinTurn
        if (p < bowlPitchAt) {
            const u = p / bowlPitchAt
            x = releaseX + (targetPt.x - releaseX) * u
            groundY = 468 + (targetPt.y - 468) * u
            heightAboveGround = evalArc(u, 167, 172, 0)
        } else {
            const u = (p - bowlPitchAt) / (1 - bowlPitchAt)
            x = targetPt.x + (endX - targetPt.x) * u + (dotMiss ? travel * 18 : 0)
            groundY = targetPt.y + (236 - targetPt.y) * u - (dotMiss ? travel * 28 : 0)
            heightAboveGround = evalArc(u, 0, profile.bouncePeak * .58, dotMiss ? 12 : 18)
        }
        y = groundY - heightAboveGround
        radius = 10.4 - p * 5.2
    } else {
        const bowlX = bowlerLeft ? (580 + 20 * p) : (620 - 20 * p)
        const bowlGroundY = 246 + p * 209
        const bowlHeight = p < .62 ? evalArc(p / .62, 100, 110, 0) : evalArc((p - .62) / .38, 0, 48, 34)
        x = bowlX
        groundY = bowlGroundY
        y = bowlGroundY - bowlHeight + clamp((progress - contact) / .29) * 85
        heightAboveGround = Math.max(0, groundY - y)
        radius = 4.8 + p * 5.4
    }

    const shadowScale = 1 + heightAboveGround / 220
    const shadowOpacity = Math.max(.08, .48 - heightAboveGround / 300)
    const spin = hit ? travel * 680 : p * (delivery === 'spin' && isBowl ? 760 : 420)
    const pitchDustX = isBowl ? targetPt.x : 608
    const pitchDustY = isBowl ? targetPt.y : 375
    const bounceDust = !struck && p > bowlPitchAt - .01 && p < bowlPitchAt + .24 ? (p - (bowlPitchAt - .01)) / .25 : 0
    const ballOpacity = hit || dotMiss ? 1 - clamp((travel - .92) / .08) : 1
    const showTarget = isBowl && phase !== 'end' && phase !== 'result' && phase !== 'break'

    return <svg className="arena" viewBox="0 0 1200 550" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
            <radialGradient id="ballLeather" cx="34%" cy="30%" r="68%">
                <stop offset="0" stopColor="#ff9e9e" />
                <stop offset=".2" stopColor="#e11d48" />
                <stop offset=".68" stopColor="#9f1239" />
                <stop offset="1" stopColor="#4c0519" />
            </radialGradient>
            <radialGradient id="impactGlow">
                <stop offset="0" stopColor="#fffef0" stopOpacity=".9" />
                <stop offset=".45" stopColor="#fde047" stopOpacity=".35" />
                <stop offset="1" stopColor="#fde047" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="targetGlow">
                <stop offset="0" stopColor="#c6fa50" stopOpacity=".55" />
                <stop offset=".65" stopColor="#c6fa50" stopOpacity=".15" />
                <stop offset="1" stopColor="#c6fa50" stopOpacity="0" />
            </radialGradient>
        </defs>

        <Fielders color={bowlColor} alert={fielderAlert} ballX={catcherPt ? catcherPt.x : x} ballY={catcherPt ? catcherPt.y : groundY} hit={hit} wicket={Boolean(struck && shot?.wicket)} caught={caught} travel={travel} cameraMode={mode} />

        {isBowl ? <>
            <Stumps broken={Boolean(struck && shot?.wicket && !shot?.caught)} elapsed={elapsed} x={600} y={235} scale={.48} />
            <BatterFar color={batColor} angle={angle} leftHanded={batterLeft} />
        </> : <>
            <Bowler color={bowlColor} phase={release} follow={follow} leftArm={bowlerLeft} />
        </>}

        {showTarget && <g transform={`translate(${targetPt.x} ${targetPt.y})`}>
            <ellipse rx={targetPt.rx * 1.45} ry={targetPt.ry * 1.5} fill="url(#targetGlow)" />
            <ellipse rx={targetPt.rx} ry={targetPt.ry} fill="none" stroke="#c6fa50" strokeWidth="2.2" strokeDasharray="5 3" />
            <ellipse rx={targetPt.rx * .42} ry={targetPt.ry * .45} fill="#c6fa50" opacity=".88" />
            <path d={`M${-targetPt.rx - 6} 0h6M${targetPt.rx} 0h6M0 ${-targetPt.ry - 4}v4M0 ${targetPt.ry}v4`} stroke="#c6fa50" strokeWidth="1.6" />
            <g transform={`translate(${targetPt.rx + 12} 4)`}>
                <rect x="-4" y="-11" width="88" height="16" rx="4" fill="#090f1ecc" stroke="#c6fa5066" strokeWidth="1" />
                <text x="40" y="0" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#d9f99d" letterSpacing=".8">{aimZoneLabel(aimLine, aimLength)}</text>
            </g>
        </g>}

        {bounceDust > 0 && <g transform={`translate(${pitchDustX} ${pitchDustY})`} opacity={(1 - bounceDust) * .55}>
            <ellipse rx={10 + bounceDust * 28} ry={3 + bounceDust * 8} fill="#e6cfa8" />
            <ellipse cx={-6 - bounceDust * 10} cy={-bounceDust * 8} rx={4 + bounceDust * 9} ry={2 + bounceDust * 4} fill="#f5e6cc" />
            <ellipse cx={8 + bounceDust * 12} cy={-bounceDust * 6} rx={3 + bounceDust * 8} ry={2 + bounceDust * 3} fill="#d6b88d" />
        </g>}

        {hitState && hitState.bounces.map((b, idx) => {
            const age = (travel - b.t) / .18
            if (age <= 0 || age >= 1) return null
            return <g key={idx} transform={`translate(${b.x} ${b.y})`} opacity={(1 - age) * .58}>
                <ellipse rx={6 + age * 20} ry={2 + age * 6} fill="none" stroke="#d9f99d" strokeWidth="1.8" />
                <ellipse rx={4 + age * 12} ry={1.5 + age * 3.5} fill="#cbd5e1" opacity=".5" />
            </g>
        })}

        {isBowl ? <>
            <Stumps broken={false} elapsed={0} x={600} y={516} scale={1} />
            <BowlerBack color={bowlColor} phase={release} follow={follow} bowlSide={bowlSide} leftArm={bowlerLeft} />
        </> : <>
            <Batter color={batColor} angle={angle} leftHanded={batterLeft} />
            <Stumps broken={Boolean(struck && shot?.wicket && !shot?.caught)} elapsed={elapsed} />
        </>}

        {caught && catcherPt && travel >= .62 && travel < .95 && <g transform={`translate(${catcherPt.x} ${catcherPt.handY})`} opacity={1 - (travel - .62) / .33}>
            <circle r={10 + (travel - .62) * 120} fill="none" stroke="#c6fa50" strokeWidth="2.8" />
        </g>}

        {progress >= 0 && travel < 1 && <g opacity={ballOpacity}>
            <ellipse cx={x} cy={groundY} rx={radius * 1.45 * shadowScale} ry={radius * .42 * shadowScale} fill="#0a0f18" opacity={shadowOpacity} />
            {trail2 && <circle cx={trail2.x} cy={trail2.y} r={trail2.radius * .68} fill="#e11d48" opacity=".1" />}
            {trail1 && <circle cx={trail1.x} cy={trail1.y} r={trail1.radius * .84} fill="#e11d48" opacity=".2" />}
            <g transform={`translate(${x} ${y})`}>
                <circle r={radius} fill="url(#ballLeather)" />
                <g transform={`rotate(${spin})`}>
                    <path d={`M${-radius * .78} ${-radius * .45}Q0 ${radius * .15} ${radius * .78} ${radius * .45}`} stroke="#f8fafc" strokeWidth={Math.max(1.1, radius * .15)} strokeDasharray="2.2 1.6" fill="none" opacity=".88" />
                    <path d={`M${-radius * .72} ${-radius * .56}Q0 ${radius * .04} ${radius * .72} ${radius * .34}`} stroke="#fde68a" strokeWidth={Math.max(.7, radius * .08)} strokeDasharray="2.2 1.6" fill="none" opacity=".55" />
                </g>
                <ellipse cx={-radius * .32} cy={-radius * .34} rx={radius * .26} ry={radius * .16} transform="rotate(-30)" fill="#ffffff" opacity=".55" />
            </g>
        </g>}

        {hit && elapsed < 280 && <g transform={isBowl ? 'translate(596 224) scale(.6)' : 'translate(600 420)'} opacity={1 - elapsed / 280}>
            <circle r={12 + travel * 78} fill="url(#impactGlow)" />
            <circle r={8 + travel * 56} fill="none" stroke="#fff9c4" strokeWidth="2.5" opacity=".7" />
        </g>}
    </svg>
}

export default function Game() {
    // Match setup, 8-team tournament & 2-innings state
    const [setupStep, setSetupStep] = useState<SetupStep>('welcome')
    const [format, setFormat] = useState<Format>('quick')
    const [oversLimit, setOversLimit] = useState<2 | 3 | 5>(2)
    const [difficulty, setDifficulty] = useState<Difficulty>('pro')
    const [stadium, setStadium] = useState<StadiumTheme>('night')
    const [freeHit, setFreeHit] = useState(false)
    const [safeShot, setSafeShot] = useState(false)
    const [superOver, setSuperOver] = useState(false)
    const [userTeam, setUserTeam] = useState<Team>(teams[0])
    const [quickOpp, setQuickOpp] = useState<Team>(teams[1])
    const [tournament, setTournament] = useState<Tournament | null>(null)
    const [savedTourney, setSavedTourney] = useState<Tournament | null>(null)
    const [career, setCareer] = useState<CareerStats>(emptyCareer)
    const [showCareer, setShowCareer] = useState(false)
    const [customSquads, setCustomSquads] = useState<Record<string, CustomSquad>>({})
    const [tourneyTab, setTourneyTab] = useState<'table' | 'xi' | 'leaders'>('table')
    const [playingXIByTeam, setPlayingXIByTeam] = useState<Record<string, string[]>>({})
    const [showCard, setShowCard] = useState(false)
    const [tossState, setTossState] = useState<TossState>('call')
    const [coinFace, setCoinFace] = useState<CoinFace>('heads')
    const [aiTossMode, setAiTossMode] = useState<Mode>('bat')

    // Live match state (2 full innings — target is ALWAYS set by Innings 1!)
    const [innings, setInnings] = useState<1 | 2>(1)
    const [firstInn, setFirstInn] = useState<{ runs: number, wickets: number, battedBy: 'user' | 'ai' } | null>(null)
    const [firstInnCard, setFirstInnCard] = useState<InningsCard | null>(null)
    const [mode, setMode] = useState<Mode>('bat')
    const [shotDir, setShotDir] = useState<ShotDir>(0)
    const [delivery, setDelivery] = useState<DeliveryType>('fast')
    const [bowlSide, setBowlSide] = useState<'left' | 'right'>('left')
    const [aimLine, setAimLine] = useState(deliveries.fast.idealLine)
    const [aimLength, setAimLength] = useState(deliveries.fast.idealLength)
    const [phase, setPhase] = useState<Phase>('ready')
    const [panel, setPanel] = useState<Panel>(null)
    const [history, setHistory] = useState<Shot[]>([])
    const [elapsed, setElapsed] = useState(0)
    const [sound, setSound] = useState(true)
    const [best, setBest] = useState(0)
    const [cupsWon, setCupsWon] = useState(0)
    const impact = useRef(0)
    const pendingShot = useRef<Shot | null>(null)
    const catchSpotRef = useRef<{ x: number, y: number } | null>(null)
    const tossTimer = useRef<number | null>(null)
    const audio = useRef<AudioContext | null>(null)
    const locked = useRef(false)
    const modal = useRef<HTMLDialogElement>(null)
    const fieldRef = useRef<HTMLDivElement>(null)

    const isBowl = mode === 'bowl'
    const isCup = format === 'tournament'
    const opponent = isCup && tournament ? tournamentNextOpponent(tournament) : quickOpp
    const dynamicTarget = firstInn ? firstInn.runs + 1 : null
    const totalOvers = superOver ? 1 : oversLimit
    const totalBalls = totalOvers * 6
    const maxWickets = superOver ? 2 : Math.min(5, oversLimit + 1)
    const diff = difficultyConfig[difficulty]
    const baseDuration = isBowl ? deliveries[delivery].duration : deliverySpeeds[(history.length - (phase === 'result' ? 1 : 0)) % deliverySpeeds.length]
    const duration = Math.round(baseDuration * diff.speedMult)
    const inn1 = firstInningsScore(history, totalBalls, maxWickets)
    const inn2 = dynamicTarget !== null ? (isBowl ? bowlScore(history, dynamicTarget, totalBalls, maxWickets) : score(history, dynamicTarget, totalBalls, maxWickets)) : null
    const runs = innings === 1 ? inn1.runs : (inn2?.runs ?? 0)
    const wickets = innings === 1 ? inn1.wickets : (inn2?.wickets ?? 0)
    const left = innings === 1 ? inn1.left : (inn2?.left ?? totalBalls)
    const need = inn2?.need ?? 0
    const inningsFinished = innings === 1 ? inn1.finished : Boolean(inn2?.finished)
    const matchWon = Boolean(inn2?.won)
    const matchTied = Boolean(innings === 2 && inn2?.finished && !inn2.won && dynamicTarget !== null && runs === dynamicTarget - 1)
    const last = history[history.length - 1]
    const progress = isBowl ? (phase === 'aim' ? elapsed / aimDuration : phase === 'deliver' ? elapsed / duration : -1) : (elapsed - windup) / duration
    const marker = phase === 'result' || phase === 'deliver' ? impact.current : progress
    const legalBalls = totalBalls - left
    const over = Math.floor(legalBalls / 6) + '.' + legalBalls % 6
    const crr = legalBalls > 0 ? ((runs / legalBalls) * 6).toFixed(1) : '0.0'
    const rrr = innings === 2 && left > 0 && need > 0 ? ((need / left) * 6).toFixed(1) : null
    const fours = history.filter(h => h.runs === 4).length
    const sixes = history.filter(h => h.runs === 6).length
    const strikeRate = history.length > 0 ? Math.round(history.reduce((sum, shot) => sum + shot.runs, 0) * 100 / history.length) : 0
    const ready = phase === 'ready'
    const ended = phase === 'end'
    const battingTeam = isBowl ? opponent : userTeam
    const bowlingTeam = isBowl ? userTeam : opponent
    const fullUser15 = getFull15Squad(userTeam.id, customSquads[userTeam.id]?.roster)
    const activeXI = playingXIByTeam[userTeam.id]?.length === 11 ? playingXIByTeam[userTeam.id] : fullUser15.slice(0, 11).map(p => p.name)
    // Build effective squad map prioritizing the user's selected Playing XI (11 of 15)
    const effectiveSquads: Record<string, { batters: string[], bowlers: string[] }> = { ...customSquads }
    const xiSlots = fullUser15.filter(p => activeXI.includes(p.name))
    const xiBats = xiSlots.filter(p => p.role !== 'BOWL').map(p => p.name)
    const xiBowls = xiSlots.filter(p => p.role === 'BOWL' || p.role === 'ALL').map(p => p.name)
    effectiveSquads[userTeam.id] = {
        batters: xiBats.length >= 4 ? xiBats : xiSlots.map(p => p.name),
        bowlers: xiBowls.length >= 2 ? xiBowls : xiSlots.slice().reverse().map(p => p.name),
    }
    const batLineup = effectiveSquads[battingTeam.id]?.batters ?? squads[battingTeam.id]?.batters ?? ['Batter 1']
    const bowlLineup = effectiveSquads[bowlingTeam.id]?.bowlers ?? squads[bowlingTeam.id]?.bowlers ?? ['Bowler 1']
    const strikerName = batLineup[wickets % batLineup.length]
    const overIndex = Math.floor((legalBalls - (phase === 'result' && last && !last.noBall ? 1 : 0)) / 6)
    const bowlerName = bowlLineup[overIndex % bowlLineup.length]
    const strikerHand = getBatHand(strikerName)
    const bowlerArm = getBowlArm(bowlerName)
    const batterLeft = strikerHand === 'LHB'
    const bowlerLeft = bowlerArm === 'LA'
    const liveCard = buildInningsCard(history, battingTeam, bowlingTeam, effectiveSquads)
    const currentOver = liveCard.overLogs[overIndex] ?? []
    const countedShots = currentOver.filter(shot => !shot.noBall)
    const noBalls = currentOver.length - countedShots.length
    const liveCommentary = commentary(last, battingTeam.code, bowlingTeam.code, delivery)
    const speedKmh = isBowl ? deliveries[delivery].speed : `${Math.round(166 - (duration - 1150) * .055)} km/h`
    let sixStreak = 0
    for (let i = history.length - 1; i >= 0 && history[i].runs === 6; i--)sixStreak++
    let wicketStreak = 0
    for (let i = history.length - 1; i >= 0 && history[i].wicket; i--)wicketStreak++
    const streakBadge = isBowl
        ? (wicketStreak >= 3 ? '🎩 HAT-TRICK!' : wicketStreak === 2 ? '🔥 HAT-TRICK BALL!' : null)
        : (sixStreak >= 2 ? `🔥 ${sixStreak}x SIXES IN A ROW!` : null)
    const potm = ended ? playerOfTheMatch(firstInnCard ? [firstInnCard, liveCard] : [liveCard]) : null

    function selectDelivery(d: DeliveryType) {
        setDelivery(d); setAimLine(deliveries[d].idealLine); setAimLength(deliveries[d].idealLength)
    }
    function updateAimFromPointer(e: React.PointerEvent<HTMLDivElement>) {
        if (!isBowl || phase === 'deliver' || phase === 'end' || phase === 'break' || setupStep !== 'none' || !fieldRef.current) return
        const rect = fieldRef.current.getBoundingClientRect()
        const sc = Math.max(rect.width / 1200, rect.height / 550)
        const svgX = (e.clientX - rect.left - (rect.width - 1200 * sc) / 2) / sc
        const svgY = (e.clientY - rect.top - (rect.height - 550 * sc) / 2) / sc
        if (svgY < 225 || svgY > 440 || svgX < 420 || svgX > 780) return
        const clampedY = Math.min(390, Math.max(252, svgY))
        const len = clamp((390 - clampedY) / 138)
        const frac = (clampedY - 220) / 330
        const halfW = (50 + frac * 138) * .65
        const line = Math.max(-1, Math.min(1, (svgX - 600) / halfW))
        setAimLength(len); setAimLine(line)
    }

    function playSfx(kind: 'start' | 'hit' | 'boundary' | 'wicket' | 'catch' | 'dot', r = 0) {
        if (!sound || !window.AudioContext) return
        const ctx = audio.current ?? (audio.current = new AudioContext())
        if (ctx.state === 'suspended') void ctx.resume()
        const now = ctx.currentTime
        const makeNoise = (dur: number) => {
            const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate)
            const data = buf.getChannelData(0)
            for (let i = 0; i < data.length; i++)data[i] = Math.random() * 2 - 1
            const src = ctx.createBufferSource(); src.buffer = buf; return src
        }
        if (kind === 'start' || kind === 'dot') {
            const osc = ctx.createOscillator(), gain = ctx.createGain()
            osc.type = 'triangle'
            osc.frequency.setValueAtTime(kind === 'dot' ? 340 : 520, now)
            osc.frequency.exponentialRampToValueAtTime(kind === 'dot' ? 190 : 760, now + .09)
            gain.gain.setValueAtTime(.08, now)
            gain.gain.exponentialRampToValueAtTime(.001, now + .11)
            osc.connect(gain).connect(ctx.destination); osc.start(now); osc.stop(now + .12)
            return
        }
        if (kind === 'catch') {
            const nick = makeNoise(.035), nF = ctx.createBiquadFilter(), nG = ctx.createGain()
            nF.type = 'bandpass'; nF.frequency.value = 2600; nF.Q.value = 2
            nG.gain.setValueAtTime(.16, now); nG.gain.exponentialRampToValueAtTime(.001, now + .035)
            nick.connect(nF).connect(nG).connect(ctx.destination); nick.start(now); nick.stop(now + .04)
            const at = now + .74
            const slap = makeNoise(.04), sF = ctx.createBiquadFilter(), sG = ctx.createGain()
            sF.type = 'lowpass'; sF.frequency.value = 1200
            sG.gain.setValueAtTime(.22, at); sG.gain.exponentialRampToValueAtTime(.001, at + .04)
            slap.connect(sF).connect(sG).connect(ctx.destination); slap.start(at); slap.stop(at + .045)
            const crowd = makeNoise(.65), cF = ctx.createBiquadFilter(), cG = ctx.createGain()
            cF.type = 'bandpass'; cF.frequency.setValueAtTime(820, at); cF.frequency.linearRampToValueAtTime(1180, at + .35); cF.Q.value = .9
            cG.gain.setValueAtTime(.001, at); cG.gain.linearRampToValueAtTime(.08, at + .14); cG.gain.exponentialRampToValueAtTime(.001, at + .65)
            crowd.connect(cF).connect(cG).connect(ctx.destination); crowd.start(at); crowd.stop(at + .66)
            return
        }
        if (kind === 'wicket') {
            ;[0, .055, .115].forEach((delay, idx) => {
                const osc = ctx.createOscillator(), gain = ctx.createGain()
                osc.type = 'triangle'
                const base = 330 + idx * 95
                osc.frequency.setValueAtTime(base, now + delay)
                osc.frequency.exponentialRampToValueAtTime(base * .38, now + delay + .09)
                gain.gain.setValueAtTime(.16 - idx * .03, now + delay)
                gain.gain.exponentialRampToValueAtTime(.001, now + delay + .1)
                osc.connect(gain).connect(ctx.destination); osc.start(now + delay); osc.stop(now + delay + .11)
            })
            return
        }
        const strong = kind === 'boundary'
        const wood = ctx.createOscillator(), wGain = ctx.createGain()
        wood.type = 'triangle'
        wood.frequency.setValueAtTime(strong ? 290 : 230, now)
        wood.frequency.exponentialRampToValueAtTime(85, now + .075)
        wGain.gain.setValueAtTime(strong ? .28 : .18, now)
        wGain.gain.exponentialRampToValueAtTime(.001, now + .08)
        wood.connect(wGain).connect(ctx.destination); wood.start(now); wood.stop(now + .085)

        const snap = makeNoise(.045), filter = ctx.createBiquadFilter(), sGain = ctx.createGain()
        filter.type = 'bandpass'; filter.frequency.value = strong ? 2200 : 1500; filter.Q.value = 1.4
        sGain.gain.setValueAtTime(strong ? .24 : .14, now)
        sGain.gain.exponentialRampToValueAtTime(.001, now + .045)
        snap.connect(filter).connect(sGain).connect(ctx.destination); snap.start(now); snap.stop(now + .05)

        const bounceTimes = r === 6 ? [.72, .90] : r === 4 ? [.36, .64, .84] : r === 2 ? [.40, .72] : [.26, .56]
        bounceTimes.forEach((bt, idx) => {
            const at = now + bt * 1.22
            const thud = ctx.createOscillator(), tGain = ctx.createGain()
            thud.type = 'sine'
            thud.frequency.setValueAtTime(145 - idx * 20, at)
            thud.frequency.exponentialRampToValueAtTime(48, at + .065)
            tGain.gain.setValueAtTime((.09 - idx * .022) * (r === 6 ? .7 : 1), at)
            tGain.gain.exponentialRampToValueAtTime(.001, at + .07)
            thud.connect(tGain).connect(ctx.destination); thud.start(at); thud.stop(at + .075)
        })
        if (strong) {
            const crowd = makeNoise(.85), cFilter = ctx.createBiquadFilter(), cGain = ctx.createGain()
            cFilter.type = 'bandpass'; cFilter.frequency.setValueAtTime(780, now + .04); cFilter.frequency.linearRampToValueAtTime(1150, now + .45); cFilter.Q.value = .9
            cGain.gain.setValueAtTime(.001, now + .03)
            cGain.gain.linearRampToValueAtTime(.085, now + .22)
            cGain.gain.exponentialRampToValueAtTime(.001, now + .85)
            crowd.connect(cFilter).connect(cGain).connect(ctx.destination); crowd.start(now + .03); crowd.stop(now + .86)
        }
    }

    function begin(nextMode: Mode = mode) {
        locked.current = false; pendingShot.current = null; setElapsed(0); setPhase(nextMode === 'bowl' ? 'aim' : 'bowl')
        if (nextMode === 'bat' && history.length > 0 && !freeHit && Math.random() < .15) setFreeHit(true)
    }
    function cycleStadium() {
        setStadium(s => s === 'night' ? 'sunset' : s === 'sunset' ? 'day' : 'night')
    }
    function clearMatchState() {
        if (tossTimer.current) window.clearTimeout(tossTimer.current)
        setPanel(null); setShowCard(false); setHistory([]); setElapsed(0); setPhase('ready'); setInnings(1); setFirstInn(null); setFirstInnCard(null); setSuperOver(false); setFreeHit(false); locked.current = false; pendingShot.current = null
    }
    function startSuperOver() {
        if (tossTimer.current) window.clearTimeout(tossTimer.current)
        setSuperOver(true); setInnings(1); setFirstInn(null); setFirstInnCard(null); setFreeHit(false); setHistory([]); setElapsed(0); setMode('bat'); locked.current = false; pendingShot.current = null
        playSfx('start')
        begin('bat')
    }
    function resumeSavedTournament() {
        if (!savedTourney) return
        setFormat('tournament'); setUserTeam(savedTourney.userTeam); setTournament(savedTourney); setSetupStep('bracket')
    }
    function openNewMatchModal() {
        clearMatchState(); setSetupStep('welcome')
    }
    function pickFormat(next: Format) {
        setFormat(next)
        setSetupStep('team')
    }
    function confirmTeam(team: Team) {
        setUserTeam(team)
        if (quickOpp.id === team.id) setQuickOpp(teams.find(t => t.id !== team.id) ?? teams[1])
        if (format === 'tournament') {
            const fresh = createTournament(team.id)
            setTournament(fresh); setSavedTourney(fresh)
            try { localStorage.setItem('box-tournament-v1', JSON.stringify(fresh)) } catch { }
            setSetupStep('bracket')
        } else {
            setTossState('call')
            setSetupStep('toss')
        }
    }
    function startToss() {
        clearMatchState(); setTossState('call'); setSetupStep('toss')
    }
    function callToss(call: CoinFace) {
        if (tossState !== 'call') return
        playSfx('start')
        setTossState('flipping')
        const landed: CoinFace = Math.random() < .5 ? 'heads' : 'tails'
        const userWon = landed === call
        const aiPick: Mode = Math.random() < .5 ? 'bat' : 'bowl'
        tossTimer.current = window.setTimeout(() => {
            setCoinFace(landed); setAiTossMode(aiPick); setTossState(userWon ? 'won' : 'lost')
            playSfx(userWon ? 'start' : 'dot')
        }, 900)
    }
    function acceptToss(chosenMode: Mode) {
        clearMatchState()
        setMode(chosenMode)
        setSetupStep('none')
        playSfx('start')
        begin(chosenMode)
    }
    function startSecondInnings() {
        const nextMode: Mode = mode === 'bat' ? 'bowl' : 'bat'
        setMode(nextMode); setInnings(2); setFreeHit(false); setHistory([]); setElapsed(0); locked.current = false; pendingShot.current = null
        playSfx('start')
        begin(nextMode)
    }
    function resetCurrentMatch() {
        clearMatchState(); setTossState('call'); setSetupStep('toss')
    }

    function updateCareer(mut: (c: CareerStats) => CareerStats) {
        setCareer(prev => {
            const next = mut(prev)
            try { localStorage.setItem('box-career-v1', JSON.stringify(next)) } catch { }
            return next
        })
    }
    function commitShot(shot: Shot) {
        if (shot.wicket && shot.caught) {
            const spots = getFielderSpots(mode)
            const candidates = shot.direction < 0 ? [spots[0], spots[1]] : shot.direction > 0 ? [spots[2], spots[3]] : spots
            const anchor = candidates[Math.floor(Math.random() * candidates.length)]
            const cx = Math.min(1010, Math.max(190, anchor.x + (Math.random() * 150 - 75)))
            const cy = Math.min(410, Math.max(225, anchor.y + (Math.random() * 76 - 34)))
            catchSpotRef.current = { x: cx, y: cy }
        } else {
            catchSpotRef.current = null
        }
        playSfx(shot.wicket ? (shot.caught ? 'catch' : 'wicket') : shot.runs === 0 ? 'dot' : shot.runs >= 4 ? 'boundary' : 'hit', shot.runs)
        const next = [...history, shot]
        setHistory(next); setElapsed(0); setPhase('result')
        if (mode === 'bat') {
            const total = firstInningsScore(next).runs
            if (total > best) { setBest(total); try { localStorage.setItem('box-best', String(total)) } catch { } }
            updateCareer(c => ({ ...c, runs: c.runs + shot.runs, fours: c.fours + (shot.runs === 4 ? 1 : 0), sixes: c.sixes + (shot.runs === 6 ? 1 : 0), bestInnings: Math.max(c.bestInnings, total) }))
        } else if (shot.wicket) {
            let ws = 0
            for (let i = next.length - 1; i >= 0 && next[i].wicket; i--)ws++
            updateCareer(c => ({ ...c, wickets: c.wickets + 1, catches: c.catches + (shot.caught ? 1 : 0), hatTricks: c.hatTricks + (ws === 3 ? 1 : 0) }))
        }
    }
    function strike(value: number) {
        if (locked.current) return
        locked.current = true; impact.current = value
        const s = swing(value, shotDir, freeHit, safeShot, diff.windowMult)
        setFreeHit(false)
        commitShot(s)
    }
    function releaseBall(value: number) {
        if (locked.current) return
        locked.current = true; impact.current = value
        pendingShot.current = bowlDelivery(value, delivery, history.length, aimLine, aimLength, freeHit)
        playSfx('start'); setElapsed(0); setPhase('deliver')
    }
    function resolveDelivery() {
        const shot = pendingShot.current ?? bowlDelivery(1.1, delivery, history.length, aimLine, aimLength, freeHit)
        pendingShot.current = null
        setFreeHit(Boolean(shot.noBall))
        commitShot(shot)
    }
    function handleInningsEnd() {
        if (innings === 1) {
            const s = firstInningsScore(history, totalBalls, maxWickets)
            setFirstInn({ runs: s.runs, wickets: s.wickets, battedBy: mode === 'bat' ? 'user' : 'ai' })
            setFirstInnCard(buildInningsCard(history, battingTeam, bowlingTeam, effectiveSquads))
            setPhase('break')
            return
        }
        const res = dynamicTarget !== null ? (isBowl ? bowlScore(history, dynamicTarget, totalBalls, maxWickets) : score(history, dynamicTarget, totalBalls, maxWickets)) : null
        const tied = Boolean(res && !res.won && dynamicTarget !== null && res.runs === dynamicTarget - 1)
        setPhase('end')
        if (res && !tied) updateCareer(c => ({ ...c, matches: c.matches + 1, wins: c.wins + (res.won ? 1 : 0) }))
        if (isCup && tournament && res && !tied) {
            const marginRuns = Math.abs((firstInn?.runs ?? 0) - res.runs)
            const summary = `${userTeam.code} ${res.won ? 'won' : 'lost'} (${firstInn?.runs ?? 0}-${res.runs})`
            const secondCard = buildInningsCard(history, battingTeam, bowlingTeam, effectiveSquads)
            const cards = firstInnCard ? [firstInnCard, secondCard] : [secondCard]
            const updated = recordTournamentMatch(tournament, res.won, marginRuns, summary, cards)
            setTournament(updated)
            setSavedTourney(updated.phase === 'done' ? null : updated)
            try {
                if (updated.phase === 'done') localStorage.removeItem('box-tournament-v1')
                else localStorage.setItem('box-tournament-v1', JSON.stringify(updated))
            } catch { }
            if (updated.champion?.id === userTeam.id) {
                const c = cupsWon + 1; setCupsWon(c)
                try { localStorage.setItem('box-cups', String(c)) } catch { }
                updateCareer(st => ({ ...st, cups: st.cups + 1 }))
            }
        }
    }
    function play() {
        if (panel || setupStep !== 'none' || showCard || showCareer) return
        if (phase === 'break') { startSecondInnings(); return }
        if (ready) { playSfx('start'); begin(); return }
        if (ended) {
            if (isCup && tournament && tournament.phase !== 'done') { setSetupStep('bracket'); return }
            resetCurrentMatch(); return
        }
        if (mode === 'bat' && phase === 'bowl' && progress >= 0) strike(progress)
        else if (mode === 'bowl' && phase === 'aim') releaseBall(elapsed / aimDuration)
    }

    useEffect(() => {
        try {
            setBest(Number(localStorage.getItem('box-best')) || 0)
            setCupsWon(Number(localStorage.getItem('box-cups')) || 0)
            const raw = localStorage.getItem('box-tournament-v1')
            if (raw) {
                const parsed = JSON.parse(raw) as Tournament
                if (parsed && parsed.phase !== 'done' && parsed.userTeam) setSavedTourney(parsed)
            }
            const rawCareer = localStorage.getItem('box-career-v1')
            if (rawCareer) setCareer({ ...emptyCareer, ...JSON.parse(rawCareer) })
            const rawSq = localStorage.getItem('box-custom-squads-v1')
            if (rawSq) setCustomSquads(JSON.parse(rawSq))
            const rawXI = localStorage.getItem('box-playing-xi-v1')
            if (rawXI) setPlayingXIByTeam(JSON.parse(rawXI))
            const activeTeamId = localStorage.getItem('box-active-team')
            if (activeTeamId) {
                const found = teams.find(t => t.id === activeTeamId)
                if (found) setUserTeam(found)
            }
            // If returning from completing an Auction, skip the Welcome modal and open straight into the 14-Match Tournament!
            const afterAuctionTeamId = localStorage.getItem('box-start-after-auction')
            if (afterAuctionTeamId) {
                localStorage.removeItem('box-start-after-auction')
                const found = teams.find(t => t.id === afterAuctionTeamId) ?? teams[0]
                const fresh = createTournament(found.id)
                setUserTeam(found)
                setFormat('tournament')
                setTournament(fresh)
                setSavedTourney(fresh)
                localStorage.setItem('box-tournament-v1', JSON.stringify(fresh))
                setSetupStep('bracket')
            }
        } catch { }
        return () => { if (tossTimer.current) window.clearTimeout(tossTimer.current); void audio.current?.close() }
    }, [])
    useEffect(() => {
        if (panel) modal.current?.showModal()
        else modal.current?.close()
    }, [panel])
    useEffect(() => {
        if (panel || setupStep !== 'none' || showCard || showCareer || phase === 'ready' || phase === 'break' || phase === 'end') return
        let frame = 0, previous = performance.now(), t = elapsed
        const loop = (now: number) => {
            t += Math.min(55, now - previous); previous = now
            if (phase === 'bowl' && t >= windup + duration * 1.09) { strike(1.1); return }
            if (phase === 'aim' && t >= aimDuration * 1.09) { releaseBall(1.1); return }
            if (phase === 'deliver' && t >= duration * contact) { resolveDelivery(); return }
            if (phase === 'result' && t >= hold) {
                if (inningsFinished) handleInningsEnd()
                else begin()
                return
            }
            setElapsed(t); frame = requestAnimationFrame(loop)
        }
        frame = requestAnimationFrame(loop)
        return () => cancelAnimationFrame(frame)
    }, [phase, panel, setupStep, showCard, showCareer, sound, mode, delivery, aimLine, aimLength, innings, history])
    useEffect(() => {
        const key = (e: KeyboardEvent) => {
            if (e.repeat || panel || setupStep !== 'none' || showCard || showCareer) return
            if (e.code === 'Space') { e.preventDefault(); play() }
            if (!isBowl && e.code === 'ArrowLeft') { e.preventDefault(); setShotDir(-1) }
            if (!isBowl && e.code === 'ArrowUp') { e.preventDefault(); setShotDir(0) }
            if (!isBowl && e.code === 'ArrowRight') { e.preventDefault(); setShotDir(1) }
            if (!isBowl && (e.code === 'ShiftLeft' || e.code === 'ShiftRight')) { e.preventDefault(); setSafeShot(s => !s) }
            if ((e.code === 'KeyP' || e.code === 'Escape') && !ready && !ended && phase !== 'break') setPanel('pause')
        }
        const hide = () => { if (document.hidden && !ready && !ended && phase !== 'break' && !panel && setupStep === 'none') setPanel('pause') }
        window.addEventListener('keydown', key)
        document.addEventListener('visibilitychange', hide)
        return () => { window.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', hide) }
    })

    const heading = panel === 'rules' ? 'How to play' : panel === 'reset' ? 'Restart match?' : 'Match paused'
    const feedbackBad = last ? (isBowl ? !last.wicket && last.runs >= 4 : last.wicket) : false
    const feedbackHead = last ? (last.wicket ? (last.caught ? 'CAUGHT!' : isBowl ? 'WICKET!' : 'OUT') : last.noBall ? '+' + (last.runs + 1) : last.runs === 0 ? 'DOT' : '+' + last.runs) : ''
    const meterHint = isBowl
        ? (ready ? 'Aim target on pitch & bowl' : phase === 'aim' ? 'Hit green to release!' : phase === 'deliver' ? 'Ball in flight…' : phase === 'break' ? 'Innings break' : ended ? 'Match complete' : last?.label ?? '')
        : (ready ? 'Aim for the green' : phase === 'bowl' ? progress < 0 ? 'Get ready…' : progress < .69 ? 'Watch the ball' : 'Swing now!' : phase === 'break' ? 'Innings break' : ended ? 'Match complete' : last?.label ?? '')
    const btnLabel = ready ? (isBowl ? 'Start bowling' : 'Start batting') : phase === 'break' ? (isBowl ? 'Start Batting' : 'Start Bowling') : ended ? 'Next' : phase === 'result' ? 'Next ball' : isBowl ? (phase === 'deliver' ? 'Delivering…' : 'Release') : (progress < 0 ? 'Get ready' : 'Swing')
    const btnDisabled = setupStep !== 'none' || phase === 'result' || phase === 'deliver' || (phase === 'bowl' && progress < 0)
    const cupChampion = Boolean(isCup && tournament?.champion?.id === userTeam.id)

    return <main>
        <header>
            <div className="brand"><svg width="42" height="42" viewBox="0 0 44 44" aria-hidden="true"><path fill="currentColor" d="M7 3h34l-7 38H0z" /><path d="M8 27l9-15 7 5-10 14zm13 3 10-15m-21 15-3 5" stroke="#111524" strokeWidth="4" /><circle cx="31" cy="10" r="4" fill="#111524" /></svg>BOX<span>CRICKET</span></div>
            <div className="headerButtons">
                <button aria-label="New Match" onClick={openNewMatchModal}><Swords /><span>New Match</span></button>
                <Link href="/auction" className="navLinkBtn" aria-label="Live Player Auction"><Gavel size={18} /><span>Auction</span></Link>
                <button aria-label="Match Scorecard" onClick={() => setShowCard(true)}><ClipboardList /><span>Scorecard</span></button>
                <button aria-label="Career Stats" onClick={() => setShowCareer(true)}><Award /><span>Career</span></button>
                {isCup && tournament && <button aria-label="Tournament Table" onClick={() => setSetupStep('bracket')}><LayoutGrid /><span>Table</span></button>}
                <button aria-label="How to play" onClick={() => setPanel('rules')}><CircleHelp /><span>Rules</span></button>
                <button aria-label={`Switch stadium lighting (${stadium})`} title={`Stadium: ${stadium}`} onClick={cycleStadium}>{stadium === 'night' ? <Moon /> : stadium === 'sunset' ? <Sunset /> : <Sun />}</button>
                <button aria-label={sound ? 'Mute sound' : 'Enable sound'} onClick={() => setSound(!sound)}>{sound ? <Volume2 /> : <VolumeX />}</button>
                {!ready && !ended && phase !== 'break' && setupStep === 'none' && <button aria-label="Pause game" onClick={() => setPanel('pause')}><Pause /></button>}
                <button aria-label="Restart match" onClick={() => ready || ended ? resetCurrentMatch() : setPanel('reset')}><RotateCcw /></button>
            </div>
        </header>
        <div className="match">
            <div className="matchBanner" aria-label="Matchup">
                <div className={'bannerTeam' + (battingTeam.id === userTeam.id ? ' activeBat' : '')}>
                    <span className="miniBadge" style={{ background: userTeam.color }}>{userTeam.code}</span>
                    <b>{userTeam.name}</b>
                    <i>YOU{battingTeam.id === userTeam.id ? ' · BAT' : ' · BOWL'}</i>
                </div>
                <span className="vsPill">VS</span>
                <div className={'bannerTeam' + (battingTeam.id === opponent.id ? ' activeBat' : '')}>
                    <span className="miniBadge" style={{ background: opponent.color }}>{opponent.code}</span>
                    <b>{opponent.name}</b>
                    <i>{battingTeam.id === opponent.id ? 'BAT' : 'BOWL'}</i>
                </div>
                <span className="stageTag">{superOver ? '⚡ SUPER OVER' : isCup && tournament ? tournamentStageLabel(tournament) : `Quick Match · ${totalOvers} Ov`}</span>
            </div>
            <section className="scoreboard" aria-label="Scoreboard">
                <div className="stats">
                    <div><small>{battingTeam.code} {innings === 1 ? '1st' : '2nd'}</small><strong>{runs}<span>/{wickets}</span></strong></div>
                    <div><small>Overs</small><strong>{over}<i> / {totalOvers}</i></strong></div>
                    <div><small>{innings === 1 ? 'Innings' : isBowl ? 'Defend' : 'Target'}</small><strong>{innings === 1 ? (superOver ? 'SO' : '1ST') : dynamicTarget}</strong></div>
                </div>
                <div className="chase" aria-live="polite">
                    {innings === 1
                        ? (isBowl ? <>CRR <b>{crr}</b> · <b>{left}</b> {left === 1 ? 'ball' : 'balls'} left</> : <>CRR <b>{crr}</b> · <b>{left}</b> {left === 1 ? 'ball' : 'balls'} left</>)
                        : isBowl
                            ? (matchWon ? 'Target defended!' : (ended || need === 0) ? `${opponent.code} chased it` : <>Defend <b>{Math.max(1, need)}</b> in <b>{left}</b>{rrr ? <> · RRR <b>{rrr}</b></> : null}</>)
                            : (matchWon ? 'Target chased!' : ended ? 'Innings over' : <>Need <b>{Math.max(1, need)}</b> from <b>{left}</b>{rrr ? <> · RRR <b>{rrr}</b></> : null}</>)}
                </div>
                <div className="record"><Trophy /><div><small>{isCup ? 'Cups' : 'Best'}</small><strong>{isCup ? cupsWon : best}</strong></div></div>
            </section>
            <div
                ref={fieldRef}
                className={'field' + (isBowl ? ' aimingField' : '')}
                onPointerMove={updateAimFromPointer}
                onPointerDown={e => {
                    if (e.button !== 0 || ended || setupStep !== 'none') return
                    if (isBowl) {
                        updateAimFromPointer(e)
                        // On touch devices, let tapping/dragging the pitch in 'ready' aim the target without accidentally starting the run-up
                        if (e.pointerType === 'touch' && ready) return
                    }
                    play()
                }}
            >
                <svg className="arena backdrop" viewBox="0 0 1200 550" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><Ground hideBattingGuides={isBowl} batColor={battingTeam.color} bowlColor={bowlingTeam.color} cheer={Boolean(phase === 'result' && last && (last.runs >= 4 || last.wicket))} theme={stadium} /></svg>
                <Arena batColor={battingTeam.color} bowlColor={bowlingTeam.color} mode={mode} delivery={delivery} bowlSide={bowlSide} batterLeft={batterLeft} bowlerLeft={bowlerLeft} aimLine={aimLine} aimLength={aimLength} catchSpot={catchSpotRef.current} phase={phase} elapsed={elapsed} duration={duration} impact={impact.current} shot={last} />
                <div className="venue"><i /> {superOver ? '⚡ SUPER OVER · ' : ''}{isCup && tournament ? `${tournamentStageLabel(tournament).toUpperCase()} · ${userTeam.code} VS ${opponent.code}` : `${userTeam.code} VS ${opponent.code} · ${isBowl ? 'BOWLING' : 'BATTING'}`}</div>
                {setupStep === 'none' && !ended && phase !== 'break' && <div className="speedBadge">⚡ {speedKmh} · {strikerName} ({strikerHand}) vs {bowlerName} ({bowlerArm})</div>}
                {freeHit && setupStep === 'none' && !ended && phase !== 'break' && <div className="freeHitBadge">🚨 FREE HIT · {isBowl ? 'NO WICKET POSSIBLE' : 'SWING FOR 6 — SAFE!'}</div>}
                {!freeHit && streakBadge && setupStep === 'none' && !ended && phase !== 'break' && <div className="streakBadge">{streakBadge}</div>}
                {setupStep === 'none' && phase !== 'break' && !ended && <div className="commentaryBar" aria-live="polite">{liveCommentary}</div>}
                {isCup && tournament && <div className="cupTrack" aria-label="Tournament stage">
                    <span className={tournament.phase === 'league' ? 'current' : 'done'}>LEAGUE {Math.min(tournament.round + (tournament.phase === 'league' ? 1 : 0), tournament.fixtures.length)}/{tournament.fixtures.length}</span>
                    <span className={tournament.phase === 'q1' || tournament.phase === 'q2' ? 'current' : tournament.phase === 'elim' || tournament.phase === 'final' || cupChampion ? 'done' : ''}>Q1/Q2</span>
                    <span className={tournament.phase === 'elim' ? 'current' : tournament.phase === 'final' || cupChampion ? 'done' : ''}>ELIM 1</span>
                    <span className={tournament.phase === 'final' ? 'current' : cupChampion ? 'done' : ''}>FINAL</span>
                </div>}

                {/* Innings Break Overlay (between 1st and 2nd innings!) */}
                {phase === 'break' && firstInn && setupStep === 'none' && <div className="tossOverlay" onPointerDown={e => e.stopPropagation()}>
                    <small>Innings Break · 1st Innings Complete</small>
                    <h2>{firstInn.battedBy === 'user' ? `${userTeam.name} scored ${firstInn.runs}/${firstInn.wickets}` : `${opponent.name} scored ${firstInn.runs}/${firstInn.wickets}`}</h2>
                    <p>{firstInn.battedBy === 'user'
                        ? `Now switch to Bowling and defend ${firstInn.runs + 1} runs in 2 overs!`
                        : `Your target is ${firstInn.runs + 1} runs in 2 overs — time to chase it down!`}</p>
                    <div className="tossActions">
                        <button className="action" onClick={startSecondInnings}>
                            {firstInn.battedBy === 'user' ? `Bowl & Defend ${firstInn.runs + 1}` : `Bat & Chase ${firstInn.runs + 1}`}
                        </button>
                        <button className="action alt" onClick={() => setShowCard(true)}><ClipboardList />Scorecard</button>
                    </div>
                </div>}

                {phase === 'result' && last && setupStep === 'none' && <div role="status" className={'feedback' + (feedbackBad ? ' out' : '')}><b>{feedbackHead}</b>{last.label}</div>}

                {ended && setupStep === 'none' && <div className="final">
                    <small>{isCup && tournament ? `${tournamentStageLabel(tournament)} · ${userTeam.code} vs ${opponent.code}` : `${userTeam.code} vs ${opponent.code}`}</small>
                    <h1>{cupChampion ? '🏆 Cup Champions!' : matchTied ? 'Match Tied!' : matchWon ? 'You Win!' : isCup && tournament?.phase === 'done' ? 'Eliminated!' : 'Match Lost'}</h1>
                    <p>{firstInn ? `1st Inn: ${firstInn.runs}/${firstInn.wickets} · 2nd Inn: ${runs}/${wickets}` : `${runs}/${wickets} in ${legalBalls} balls`}</p>
                    {potm && <div className="potmBadge">🏅 Player of the Match: <b>{potm.name}</b> ({potm.team.code}) · {potm.stat}</div>}
                    <div className="matchStatsRow">
                        <span>4s: <b>{fours}</b></span>
                        <span>6s: <b>{sixes}</b></span>
                        <span>SR: <b>{strikeRate}</b></span>
                        <span>CRR: <b>{crr}</b></span>
                    </div>
                    <div className="tossActions">
                        {matchTied
                            ? <button className="action" onClick={startSuperOver}>⚡ Play Super Over</button>
                            : isCup && tournament && tournament.phase !== 'done'
                                ? <button className="action" onClick={() => setSetupStep('bracket')}>Points Table & Next Match</button>
                                : isCup && tournament
                                    ? <button className="action" onClick={() => setSetupStep('bracket')}><Trophy />View Final Standings</button>
                                    : <button className="action" onClick={resetCurrentMatch}><RotateCcw />Rematch (Toss)</button>}
                        <button className="action alt" onClick={() => setShowCard(true)}><ClipboardList />Scorecard</button>
                        <button className="action alt" onClick={openNewMatchModal}>Main Menu</button>
                    </div>
                </div>}
            </div>
            <section className="controls">
                <div className="meter">
                    {isBowl ? <div className="deliveries" role="group" aria-label="Delivery type">
                        {deliveryList.map(d => <button key={d} className={delivery === d ? 'active' : ''} disabled={phase === 'deliver'} onClick={() => selectDelivery(d)}>
                            {deliveries[d].name}<em>{deliveries[d].speed}</em>
                        </button>)}
                        <button className={bowlSide === 'left' ? 'active sideBtn' : 'sideBtn'} disabled={phase === 'deliver'} onClick={() => setBowlSide('left')}>Left<em>Over wkt</em></button>
                        <button className={bowlSide === 'right' ? 'active sideBtn' : 'sideBtn'} disabled={phase === 'deliver'} onClick={() => setBowlSide('right')}>Right<em>Round wkt</em></button>
                    </div> : <div className="deliveries shotPicker" role="group" aria-label="Shot direction and power">
                        <button className={shotDir === -1 ? 'active' : ''} onClick={() => setShotDir(-1)}>← Off<em>Cover</em></button>
                        <button className={shotDir === 0 ? 'active' : ''} onClick={() => setShotDir(0)}>↑ Straight<em>Down</em></button>
                        <button className={shotDir === 1 ? 'active' : ''} onClick={() => setShotDir(1)}>→ Leg<em>Mid-wkt</em></button>
                        <button className={safeShot ? 'active sideBtn' : 'sideBtn'} onClick={() => setSafeShot(s => !s)}>{safeShot ? '🛡️ Safe' : '⚡ Power'}<em>{safeShot ? 'No catch' : 'Max 6'}</em></button>
                    </div>}
                    <div><small>{isBowl ? 'Release timing' : 'Shot timing'}</small><span>{meterHint}</span></div>
                    <div className="track"><i style={{ left: 100 * clamp((marker - .5) / .6) + '%' }} /></div>
                    <div className="ticks"><span>Early</span><span>Perfect</span><span>Late</span></div>
                </div>
                <button className="action" disabled={btnDisabled} onClick={play}>
                    {ready ? <Play fill="currentColor" /> : ended ? <RotateCcw /> : null}
                    {btnLabel} <kbd>SPACE</kbd>
                </button>
            </section>
        </div>
        <footer>
            <div className="overs"><small>This over{noBalls > 0 && ` · ${noBalls} NB`}</small>
                {Array.from({ length: 6 }, (_, i) => {
                    const hit = countedShots[i]
                    const cls = !hit ? '' : hit.wicket ? (isBowl ? 'green' : 'red') : hit.runs >= 4 ? (isBowl ? 'red' : 'green') : 'scored'
                    return <span key={i} className={cls}>{hit ? hit.wicket ? 'W' : hit.runs : '·'}</span>
                })}
            </div>
            <div className="lives"><small>{isBowl ? `${opponent.code} wickets` : 'Wickets left'}</small>{Array.from({ length: maxWickets }, (_, i) => <b key={i} className={i < maxWickets - wickets ? '' : 'lost'}>III</b>)}</div>
        </footer>

        {/* Proper Fullscreen Welcome / Team Picker / 8-Team Bracket / Coin Toss Modal */}
        {setupStep !== 'none' && <div className="gameModalBackdrop">
            <div className={'gameModal' + (setupStep === 'bracket' ? ' wide' : '')} role="dialog" aria-modal="true">
                {setupStep === 'welcome' && <>
                    <small>Night Box Cricket · Full 2-Innings Match</small>
                    <h2>Choose Match Mode</h2>
                    <p className="modalSub">Pick your overs, wear your team&apos;s real jersey, and battle through a full 2-innings match with live commentary & Super Over tie-breakers.</p>
                    <div className="setupPicks">
                        <div className="oversPicker" role="group" aria-label="Match length">
                            <span>Overs:</span>
                            {([2, 3, 5] as const).map(ov => <button key={ov} className={oversLimit === ov ? 'active' : ''} onClick={() => setOversLimit(ov)}>{ov}</button>)}
                        </div>
                        <div className="oversPicker" role="group" aria-label="Stadium time of day">
                            <span>Stadium:</span>
                            {(['night', 'sunset', 'day'] as const).map(st => <button key={st} className={stadium === st ? 'active' : ''} onClick={() => setStadium(st)}>{st === 'night' ? '🌙 Night' : st === 'sunset' ? '🌅 Sunset' : '☀️ Day'}</button>)}
                        </div>
                        <div className="oversPicker" role="group" aria-label="Difficulty">
                            <span>Level:</span>
                            {(['easy', 'pro', 'legend'] as const).map(lv => <button key={lv} className={difficulty === lv ? 'active' : ''} onClick={() => setDifficulty(lv)}>{difficultyConfig[lv].label}</button>)}
                        </div>
                    </div>
                    {savedTourney && <button className="resumeBanner" onClick={resumeSavedTournament}>
                        <Trophy />
                        <div><b>Resume Saved Tournament</b><small>{savedTourney.userTeam.name} · {tournamentStageLabel(savedTourney)}</small></div>
                        <span>Continue →</span>
                    </button>}
                    <div className="modeCards">
                        <button className="modeCard" onClick={() => pickFormat('quick')}>
                            <Swords className="cardIcon" />
                            <strong>Quick Match</strong>
                            <span>Pick your team, flip the coin, and play a full 2-innings match.</span>
                        </button>
                        <button className="modeCard featured" onClick={() => pickFormat('tournament')}>
                            <Trophy className="cardIcon" />
                            <strong>8-Team Tournament (14 Matches)</strong>
                            <span>Play all 7 teams twice (14 League Matches), then Top 4 battle in Qualifier 1, Qualifier 2, Eliminator 1 & Final!</span>
                        </button>
                        <Link href="/auction" className="modeCard auctionCard">
                            <Gavel className="cardIcon" />
                            <strong>Live Mega & Mini Auction Hall</strong>
                            <span>₹120 Cr purse · 15-player squad · Raise your paddle live against 7 AI franchises & retain stars!</span>
                        </Link>
                    </div>
                </>}

                {setupStep === 'team' && <>
                    <div className="modalTop">
                        <div><small>{format === 'tournament' ? '8-Team Knockout Cup' : 'Quick Match Setup'}</small><h2>Select Your Team</h2></div>
                        <button className="backBtn" onClick={() => setSetupStep('welcome')}>← Back</button>
                    </div>
                    <div className="teamGrid">
                        {teams.map(t => <button key={t.id} className={'teamCard' + (userTeam.id === t.id ? ' selected' : '')} onClick={() => confirmTeam(t)}>
                            <span className="teamBadge" style={{ background: t.color }}>{t.code}</span>
                            <div><b>{t.name}</b><small>{format === 'tournament' ? 'Enter 8-team bracket' : 'Play Quick Match'}</small></div>
                        </button>)}
                    </div>
                </>}

                {setupStep === 'bracket' && tournament && <>
                    <div className="modalTop">
                        <div>
                            <small>8-Team Box Cricket League & Playoffs · {userTeam.name}</small>
                            <h2>{tournament.phase === 'done' ? (cupChampion ? '🏆 Tournament Champions!' : 'Tournament Complete') : tournamentStageLabel(tournament)}</h2>
                        </div>
                        <div className="modalTabs">
                            <button className={tourneyTab === 'table' ? 'active' : ''} onClick={() => setTourneyTab('table')}>Table & Schedule</button>
                            <button className={tourneyTab === 'xi' ? 'active' : ''} onClick={() => setTourneyTab('xi')}>Playing XI ({activeXI.length}/11)</button>
                            <button className={tourneyTab === 'leaders' ? 'active' : ''} onClick={() => setTourneyTab('leaders')}>Most Runs & Wickets</button>
                            <button className="backBtn" onClick={() => setSetupStep('welcome')}>Menu</button>
                        </div>
                    </div>
                    {tourneyTab === 'xi' ? <div className="xiWrap">
                        <div className="purseBar">
                            <span>Select <b>11 Players</b> from your <b>15-Player Squad</b> ({userTeam.name})</span>
                            <span>Selected: <b>{activeXI.length}/11</b></span>
                            <button className="backBtn" onClick={() => {
                                const best11 = [...fullUser15].sort((a, b) => b.ovr - a.ovr).slice(0, 11).map(p => p.name)
                                const next = { ...playingXIByTeam, [userTeam.id]: best11 }
                                setPlayingXIByTeam(next)
                                try { localStorage.setItem('box-playing-xi-v1', JSON.stringify(next)) } catch { }
                            }}>⚡ Auto-Pick Best XI</button>
                        </div>
                        <div className="retainGrid fourCol">
                            {fullUser15.map(p => {
                                const inXI = activeXI.includes(p.name)
                                return <button key={p.name} className={'retainCard' + (inXI ? ' retained' : '')} onClick={() => {
                                    const cur = playingXIByTeam[userTeam.id] ?? activeXI
                                    let nextList = cur
                                    if (cur.includes(p.name)) nextList = cur.filter(n => n !== p.name)
                                    else if (cur.length < 11) nextList = [...cur, p.name]
                                    const next = { ...playingXIByTeam, [userTeam.id]: nextList }
                                    setPlayingXIByTeam(next)
                                    if (nextList.length === 11) { try { localStorage.setItem('box-playing-xi-v1', JSON.stringify(next)) } catch { } }
                                }}>
                                    <div className="retainTop">
                                        <span className={'roleTag ' + p.role.toLowerCase()}>{p.role}</span>
                                        <span className="ovrTag">{p.hand} · {p.arm} · {p.ovr}</span>
                                    </div>
                                    <b>{p.name}</b>
                                    <div className="retainFoot"><span>{inXI ? '✓ In Playing XI' : 'Bench (Tap to Add)'}</span></div>
                                </button>
                            })}
                        </div>
                    </div> : tourneyTab === 'table' ? <div className="tourneyLayout">
                        <div className="pointsWrap">
                            <small>Points Table · Top 4 Qualify</small>
                            <table className="pointsTable">
                                <thead><tr><th>#</th><th>Team</th><th>P</th><th>W</th><th>L</th><th>NRR</th><th>Pts</th></tr></thead>
                                <tbody>
                                    {tournament.standings.map((s, idx) => <tr key={s.team.id} className={(s.team.id === userTeam.id ? 'mineRow ' : '') + (idx === 3 ? 'qualLine' : '')}>
                                        <td>{idx + 1}</td>
                                        <td><span className="miniBadge" style={{ background: s.team.color }}>{s.team.code}</span>{s.team.name}</td>
                                        <td>{s.played}</td><td>{s.won}</td><td>{s.lost}</td>
                                        <td className={s.nrr > 0 ? 'nrrPos' : s.nrr < 0 ? 'nrrNeg' : ''}>{s.nrr > 0 ? '+' : ''}{s.nrr.toFixed(2)}</td>
                                        <td><b>{s.pts}</b></td>
                                    </tr>)}
                                </tbody>
                            </table>
                        </div>
                        <div className="scheduleWrap">
                            <small>Your {tournament.fixtures.length} League Matches (Home & Away)</small>
                            <div className="fixtureList">
                                {tournament.fixtures.map((f, idx) => {
                                    const isNext = tournament.phase === 'league' && idx === tournament.round
                                    return <div key={`${f.opp.id}-${idx}`} className={'fixtureRow' + (isNext ? ' nextFix' : '') + (f.result === 'won' ? ' wonFix' : f.result === 'lost' ? ' lostFix' : '')}>
                                        <span>M{idx + 1}{f.venue ? `·${f.venue}` : ''}</span>
                                        <b>vs {f.opp.name}</b>
                                        <em>{f.result === 'won' ? 'WON' : f.result === 'lost' ? 'LOST' : isNext ? 'NEXT' : 'UPCOMING'}</em>
                                    </div>
                                })}
                            </div>
                            <small style={{ marginTop: 12, display: 'block' }}>Playoffs (Q1 · Q2 · Eliminator 1 · Final)</small>
                            <div className="playoffMini">
                                <div className={'bMatch' + (tournament.phase === 'q1' ? ' mine' : '')}>
                                    <em>Qualifier 1 (#1 vs #2 · Winner → Final)</em>
                                    <div className={tournament.q1?.winner && tournament.q1.a && tournament.q1.winner.id === tournament.q1.a.id ? 'bWin' : ''}><span>{tournament.q1?.a?.code ?? 'TBD'}</span>{tournament.q1?.a?.name ?? '#1 Seed'}</div>
                                    <div className={tournament.q1?.winner && tournament.q1.b && tournament.q1.winner.id === tournament.q1.b.id ? 'bWin' : ''}><span>{tournament.q1?.b?.code ?? 'TBD'}</span>{tournament.q1?.b?.name ?? '#2 Seed'}</div>
                                </div>
                                <div className={'bMatch' + (tournament.phase === 'q2' ? ' mine' : '')}>
                                    <em>Qualifier 2 (#3 vs #4)</em>
                                    <div className={tournament.q2?.winner && tournament.q2.a && tournament.q2.winner.id === tournament.q2.a.id ? 'bWin' : ''}><span>{tournament.q2?.a?.code ?? 'TBD'}</span>{tournament.q2?.a?.name ?? '#3 Seed'}</div>
                                    <div className={tournament.q2?.winner && tournament.q2.b && tournament.q2.winner.id === tournament.q2.b.id ? 'bWin' : ''}><span>{tournament.q2?.b?.code ?? 'TBD'}</span>{tournament.q2?.b?.name ?? '#4 Seed'}</div>
                                </div>
                                <div className={'bMatch' + (tournament.phase === 'elim' ? ' mine' : '')}>
                                    <em>Eliminator 1 (Loser Q1 vs Winner Q2)</em>
                                    <div className={tournament.elim?.winner && tournament.elim.a && tournament.elim.winner.id === tournament.elim.a.id ? 'bWin' : ''}><span>{tournament.elim?.a?.code ?? 'TBD'}</span>{tournament.elim?.a?.name ?? 'Loser Q1'}</div>
                                    <div className={tournament.elim?.winner && tournament.elim.b && tournament.elim.winner.id === tournament.elim.b.id ? 'bWin' : ''}><span>{tournament.elim?.b?.code ?? 'TBD'}</span>{tournament.elim?.b?.name ?? 'Winner Q2'}</div>
                                </div>
                                <div className={'bMatch' + (tournament.phase === 'final' ? ' mine' : '')}>
                                    <em>Grand Final (Winner Q1 vs Winner Elim 1)</em>
                                    <div className={tournament.final.winner && tournament.final.a && tournament.final.winner.id === tournament.final.a.id ? 'bWin' : ''}><span>{tournament.final.a?.code ?? 'TBD'}</span>{tournament.final.a?.name ?? 'Winner Q1'}</div>
                                    <div className={tournament.final.winner && tournament.final.b && tournament.final.winner.id === tournament.final.b.id ? 'bWin' : ''}><span>{tournament.final.b?.code ?? 'TBD'}</span>{tournament.final.b?.name ?? 'Winner Elim 1'}</div>
                                </div>
                            </div>
                        </div>
                    </div> : <div className="tourneyLayout">
                        <div className="pointsWrap">
                            <small className="orangeCap">🧡 Orange Cap · Most Runs</small>
                            <table className="pointsTable">
                                <thead><tr><th>#</th><th>Batter</th><th>R</th><th>B</th><th>6s</th><th>SR</th></tr></thead>
                                <tbody>
                                    {(tournament.topBatters ?? []).length === 0
                                        ? <tr><td colSpan={6} className="emptyStat">Play Match 1 to populate run scorers!</td></tr>
                                        : (tournament.topBatters ?? []).slice(0, 6).map((b, idx) => <tr key={b.team.id + b.name} className={idx === 0 ? 'orangeRow' : b.team.id === userTeam.id ? 'mineRow' : ''}>
                                            <td>{idx + 1}</td>
                                            <td><span className="miniBadge" style={{ background: b.team.color }}>{b.team.code}</span>{b.name}</td>
                                            <td><b>{b.runs}</b></td><td>{b.balls}</td><td>{b.sixes}</td><td>{b.balls ? Math.round((b.runs / b.balls) * 100) : 0}</td>
                                        </tr>)}
                                </tbody>
                            </table>
                        </div>
                        <div className="pointsWrap">
                            <small className="purpleCap">💜 Purple Cap · Most Wickets</small>
                            <table className="pointsTable">
                                <thead><tr><th>#</th><th>Bowler</th><th>W</th><th>R</th><th>O</th><th>Econ</th></tr></thead>
                                <tbody>
                                    {(tournament.topBowlers ?? []).length === 0
                                        ? <tr><td colSpan={6} className="emptyStat">Play Match 1 to populate wicket takers!</td></tr>
                                        : (tournament.topBowlers ?? []).slice(0, 6).map((b, idx) => <tr key={b.team.id + b.name} className={idx === 0 ? 'purpleRow' : b.team.id === userTeam.id ? 'mineRow' : ''}>
                                            <td>{idx + 1}</td>
                                            <td><span className="miniBadge" style={{ background: b.team.color }}>{b.team.code}</span>{b.name}</td>
                                            <td><b>{b.wickets}</b></td><td>{b.runs}</td><td>{Math.floor(b.balls / 6) + '.' + (b.balls % 6)}</td><td>{b.balls ? ((b.runs / b.balls) * 6).toFixed(1) : '0.0'}</td>
                                        </tr>)}
                                </tbody>
                            </table>
                        </div>
                    </div>}
                    <div className="modalFooter">
                        {tournament.phase !== 'done'
                            ? <button className="action" onClick={startToss}>Play {tournamentStageLabel(tournament)} vs {tournamentNextOpponent(tournament).name} (Coin Toss)</button>
                            : <button className="action" onClick={openNewMatchModal}><Trophy />New Tournament</button>}
                    </div>
                </>}

                {setupStep === 'toss' && <>
                    <small>{isCup && tournament ? `${tournamentStageLabel(tournament)} · ${userTeam.name} vs ${opponent.name}` : `Quick Match · ${userTeam.name} vs ${opponent.name}`}</small>
                    <h2>{tossState === 'call' ? 'Coin Toss' : tossState === 'flipping' ? 'Flipping Coin…' : tossState === 'won' ? `It's ${coinFace.toUpperCase()}! You Won` : `It's ${coinFace.toUpperCase()}! ${opponent.code} Won`}</h2>
                    <div className={'coin' + (tossState === 'flipping' ? ' spinning' : '')}>
                        <span>{tossState === 'flipping' ? '★' : coinFace === 'heads' ? 'H' : 'T'}</span>
                    </div>
                    {tossState === 'call' && <>
                        <p className="modalSub">Call Heads or Tails — the winner decides whether to bat or bowl first in this 2-innings match.</p>
                        <div className="tossActions">
                            <button className="action" onClick={() => callToss('heads')}>Heads</button>
                            <button className="action alt" onClick={() => callToss('tails')}>Tails</button>
                        </div>
                    </>}
                    {tossState === 'won' && <>
                        <p className="modalSub">You won the toss! Choose whether to bat first (set a target) or bowl first (restrict & chase).</p>
                        <div className="tossActions">
                            <button className="action" onClick={() => acceptToss('bat')}>Bat First</button>
                            <button className="action alt" onClick={() => acceptToss('bowl')}>Bowl First</button>
                        </div>
                    </>}
                    {tossState === 'lost' && <>
                        <p className="modalSub">{opponent.name} won the toss and elected to {aiTossMode === 'bat' ? 'bowl first — you will bat first!' : 'bat first — you will bowl first!'}</p>
                        <button className="action" onClick={() => acceptToss(aiTossMode)}>Start Match ({aiTossMode === 'bat' ? 'Batting 1st' : 'Bowling 1st'})</button>
                    </>}
                </>}
            </div>
        </div>}

        {/* Full Match Scorecard Modal (both innings batting, bowling & over logs) */}
        {showCard && <div className="gameModalBackdrop" onClick={() => setShowCard(false)}>
            <div className="gameModal wide" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
                <div className="modalTop">
                    <div><small>{userTeam.name} vs {opponent.name}</small><h2>Match Scorecard</h2></div>
                    <button className="backBtn" onClick={() => setShowCard(false)}>Close ✕</button>
                </div>
                <div className="scorecardStack">
                    {[...(firstInnCard ? [{ label: '1st Innings', card: firstInnCard }] : []), ...(innings === 2 || !firstInnCard ? [{ label: innings === 1 ? '1st Innings (Live)' : '2nd Innings' + (ended ? '' : ' (Live)'), card: liveCard }] : [])].map(({ label, card }) => <div key={label} className="innCard">
                        <div className="innHead">
                            <div><span className="miniBadge" style={{ background: card.batTeam.color }}>{card.batTeam.code}</span><b>{card.batTeam.name}</b><em>{label}</em></div>
                            <strong>{card.runs}/{card.wickets} <i>({Math.floor(card.balls / 6)}.{card.balls % 6} ov)</i></strong>
                        </div>
                        {card.overLogs.length === 0 ? <p className="emptyStat">No balls bowled yet in this innings.</p> : <>
                            <table className="pointsTable">
                                <thead><tr><th>Batter</th><th>Dismissal</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead>
                                <tbody>
                                    {card.batters.map(b => <tr key={b.name}>
                                        <td><b>{b.name}</b></td>
                                        <td className="dismissal">{b.howOut}</td>
                                        <td><b>{b.runs}</b></td><td>{b.balls}</td><td>{b.fours}</td><td>{b.sixes}</td>
                                        <td>{b.balls ? Math.round((b.runs / b.balls) * 100) : 0}</td>
                                    </tr>)}
                                </tbody>
                            </table>
                            <table className="pointsTable" style={{ marginTop: 8 }}>
                                <thead><tr><th>Bowler ({card.bowlTeam.code})</th><th>O</th><th>R</th><th>W</th><th>Econ</th></tr></thead>
                                <tbody>
                                    {card.bowlers.map(b => <tr key={b.name}>
                                        <td><b>{b.name}</b></td>
                                        <td>{Math.floor(b.balls / 6)}.{b.balls % 6}</td><td>{b.runs}</td><td><b>{b.wickets}</b></td>
                                        <td>{b.balls ? ((b.runs / b.balls) * 6).toFixed(1) : '0.0'}</td>
                                    </tr>)}
                                </tbody>
                            </table>
                            <div className="cardBottomRow">
                                <div className="overLogRow">
                                    {card.overLogs.map((ov, oi) => <div key={oi} className="overChip">
                                        <small>Ov {oi + 1}</small>
                                        {ov.map((s, si) => <span key={si} className={s.wicket ? 'w' : s.runs >= 4 ? 'b' : ''}>{s.noBall ? `${s.runs}nb` : s.wicket ? 'W' : s.runs}</span>)}
                                    </div>)}
                                </div>
                                <div className="wagonWrap" title="Wagon Wheel">
                                    <svg viewBox="0 0 120 120" width="94" height="94" aria-label="Wagon Wheel">
                                        <circle cx="60" cy="60" r="55" fill="#0d3b25" stroke="#84cc1666" strokeWidth="1.5" />
                                        <circle cx="60" cy="60" r="30" fill="none" stroke="#ffffff33" strokeDasharray="3 3" strokeWidth="1" />
                                        <rect x="57" y="47" width="6" height="26" rx="1" fill="#d4a76a" />
                                        {card.overLogs.flat().map((s, si) => {
                                            if (s.runs === 0 && !s.wicket) return null
                                            const baseAng = s.direction < 0 ? -135 : s.direction > 0 ? -45 : -90
                                            const ang = (baseAng + ((si % 5) - 2) * 12) * Math.PI / 180
                                            const len = s.wicket ? 14 : s.runs === 6 ? 53 : s.runs === 4 ? 46 : s.runs === 2 ? 32 : 22
                                            const ex = 60 + Math.cos(ang) * len, ey = 60 + Math.sin(ang) * len
                                            const col = s.wicket ? '#ef4444' : s.runs === 6 ? '#c6fa50' : s.runs === 4 ? '#38bdf8' : '#e2e8f0'
                                            return <line key={si} x1="60" y1="60" x2={ex} y2={ey} stroke={col} strokeWidth={s.runs >= 4 ? 2.2 : 1.4} strokeLinecap="round" opacity=".9" />
                                        })}
                                    </svg>
                                    <small>Wagon Wheel</small>
                                </div>
                            </div>
                        </>}
                    </div>)}
                </div>
            </div>
        </div>}

        {/* Career Profile & Achievements Modal */}
        {showCareer && <div className="gameModalBackdrop" onClick={() => setShowCareer(false)}>
            <div className="gameModal wide" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
                <div className="modalTop">
                    <div><small>All-Time Profile · Saved Automatically</small><h2>Career & Badges</h2></div>
                    <button className="backBtn" onClick={() => setShowCareer(false)}>Close ✕</button>
                </div>
                <div className="careerGrid">
                    <div className="statBox"><small>Matches</small><strong>{career.matches}</strong></div>
                    <div className="statBox"><small>Wins</small><strong>{career.wins}</strong></div>
                    <div className="statBox"><small>Career Runs</small><strong>{career.runs}</strong></div>
                    <div className="statBox"><small>Career 6s</small><strong>{career.sixes}</strong></div>
                    <div className="statBox"><small>Best Score</small><strong>{career.bestInnings}</strong></div>
                    <div className="statBox"><small>Wickets</small><strong>{career.wickets}</strong></div>
                    <div className="statBox"><small>Catches</small><strong>{career.catches}</strong></div>
                    <div className="statBox"><small>Cups Won</small><strong>{career.cups}</strong></div>
                </div>
                <small style={{ display: 'block', margin: '14px 0 8px', color: 'var(--lime)' }}>Unlockable Badges ({getBadges(career).filter(b => b.unlocked).length}/6)</small>
                <div className="badgeGrid">
                    {getBadges(career).map(b => <div key={b.id} className={'badgeCard' + (b.unlocked ? ' unlocked' : '')}>
                        <span className="badgeIcon">{b.icon}</span>
                        <div><b>{b.title}</b><small>{b.desc}</small></div>
                    </div>)}
                </div>
            </div>
        </div>}

        <dialog ref={modal} onCancel={e => { e.preventDefault(); setPanel(null) }}>
            <button className="close" aria-label="Close" onClick={() => setPanel(null)}><X /></button>
            <h2>{heading}</h2>
            {panel === 'rules'
                ? <><p><b>Full 2-Innings Cricket:</b> Both teams play 2 overs (12 balls, 3 wickets). Whatever is scored in the 1st innings sets the real target for the 2nd innings!</p><p><b>Batting:</b> Tap the pitch, press Swing, or hit Space when the marker reaches the green zone. Mistimed edges can be Caught!</p><p><b>Bowling:</b> Aim the target reticle on the pitch, choose Fast/Yorker/Bouncer/Spin and Left/Right of the stumps, and release in the green zone to bowl or get edges caught.</p></>
                : <p>{panel === 'reset' ? 'Restart this match from the Coin Toss?' : `${battingTeam.code} ${runs}/${wickets} · ${left} balls left.`}</p>}
            <button className="action" onClick={() => panel === 'reset' ? resetCurrentMatch() : setPanel(null)}>{panel === 'reset' ? 'Restart' : 'Resume'}</button>
        </dialog>
    </main>
}
