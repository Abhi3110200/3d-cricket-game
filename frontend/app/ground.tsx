import {Fielder} from './players'
import { memo } from 'react'

function Tower({ x, flip, lit = true }: { x: number, flip?: boolean, lit?: boolean }) {
    const dir = flip ? -1 : 1
    return <g transform={`translate(${x} 24)`}>
        {lit && <polygon points={`${-34 * dir},18 ${34 * dir},18 ${dir * 290},360 ${-dir * 150},360`} fill="url(#beam)" opacity=".3" />}
        <path d="M-9 170L-4 22M9 170L4 22" stroke="#1b2033" strokeWidth="3.2" />
        <path d="M-8 150L7 132M8 150L-7 132M-7 120L6 102M7 120L-6 102M-6 90L5 72M6 90L-5 72M-5 60L4 42M5 60L-4 42" stroke="#2a324d" strokeWidth="1.4" />
        <path d="M-9 170L-4 22" stroke="#53628a" strokeWidth=".9" opacity=".6" />
        <rect x="-48" y="-12" width="96" height="44" rx="5" fill="#171c2b" stroke="#445070" strokeWidth="1.5" />
        <rect x="-44" y="-8" width="88" height="36" rx="3" fill="#0d111d" />
        {Array.from({ length: 21 }, (_, i) => {
            const col = i % 7, row = Math.floor(i / 7)
            return <g key={i} transform={`translate(${col * 12.5 - 37.5} ${row * 11 - 1})`}>
                <rect x="-4.8" y="-3.6" width="9.6" height="7.2" rx="1.6" fill={lit ? '#fffdf2' : '#475569'} />
                {lit && <rect x="-3" y="-2" width="6" height="4" rx="1" fill="#ffffff" />}
            </g>
        })}
        {lit && <>
            <ellipse cy="10" rx="135" ry="92" fill="url(#glow)" opacity=".82" />
            <ellipse cy="10" rx="64" ry="28" fill="url(#flareCore)" opacity=".88" />
            <line x1="-115" y1="10" x2="115" y2="10" stroke="url(#streak)" strokeWidth="2.2" opacity=".62" />
        </>}
    </g>
}

