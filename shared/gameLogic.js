// Say Less — shared deck/hand logic used by BOTH the browser (local pass-and-play
// mode, loaded via <script> after cards.js) and the Netlify functions (online mode,
// loaded via require()). Takes an explicit deckState object instead of closing over
// a global, so the exact same tested logic runs in both environments.
//
// deckState shape: { vibeDeck, replyDeck, vibeDiscard, replyDiscard }
// player shape: { hand, lastShownMemeIds } — lastShownMemeIds is a plain array of
// card ids (not a Set), so it stays JSON-serializable for online mode's room storage.

let shuffleFn, blankCardValue;
if (typeof module !== "undefined" && module.exports) {
  const cardsModule = require("../cards.js");
  shuffleFn = cardsModule.shuffle;
  blankCardValue = cardsModule.BLANK_CARD;
} else {
  shuffleFn = shuffle;
  blankCardValue = BLANK_CARD;
}

const MEME_HAND_CAP = 5;

function drawVibeCard(deckState) {
  if (deckState.vibeDeck.length === 0) {
    deckState.vibeDeck = shuffleFn(deckState.vibeDiscard);
    deckState.vibeDiscard = [];
  }
  return deckState.vibeDeck.pop();
}

function drawReplyCard(deckState) {
  if (deckState.replyDeck.length === 0) {
    deckState.replyDeck = shuffleFn(deckState.replyDiscard);
    deckState.replyDiscard = [];
  }
  return deckState.replyDeck.pop() || null;
}

// Draws one reply card of a specific pack from the shared deck (reshuffling the
// discard back in if needed), used to "borrow" extra Meme cards below.
function drawReplyCardFromPack(deckState, pack) {
  let idx = deckState.replyDeck.findIndex((c) => c.pack === pack);
  if (idx === -1 && deckState.replyDiscard.some((c) => c.pack === pack)) {
    deckState.replyDeck = shuffleFn(deckState.replyDeck.concat(deckState.replyDiscard));
    deckState.replyDiscard = [];
    idx = deckState.replyDeck.findIndex((c) => c.pack === pack);
  }
  if (idx === -1) return null;
  return deckState.replyDeck.splice(idx, 1)[0];
}

// Meme Vibe Cards can only be answered with Meme Machine cards (a blank "Say Less"
// card always counts as a wildcard). We always try to present exactly MEME_HAND_CAP
// options — if the player's own hand doesn't have enough Meme cards, extra ones are
// borrowed from the shared deck just for this pick (caller returns unused ones via
// borrowedIds when the player submits — see confirmSubmit / the online room action).
// Only if the whole game's Meme card supply can't meet pick_count does the
// restriction lift and the player's full hand become playable instead.
function getVisibleHand(deckState, player, vibe) {
  if (vibe.pack !== "memes") return { cards: player.hand, note: null, borrowedIds: [] };
  let eligible = player.hand.filter((c) => c.pack === "memes" || c.text === blankCardValue);

  const borrowed = [];
  while (eligible.length + borrowed.length < MEME_HAND_CAP) {
    const extra = drawReplyCardFromPack(deckState, "memes");
    if (!extra) break;
    borrowed.push(extra);
  }
  if (borrowed.length > 0) {
    player.hand.push(...borrowed);
    eligible = eligible.concat(borrowed);
  }
  const borrowedIds = borrowed.map((c) => c.id);

  if (eligible.length < vibe.pick_count) {
    return { cards: player.hand, note: "insufficient", borrowedIds };
  }

  let cards;
  if (eligible.length > MEME_HAND_CAP) {
    // Since only played cards get replaced each round, the same handful of meme
    // cards can sit in a hand for many rounds — a plain reshuffle would then keep
    // resurfacing the same group. Prefer cards not shown last time before repeating any.
    const lastShown = new Set(player.lastShownMemeIds || []);
    const fresh = shuffleFn(eligible.filter((c) => !lastShown.has(c.id)));
    const seen = shuffleFn(eligible.filter((c) => lastShown.has(c.id)));
    cards = fresh.concat(seen).slice(0, MEME_HAND_CAP);
  } else {
    cards = eligible;
  }
  player.lastShownMemeIds = cards.map((c) => c.id);
  return { cards, note: "restricted", borrowedIds };
}

function refillHand(deckState, player, handSize) {
  while (player.hand.length < handSize) {
    const card = drawReplyCard(deckState);
    if (!card) break;
    player.hand.push(card);
  }
}

function checkWinCondition(players, winCondition, roundNumber) {
  if (winCondition.type === "aura7") {
    return players.some((p) => p.aura >= 7);
  }
  return roundNumber >= winCondition.target;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    MEME_HAND_CAP,
    drawVibeCard,
    drawReplyCard,
    drawReplyCardFromPack,
    getVisibleHand,
    refillHand,
    checkWinCondition,
  };
}
