# Score display-name abuse

Production submission **NOT TESTED**. Capture what the input accepts, what the table shows, and exact validation messages on a team-controlled deployment.

| Input | Check |
| --- | --- |
| Empty, spaces only | Clear error or an explicit default |
| One letter | Accept or explain minimum |
| 60 letters, then 500 letters | Enforce a bounded limit and check wrapping |
| Emoji | Preserve complete characters |
| Right-to-left text | Preserve direction without shifting adjacent fields |
| `<b>bold</b>` | Show literal characters |
| `<img src=x onerror=alert(1)>` | Show literal characters without creating an image or executing code |
| Single and double quotes | Round-trip safely |
| Unbroken long word | Stay inside the leaderboard |
