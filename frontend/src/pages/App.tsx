import React, { useEffect, useRef, useState } from 'react'
import { Pose, POSE_CONNECTIONS, Results } from '@mediapipe/pose'
import { Camera } from '@mediapipe/camera_utils'
import { drawConnectors, drawLandmarks } from '@mediapipe/drawing_utils'
import AlertsPanel from '../components/AlertsPanel'
import { postAnalyze } from '../lib/api'
import { Link } from 'react-router-dom'

export default function App() {
    const videoRef = useRef<HTMLVideoElement | null>(null)
    const canvasRef = useRef<HTMLCanvasElement | null>(null)
    const cameraRef = useRef<Camera | null>(null)
    const poseRef = useRef<Pose | null>(null)

    const [running, setRunning] = useState(true)
    const [mirror, setMirror] = useState(true)
    const [alerts, setAlerts] = useState<string[]>([])
    const [fps, setFps] = useState(0)

    // Backend throttle and last server alerts
    const lastSendRef = useRef(0)
    const serverAlertsRef = useRef<string[]>([])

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

        let last = performance.now(), frames = 0
        let fpsTimer: number | undefined

        pose.onResults(async (results: Results) => {
            const w = canvas.width, h = canvas.height
            ctx.save()
            ctx.clearRect(0, 0, w, h)

            if (mirror) {
                ctx.translate(w, 0)
                ctx.scale(-1, 1)
            }

            ctx.drawImage(results.image as unknown as CanvasImageSource, 0, 0, w, h)

            const lm = results.poseLandmarks
            if (lm && lm.length >= 33) {
                // Draw skeleton: bones red, joints yellow
                drawConnectors(ctx, lm, POSE_CONNECTIONS, { color: '#ff0000', lineWidth: 4 })
                drawLandmarks(ctx, lm, { color: '#ffff00', lineWidth: 2, radius: 3 })

                // Local alerts (valgus heuristic)
                const localAlerts = computeValgusAlerts(lm)

                // Compute knee angles (hip–knee–ankle) and draw HUD
                const left = { hip: lm[23], knee: lm[25], ankle: lm[27] }
                const right = { hip: lm[24], knee: lm[26], ankle: lm[28] }
                const leftAngle = angleDeg(left.hip, left.knee, left.ankle)
                const rightAngle = angleDeg(right.hip, right.knee, right.ankle)

                const leftStatus = kneeStatus(left.hip, left.knee, left.ankle, lm)
                const rightStatus = kneeStatus(right.hip, right.knee, right.ankle, lm)

                drawKneeHUD(ctx, left.knee, leftAngle, leftStatus, 'L', w, h)
                drawKneeHUD(ctx, right.knee, rightAngle, rightStatus, 'R', w, h)

                // Throttled backend call (5 Hz)
                const nowTs = performance.now()
                if (nowTs - lastSendRef.current > 200) {
                    lastSendRef.current = nowTs
                    // Send minimal landmark payload
                    const payload = lm.map(p => ({ x: p.x, y: p.y, z: p.z, visibility: p.visibility }))
                    postAnalyze(payload).then(server => {
                        serverAlertsRef.current = server
                    }).catch(() => { /* ignore */ })
                }

                // Merge alerts (frontend + backend)
                const merged = Array.from(new Set([...localAlerts, ...serverAlertsRef.current]))
                setAlerts(merged)
            } else {
                setAlerts([])
            }

            ctx.restore()

            frames++
            const now = performance.now()
            if (now - last >= 500) {
                const elapsed = (now - last) / 1000
                setFps(Math.round(frames / elapsed))
                frames = 0
                last = now
            }
        })

        async function start() {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'user', width: 960, height: 600 },
                audio: false
            })
            video.srcObject = stream
            video.muted = true
            await video.play()
            canvas.width = video.videoWidth || 960
            canvas.height = video.videoHeight || 600

            cameraRef.current = new Camera(video, {
                onFrame: async () => pose.send({ image: video }),
                width: canvas.width,
                height: canvas.height,
            })
            cameraRef.current.start()

            fpsTimer = window.setInterval(() => { }, 1000)
        }

        start().catch(console.error)

        return () => {
            if (fpsTimer) window.clearInterval(fpsTimer)
            try { cameraRef.current?.stop() } catch { }
            // @ts-ignore
            try { pose.close?.() } catch { }
            const tracks = (video.srcObject as MediaStream | null)?.getTracks?.() || []
            tracks.forEach(t => t.stop())
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []) // init once

    useEffect(() => {
        const video = videoRef.current
        if (!video) return
        if (running) {
            if (!cameraRef.current) {
                if (!poseRef.current) return
                    ; (async () => {
                        const stream = await navigator.mediaDevices.getUserMedia({
                            video: { facingMode: 'user', width: 960, height: 600 }, audio: false
                        })
                        video.srcObject = stream
                        await video.play()
                        const canvas = canvasRef.current!
                        canvas.width = video.videoWidth || 960
                        canvas.height = video.videoHeight || 600
                        cameraRef.current = new Camera(video, {
                            onFrame: async () => poseRef.current!.send({ image: video }),
                            width: canvas.width,
                            height: canvas.height,
                        })
                        cameraRef.current.start()
                    })().catch(console.error)
            } else {
                try { cameraRef.current.start() } catch { }
            }
        } else {
            try { cameraRef.current?.stop() } catch { }
            const tracks = (video.srcObject as MediaStream | null)?.getTracks?.() || []
            tracks.forEach(t => t.stop())
            setAlerts([])
        }
    }, [running])

    return (
        <div className="app-shell">
            <header className="topbar">
                <div className="brand">
                    <div className="brand-badge" />
                    <div className="brand-text">
                        <div className="brand-title">Knee Detective Kit</div>
                        <div className="brand-sub">Real‑time knee mechanics with MediaPipe</div>
                    </div>
                </div>
                <div className="chips">
                    <Link className="btn ghost" to="/gait">Gait Analysis</Link>
                    <span className={`chip ${alerts.length ? 'warn' : 'ok'}`}>
                        {alerts.length ? 'Unsafe mechanics detected' : 'Form looks stable'}
                    </span>
                    <span className="chip">FPS {fps}</span>
                </div>
            </header>

            <main className="workspace">
                <section className="board">
                    <div className="canvas-wrap">
                        <video ref={videoRef} style={{ display: 'none' }} playsInline />
                        <canvas ref={canvasRef} className="canvas" />
                    </div>

                    <div className="hint">Align centered. Perform a squat or landing.</div>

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

                    <AlertsPanel alerts={alerts} />
                </section>
            </main>
        </div>
    )
}

