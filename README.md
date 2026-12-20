# SatoshiQuantum session simulator

[![CI](https://github.com/QORIENTA/satoshiquantum-simulator/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/QORIENTA/satoshiquantum-simulator/actions/workflows/ci.yml) · [Usage terms](LICENSE) · [Support](https://github.com/QORIENTA/.github/blob/main/SUPPORT.md)

What happens when three nodes approve a request just before a key expires? Try the decision yourself in this offline QORIENTA teaching model.

[Explore the online QORIENTA lab](https://qorienta.com/lab/simulator)

## Try it

Download the repository and open [index.html](index.html) in a modern browser with JavaScript enabled. Keep the files together. No server, account, package installation or internet connection is needed.

1. Select **Start session** to begin a 30-second countdown.
2. Select any three of the five virtual nodes. Select a node again to withdraw its vote.
3. Select **Run check** before the countdown ends. With fewer than three approvals, the check stays blocked and the timer keeps running. A successful check ends the session.
4. Select **New session** and try **Simulate alert**. The model isolates the session and clears its approvals.
5. Use **Reset** at any time to clear the session and log.

Try collecting all five approvals and waiting. The deadline still wins. The simulator checks time on every action, even if the browser has delayed a timer callback.

## What this models

| Concept | Representation |
| --- | --- |
| Short-lived key | A 30-second deadline with a single successful use |
| Quorum | Three distinct approvals from five local buttons |
| Containment | A manual alert that closes the current session |
| Session log | Up to eight recent events in memory, newest first |

All actions run in one browser tab. The simulator does not generate keys, encrypt data, contact nodes, detect threats or move assets. The votes illustrate a decision rule, with no distributed protocol or threshold signature. Browser time is suitable for this exercise only. Do not use this model to protect real sessions.

## Run the tests

Use Node.js 22 or 24 from the repository root.

```sh
node --test
```

[session.js](session.js) contains the decision logic. [app.js](app.js) handles the clock, controls and event log. The [tests](session.test.mjs) cover all 32 vote combinations, withdrawals, deadline boundaries, containment, reset and fresh sessions.
