# Knee Detective Kit

## Overview
The Knee Detective Kit is a compact system designed to help athletes independently assess and correct unsafe knee movement patterns. Utilizing camera feeds and advanced pose detection technology, the kit provides real-time feedback on knee posture, alerts users to incorrect movements, and offers recommendations for improvement.

## Features
- **Camera Feed**: Captures live video to analyze knee movements.
- **Pose Detection**: Uses MediaPipe to detect and overlay body poses.
- **Real-time Alerts**: Provides immediate feedback on knee posture with visual and textual alerts.
- **User-friendly Interface**: Designed for easy use by athletes and coaches without the need for expert supervision or lab-grade equipment.

## Project Structure
The project is divided into two main components: the frontend and the backend.

### Frontend
- **Components**: Contains React components for camera feed, pose overlay, and alerts.
- **Lib**: Includes utility functions for MediaPipe integration and drawing.
- **Pages**: Main entry point for the application.
- **Styles**: CSS styles for the application.
- **Types**: TypeScript type definitions.

### Backend
- **Main Application**: Sets up the web server and routing.
- **Routers**: API endpoints for pose analysis.
- **Services**: Logic for analyzing pose data.
- **Utils**: Utility functions for video processing.
- **Tests**: Unit tests for backend functionality.

## Setup Instructions
1. **Clone the Repository**: 
   ```
   git clone <repository-url>
   cd knee-detective-kit
   ```

2. **Frontend Setup**:
   - Navigate to the `frontend` directory.
   - Install dependencies:
     ```
     npm install
     ```
   - Start the development server:
     ```
     npm run dev
     ```

3. **Backend Setup**:
   - Navigate to the `backend` directory.
   - Install dependencies:
     ```
     pip install -r requirements.txt
     ```
   - Run the backend server:
     ```
     python app/main.py
     ```

## Demonstration
A demonstration video showcasing the functionality of the Knee Detective Kit will be provided separately.

## Conclusion
The Knee Detective Kit aims to make knee injury prevention accessible to everyday athletes and school teams by providing a portable, data-driven solution for assessing and correcting knee movement patterns.