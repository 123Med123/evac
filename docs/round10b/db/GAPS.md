# Database review findings

| Finding | Evidence | Candidate remediation to review locally |
| --- | --- | --- |
| Broad score list projection | The supplied score client requests select=* and parses user_id. Public exposure depends on server privileges. | Select only approved public columns through a narrow view or RPC, and check base-table grants. Keep owned write actions separate. |
| Client normalization can be bypassed | The client rounds and clamps scores and normalizes the display name before sending. | Verify integer and nonnegative validation, and a 1–24 character trimmed-name constraint. Handle null or blank values explicitly. |
| Stable identity for guest scores | A signed-out client can post a null owner. Null cannot identify an individual guest. | For editable shared scores, require an anonymous-auth account with a unique ID or keep unowned scores local, as agreed by the team. |
| Offline write fallback | The wrapper falls back to the local store and merges local and remote reads. No replay or deduplication was observed there. | Define synchronization behavior. If adding replay, use a unique operation ID and test retries around a network loss after commit. |
| Scores originate in the browser | The browser sends a computed total. A valid-looking number may be invented. | Consider server-supported validation. Establish an upper bound from the game's rules before adding a maximum constraint. |

No SQL changes were applied. Verify existing types, constraints, policies and grants before drafting migration SQL. Candidate expressions when compatible are CHECK (score >= 0), CHECK (char_length(btrim(name)) BETWEEN 1 AND 24), and auth.uid() = user_id in row selection and update checks.