// Types and helpers
type LM = { x: number; y: number; z?: number; visibility?: number }

function computeValgusAlerts(lm: LM[]): string[] {
    const alerts: string[] = []
    const L = { hip: lm[23], knee: lm[25], ankle: lm[27] }
    const R = { hip: lm[24], knee: lm[26], ankle: lm[28] }
    const midHipX = (lm[23].x + lm[24].x) / 2
    const distThresh = 0.04

    const leftDist = normalizedSignedDistance(L.knee, L.hip, L.ankle)
    const rightDist = normalizedSignedDistance(R.knee, R.hip, R.ankle)

    if (Math.abs(leftDist) > distThresh && isMedial(L.knee.x, L.ankle.x, midHipX)) {
        alerts.push('Left knee collapse detected')
    }
    if (Math.abs(rightDist) > distThresh && isMedial(R.knee.x, R.ankle.x, midHipX)) {
        alerts.push('Right knee collapse detected')
    }
    return alerts
}

function normalizedSignedDistance(p: LM, a: LM, b: LM): number {
    const vx = b.x - a.x, vy = b.y - a.y
    const len = Math.hypot(vx, vy) || 1
    const cross = (p.x - a.x) * vy - (p.y - a.y) * vx
    return cross / len
}
function isMedial(kneeX: number, ankleX: number, centerX: number): boolean {
    return Math.abs(kneeX - centerX) < Math.abs(ankleX - centerX)
}

function angleDeg(a: LM, b: LM, c: LM): number {
    // angle at b between vectors ba and bc
    const bax = a.x - b.x, bay = a.y - b.y
    const bcx = c.x - b.x, bcy = c.y - b.y
    const dot = bax * bcx + bay * bcy
    const la = Math.hypot(bax, bay) || 1
    const lc = Math.hypot(bcx, bcy) || 1
    let cos = dot / (la * lc)
    cos = Math.max(-1, Math.min(1, cos))
    return Math.round((Math.acos(cos) * 180) / Math.PI)
}

// status: safe | warn | danger based on valgus magnitude
function kneeStatus(hip: LM, knee: LM, ankle: LM, lm: LM[]): 'safe' | 'warn' | 'danger' {
    const midHipX = (lm[23].x + lm[24].x) / 2
    const d = Math.abs(normalizedSignedDistance(knee, hip, ankle))
    const medial = isMedial(knee.x, ankle.x, midHipX)
    if (medial && d > 0.08) return 'danger'
    if (medial && d > 0.04) return 'warn'
    return 'safe'
}

function colorsForStatus(status: 'safe' | 'warn' | 'danger'): { inner: string; outer: string; text: string } {
    switch (status) {
        case 'danger': return { inner: '#ff4d4f', outer: '#ff7aa2', text: '#ffb3b6' }
        case 'warn': return { inner: '#ffd166', outer: '#ffae42', text: '#ffe1a6' }
        default: return { inner: '#2df0ff', outer: '#4da3ff', text: '#c9ebff' }
    }
}

function drawKneeHUD(
    ctx: CanvasRenderingContext2D,
    knee: LM,
    angle: number,
    status: 'safe' | 'warn' | 'danger',
    label: 'L' | 'R',
    w: number,
    h: number
) {
    const x = knee.x * w
    const y = knee.y * h
    const { inner, outer, text } = colorsForStatus(status)

    // Glow circle
    ctx.save()
    ctx.beginPath()
    const grad = ctx.createRadialGradient(x, y, 2, x, y, 26)
    grad.addColorStop(0, inner)
    grad.addColorStop(1, outer)
    ctx.strokeStyle = grad
    ctx.lineWidth = 6
    ctx.shadowColor = inner
    ctx.shadowBlur = 12
    ctx.arc(x, y, 22, 0, Math.PI * 2)
    ctx.stroke()
    ctx.closePath()

    // Angle text
    ctx.shadowBlur = 0
    ctx.font = '700 14px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif'
    ctx.fillStyle = text
    ctx.textAlign = 'center'
    ctx.fillText(`${label}: ${angle}°`, x, y - 28)

    ctx.restore()
}