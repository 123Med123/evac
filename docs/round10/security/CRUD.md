# Score CRUD

Observed live signed-out: both **Standard mode** and **Easy mode** leaderboards displayed “No scores yet. Finish a drive and save yours.” An empty table does not establish whether it came from the backend or device cache.

**NOT TESTED** production create, rename or delete, signed-in behavior and guest identity persistence. No production fixture row or account was created. On a team-controlled deployment, finish a normal run, save as `QA-test`, find the fixture row under High scores, rename, delete, and verify after reload. Repeat signed in, guest and explicitly signed out.
