# Knee Detective Kit Technical Report

## Problem Statement
Knee injuries, particularly those related to poor landing mechanics and dynamic valgus (inward knee collapse), are among the most common and costly injuries in sports. Current prevention programs require expert supervision and lab-grade equipment like motion-capture cameras and force plates, which are not feasible for everyday athletes or school teams. There is currently no portable, data-driven, and user-friendly tool that allows athletes to independently assess and correct unsafe knee movement patterns.

## Approach
To address this issue, we developed the "Knee Detective Kit," a compact system that utilizes camera feeds to assess knee posture. The system includes a companion application that provides real-time feedback on knee movements. The application leverages OpenCV and MediaPipe for pose detection and analysis. Key components of the project include:

- **Camera Feed**: Captures video input from the user's camera.
- **Pose Detection**: Utilizes MediaPipe to detect body poses and identify knee movements.
- **Visual Feedback**: Overlays detected poses on the camera feed, using red to represent bones and yellow for joints.
- **Alerts and Recommendations**: Provides users with alerts for incorrect knee motion and suggests corrective actions.

## Results
The Knee Detective Kit was successfully developed and tested with a focus on usability and effectiveness. The application accurately detects knee movements and provides timely feedback to users. Initial testing with athletes showed a significant improvement in awareness of knee positioning and movement patterns.

## Learning
Throughout the development of the Knee Detective Kit, we gained valuable insights into the integration of computer vision technologies in sports injury prevention. Key learnings include:

- The importance of user-friendly interfaces for athlete engagement.
- The effectiveness of real-time feedback in promoting safe movement practices.
- Challenges in ensuring accurate pose detection in various environments and lighting conditions.

This project demonstrates the potential for technology to enhance athlete safety and performance through accessible tools for movement analysis.