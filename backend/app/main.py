from flask import Flask, request, jsonify
from flask_cors import CORS
import math

app = Flask(__name__)
CORS(app)

def normalized_signed_distance(p, a, b):
    vx, vy = b["x"] - a["x"], b["y"] - a["y"]
    length = (vx * vx + vy * vy) ** 0.5 or 1.0
    cross = (p["x"] - a["x"]) * vy - (p["y"] - a["y"]) * vx
    return cross / length

def is_medial(knee_x, ankle_x, center_x):
    return abs(knee_x - center_x) < abs(ankle_x - center_x)

def calculate_angle(a, b, c):
    """
    Calculate angle at point b between vectors ba and bc.
    Returns angle in degrees.
    """
    bax = a["x"] - b["x"]
    bay = a["y"] - b["y"]
    bcx = c["x"] - b["x"]
    bcy = c["y"] - b["y"]
    
    dot = bax * bcx + bay * bcy
    la = math.hypot(bax, bay) or 1.0
    lc = math.hypot(bcx, bcy) or 1.0
    
    cos_angle = dot / (la * lc)
    cos_angle = max(-1.0, min(1.0, cos_angle))
    
    angle_rad = math.acos(cos_angle)
    return math.degrees(angle_rad)

def detect_knee_angle_injuries(lm):
    """
    Detect potential knee injuries based on knee angles.
    
    Thresholds:
    - Hyperextension: > 190° (ACL injury risk)
    - Excessive flexion: < 30° (extreme patellar stress)
    - Deep flexion: 30-40° (high joint load)
    - Safe range: 40-170°
    """
    alerts = []
    
    if len(lm) < 29:
        return alerts
    
    left_hip = lm[23]
    left_knee = lm[25]
    left_ankle = lm[27]
    
    right_hip = lm[24]
    right_knee = lm[26]
    right_ankle = lm[28]
    
    left_angle = calculate_angle(left_hip, left_knee, left_ankle)
    right_angle = calculate_angle(right_hip, right_knee, right_ankle)
    
    HYPEREXTENSION_THRESHOLD = 190
    EXCESSIVE_FLEXION_THRESHOLD = 30
    DEEP_FLEXION_THRESHOLD = 40
    
    if left_angle > HYPEREXTENSION_THRESHOLD:
        alerts.append(f"⚠️ Left knee hyperextension ({round(left_angle)}°) - High ACL injury risk")
    elif left_angle < EXCESSIVE_FLEXION_THRESHOLD:
        alerts.append(f"⚠️ Left knee excessive flexion ({round(left_angle)}°) - Extreme patellar stress")
    elif left_angle < DEEP_FLEXION_THRESHOLD:
        alerts.append(f"⚡ Left knee deep flexion ({round(left_angle)}°) - High load on joint")
    
    if right_angle > HYPEREXTENSION_THRESHOLD:
        alerts.append(f"⚠️ Right knee hyperextension ({round(right_angle)}°) - High ACL injury risk")
    elif right_angle < EXCESSIVE_FLEXION_THRESHOLD:
        alerts.append(f"⚠️ Right knee excessive flexion ({round(right_angle)}°) - Extreme patellar stress")
    elif right_angle < DEEP_FLEXION_THRESHOLD:
        alerts.append(f"⚡ Right knee deep flexion ({round(right_angle)}°) - High load on joint")
    
    angle_diff = abs(left_angle - right_angle)
    if angle_diff > 15:
        alerts.append(f"⚖️ Knee angle asymmetry ({round(angle_diff)}°) - Check bilateral balance")
    
    return alerts

@app.get("/health")
@app.get("/api/health")
def health():
    return jsonify({"status": "ok"})

@app.post("/analyze")
@app.post("/api/analyze")
def analyze():
    data = request.get_json(silent=True) or {}
    lm = data.get("poseLandmarks") or []
    if len(lm) < 29:
        return jsonify({"alerts": []})

    L = {"hip": lm[23], "knee": lm[25], "ankle": lm[27]}
    R = {"hip": lm[24], "knee": lm[26], "ankle": lm[28]}
    mid_hip_x = (lm[23]["x"] + lm[24]["x"]) / 2.0
    dist_thresh = 0.04

    alerts = []
    
    if abs(normalized_signed_distance(L["knee"], L["hip"], L["ankle"])) > dist_thresh and is_medial(L["knee"]["x"], L["ankle"]["x"], mid_hip_x):
        alerts.append("Left knee collapse detected")
    if abs(normalized_signed_distance(R["knee"], R["hip"], R["ankle"])) > dist_thresh and is_medial(R["knee"]["x"], R["ankle"]["x"], mid_hip_x):
        alerts.append("Right knee collapse detected")
    
    angle_alerts = detect_knee_angle_injuries(lm)
    alerts.extend(angle_alerts)

    return jsonify({"alerts": alerts})

# For Vercel
app_handler = app

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8000, debug=True)