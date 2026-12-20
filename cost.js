// Synthetic TLS 1.3 ClientHello comparison. Both groups are always advertised.
function handshakeCost(policy = "prefer-hybrid", overhead = 240, budget = 1480, rtt = 60, requireHybrid = true) {
  if (!["available", "prefer-hybrid", "classical-only", "require-hybrid"].includes(policy)) {
    throw new RangeError("Choose a server policy.");
  }
  if (!Number.isInteger(overhead) || overhead < 100 || overhead > 60000) {
    throw new RangeError("Enter 100 to 60000 whole bytes outside the entries.");
  }
  if (!Number.isInteger(budget) || budget < 1 || budget > 100000) {
    throw new RangeError("Enter a first-message budget of 1 to 100000 whole bytes.");
  }
  if (!Number.isInteger(rtt) || rtt < 0 || rtt > 10000) {
    throw new RangeError("Enter a round trip of 0 to 10000 whole milliseconds.");
  }
  if (typeof requireHybrid !== "boolean") throw new TypeError("Choose whether to require hybrid.");

  // RFC 10024 §4.1 and RFC 9846 §4.3.8. Each entry has a group ID and length.
  // The shared list length is included once in each ClientHello's overhead.
  const classicalEntry = 32 + 4;
  const hybridEntry = 1216 + 4;
  const rows = ["classical", "hybrid", "both"].map(strategy => {
    const hasHybrid = strategy !== "classical";
    const hasClassical = strategy !== "hybrid";
    const hybrid = policy === "available" ? hasHybrid : policy !== "classical-only";
    const selected = hybrid ? "X25519MLKEM768" : "X25519";
    const retry = hybrid ? !hasHybrid : !hasClassical;
    const firstBytes = overhead + (hasHybrid ? hybridEntry : 0) + (hasClassical ? classicalEntry : 0);
    // A group retry replaces the list with just the requested entry.
    const secondBytes = retry ? overhead + (hybrid ? hybridEntry : classicalEntry) : 0;
    const fits = firstBytes <= budget;
    const meetsPolicy = !requireHybrid || hybrid;
    return {
      strategy, selected, retry, firstBytes, secondBytes, totalBytes: firstBytes + secondBytes,
      extraMs: retry ? rtt : 0, fits, meetsPolicy, eligible: fits && meetsPolicy
    };
  });
  return {policy, overhead, budget, rtt, requireHybrid, rows};
}
if (typeof module !== "undefined" && module.exports) module.exports = { handshakeCost };
