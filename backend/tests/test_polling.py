import asyncio
import unittest
from unittest.mock import AsyncMock, patch
from uuid import uuid4

from tasks import tasks


class PollingTests(unittest.IsolatedAsyncioTestCase):
    async def test_monitor_checks_run_in_bounded_parallel_batches(self):
        user_id, project_id, environment_id = uuid4(), uuid4(), uuid4()
        monitor_ids = [uuid4() for _ in range(tasks.MAX_CONCURRENT_CHECKS + 5)]
        records = [(user_id, project_id, environment_id, monitor_id) for monitor_id in monitor_ids]
        active = 0
        maximum_active = 0

        async def check(*ids):
            nonlocal active, maximum_active
            active += 1
            maximum_active = max(maximum_active, active)
            await asyncio.sleep(0.001)
            active -= 1

        with patch.object(tasks, "monitor_ids", AsyncMock(return_value=records)), patch.object(tasks, "run_status_check", side_effect=check) as run, patch.object(
            tasks, "invalidate_monitor_cache", AsyncMock()
        ) as invalidate:
            await tasks.check_monitors_once(object())

        self.assertEqual(run.await_count, len(monitor_ids))
        self.assertEqual(invalidate.await_count, len(monitor_ids))
        self.assertGreater(maximum_active, 1)
        self.assertLessEqual(maximum_active, tasks.MAX_CONCURRENT_CHECKS)
