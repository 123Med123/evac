# Score and profile permissions review

Scope: local inspection of the supplied compiled client. The repository's supabase/schema.sql and supabase/accounts.sql are needed to report actual PostgreSQL grants and RLS rules. No connection to Supabase was made.

| Identity | Score reads and writes we can see in the client | Effective permissions |
| --- | --- | --- |
| Signed-out visitor | Sends a public list query. Can attempt an insert with a null owner. Rename and delete requests name the row ID. | NOT TESTED. |
| Authenticated guest | Can use an authentication session. The score request can carry a session owner ID. | NOT TESTED. An authenticated guest should own only their own scores. |
| Signed-in player | Board and own-score filter exist. The client sends the session's owner ID on insert and renames or deletes by row ID. It fetches and writes a profile by user ID. | NOT TESTED. A filter in the client does not give it authority over the row. |

