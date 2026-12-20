# SatoshiQuantum session simulator

[![CI](https://github.com/QORIENTA/satoshiquantum-simulator/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/QORIENTA/satoshiquantum-simulator/actions/workflows/ci.yml) · [Usage terms](LICENSE) · [Support](https://github.com/QORIENTA/.github/blob/main/SUPPORT.md)

**Version 1.1.0** · An offline teaching model of short-lived permissions, node outages and approvals.

[Explore the online QORIENTA lab](https://qorienta.com/lab/simulator)

## Open the simulator

Download the repository, extract it and open [index.html](index.html) in a modern browser with JavaScript enabled. Keep the files together. No server, account, package installation or network connection is required.

## Run a session

1. Set a lifetime of 5–300 whole seconds, select 1–9 virtual nodes and choose how many must approve. The default is 30 seconds with three of five votes.
2. Select **Start session**. Settings remain fixed until the session ends or you reset it.
3. Approve a node. Its link to the clock lights up. Select it again to withdraw its approval.
4. Select **Fail** to take a node offline and cancel its vote. **Restore** returns it to service. Restored nodes must vote again.
5. Select **Run check**. A successful check ends the session. A blocked check leaves time for another attempt. At the exact deadline the session expires, regardless of votes.
6. Use **Simulate alert** to isolate an active session or **Reset** to clear the session and log while keeping your settings.

## Compare two policies

The same synthetic timeline runs against both policies whenever you change a setting. Replay is independent of the interactive clock. **Copy session settings to B** uses the live policy for one side of the comparison.

| Scenario | What to look for |
| --- | --- |
| Late approval | A, B and C vote at 4, 11 and 22 seconds. At 23 seconds, the default 20-second policy has expired and the 30-second policy passes. |
| Outage and recovery | Node B fails after approving. At a threshold of three, restoring B alone leaves the check blocked. The next vote lets it pass. |
| Alert before check | An alert at 8 seconds closes the session before the check at 9 seconds, even with three approvals. |

The bars show elapsed time as a fraction of each lifetime. A vote outside a policy’s group has no effect. The table shows the votes at each step and the decision at each check. Events after a terminal decision are marked **Closed**.

## Reports and boundaries

**Export session (JSON)** downloads the current policy, state and up to eight recent events with elapsed milliseconds. **Export comparison (JSON)** includes the synthetic trace in seconds and a step-by-step result for each policy. Downloads stay on your device.

The simulated key is a timer. The votes are local controls. This model performs no cryptography, network consensus, threat detection or transactions. Browser time is for this exercise only. Do not use this model to protect real sessions.

## Test

Use Node.js 22 or 24 and run `node --test` in this folder. [The tests](session.test.mjs) cover all 32 default vote combinations, expiry boundaries, single use, recovery, policy validation, alert handling and trace replay.
