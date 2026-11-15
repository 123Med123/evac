# Keyboard map

Chrome at 1280 × 850, reduced-motion preference. Names below are derived from the focused controls’ label attributes or text. “Outline” means a visible-focus selector and a computed non-none outline. The focus ring pixels were not compared for every control.

## Home

| Tab | Focused label | In dialog | Outline |
|---:|---|---|---|
| 1 | How to play | No | Yes |
| 2 | Shop | No | Yes |
| 3 | High scores | No | Yes |
| 4 | Comfort settings | No | Yes |
| 5 | Sign in | No | Yes |
| 6 | Sign in or create an account | No | Yes |
| 7 | Easy modeThe car steers itself. You choose when to go and stop. Big bu | No | Yes |
| 8 | Standard modeThe full game. You steer with the arrow keys and race the | No | Yes |
| 9 | Your address or coordinates | No | Yes |
| 10 | Build my town | No | Yes |
| 11 | United StatesEllicott City, MDFlash floods tore through Main Street in | No | Yes |
| 12 | United StatesHoboken, NJHurricane Sandy's storm surge flooded 80% of t | No | Yes |
| 13 | United StatesJohnstown, PAIn 1889 a dam failure sent a flood wave down | No | Yes |
| 14 | IndiaHussain Sagar, HyderabadExtreme rainfall hit Hyderabad and caused | No | Yes |
| 15 | IndiaMusi River, HyderabadExplore a Musi riverside neighbourhood in a  | No | Yes |
| 16 | IndiaVelachery, ChennaiChennai and surrounding areas experienced sever | No | Yes |
| 17 | IndiaMithi River, MumbaiExceptionally heavy rainfall hit Mumbai’s subu | No | Yes |
| 18 | GeneratedPractice valleyA made-up river town. Great for learning the c | No | Yes |
| 19 | Page body (no focused control) | No | No or unverified |

## Account

| Tab | Focused label | In dialog | Outline |
|---:|---|---|---|
| 1 | Page body (no focused control) | No | No or unverified |
| 2 | How to play | No | Yes |
| 3 | Shop | No | Yes |
| 4 | High scores | No | Yes |
| 5 | Comfort settings | No | Yes |
| 6 | Sign in | No | Yes |
| 7 | Sign in or create an account | No | Yes |
| 8 | Easy modeThe car steers itself. You choose when to go and stop. Big bu | No | Yes |
| 9 | Standard modeThe full game. You steer with the arrow keys and race the | No | Yes |
| 10 | Your address or coordinates | No | Yes |
| 11 | Build my town | No | Yes |
| 12 | United StatesEllicott City, MDFlash floods tore through Main Street in | No | Yes |
| 13 | United StatesHoboken, NJHurricane Sandy's storm surge flooded 80% of t | No | Yes |
| 14 | United StatesJohnstown, PAIn 1889 a dam failure sent a flood wave down | No | Yes |
| 15 | IndiaHussain Sagar, HyderabadExtreme rainfall hit Hyderabad and caused | No | Yes |
| 16 | IndiaMusi River, HyderabadExplore a Musi riverside neighbourhood in a  | No | Yes |
| 17 | IndiaVelachery, ChennaiChennai and surrounding areas experienced sever | No | Yes |
| 18 | IndiaMithi River, MumbaiExceptionally heavy rainfall hit Mumbai’s subu | No | Yes |

## Comfort settings

| Tab | Focused label | In dialog | Outline |
|---:|---|---|---|
| 1 | Page body (no focused control) | No | No or unverified |
| 2 | How to play | No | Yes |
| 3 | Shop | No | Yes |
| 4 | High scores | No | Yes |
| 5 | Comfort settings | No | Yes |
| 6 | Sign in | No | Yes |
| 7 | Sign in or create an account | No | Yes |
| 8 | Easy modeThe car steers itself. You choose when to go and stop. Big bu | No | Yes |
| 9 | Standard modeThe full game. You steer with the arrow keys and race the | No | Yes |
| 10 | Your address or coordinates | No | Yes |
| 11 | Build my town | No | Yes |
| 12 | United StatesEllicott City, MDFlash floods tore through Main Street in | No | Yes |
| 13 | United StatesHoboken, NJHurricane Sandy's storm surge flooded 80% of t | No | Yes |
| 14 | United StatesJohnstown, PAIn 1889 a dam failure sent a flood wave down | No | Yes |
| 15 | IndiaHussain Sagar, HyderabadExtreme rainfall hit Hyderabad and caused | No | Yes |
| 16 | IndiaMusi River, HyderabadExplore a Musi riverside neighbourhood in a  | No | Yes |
| 17 | IndiaVelachery, ChennaiChennai and surrounding areas experienced sever | No | Yes |
| 18 | IndiaMithi River, MumbaiExceptionally heavy rainfall hit Mumbai’s subu | No | Yes |
| 19 | GeneratedPractice valleyA made-up river town. Great for learning the c | No | Yes |
| 20 | Bigger text | Yes | Yes |

With Account or Comfort settings open, Tab reached the background Home controls. Treat this as a modal containment defect. Move initial focus inside on open, make the background inert until the dialog is removed, and return focus to the exact trigger on close. A native modal dialog opened with showModal() can handle background containment. Confirm Tab and Shift+Tab wrap inside, Escape closes, and the trigger regains focus.

The other states and visual ring comparison are pending.
