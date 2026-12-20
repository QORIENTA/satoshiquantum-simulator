# SatoshiQuantum session simulator

[![CI](https://github.com/QORIENTA/satoshiquantum-simulator/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/QORIENTA/satoshiquantum-simulator/actions/workflows/ci.yml) · [Usage terms](LICENSE) · [Support](https://github.com/QORIENTA/.github/blob/main/SUPPORT.md)

An offline teaching model of short-lived permissions, node outages, approvals and reply deadlines.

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

## Explore paired delays

Open **Explore paired delays**. Each of three fictional paths returns one reply per second for 16 rounds. A reply counts as late at or after the selected deadline. The clock and voting controls above run independently.

1. Keep paths A and B and the 100 ms deadline. In a four-second window, the comparison uses every possible pairing of A and B replies within those four rounds. Averaging the results across windows gives an independence reference.
2. Switch to one 16-second window. The same six rounds still have two late replies. The reference changes enough that the observed rate goes from below it to above it.
3. Compare A and C. Open **Inspect all 16 replies per path** to see which rounds contribute. Set a new deadline or choose **Reset delays** to return to the original example.

These invented examples illustrate how grouping can affect interpretation. They cannot estimate the reliability of a voting system. [Read the research summary](https://qorienta.com/research/paired-delays) or [try the online example](https://qorienta.com/lab/simulator#paired-delays).

## Reports and boundaries

**Export session (JSON)** downloads the current policy, state and up to eight recent events with elapsed milliseconds. **Export comparison (JSON)** includes the synthetic trace in seconds and a step-by-step result for each policy. **Export delays (JSON)** includes the two fictional paths in selection order, their reply times in milliseconds, per-window counts and unrounded percentages. Downloads stay on your device.

The simulated key is a timer. The votes are local controls. This model performs no cryptography, network consensus, threat detection or transactions. Browser time is for this exercise only. Do not use this model to protect real sessions.

## Test

Use Node.js 22 or 24 and run `node --test` in this folder. [Session tests](session.test.mjs) cover all 32 default vote combinations, expiry boundaries, single use, recovery, policy validation, alert handling and trace replay. [Paired delay tests](paired.test.mjs) check the reference against an enumeration of all pairings, including every path, grouping and permitted deadline.