// 3D cylindrical shaded limb segment (dark outer contour + volumetric core + floodlight specular highlight)
export const Ground = memo(function Ground({ hideBattingGuides = false, batColor = '#2563eb', bowlColor = '#ea580c', cheer = false, theme = 'night' }: { hideBattingGuides?: boolean, batColor?: string, bowlColor?: string, cheer?: boolean, theme?: 'night' | 'sunset' | 'day' }) {
    const isDay = theme === 'day'
    const isSunset = theme === 'sunset'
    const skyStops = isDay
        ? ['#1d63b8', '#3c91e6', '#89c7f8', '#c6e5ff', '#e5f4ff']
        : isSunset
            ? ['#23194a', '#6e3468', '#c9565a', '#f28c55', '#ffd07d']
            : ['#090e1f', '#141e3a', '#2c3556', '#6b4d63', '#c47d5a']
    const grassStops = isDay
        ? ['#238554', '#31a167', '#268553', '#175e39']
        : isSunset
            ? ['#206944', '#2c8252', '#216b43', '#124228']
            : ['#1c6141', '#267a50', '#1d6541', '#103d27']
    const fanColors = [batColor, bowlColor, '#e2e8f0', '#38bdf8', '#facc15', '#f472b6', '#94a3b8', '#4ade80']
    const backRow = Array.from({ length: 42 }, (_, i) => ({
        x: 156 + i * 21.6 + ((i * 7) % 5) - 2,
        y: 138 + (i % 3) * 2.2,
        c: fanColors[(i * 5 + 3) % fanColors.length],
        s: .82 + (i % 3) * .06,
        arm: i % 4 === 0,
        flash: i % 9 === 2,
    }))
    const frontRow = Array.from({ length: 38 }, (_, i) => ({
        x: 162 + i * 23.6 + ((i * 11) % 6) - 3,
        y: 149 + (i % 2) * 1.5,
        c: fanColors[(i * 3) % fanColors.length],
        s: .94 + (i % 3) * .05,
        arm: i % 3 === 0,
        flag: i % 11 === 4,
    }))
    const sideFans = [16, 44, 72, 102, 126]
    return <>
        <defs>
            <linearGradient id="sky" x2="0" y2="1">
                <stop offset="0" stopColor={skyStops[0]} />
                <stop offset=".35" stopColor={skyStops[1]} />
                <stop offset=".7" stopColor={skyStops[2]} />
                <stop offset=".88" stopColor={skyStops[3]} />
                <stop offset="1" stopColor={skyStops[4]} />
            </linearGradient>
            <linearGradient id="grass" x2="0" y2="1">
                <stop offset="0" stopColor={grassStops[0]} />
                <stop offset=".28" stopColor={grassStops[1]} />
                <stop offset=".68" stopColor={grassStops[2]} />
                <stop offset="1" stopColor={grassStops[3]} />
            </linearGradient>
            <linearGradient id="pitch" x2="0" y2="1">
                <stop offset="0" stopColor="#c9a578" />
                <stop offset=".35" stopColor="#d8b588" />
                <stop offset=".72" stopColor="#c49d6e" />
                <stop offset="1" stopColor="#9c754d" />
            </linearGradient>
            <linearGradient id="pitchEdge" x2="0" y2="1">
                <stop offset="0" stopColor="#6c5138" stopOpacity=".55" />
                <stop offset="1" stopColor="#2e2116" stopOpacity=".75" />
            </linearGradient>
            <radialGradient id="glow">
                <stop offset="0" stopColor="#fffef5" stopOpacity=".95" />
                <stop offset=".22" stopColor="#e8f3ff" stopOpacity=".48" />
                <stop offset=".55" stopColor="#9dc2ff" stopOpacity=".14" />
                <stop offset="1" stopColor="#9dc2ff" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="flareCore">
                <stop offset="0" stopColor="#ffffff" stopOpacity="1" />
                <stop offset=".5" stopColor="#fff9db" stopOpacity=".55" />
                <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="streak" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#fff" stopOpacity="0" />
                <stop offset=".5" stopColor="#eef6ff" stopOpacity=".95" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="beam" x2="0" y2="1">
                <stop offset="0" stopColor="#eef6ff" stopOpacity=".5" />
                <stop offset=".55" stopColor="#cfe5ff" stopOpacity=".14" />
                <stop offset="1" stopColor="#cfe5ff" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="turfLight" cx="50%" cy="44%" r="58%">
                <stop offset="0" stopColor="#d9ffe6" stopOpacity=".24" />
                <stop offset=".55" stopColor="#86d6a6" stopOpacity=".08" />
                <stop offset="1" stopColor="#071a12" stopOpacity=".36" />
            </radialGradient>
            <radialGradient id="horizonGlow" cx="62%" cy="95%" r="48%">
                <stop offset="0" stopColor="#ffaa6e" stopOpacity=".42" />
                <stop offset=".5" stopColor="#a65b6e" stopOpacity=".15" />
                <stop offset="1" stopColor="#141e3a" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="steel" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#121726" />
                <stop offset=".35" stopColor="#43506e" />
                <stop offset=".55" stopColor="#7a8ba8" />
                <stop offset="1" stopColor="#141926" />
            </linearGradient>
            <linearGradient id="wallLeft" x1="0" y1="0" x2="1" y2=".3">
                <stop offset="0" stopColor="#0b1220" />
                <stop offset=".6" stopColor="#162238" />
                <stop offset="1" stopColor="#1f304d" />
            </linearGradient>
            <linearGradient id="wallBack" x2="0" y2="1">
                <stop offset="0" stopColor="#131d30" />
                <stop offset="1" stopColor="#0a101c" />
            </linearGradient>
            <pattern id="mesh" width="14" height="14" patternUnits="userSpaceOnUse">
                <path d="M0 0L14 14M0 14L14 0" stroke="#0c1220" strokeOpacity=".38" strokeWidth=".8" />
                <path d="M0 0L14 14" stroke="#b8d4ff" strokeOpacity=".07" strokeWidth=".5" />
            </pattern>
            <pattern id="turfGrain" width="24" height="18" patternUnits="userSpaceOnUse">
                <path d="M2 4h3M11 9h4M18 3h2M6 14h3M15 15h4" stroke="#09291a" strokeOpacity=".22" strokeWidth="1" />
                <path d="M5 2h2M14 6h3M20 12h2M9 16h2" stroke="#9be3b4" strokeOpacity=".1" strokeWidth="1" />
            </pattern>
            <pattern id="grit" width="36" height="28" patternUnits="userSpaceOnUse">
                <circle cx="5" cy="7" r=".9" fill="#5e4128" opacity=".28" />
                <circle cx="17" cy="14" r="1.1" fill="#4f3520" opacity=".24" />
                <circle cx="29" cy="6" r=".8" fill="#fff1d6" opacity=".26" />
                <circle cx="11" cy="23" r="1" fill="#6b492d" opacity=".22" />
                <circle cx="25" cy="21" r=".9" fill="#f7e3c1" opacity=".24" />
                <path d="M3 16h5M21 11h4M12 4h3" stroke="#7d5837" strokeOpacity=".16" strokeWidth=".9" />
            </pattern>
            <pattern id="windows" width="12" height="14" patternUnits="userSpaceOnUse">
                <rect x="2" y="3" width="4.2" height="6" rx=".6" fill="#ffd99c" opacity=".68" />
                <rect x="8" y="3" width="2.4" height="6" rx=".5" fill="#b7dcff" opacity=".28" />
            </pattern>
            <linearGradient id="stumpWood" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#7a4e26" />
                <stop offset=".3" stopColor="#f2d39c" />
                <stop offset=".55" stopColor="#fff0cc" />
                <stop offset=".8" stopColor="#b57d42" />
                <stop offset="1" stopColor="#5c391b" />
            </linearGradient>
            <linearGradient id="bailWood" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fff5d6" />
                <stop offset=".55" stopColor="#dfb16b" />
                <stop offset="1" stopColor="#784c23" />
            </linearGradient>
            <g id="wickets">
                <ellipse cx="0" cy="2" rx="26" ry="5" fill="#1a120b" opacity=".42" />
                <rect x="-20" y="-58" width="6.2" height="58" rx="2.5" fill="url(#stumpWood)" />
                <rect x="-3.1" y="-58" width="6.2" height="58" rx="2.5" fill="url(#stumpWood)" />
                <rect x="13.8" y="-58" width="6.2" height="58" rx="2.5" fill="url(#stumpWood)" />
                <rect x="-20" y="-33" width="6.2" height="7" fill="#162138" opacity=".45" />
                <rect x="-3.1" y="-33" width="6.2" height="7" fill="#162138" opacity=".45" />
                <rect x="13.8" y="-33" width="6.2" height="7" fill="#162138" opacity=".45" />
                <rect x="-20" y="-61.5" width="18.5" height="3.8" rx="1.8" fill="url(#bailWood)" />
                <rect x="1.5" y="-61.5" width="18.5" height="3.8" rx="1.8" fill="url(#bailWood)" />
            </g>
            {/* 3D Volumetric Gradients for Players (tinted dynamically to each team's real jersey color!) */}
            <linearGradient id="jerseyBlue" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor={batColor} />
                <stop offset=".55" stopColor={batColor} stopOpacity=".86" />
                <stop offset="1" stopColor="#091024" />
            </linearGradient>
            <linearGradient id="jerseyShoulder" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ffffff" stopOpacity=".5" />
                <stop offset="1" stopColor={batColor} stopOpacity="0" />
            </linearGradient>
            <linearGradient id="padWhite" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#9aa7bd" />
                <stop offset=".35" stopColor="#f3f6fc" />
                <stop offset=".7" stopColor="#dfe7f5" />
                <stop offset="1" stopColor="#7c8aa3" />
            </linearGradient>
            <linearGradient id="helmetShell" x1=".2" y1="0" x2=".8" y2="1">
                <stop offset="0" stopColor={batColor} />
                <stop offset=".45" stopColor="#121e4a" />
                <stop offset="1" stopColor="#050a1f" />
            </linearGradient>
            <linearGradient id="willow" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#b08048" />
                <stop offset=".28" stopColor="#f5ddb3" />
                <stop offset=".52" stopColor="#fff2d6" />
                <stop offset=".78" stopColor="#d4a76a" />
                <stop offset="1" stopColor="#7d562d" />
            </linearGradient>
            <linearGradient id="skin" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#c47a52" />
                <stop offset=".55" stopColor="#9e5736" />
                <stop offset="1" stopColor="#69341d" />
            </linearGradient>
            {/* 3D Spherical Head, Cap & Volumetric Torso for Bowler & Fielders */}
            <radialGradient id="head3D" cx="35%" cy="28%" r="70%">
                <stop offset="0" stopColor="#e2a078" />
                <stop offset=".42" stopColor="#b56942" />
                <stop offset=".82" stopColor="#783d22" />
                <stop offset="1" stopColor="#472111" />
            </radialGradient>
            <radialGradient id="cap3D" cx="34%" cy="22%" r="72%">
                <stop offset="0" stopColor="#475569" />
                <stop offset=".4" stopColor="#1e293b" />
                <stop offset="1" stopColor="#060a14" />
            </radialGradient>
            <radialGradient id="torso3D" cx="35%" cy="25%" r="78%">
                <stop offset="0" stopColor="#ffffff" stopOpacity=".4" />
                <stop offset=".18" stopColor={bowlColor} />
                <stop offset=".72" stopColor={bowlColor} />
                <stop offset="1" stopColor="#120906" />
            </radialGradient>
            <linearGradient id="torsoRim" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fff7ed" stopOpacity=".85" />
                <stop offset=".4" stopColor="#fed7aa" stopOpacity=".18" />
                <stop offset="1" stopColor="#000000" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="shadowSoft">
                <stop offset="0" stopColor="#06120c" stopOpacity=".65" />
                <stop offset=".6" stopColor="#07160f" stopOpacity=".3" />
                <stop offset="1" stopColor="#07160f" stopOpacity="0" />
            </radialGradient>
        </defs>

        {/* Dynamic Sky: Night stars / Golden Sunset sun / Bright Day clouds */}
        <rect width="1200" height="196" fill="url(#sky)" />
        {!isDay && <rect width="1200" height="196" fill="url(#horizonGlow)" />}
        {isSunset && <>
            <circle cx="720" cy="116" r="36" fill="#ffe08a" opacity=".92" />
            <circle cx="720" cy="116" r="95" fill="url(#glow)" opacity=".55" />
        </>}
        {isDay && <circle cx="760" cy="54" r="24" fill="#fffbeb" opacity=".88" />}
        {theme === 'night' && [[92, 24], [184, 38], [310, 18], [448, 31], [590, 15], [715, 28], [842, 20], [1035, 34], [1128, 19]].map(([sx, sy], i) =>
            <circle key={i} cx={sx} cy={sy} r={i % 3 === 0 ? 1.3 : .9} fill="#e8f1ff" opacity={.35 + (i % 4) * .12} />
        )}
        <g opacity={isDay ? '.65' : '.26'}>
            <path fill={isDay ? '#ffffff' : '#f4b393'} d="M260 94Q340 82 430 88Q490 92 545 86Q470 100 360 100Z" />
            <path fill={isDay ? '#ffffff' : '#e39a8c'} d="M650 66Q730 56 820 62Q895 66 940 58Q860 74 745 72Z" />
            <path fill={isDay ? '#f1f5f9' : '#c78ca0'} d="M70 72Q160 60 250 68Q290 72 330 67Q235 80 140 78Z" />
        </g>

        {/* Distant hazy & foreground city skyline */}
        {[0, 1].map(k => <g key={k} opacity={k ? .96 : .52}>
            {Array.from({ length: 38 }, (_, i) => {
                const h = 22 + (i * 31 + 29 * k) % 64 + (i % 9 === 0 ? 26 : 0)
                const x = i * 33 - 8 * k
                const bFill = isDay ? (k ? '#476285' : '#7a9cc2') : (k ? '#151c30' : '#282f4a')
                return <g key={i} transform={`translate(${x} ${(k ? 175 : 156) - h})`}>
                    <rect width="34" height={h + 24} fill={bFill} />
                    <rect x="0" y="0" width="34" height="2" fill={isDay ? '#94b5d6' : (k ? '#334166' : '#525c80')} opacity=".4" />
                    {!isDay && <rect x="3" y="6" width="27" height={h} fill="url(#windows)" opacity={i % 3 === 0 ? .85 : i % 2 === 0 ? .38 : .14} />}
                    {i % 5 === 0 && <path d="M8 0v-6h13v6m-6-6v-13" stroke={bFill} strokeWidth="1.6" fill={bFill} />}
                    {!isDay && i % 11 === 0 && <circle cx="15" cy="-19" r="1.4" fill="#ff4d4d" opacity=".85" />}
                </g>
            })}
        </g>)}

        {/* Wide Stadium Floodlight Towers */}
        <Tower x={165} lit={!isDay} />
        <Tower x={1035} flip lit={!isDay} />

        {/* Back enclosure wall & expansive wide turf base */}
        <path fill="url(#wallBack)" d="M0 143H1200V220H0z" />
        <rect y="182" width="1200" height="368" fill="url(#grass)" />
        {Array.from({ length: 24 }, (_, i) => <path key={i} fill={i % 2 === 0 ? '#0d3b25' : '#2f8c5e'} opacity={i % 2 === 0 ? '.18' : '.11'}
            d={`M${(i - 12) * 56 + 600} 182h28L${(i - 12) * 198 + 699} 550h-99z`} />)}
        <rect y="182" width="1200" height="368" fill="url(#turfGrain)" />
        <ellipse cx="600" cy="320" rx="640" ry="235" fill="url(#turfLight)" />
        <ellipse cx="600" cy="368" rx="445" ry="138" fill="none" stroke="#edf7ef" strokeWidth="2.2" strokeDasharray="10 9" opacity=".32" />

        {/* Wide Box Cricket Arena Cage Structure */}
        <path fill="#0b1120" d="M0 140L140 149H1060L1200 140V550L1060 188H140L0 550Z" />

        {/* Spectators watching outside the box cricket netting (back stands + left/right walkways) */}
        <g className={cheer ? 'crowdCheering' : undefined} aria-hidden="true">
            {/* Back-row terrace rail & dim crowd depth */}
            <rect x="142" y="130" width="916" height="22" fill="#0d1426" opacity=".78" />
            <g opacity=".74">
                {backRow.map((f, i) => <g key={'br' + i} transform={`translate(${f.x} ${f.y}) scale(${f.s})`}>
                    <path d="M-7 10Q-8 -2 0 -4Q8 -2 7 10Z" fill={f.c} />
                    <circle cy="-8.5" r="4.2" fill="#9e6346" />
                    <path d="M-4.3 -9.5Q0 -14 4.3 -9.5Z" fill="#14111c" />
                    {(cheer || f.arm) && <path d="M-6 0L-10 -12M6 0L10 -12" stroke={f.c} strokeWidth="2.4" strokeLinecap="round" />}
                    {cheer && f.flash && <circle cx="10" cy="-14" r="2.6" fill="#fffef0" opacity=".92" />}
                </g>)}
            </g>
            {/* Front-row spectators leaning against the outer back netting */}
            <g opacity=".92">
                {frontRow.map((f, i) => <g key={'fr' + i} transform={`translate(${f.x} ${f.y}) scale(${f.s})`}>
                    <path d="M-8 10Q-9 -3 0 -5Q9 -3 8 10Z" fill={f.c} stroke="#090e1c" strokeWidth=".7" />
                    <circle cy="-9.5" r="4.6" fill="#b87450" />
                    <path d="M-4.8 -10.5Q0 -15.5 4.8 -10.5Z" fill="#171421" />
                    {(cheer || f.arm) && <path d={cheer ? 'M-7 -1L-12 -14M7 -1L12 -14' : 'M-7 1L-11 -6M7 1L11 -6'} stroke={f.c} strokeWidth="2.6" strokeLinecap="round" />}
                    {f.flag && <g transform="translate(11 -10)">
                        <line x1="0" y1="8" x2="0" y2="-11" stroke="#cbd5e1" strokeWidth="1.2" />
                        <path d="M0 -11L11 -8L0 -4Z" fill={i % 2 === 0 ? batColor : bowlColor} />
                    </g>}
                </g>)}
            </g>
            {/* Left & Right outer walkway spectators leaning over the side walls */}
            {[0, 1].map(k => <g key={'sw' + k} transform={k ? 'translate(1200 0) scale(-1 1)' : ''} opacity=".88">
                {sideFans.map((sx, idx) => {
                    const sy = 123 + (sx / 140) * 27
                    const sc = 1.15 - (sx / 140) * .25
                    const col = fanColors[(idx * 2 + k) % fanColors.length]
                    return <g key={sx} transform={`translate(${sx} ${sy}) scale(${sc})`}>
                        <path d="M-8 12Q-9 -3 0 -5Q9 -3 8 12Z" fill={col} stroke="#090e1c" strokeWidth=".7" />
                        <circle cy="-10" r="4.8" fill="#a86848" />
                        <path d="M-5 -11Q0 -16 5 -11Z" fill="#14111c" />
                        {cheer && <path d="M-7 0L-11 -14M7 0L11 -14" stroke={col} strokeWidth="2.6" strokeLinecap="round" />}
                    </g>
                })}
            </g>)}
        </g>

        <path d="M0 0H1200V149L1060 150H140L0 149Z" fill="url(#mesh)" />
        <path d="M140 150H1060" stroke="#364666" strokeWidth="3.5" />
        <path d="M140 188H1060" stroke="#8ec43b" strokeWidth="2.6" opacity=".88" />

        {[0, 1].map(k => <g key={k} transform={k ? 'translate(1200 0) scale(-1 1)' : ''}>
            <path d="M0 0H140V150L0 475Z" fill="url(#mesh)" />
            <path d="M0 122L140 150V188L0 540Z" fill="url(#wallLeft)" />
            <path d="M0 122L140 150" stroke="#475b80" strokeWidth="2.5" fill="none" />
            <path d="M0 540L140 188" stroke="#9ad145" strokeWidth="3" fill="none" opacity=".84" />
            <path d="M12 292L108 188" stroke="#38bdf8" strokeWidth="2" opacity=".32" />
            <path d="M12 316L108 202" stroke="#a3e635" strokeWidth="2" opacity=".26" />
            {[42, 95, 140].map(x => {
                const bottom = 540 - x * 2.514
                return <g key={x}>
                    <rect x={x - 3.5} y="0" width="7" height={bottom} fill="url(#steel)" />
                    <ellipse cx={x} cy={bottom} rx="7" ry="2.2" fill="#060c14" opacity=".5" />
                </g>
            })}
            <path d="M62 385L188 208H390" stroke="#edf7ef" strokeWidth="2.2" fill="none" opacity=".42" />
        </g>)}

        <path stroke="#1a2238" strokeWidth="2.2" d="M0 14Q75 48 140 26Q600 84 1060 26Q1125 48 1200 14" fill="none" />
        <path stroke="#6c80a8" strokeWidth=".7" opacity=".4" d="M0 13Q75 47 140 25Q600 83 1060 25Q1125 47 1200 13" fill="none" />
        <rect x="352" y="0" width="5" height="150" fill="url(#steel)" />
        <rect x="843" y="0" width="5" height="150" fill="url(#steel)" />

        {[300, 600, 900].map((x, i) => <g key={x} transform={`translate(${x} 169)`}>
            <rect x="-66" y="-15" width="132" height="30" rx="4" fill="#0d1322" stroke={i === 1 ? '#a3e635' : '#3b82f6'} strokeWidth="1.5" />
            <rect x="-62" y="-11" width="124" height="22" rx="2.5" fill={i === 1 ? '#1a2e12' : '#132242'} />
            <text textAnchor="middle" y="8" fontSize="23" fill={i === 1 ? '#c6fa50' : '#93c5fd'} fontWeight="800" fontStyle="italic" letterSpacing="1">{i === 1 ? '6' : '4'}</text>
            <text textAnchor="middle" x="-39" y="4.5" fontSize="8" fill="#94a3b8" fontWeight="700" opacity=".6">ZONE</text>
            <text textAnchor="middle" x="40" y="4.5" fontSize="8" fill="#94a3b8" fontWeight="700" opacity=".6">RUNS</text>
        </g>)}

        {/* Cricket Pitch Mat & Clay Surface */}
        <path d="M545 221H655L804 550H396Z" fill="url(#pitchEdge)" />
        <path d="M550 220H650L788 550H412Z" fill="url(#pitch)" />
        <path d="M550 220H650L788 550H412Z" fill="url(#grit)" />
        <path d="M566 222L458 550M634 222L742 550" stroke="#7d5837" strokeWidth="2.5" opacity=".18" />
        <ellipse cx="606" cy="366" rx="26" ry="9" fill="#825c3a" opacity=".22" />
        <ellipse cx="614" cy="378" rx="18" ry="6" fill="#6b492b" opacity=".2" />
        <ellipse cx="535" cy="482" rx="28" ry="11" fill="#734f30" opacity=".24" />
        <ellipse cx="655" cy="242" rx="14" ry="5" fill="#734f30" opacity=".22" />
        <g stroke="#f7f4eb" strokeWidth="3.5" opacity=".9" fill="none" strokeLinecap="square">
            <path d="M543 253H657M553 235H647M565 225L555 262M635 225L645 262" />
            <path d="M460 457H740M439 516H761M505 441L478 537M695 441L722 537" />
        </g>
        {!hideBattingGuides && <>
            <use href="#wickets" transform="translate(600 235) scale(.48)" />
            <ellipse cx="600" cy="453" rx="40" ry="9.5" stroke="#c6fa50" strokeDasharray="5 4" strokeWidth="2" fill="#c6fa5022" opacity=".82" />
        </>}
    </>
})

