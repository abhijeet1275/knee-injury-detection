import React from 'react'

export default function AlertsPanel({ alerts }: { alerts: string[] }) {
    if (!alerts?.length) return null
    return (
        <div className="side-alerts">
            {alerts.map((msg, i) => (
                <div key={i} className="alert">
                    <div className="alert-title">Knee Safety Alert</div>
                    <div>{msg}</div>
                    <small>Tip: track knees over toes and keep arches active.</small>
                </div>
            ))}
        </div>
    )
}