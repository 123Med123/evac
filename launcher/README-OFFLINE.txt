EVAC - run it on your own computer, with no internet
=====================================================

1. Install Node.js once (https://nodejs.org, version 18 or newer). After that no internet is needed.
2. Windows: double-click start.bat.   Mac / Linux: run  sh start.command
3. Your browser opens at http://localhost:5180. (If it does not, open that address yourself.)

What works with no internet:
  - Easy mode and Standard mode, the go-bag, the drive, the shop, the high-score table
  - Seven real flood towns (Ellicott City, Hoboken, Johnstown, Hyderabad x2, Chennai, Mumbai) and a generated practice valley
  - The printed evacuation plan, spoken help (uses the voices already on your computer)

What needs the internet (and is simply switched off when you are offline):
  - Searching for any address or coordinates in the world (the map comes from OpenStreetMap)
  - The live weather line

To use another port:  PORT=8080 node serve.mjs   (Windows PowerShell: $env:PORT=8080; node serve.mjs)
