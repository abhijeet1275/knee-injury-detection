from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Dict
from ..services.pose_analysis import analyze_pose

router = APIRouter()

class PoseData(BaseModel):
    keypoints: List[Dict[str, float]]

class AnalysisResult(BaseModel):
    safe: bool
    recommendations: List[str]

@router.post("/analyze", response_model=AnalysisResult)
async def analyze_knee_pose(pose_data: PoseData):
    try:
        result = analyze_pose(pose_data.keypoints)
        return result
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))