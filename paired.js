// Offline example. All three paths use the same 16 fictional one-second rounds.
function pairedDelays(path = "AB", windowSize = 4, deadline = 100) {
  if (!["AB", "AC", "BC"].includes(path)) throw new RangeError("Choose AB, AC or BC.");
  if (![4, 8, 16].includes(windowSize)) throw new RangeError("Choose 4, 8 or 16 rounds.");
  if (!Number.isInteger(deadline) || deadline < 1 || deadline > 1000) {
    throw new RangeError("Choose a whole number of milliseconds from 1 to 1000.");
  }
  const paths = {
    A: [146, 112, 179, 138,  100, 57, 78, 94,  121, 91, 182, 127,  59, 86, 72, 44],
    B: [107, 147, 113, 138,   91, 66, 139, 71,  95, 149, 106, 117,  87, 77, 52, 93],
    C: [155,  74,  68,  52,  172, 118, 55, 122, 133, 87, 62,  49,  84, 132, 104, 68]
  };
  const samples = paths[path[0]].map((time, i) => [time, paths[path[1]][i]]);
  const rounds = samples.length;
  const windows = [];
  let lateLeft = 0, lateRight = 0, both = 0, expected = 0;
  for (let i = 0; i < rounds; i += windowSize) {
    const rows = samples.slice(i, i + windowSize);
    const left = rows.filter(([a]) => a >= deadline).length;
    const right = rows.filter(([, b]) => b >= deadline).length;
    const together = rows.filter(([a, b]) => a >= deadline && b >= deadline).length;
    // Compare the original pairs with all equally likely pairings in this window.
    const reference = 100 * (left / windowSize) * (right / windowSize);
    windows.push({
      start: i + 1, end: i + windowSize, lateLeft: left, lateRight: right,
      both: together, observed: 100 * together / windowSize, expected: reference
    });
    lateLeft += left;
    lateRight += right;
    both += together;
    expected += reference;
  }
  return {
    path, windowSize, deadline, rounds, lateLeft, lateRight, both,
    observed: 100 * both / rounds, expected: expected / windows.length,
    windows, samples
  };
}
if (typeof module !== "undefined" && module.exports) module.exports = { pairedDelays };
