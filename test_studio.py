import unittest, tempfile, time, sqlite3, json
from pathlib import Path


class Check(unittest.TestCase):
    def test_project(self):
        import studio as s
        from unittest.mock import patch

        with tempfile.TemporaryDirectory() as d:
            home = Path(d)
            (home / "SampleProject/.git").mkdir(parents=True)
            with sqlite3.connect(home / "state.db") as db:
                db.executescript("""create table sessions(id,source,turn_started_at,last_activity_at,ended_at,parent_session_id,title);
                insert into sessions values ('a','local',1000,1010,null,null,'Bot Chat');
                create table messages(id integer primary key,role,session_id,tool_calls,tool_name,timestamp);""")
                db.execute(
                    "insert into messages values(1,'assistant','a',?,null,1005)",
                    ("cd ~/SampleProject && echo SECRET",),
                )
                db.execute(
                    "insert into messages values(2,'tool','a',null,'patch',1008)"
                )
            with patch.object(Path, "home", return_value=home):
                row = s.profile(home, "default", True, 1010)[0]
            self.assertEqual(row["task"], "SampleProject")
            self.assertEqual(row["action"], "Editing files")
            self.assertNotIn("SECRET", str(row))

    def test_off(self):
        import studio as s
        from unittest.mock import patch

        with (
            patch.object(s, "local", side_effect=AssertionError),
            patch.object(s, "cloud", side_effect=AssertionError),
            patch("codex_feed.collect", side_effect=AssertionError),
        ):
            data = s.snapshot(frozenset())
            self.assertFalse(data["agents"])
            self.assertEqual([r["status"] for r in data["sources"][:3]], ["off"] * 3)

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
            db.execute("alter table sessions add column title")
            db.execute("update sessions set title='Design lounge' where id='a'")
            db.execute(
                "update sessions set title='Fix /Users/j/download api_key=SECRET' where id='b'"
            )
            db.commit()
            db.close()
            rows = s.profile(home, "default", True, now)
            self.assertEqual(len(rows), 2)
            self.assertEqual(rows[0].get("task"), "Design lounge")
            self.assertNotIn("SECRET", str(rows))
            self.assertNotIn("/Users", str(rows))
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
