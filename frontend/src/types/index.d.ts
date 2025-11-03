interface Pose {
    keypoints: Keypoint[];
}

interface Keypoint {
    id: number;
    position: {
        x: number;
        y: number;
    };
    score: number;
}

interface Alert {
    message: string;
    severity: 'info' | 'warning' | 'error';
}

interface MovementCorrection {
    recommendations: string[];
    visualFeedback: string; // URL or path to visual feedback asset
}