export function Stumps({ broken, elapsed, x = 600, y = 516, scale = 1 }: { broken: boolean, elapsed: number, x?: number, y?: number, scale?: number }) {
    const t = broken ? Math.min(1, elapsed / 320) : 0
    const ease = 1 - Math.pow(1 - t, 3)
    return <g transform={`translate(${x} ${y}) scale(${scale})`}>
        <ellipse cx="0" cy="3" rx="30" ry="6" fill="#0d110e" opacity=".46" />
        <g transform={broken ? `rotate(${-14 * ease} -17 0)` : undefined}>
            <rect x="-20" y="-58" width="6.4" height="58" rx="2.6" fill="url(#stumpWood)" />
            <rect x="-20" y="-33" width="6.4" height="7" fill="#162138" opacity=".42" />
        </g>
        <g transform={broken ? `translate(${18 * ease} ${6 * ease}) rotate(${58 * ease} 0 -10)` : undefined}>
            <rect x="-3.2" y="-58" width="6.4" height="58" rx="2.6" fill="url(#stumpWood)" />
            <rect x="-3.2" y="-33" width="6.4" height="7" fill="#162138" opacity=".42" />
        </g>
        <g transform={broken ? `translate(${38 * ease} ${10 * ease}) rotate(${76 * ease} 17 -12)` : undefined}>
            <rect x="13.6" y="-58" width="6.4" height="58" rx="2.6" fill="url(#stumpWood)" />
            <rect x="13.6" y="-33" width="6.4" height="7" fill="#162138" opacity=".42" />
        </g>
        <g transform={broken ? `translate(${-26 * ease} ${-34 * ease + 28 * t * t}) rotate(${-140 * ease} -11 -60)` : undefined}>
            <rect x="-20" y="-61.8" width="18.6" height="4" rx="1.8" fill="url(#bailWood)" />
        </g>
        <g transform={broken ? `translate(${44 * ease} ${-48 * ease + 36 * t * t}) rotate(${210 * ease} 11 -60)` : undefined}>
            <rect x="1.4" y="-61.8" width="18.6" height="4" rx="1.8" fill="url(#bailWood)" />
        </g>
    </g>
}

            export function getFielderSpots(cameraMode: 'bat' | 'bowl') {
                return cameraMode === 'bowl' ? [
                    { x: 345, y: 348, s: .60, flip: false, num: '18' }, // Mid-off
                    { x: 275, y: 262, s: .50, flip: false, num: '33' }, // Cover / Point
                    { x: 925, y: 262, s: .50, flip: true, num: '12' },  // Square Leg
                    { x: 855, y: 348, s: .60, flip: true, num: '45' },  // Mid-on
                ] : [
                    { x: 285, y: 318, s: .60, flip: false, num: '18' }, // Cover / Point
                    { x: 385, y: 242, s: .48, flip: false, num: '33' }, // Deep Mid-off
                    { x: 815, y: 242, s: .48, flip: true, num: '12' },  // Deep Mid-on
                    { x: 915, y: 318, s: .60, flip: true, num: '45' },  // Mid-wicket
                ]
            }

            export function Fielders({ color, alert, ballX = 600, ballY = 300, hit, wicket, caught = false, travel, cameraMode = 'bat' }: { color:string, alert: number, ballX?: number, ballY?: number, hit: boolean, wicket: boolean, caught?: boolean, travel: number, cameraMode?: 'bat' | 'bowl' }) {
                const facingAway = cameraMode === 'bowl'
                const spots = getFielderSpots(cameraMode)
                // Pick the single nearest fielder to the struck ball's actual position (or catch target)
                let chaserIdx = -1
                if ((hit || caught) && travel > .02) {
                    let bestDist = Infinity
                    spots.forEach((f, i) => {
                        const d = Math.hypot(ballX - f.x, ballY - f.y)
                        if (d < bestDist) { bestDist = d; chaserIdx = i }
                    })
                }
                const catchComplete = caught && travel >= .62
                return <g>
                    {spots.map((f, i) => {
                        const crouch = alert * 6
                        const isCatcher = caught && i === chaserIdx
                        const activeChase = (hit || isCatcher) && i === chaserIdx
                        const chaseAmt = activeChase ? Math.min(1, travel * 1.35) : 0
                        const vx = ballX - f.x, vy = ballY - f.y, dist = Math.hypot(vx, vy) || 1
                        const catchU = Math.min(1, travel / .62)
                        const catchEase = 1 - (1 - catchU) * (1 - catchU)
                        const step = isCatcher ? dist * catchEase : Math.min(48, dist * .45) * chaseAmt
                        const dx = activeChase ? (vx / dist) * step : 0
                        const dy = activeChase ? (vy / dist) * step : 0
                        const runPhase = activeChase && !catchComplete ? Math.sin(travel * 26 + i) * 7 : 0
                        const celebrating = wicket && (!caught || catchComplete)
                        const celebrate = celebrating ? Math.sin(travel * 14 + i) * 4 : 0
                        // dir points INWARD toward the pitch center (x=600)
                        const dir = f.flip ? -1 : 1

 return <Fielder key={i} color={color} x={f.x+dx} y={f.y+dy-celebrate} scale={f.s}
    flip={dir<0} back={facingAway} stride={runPhase/7}
    reach={isCatcher?catchEase*.68:celebrating?1:crouch/40}/>
 })}</g>
}
