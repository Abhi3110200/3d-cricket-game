const clamp = (n: number) => Math.max(0, Math.min(1, n))
function smooth(n: number) {
    const t = clamp(n)
    return t * t * (3 - 2 * t)
}

export const flightTime = (runs: number) => runs === 6 ? 1920 : runs === 4 ? 1530 : 1220

// The projected boundary rope is a parabola across the far side of the oval.
export const terraceRise = (x: number) => .00022 * (x - 600) ** 2

export const nearRope = (x: number) => 840 - terraceRise(x)

export function boundaryFlight(t: number, runs: number, side: number, bowling = false) {
    const six = runs === 6
    const dx = side * (six ? 338 : 413)
    const startY = bowling ? 236 : 455
    const startHeight = bowling ? 18 : 34
    const endY = bowling ? nearRope(600 + dx) + (six ? 100 : 14)
        : (six ? 121 : 184) + terraceRise(600 + dx)
    // Foreshortening increases with distance. Height follows a ballistic arc
    // between contacts, with each bounce losing vertical speed.
    const perspective = bowling ? -.34 : .46
    const depth = (u: number) => u * (1 + perspective) / (1 + perspective * u)
    const position = (u: number) => ({
        x: 600 + dx * depth(u),
        y: startY + (endY - startY) * depth(u)
    })
    const {x, y: groundY} = position(t)
    const impacts = six ? [] : [.31, .55, .72, .84, .92]
    const next = impacts.findIndex(time => time > t)
    const start = next > 0 ? impacts[next - 1] : 0
    const end = next < 0 ? 1 : impacts[next]
    const u = (t - start) / (end - start)
    const elevation = six ? (1 - t) * (startHeight + (bowling ? 1340 : 940) * t)
        : next < 0 ? 0 : (next === 0 ? startHeight * (1 - u) : 0) + 1720 * (t - start) * (end - t)
    const h = elevation / (1 + perspective * t)
    const radius = bowling ? 5.2 + 4 * depth(t) : 10.2 - 5.8 * depth(t)
    return { x, y: groundY - h, groundY, h, radius, bounces: impacts.map(t => ({t, ...position(t)})) }
}

export function followView(x: number, y: number, t: number, runs: number, returnProgress: number, bowling = false) {
    const weight = smooth(t / .32) * (1 - smooth(returnProgress))
    const zoom = 1 + weight * smooth(t / .91) * (runs === 6 ? 2.5 : runs === 4 ? 1.95 : .78) * (bowling ? .65 : 1)
    const w = 1200 / zoom, h = 550 / zoom
    // Leave room ahead of the shot and let the ball drift down as it lands.
    const lead = Math.sin(Math.PI * t) * weight
    const cx = 600 + (x - 600) * weight + (x - 600) * .048 * lead
    const cy = 275 + (y - 275) * weight + h * .09 * Math.sin(2 * Math.PI * t) * weight
    const left = Math.max(0, Math.min(1200 - w, cx - w / 2))
    const top = Math.max(-280, Math.min((bowling ? 1150 : 550) - h, cy - h / 2))
    return [left, top, w, h] as const
}
