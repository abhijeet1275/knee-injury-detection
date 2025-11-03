import unittest
from app.services.pose_analysis import analyze_pose

class TestPoseAnalysis(unittest.TestCase):

    def test_safe_knee_movement(self):
        # Test case for safe knee movement
        pose_data = {
            'joints': {
                'left_knee': (0.5, 0.5),
                'right_knee': (0.5, 0.5),
            },
            'bones': {
                'left_leg': [(0.5, 0.5), (0.5, 0.3)],
                'right_leg': [(0.5, 0.5), (0.5, 0.3)],
            }
        }
        result = analyze_pose(pose_data)
        self.assertEqual(result['status'], 'safe')
        self.assertIsNone(result.get('recommendation'))

    def test_excessive_knee_collapse(self):
        # Test case for excessive knee collapse
        pose_data = {
            'joints': {
                'left_knee': (0.5, 0.7),
                'right_knee': (0.5, 0.3),
            },
            'bones': {
                'left_leg': [(0.5, 0.5), (0.5, 0.7)],
                'right_leg': [(0.5, 0.5), (0.5, 0.3)],
            }
        }
        result = analyze_pose(pose_data)
        self.assertEqual(result['status'], 'unsafe')
        self.assertEqual(result['recommendation'], 'Correct knee alignment.')

    def test_invalid_pose_data(self):
        # Test case for invalid pose data
        pose_data = None
        result = analyze_pose(pose_data)
        self.assertEqual(result['status'], 'error')
        self.assertEqual(result['message'], 'Invalid pose data.')

if __name__ == '__main__':
    unittest.main()