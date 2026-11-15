# Local PostgreSQL acceptance cases

Use a disposable local database loaded with the actual repository SQL. Create synthetic users and exercise RLS with SET LOCAL ROLE and request.jwt.claims per test. Inspect actual row counts and stored data, and isolate each expected rejection with a savepoint. Print PASS, FAIL or NOT TESTED for each row.

| Fixture | Action | Expected |
| --- | --- | --- |
| Guest A and owner A | Insert a valid score using their own ID | One row each |
| Same actor | Insert two valid scores in quick succession | Both accepted under the agreed policy |
| Guest A | Rename then delete own score | One row affected each |
| Guest B or owner B | Rename or delete A's score | No change |
| Writer | Insert a score with another owner's ID | Rejected |
| Owner A | Read and update own profile | One row visible/affected |
| Owner B | Read or update A's profile | No profile data returned or changed |
| Writer | Negative, fractional and above-maximum score | Rejected by the actual API contract. Confirm the approved upper bound first |
| Writer | Empty, whitespace-only and 25-character name | Rejected |
| Public reader | Inspect response columns | Only approved public fields |
| Signed-out actor | Attempt null-owner add, rename and delete | Follows approved signed-out policy |

No production project connection. Local acceptance was NOT TESTED because the actual schema files were absent.


The separate policy-inventory script is read-only and expects the dedicated local database named evac_round10b_qa. Invoke it with psql only after creating that local database and applying the real schema there. This script lists policies, grants, constraints and RLS flags. It cannot replace the write and ownership acceptance cases above.
