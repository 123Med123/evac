# Live account QA · Chrome on macOS

| Flow | Observed result |
|---|---|
| Create with email and password | Email and password tab presents “Create a new account”. Submission, confirmation, and home greeting need a controlled test inbox. |
| Sign out, return, restore progress | Pending controlled test account. |
| Email link | Tab shows “Email me a link”. Delivery time, spam, and return session pending controlled inbox. |
| Reset password | “I forgot my password” with a blank address displays “Type your email address first, then press this again.” Delivery, return page and setting a new password pending controlled inbox. |
| Guest upgrade, return and keep progress | Guest sign-in succeeded. Home displayed “Hi, Guest,” and the account panel showed 200 coins, 0 drives and an “Add my email” form. Linking and restoring progress remain pending a controlled inbox. |
| Phone/laptop progress | Pending real second device and a test account. |
| Wrong password, empty fields, invalid email, offline | Empty reset email verified above. Other cases pending. |
| Scores signed in and out | Signed-out High scores panel opens. Save, rename and delete, plus signed-in My scores, still need a completed run. |

Evidence: [guest account](evidence/guest-outcome.png), [guest tab](evidence/account-guest.png), [email link](evidence/account-email-link.png), [blank reset](evidence/account-i-forgot-my-password.png).
