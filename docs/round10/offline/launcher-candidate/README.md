# Windows no-Node launcher candidate

Copy these two files into a separate extracted copy of the submitted release, next to `app/`. Run the replacement `start.bat`. It calls Windows PowerShell and binds a static server to IPv4 loopback. No Node, admin port reservation or browser dependency installation is required by the script. The actual target PC must permit PowerShell scripts under its existing policy. The launcher leaves that policy intact.

This is a **QA candidate**. Verify on Windows 10/11 with no Node and under a non-admin account before replacing the event ZIP. Confirm the browser opens, a baked town starts offline, the audio loads, and Ctrl+C works. Do not distribute this folder by itself as a game build.
