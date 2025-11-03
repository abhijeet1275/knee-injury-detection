import React from 'react';
import { drawSkeleton } from '../lib/drawing';
import { Pose } from '../types';

interface PoseOverlayProps {
    pose: Pose | null;
    canvasRef: React.RefObject<HTMLCanvasElement>;
}

const PoseOverlay: React.FC<PoseOverlayProps> = ({ pose, canvasRef }) => {
    React.useEffect(() => {
        if (canvasRef.current && pose) {
            const context = canvasRef.current.getContext('2d');
            if (context) {
                context.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
                drawSkeleton(context, pose);
            }
        }
    }, [pose, canvasRef]);

    return null;
};

export default PoseOverlay;