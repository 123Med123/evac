EVAC - run it on your own computer, with no internet
=====================================================

WINDOWS (nothing to install)
  1. Unzip the folder (right-click the zip, "Extract All"). Do not run it from inside the zip.
  2. Double-click  start.bat.  A black window opens and your browser opens Evac at http://localhost:5180.
     (If the browser does not open, type that address yourself. Close the black window to stop.)
  If Windows says "Windows protected your PC" or "publisher could not be verified": choose "More info", then "Run anyway".
  Evac does not install anything and does not change your computer; it only shows the game in your browser.

MAC / LINUX
  Run  sh start.command  in this folder. It uses Node.js or Python 3, whichever is already installed.

What works with no internet:
  - Easy mode and Standard mode, the go-bag, the drive, the shop, the high-score table
  - Seven real flood towns (Ellicott City, Hoboken, Johnstown, Hyderabad x2, Chennai, Mumbai) and a generated practice valley
  - The printed evacuation plan, spoken help (uses the voices already on your computer)
  - Scores are kept in this browser; accounts and the shared online high-score table need internet and switch themselves off

What needs the internet (and is simply switched off when you are offline):
  - Searching for any address or coordinates in the world (the map comes from OpenStreetMap)
  - The live weather line, sign-in, and the shared online high scores

If start.bat does not work
  - It first uses the PowerShell that comes with Windows (two different ways). If your computer blocks both, it tries Node.js when it is installed.
  - Another way: install Node.js once (https://nodejs.org), then double-click start.bat again, or run:  node serve.mjs
  - To use another port:  PowerShell:  $env:EVAC_PORT=8080 ; then run start.bat from the same window.
  - Use Chrome, Edge or Firefox. Your progress and settings are saved per address, so keep using http://localhost:5180 (the same port).
