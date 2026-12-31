import sqlite3, tempfile, unittest
from pathlib import Path
from codex_feed import collect


class Feed(unittest.TestCase):
    def test_paginated(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d)
            self.assertEqual(collect(p, 10000)[0], [])
            c = sqlite3.connect(p / "state_5.sqlite")
            c.executescript("""
    create table threads(id,thread_source,updated_at,archived,agent_nickname,attached_thread_parent_id,title);
    create table thread_spawn_edges(parent_thread_id,child_thread_id,status);
    insert into threads values ('a','user',9999,0,null,null,'SECRET'),('b','subagent',9998,0,'Birch',null,'SECRET'),('c','user',9998,0,null,null,'SECRET'),('d','subagent',9990,0,'Gone',null,'SECRET'),('e','user',1,0,null,null,'SECRET');
    insert into thread_spawn_edges values ('a','b','open'),('a','d','open');""")
            c.execute("alter table threads add column name")
            c.execute("update threads set name='Refresh reports' where id='a'")
            c.commit()
            c.close()
            h = sqlite3.connect(p / "thread_history_1.sqlite")
            h.executescript("""
    create table thread_turns(thread_id,status,started_at,completed_at);
    insert into thread_turns values ('a','inProgress',9800,null),('b','inProgress',9992,null),('c','inProgress',9900,null),('d','completed',9980,9990),('e','inProgress',1,null);""")
            rows, feeds = collect(p, 10000)
            self.assertEqual(len(rows), 3)
            self.assertEqual(rows[0].get("task"), "Refresh reports")
            self.assertIn("Refresh reports", rows[1]["task"])
            self.assertNotIn("SECRET", str(rows))
            self.assertEqual(rows[1]["parent"], rows[0]["id"])
            self.assertEqual(rows[1]["name"], "Birch")
            self.assertTrue(all(x["state"] == "working" for x in rows))
            self.assertEqual(feeds[0]["status"], "live")
            h.execute("update thread_turns set status='completed' where thread_id='a'")
            h.commit()
            self.assertEqual(
                next(r for r in collect(p, 10000)[0] if r["id"] == rows[1]["parent"])[
                    "state"
                ],
                "idle",
            )
            h.execute("update thread_turns set status='interrupted'")
            h.commit()
            h.close()
            rows, _ = collect(p, 10000)
            self.assertEqual(len(rows), 1)
            self.assertEqual(rows[0]["state"], "idle")


if __name__ == "__main__":
    unittest.main()
