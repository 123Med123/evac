# QA findings

| ID | Where | Steps to reproduce | Expected | Actual | Severity | Screenshot name |
|---|---|---|---|---|---|---|
| R9-01 | Hosted Home, Chrome on macOS | Open the hosted site, enable offline network emulation and reload. | The page opens or shows Evac’s offline guidance if it supports reloading without a network. | Chrome reports `ERR_INTERNET_DISCONNECTED`. The downloadable release remains untested. | Minor for the hosted build | offline-reload.png |

## Needs a manual follow-up

After submitting the Easy mode bag for Practice valley, the browser showed the drive instructions, including the prompt to press GO or Space. The automated check did not find a GO button in the accessibility tree at that point. The WebGL retry timed out. Repeat in a visible Chrome session before assigning severity. See [the screen after packing](evidence/easy-after-bag.png).
