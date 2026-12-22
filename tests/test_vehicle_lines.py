"""Static checks for the offline similarity report. Run with unittest discovery."""
import unittest

from scripts.vehicle_lines import (WEIGHTS, angle_error, line_costs, outer_metrics,
                                   similarity, summarize, weighted)


class VehicleLineTests(unittest.TestCase):
    def test_same_silhouette_with_displaced_or_tilted_trim_loses_points(self):
        ref = [(x, 40, 0) for x in range(10, 200, 5)]

        def points(y, angle):
            other = [(x, y, angle) for x, _, _ in ref]
            costs = list(line_costs(ref, other)) + list(line_costs(other, ref))
            loss = 100*sum(costs)/len(costs)
            parts = similarity(dict(area=0, proportion=0, shape=[0, 0, 0, loss]))
            return weighted(parts, WEIGHTS)

        self.assertEqual(points(40, 0), 100)
        self.assertGreater(points(42, 0), points(46, 0))
        self.assertGreater(points(40, 0), points(40, 25))
        self.assertEqual(angle_error(179, 1), 2)

    def test_outline_is_symmetric_and_detects_reversed_curvature(self):
        a = [(1, 4, 5, 12, 3), (2, 5, 6, 14, 3)]
        b = [(1, 4, 5, -12, 3), (2, 5, 6, -14, 3)]
        self.assertEqual(outer_metrics(a, a), [0, 0, 0])
        self.assertEqual(outer_metrics(a, b), outer_metrics(b, a))
        self.assertGreater(outer_metrics(a, b)[2], 20)

    def test_omit_missing_angles_and_indirect_images(self):
        direct = dict(area=8, proportion=5, shape=[1, 12, 9, 35], proxy=False, label='正侧面')
        proxy = dict(area=0, proportion=0, shape=[0]*4, proxy=True, label='模型后面')
        car = dict(kind='车型参考', views=[{}, direct, {}, proxy])
        summarize(car)
        self.assertEqual(car['count'], 1)
        self.assertEqual(car['total'], direct['points'])
        self.assertEqual(car['worst'], 1)
        unsupported = dict(kind='虚拟车型', views=[{}, {}, {}, proxy])
        summarize(unsupported)
        self.assertNotIn('total', unsupported)
