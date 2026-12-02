// ============================================================
// Randomized Affectionate Nicknames (Shuffle-Bag)
// Ensures rotation without immediate back-to-back repeats
// ============================================================

export const NICKNAMES = ['قشنگم', 'بلامیسر', 'نازداربلا', 'بالام', 'پرنسس'];

let bag = [];
let lastPicked = null;

function refillBag() {
  bag = [...NICKNAMES];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  // Avoid back-to-back repeat across bag boundary (note: nextNickname pops from end)
  if (lastPicked !== null && bag.length > 1 && bag[bag.length - 1] === lastPicked) {
    const swapIdx = Math.floor(Math.random() * (bag.length - 1));
    const lastIdx = bag.length - 1;
    [bag[lastIdx], bag[swapIdx]] = [bag[swapIdx], bag[lastIdx]];
  }
}

export function nextNickname() {
  if (bag.length === 0) {
    refillBag();
  }
  const nick = bag.pop();
  lastPicked = nick;
  return nick;
}
