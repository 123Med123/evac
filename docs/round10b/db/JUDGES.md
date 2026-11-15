# How the score table should be protected

Evac's browser sends a player-selected name and computed score. Signed-in clients can attach a user identity, and local score storage is available if the score service cannot be used.

PostgreSQL permissions are the intended boundary for shared data. The team should verify with separate test identities that one person cannot edit or delete another person's score, and that only the profile owner can see private data. Each guest needs a stable identity for score ownership.

The database can validate a name and the shape of a score. A determined user can invent a valid-looking score unless a trusted system verifies the run. The inspected build validates in the browser. Server enforcement awaits a local run using the actual schema. No production database was contacted.

