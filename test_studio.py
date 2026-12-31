import unittest, tempfile, time, sqlite3, json
from pathlib import Path


class Check(unittest.TestCase):
    def test_feeds(self):
        import studio as s

        with tempfile.TemporaryDirectory() as d:
            home = Path(d)
            db = sqlite3.connect(home / "state.db")
            now = time.time()
            db.execute(
                "create table sessions(id,source,turn_started_at,last_activity_at,ended_at,parent_session_id)"
            )
            db.executemany(
                "insert into sessions values(?,?,?,?,?,?)",
                [
                    ("a", "local", now, now, None, None),
                    ("b", "subagent", None, now, None, "a"),
                    ("c", "subagent", None, now, now, "a"),
                    ("old", "subagent", None, 1, None, "a"),
                ],
            )
            db.commit()
            db.close()
            rows = s.profile(home, "default", True, now)
            self.assertEqual(len(rows), 2)
            self.assertEqual(rows[0]["state"], "working")
            self.assertEqual(rows[1]["parent"], rows[0]["id"])
            self.assertEqual(
                s.profile(home, "default", True, now + 4000)[0]["state"], "idle"
            )
            with sqlite3.connect(home / "state.db") as db:
                db.execute(
                    "create table session_turn_leases(conversation_id,expires_at)"
                )
                db.execute(
                    "insert into session_turn_leases values (?,?)", ("a", now + 5000)
                )
                db.execute(
                    "create table async_delegations(delegation_id,state,updated_at,dispatched_at,completed_at)"
                )
                db.execute(
                    "insert into async_delegations values (?,?,?,?,?)",
                    ("d", "running", now + 4000, now + 3950, None),
                )
            result = s.profile(home, "default", True, now + 4000)
            self.assertEqual(len(result), 2)
            self.assertIn("1 active turn", result[0]["detail"])
            self.assertEqual(result[1]["parent"], result[0]["id"])
            (home / "cloud.json").write_text(
                json.dumps(dict(ok=True, children=True, rows=rows, at=now - 60))
            )
            self.assertEqual(s.cloud(home, now)[0][0]["state"], "unknown")


if __name__ == "__main__":
    unittest.main()
