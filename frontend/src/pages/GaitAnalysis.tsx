import React, { useEffect, useRef, useState } from 'react'
import { Pose, POSE_CONNECTIONS, Results } from '@mediapipe/pose'
import { Camera } from '@mediapipe/camera_utils'
import { drawConnectors, drawLandmarks } from '@mediapipe/drawing_utils'
import { Link } from 'react-router-dom'

type LM = { x: number; y: number; z?: number; visibility?: number }

export default function GaitAnalysis() {
    const videoRef = useRef<HTMLVideoElement | null>(null)
    const canvasRef = useRef<HTMLCanvasElement | null>(null)
    const cameraRef = useRef<Camera | null>(null)
    const poseRef = useRef<Pose | null>(null)

    const [running, setRunning] = useState(true)
    const [mirror, setMirror] = useState(true)
    const [fps, setFps] = useState(0)
    const [cadence, setCadence] = useState(0)   // steps per minute
    const [isWalking, setIsWalking] = useState(false)

    const stepTimesL = useRef<number[]>([])
    const stepTimesR = useRef<number[]>([])
    const lastPeakL = useRef(0)
    const lastPeakR = useRef(0)

    useEffect(() => {
        const video = videoRef.current!
        const canvas = canvasRef.current!
        const ctx = canvas.getContext('2d')!

        const pose = new Pose({
            locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`,
        })
        poseRef.current = pose
        pose.setOptions({
            modelComplexity: 1,
            smoothLandmarks: true,
            enableSegmentation: false,
            minDetectionConfidence: 0.6,
            minTrackingConfidence: 0.6,
        })

        let lastT = performance.now(), frames = 0

        pose.onResults((results: Results) => {
            const w = canvas.width, h = canvas.height
            ctx.save()
            ctx.clearRect(0, 0, w, h)

            if (mirror) { ctx.translate(w, 0); ctx.scale(-1, 1) }
            ctx.drawImage(results.image as unknown as CanvasImageSource, 0, 0, w, h)

            const lm = results.poseLandmarks
            if (lm && lm.length >= 33) {
                // Skeleton: bones red, joints yellow
                drawConnectors(ctx, lm, POSE_CONNECTIONS, { color: '#ff0000', lineWidth: 3 })
                drawLandmarks(ctx, lm, { color: '#ffff00', lineWidth: 2, radius: 2.6 })

                // Key triplets for angles
                const L = {
                    shoulder: lm[11], elbow: lm[13], wrist: lm[15],
                    hip: lm[23], knee: lm[25], ankle: lm[27], foot: lm[31]
                }
                const R = {
                    shoulder: lm[12], elbow: lm[14], wrist: lm[16],
                    hip: lm[24], knee: lm[26], ankle: lm[28], foot: lm[32]
                }
                const midHip = midPoint(lm[23], lm[24])
                const midShoulder = midPoint(lm[11], lm[12])

                // Angles (deg)
                const angles = {
                    L_knee: angleDeg(L.hip, L.knee, L.ankle),
                    R_knee: angleDeg(R.hip, R.knee, R.ankle),
                    L_hip: angleDeg(midShoulder, L.hip, L.knee),
                    R_hip: angleDeg(midShoulder, R.hip, R.knee),
                    L_ankle: angleDeg(L.knee, L.ankle, L.foot),
                    R_ankle: angleDeg(R.knee, R.ankle, R.foot),
                    L_elbow: angleDeg(L.shoulder, L.elbow, L.wrist),
                    R_elbow: angleDeg(R.shoulder, R.elbow, R.wrist),
                    L_shoulder: angleDeg(L.hip, L.shoulder, L.elbow),
                    R_shoulder: angleDeg(R.hip, R.shoulder, R.elbow),
                    trunk: trunkAngleDeg(midHip, midShoulder) // relative to vertical
                }

                // HUD near joints
                drawAngleBadge(ctx, L.knee, `LK ${angles.L_knee}°`, '#2df0ff', w, h)
                drawAngleBadge(ctx, R.knee, `RK ${angles.R_knee}°`, '#2df0ff', w, h)
                drawAngleBadge(ctx, L.hip, `LH ${angles.L_hip}°`, '#4da3ff', w, h)
                drawAngleBadge(ctx, R.hip, `RH ${angles.R_hip}°`, '#4da3ff', w, h)
                drawAngleBadge(ctx, L.ankle, `LA ${angles.L_ankle}°`, '#9fe8ff', w, h)
                drawAngleBadge(ctx, R.ankle, `RA ${angles.R_ankle}°`, '#9fe8ff', w, h)
                drawAngleBadge(ctx, L.elbow, `LE ${angles.L_elbow}°`, '#ffd166', w, h)
                drawAngleBadge(ctx, R.elbow, `RE ${angles.R_elbow}°`, '#ffd166', w, h)
                drawAngleBadge(ctx, midShoulder, `Trunk ${angles.trunk}°`, '#c9ebff', w, h, -28)

                // Knee safety colored rings
                drawKneeRing(ctx, L.hip, L.knee, L.ankle, 'L', w, h)
                drawKneeRing(ctx, R.hip, R.knee, R.ankle, 'R', w, h)

                // Gait: detect steps via foot x relative to pelvis center
                const relXL = L.foot.x - midHip.x
                const relXR = R.foot.x - midHip.x
                detectSteps(relXL, relXR, stepTimesL, stepTimesR, lastPeakL, lastPeakR)

                // Update cadence / walking status
                const now = performance.now()
                pruneOlder(stepTimesL.current, now - 10000)
                pruneOlder(stepTimesR.current, now - 10000)
                const steps10s = stepTimesL.current.length + stepTimesR.current.length
                setCadence(Math.round((steps10s / 10) * 60)) // steps/min over last 10s
                setIsWalking(steps10s >= 3)
            }

            ctx.restore()

            frames++
            const now = performance.now()
            if (now - lastT >= 500) {
                setFps(Math.round(frames / ((now - lastT) / 1000)))
                frames = 0
                lastT = now
            }
        })

        async function start() {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'user', width: 960, height: 600 }, audio: false
            })
            video.srcObject = stream
            video.muted = true
            await video.play()
            canvas.width = video.videoWidth || 960
            canvas.height = video.videoHeight || 600

            cameraRef.current = new Camera(video, {
                onFrame: async () => pose.send({ image: video }),
                width: canvas.width, height: canvas.height,
            })
            cameraRef.current.start()
        }

        if (running) start().catch(console.error)

        return () => {
            try { cameraRef.current?.stop() } catch { }
            // @ts-ignore
            try { pose.close?.() } catch { }
            const tracks = (video.srcObject as MediaStream | null)?.getTracks?.() || []
            tracks.forEach(t => t.stop())
        }
    }, [running, mirror])

    return (
        <div className="app-shell">
            <header className="topbar">
                <div className="brand">
                    <div className="brand-badge" />
                    <div className="brand-text">
                        <div className="brand-title">Gait Analysis</div>
                        <div className="brand-sub">Full‑body angles and step cadence</div>
                    </div>
                </div>
                <div className="chips">
                    <Link className="btn ghost" to="/">Live Form</Link>
                    <span className="chip">{isWalking ? 'Walking detected' : 'Idle'}</span>
                    <span className="chip">Cadence {cadence} spm</span>
                    <span className="chip">FPS {fps}</span>
                </div>
            </header>

            <main className="workspace">
                <section className="board">
                    <div className="canvas-wrap">
                        <video ref={videoRef} style={{ display: 'none' }} playsInline />
                        <canvas ref={canvasRef} className="canvas" />
                    </div>

                    <div className="hint">Walk in place facing camera for 10–15 seconds.</div>
                    <div className="toolbar">
                        <button className="btn primary" onClick={() => setRunning(r => !r)}>
                            {running ? 'Stop Camera' : 'Start Camera'}
                        </button>
                        <button className="btn ghost" onClick={() => setMirror(m => !m)}>
                            Mirror: {mirror ? 'On' : 'Off'}
                        </button>
                    </div>

                    <div className="legend">
                        <div className="swatch red" /> <span>Bones</span>
                        <div className="swatch yellow" /> <span>Joints</span>
                    </div>
                </section>
            </main>
        </div>
    )
}

/* Utilities */

function angleDeg(a: LM, b: LM, c: LM): number {
    const bax = a.x - b.x, bay = a.y - b.y
    const bcx = c.x - b.x, bcy = c.y - b.y
    const dot = bax * bcx + bay * bcy
    const la = Math.hypot(bax, bay) || 1
    const lc = Math.hypot(bcx, bcy) || 1
    let cos = dot / (la * lc)
    cos = Math.max(-1, Math.min(1, cos))
    return Math.round((Math.acos(cos) * 180) / Math.PI)
}

function midPoint(a: LM, b: LM): LM {
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function trunkAngleDeg(hipMid: LM, shoulderMid: LM): number {
    // angle between vector hip->shoulder and vertical axis (0 is upright)
    const vx = shoulderMid.x - hipMid.x
    const vy = shoulderMid.y - hipMid.y
    const angle = Math.atan2(vx, -vy) * 180 / Math.PI // 0 when vertical
    return Math.round(Math.abs(angle))
}

function drawAngleBadge(
    ctx: CanvasRenderingContext2D,
    p: LM, text: string, color: string, w: number, h: number, dy: number = -20
) {
    const x = p.x * w
    const y = p.y * h + dy
    const padX = 6, padY = 4
    ctx.save()
    ctx.font = '700 12px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif'
    const tw = ctx.measureText(text).width
    ctx.fillStyle = 'rgba(12,22,60,0.85)'
    ctx.strokeStyle = 'rgba(118,147,255,0.18)'
    roundRect(ctx, x - tw / 2 - padX, y - 12 - padY, tw + padX * 2, 16 + padY * 2, 8, true, true)
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.fillText(text, x, y)
    ctx.restore()
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: boolean, stroke: boolean) {
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.arcTo(x + w, y, x + w, y + h, r)
    ctx.arcTo(x + w, y + h, x, y + h, r)
    ctx.arcTo(x, y + h, x, y, r)
    ctx.arcTo(x, y, x + w, y, r)
    if (fill) ctx.fill()
    if (stroke) ctx.stroke()
    ctx.closePath()
}

function kneeStatus(hip: LM, knee: LM, ankle: LM, hipCenterX: number): 'safe' | 'warn' | 'danger' {
    const d = Math.abs(nrmSignedDist(knee, hip, ankle))
    const medial = Math.abs(knee.x - hipCenterX) < Math.abs(ankle.x - hipCenterX)
    if (medial && d > 0.08) return 'danger'
    if (medial && d > 0.04) return 'warn'
    return 'safe'
}
function nrmSignedDist(p: LM, a: LM, b: LM): number {
    const vx = b.x - a.x, vy = b.y - a.y
    const len = Math.hypot(vx, vy) || 1
    const cross = (p.x - a.x) * vy - (p.y - a.y) * vx
    return cross / len
}
function colorsForStatus(status: 'safe' | 'warn' | 'danger') {
    switch (status) {
        case 'danger': return { inner: '#ff4d4f', outer: '#ff7aa2', text: '#ffb3b6' }
        case 'warn': return { inner: '#ffd166', outer: '#ffae42', text: '#ffe1a6' }
        default: return { inner: '#2df0ff', outer: '#4da3ff', text: '#c9ebff' }
    }
}
function drawKneeRing(ctx: CanvasRenderingContext2D, hip: LM, knee: LM, ankle: LM, label: 'L' | 'R', w: number, h: number) {
    const cx = ((hip.x + (label === 'L' ? 0 : 0)) + (ankle.x + 0)) / 2 // no-op, keep symmetric
    const status = kneeStatus(hip, knee, ankle, cx)
    const { inner, outer, text } = colorsForStatus(status)
    const x = knee.x * w, y = knee.y * h
    ctx.save()
    const grad = ctx.createRadialGradient(x, y, 2, x, y, 24)
    grad.addColorStop(0, inner); grad.addColorStop(1, outer)
    ctx.strokeStyle = grad; ctx.lineWidth = 5; ctx.shadowColor = inner; ctx.shadowBlur = 12
    ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.stroke(); ctx.closePath()
    ctx.shadowBlur = 0
    ctx.font = '700 12px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif'
    ctx.fillStyle = text; ctx.textAlign = 'center'
    ctx.fillText(`${label}`, x, y - 28)
    ctx.restore()
}

/* Simple step detection: detect peaks in foot x relative to pelvis (with refractory) */
function detectSteps(
    relXL: number,
    relXR: number,
    stepTimesL: React.MutableRefObject<number[]>,
    stepTimesR: React.MutableRefObject<number[]>,
    lastPeakL: React.MutableRefObject<number>,
    lastPeakR: React.MutableRefObject<number>
) {
    const now = performance.now()
    const TH = 0.035 // normalized x threshold
    const REF_MS = 350

    // Left
    if (Math.abs(relXL) > TH && now - lastPeakL.current > REF_MS) {
        stepTimesL.current.push(now)
        lastPeakL.current = now
    }
    // Right
    if (Math.abs(relXR) > TH && now - lastPeakR.current > REF_MS) {
        stepTimesR.current.push(now)
        lastPeakR.current = now
    }
}
function pruneOlder(arr: number[], minTs: number) {
    while (arr.length && arr[0] < minTs) arr.shift()
}