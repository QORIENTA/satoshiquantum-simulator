# SatoshiQuantum session and TLS simulator

[![CI](https://github.com/QORIENTA/satoshiquantum-simulator/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/QORIENTA/satoshiquantum-simulator/actions/workflows/ci.yml) · [Usage terms](LICENSE) · [Support](https://github.com/QORIENTA/.github/blob/main/SUPPORT.md)

An offline teaching model of short-lived permissions, node outages, approvals, reply deadlines and TLS 1.3 key share choices.

[Explore the online QORIENTA lab](https://qorienta.com/lab/simulator) · [Enterprise assessment](https://qorienta.com/assessment) · [Request a pilot](https://qorienta.com/partnerships?project=simulator#proposal)

## Open the simulator

Download the repository, extract it and open [index.html](index.html) in a modern browser with JavaScript enabled. Keep the files together. No server, account, package installation or network connection is required.

## What's new in 1.2.0

Use the section selector to switch exercises without resetting inputs, votes, validation messages or open details. The session clock keeps running when you switch away. Use **Reset** to clear a session. The browser's Back and Forward controls revisit sections.

| Section | Offline bookmark | Exercise |
| --- | --- | --- |
| Session | `index.html#session` | Collect votes before the deadline. |
| Replay | `index.html#replay` | Run one sequence against two policies. |
| Paired delays | `index.html#paired-delays` | Compare late replies across different windows. |
| Handshake cost | `index.html#handshake-cost` | Compare first message sizes and retries. |

Press **Tab** to focus the selected section. **Left** and **Right** switch sections, wrapping at either end. **Home** and **End** jump to the first and last. **Enter** or **Space** activates the focused tab. Press **Tab** again to reach its panel and controls.

Bookmarks remember only the section. Reloading starts a new exercise. To keep a result, download its JSON report. External links for the assessment and pilot request open online in a new tab without attaching your settings or reports.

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

Open **Paired delays**. Each of three fictional paths returns one reply per second for 16 rounds. A reply counts as late at or after the selected deadline. The session clock and voting controls run independently.

1. Keep paths A and B and the 100 ms deadline. In a four-second window, the comparison uses every possible pairing of A and B replies within those four rounds. Averaging the results across windows gives an independence reference.
2. Switch to one 16-second window. The same six rounds still have two late replies. The reference changes enough that the observed rate goes from below it to above it.
3. Compare A and C. Open **Inspect all 16 replies per path** to see which rounds contribute. Set a new deadline or choose **Reset delays** to return to the original example.

These invented examples illustrate how grouping can affect interpretation. They cannot estimate the reliability of a voting system. [Read the research summary](https://qorienta.com/research/paired-delays) or [try the online example](https://qorienta.com/lab/simulator#paired-delays).

## Compare TLS key shares

[Open the handshake comparison](https://qorienta.com/lab/simulator#handshake-cost) or select **Handshake cost** offline. Each client advertises X25519MLKEM768 (hybrid) and X25519 (classical), in that order. They differ only in which entries they send in the first ClientHello.

| Server policy | Selection in this example |
| --- | --- |
| Accept available | Choose an initial share, favoring hybrid when both are present. |
| Prefer hybrid | Choose hybrid whenever advertised, requesting its share if missing. |
| Classical only | Choose X25519, requesting its share if missing. |
| Require hybrid | Accept only hybrid. Every client advertises it, so this gives the same results as Prefer hybrid here. |

A missing selected share triggers a HelloRetryRequest (HRR). The client sends a second ClientHello with just the requested entry. Each card shows the selected group, both message sizes, combined client bytes and one extra modeled round trip for a retry. Bar lengths use the largest combined size in the current comparison as their common scale.

Try reducing the first message budget to 276 bytes with the other defaults unchanged. Only the classical initial entry fits. It still leads to a hybrid selection under **Prefer hybrid** and costs a second message. Switch to **Accept available** and the same initial entry leads to a classical selection. With **Require a hybrid result** enabled, that result is ineligible. The controls never switch policies to satisfy a budget.

The [share sizes in RFC 10024 §4.1](https://www.rfc-editor.org/rfc/rfc10024.html#section-4.1) are 1,216 and 32 bytes respectively. [RFC 9846 §4.3.8](https://www.rfc-editor.org/rfc/rfc9846.html#section-4.3.8) defines the entry structure and retry rules. Each entry carries another four bytes for the group and length. Each ClientHello uses the same editable overhead for everything outside the entries, including the list length.

The example uses fictional inputs. The budget applies only to the first ClientHello. Server messages, cookies, TLS record framing, transport headers, loss and processing time are outside the model. It cannot predict real latency, packet counts or security. [Read the research summary](https://qorienta.com/research/handshake-cost).

## Reports and boundaries

**Export session (JSON)** downloads the current policy, state and up to eight recent events with elapsed milliseconds. **Export comparison (JSON)** includes the synthetic trace in seconds and a step-by-step result for each policy. **Export delays (JSON)** includes the two fictional paths in selection order, their reply times in milliseconds, per-window counts and unrounded percentages. Downloads stay on your device.

**Export costs (JSON)** includes the server rule, input values, units and all three synthetic results. Each row records whether the first message fits, whether the selected group meets the user requirement and whether both checks pass.

The simulated key is a timer. The votes are local controls. This model performs no cryptography, network consensus, threat detection or transactions. Browser time is for this exercise only. Do not use this model to protect real sessions.

## Test

Use Node.js 22 or 24 and run `node --test` in this folder. [Session tests](session.test.mjs) cover all 32 default vote combinations, expiry boundaries, single use, recovery, policy validation, alert handling and trace replay. [Paired delay tests](paired.test.mjs) check the reference against an enumeration of all pairings, including every path, grouping and permitted deadline.

[Handshake cost tests](cost.test.mjs) cover all 12 combinations of initial shares and server policies, retry sizes, budget boundaries, hybrid requirements, input ranges and zero-delay retries.

[Section tests](sections.test.mjs) check the HTML relationships, keyboard controls, fragment navigation, history and retention of panel state using Node event targets.
