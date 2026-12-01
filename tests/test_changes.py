"""The news for open pages: every reader hears where something changed, from whatever thread it is said."""
import sys
from pathlib import Path as _Path

sys.path.insert(0, str(_Path(__file__).resolve().parent.parent))  # the folder of aios: host
import asyncio
import threading
import unittest

from host import changes
from host.changes import Changes


class TestChanges(unittest.IsolatedAsyncioTestCase):
    async def test_every_reader_hears_a_change_said_from_another_thread(self):
        hub = Changes()
        first, second = hub.listen(), hub.listen()
        waiting = [asyncio.ensure_future(anext(first)), asyncio.ensure_future(anext(second))]
        await asyncio.sleep(0.01)  # both are listening now
        threading.Thread(target=hub.publish, args=("apps/crm",)).start()
        self.assertEqual(await asyncio.gather(*waiting), ["apps/crm", "apps/crm"])
        await first.aclose()
        await second.aclose()

    async def test_a_reader_that_left_is_forgotten(self):
        hub = Changes()
        stream = hub.listen()
        waiting = asyncio.ensure_future(anext(stream))
        await asyncio.sleep(0.01)
        hub.publish("")
        self.assertEqual(await waiting, "")
        await stream.aclose()
        self.assertEqual(hub._readers, set())
        hub.publish("")  # nobody listens: nothing happens

    async def test_a_quiet_stream_says_it_is_still_there(self):
        changes.STILL_HERE_SECONDS, kept = 0.01, changes.STILL_HERE_SECONDS
        self.addCleanup(setattr, changes, "STILL_HERE_SECONDS", kept)
        stream = Changes().listen()
        self.assertIsNone(await anext(stream))
        await stream.aclose()


if __name__ == "__main__":
    unittest.main()
