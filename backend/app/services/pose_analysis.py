from typing import List, Tuple
import cv2
import mediapipe as mp

class PoseAnalyzer:
    def __init__(self):
        self.mp_pose = mp.solutions.pose
        self.pose = self.mp_pose.Pose(static_image_mode=False, 
                                      model_complexity=2, 
                                      enable_segmentation=False, 
                                      min_detection_confidence=0.5, 
                                      min_tracking_confidence=0.5)

    def analyze_pose(self, image: cv2.Mat) -> Tuple[List[Tuple[int, int]], List[Tuple[int, int]]]:
        image_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        results = self.pose.process(image_rgb)

        if results.pose_landmarks:
            landmarks = [(int(landmark.x * image.shape[1]), int(landmark.y * image.shape[0])) 
                          for landmark in results.pose_landmarks.landmark]
            connections = self.mp_pose.POSE_CONNECTIONS
            return landmarks, connections
        return [], []

    def detect_knee_collapse(self, landmarks: List[Tuple[int, int]]) -> bool:
        if len(landmarks) < 33:  # Ensure we have enough landmarks
            return False

        # Get knee and hip positions
        left_knee = landmarks[self.mp_pose.PoseLandmark.LEFT_KNEE.value]
        left_hip = landmarks[self.mp_pose.PoseLandmark.LEFT_HIP.value]
        left_ankle = landmarks[self.mp_pose.PoseLandmark.LEFT_ANKLE.value]

        # Calculate angles or distances to determine knee collapse
        knee_angle = self.calculate_angle(left_hip, left_knee, left_ankle)

        # Define a threshold for knee collapse
        if knee_angle < 160:  # Example threshold
            return True
        return False

    @staticmethod
    def calculate_angle(a: Tuple[int, int], b: Tuple[int, int], c: Tuple[int, int]) -> float:
        # Calculate the angle between three points
        ab = (b[0] - a[0], b[1] - a[1])
        bc = (c[0] - b[0], c[1] - b[1])
        angle = abs((ab[0] * bc[1] - ab[1] * bc[0]) / 
                     (cv2.norm(ab) * cv2.norm(bc)))
        return angle * 180 / 3.141592653589793  # Convert to degrees

    def release_resources(self):
        self.pose.close()