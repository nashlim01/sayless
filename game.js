// Say Less — pass-and-play game logic (Phase 1 prototype)
// Deck/hand helpers (drawVibeCard, drawReplyCard, getVisibleHand, refillHand,
// MEME_HAND_CAP) come from shared/gameLogic.js, loaded via <script> before this file.

const HAND_SIZE = 10;

// Gif lookups go through a small Netlify Function proxy so the Giphy API key never
// ships to the browser. Falls back to the text/emoji card if the function isn't
// reachable (e.g. opening index.html directly instead of via `netlify dev`/deployed).
const gifUrlCache = new Map();

async function fetchGifUrl(query) {
  if (!query) return null;
  if (gifUrlCache.has(query)) return gifUrlCache.get(query);
  try {
    const res = await fetch(`/.netlify/functions/gif-search?q=${encodeURIComponent(query)}`);
    if (!res.ok) throw new Error("gif-search unavailable");
    const data = await res.json();
    gifUrlCache.set(query, data.url || null);
    return data.url || null;
  } catch (e) {
    gifUrlCache.set(query, null);
    return null;
  }
}

function hydrateGifElements(root) {
  root.querySelectorAll("[data-gif-query]").forEach((el) => {
    const query = el.dataset.gifQuery;
    if (!query || el.dataset.gifHydrated) return;
    el.dataset.gifHydrated = "1";
    fetchGifUrl(query).then((url) => {
      if (!url) return;
      const label = el.dataset.gifLabel || query;
      const img = document.createElement("img");
      img.src = url;
      img.alt = label;
      img.className = "meme-gif";
      el.innerHTML = "";
      el.appendChild(img);
      const caption = document.createElement("div");
      caption.className = "meme-caption";
      caption.textContent = label;
      el.appendChild(caption);
    });
  });
}

const state = {
  players: [],
  selectedPacks: new Set(["base", "brainrot", "corporate", "malaysia", "memes"]),
  afterDarkOn: false,
  winCondition: { type: "aura7" },
  vibeDeck: [],
  replyDeck: [],
  vibeDiscard: [],
  replyDiscard: [],
  judgeIndex: 0,
  roundNumber: 1,
  currentVibe: null,
  submissionQueue: [],
  currentSubmitIndex: null,
  selectedOrder: [],
  blankInputs: {},
  submissions: [],
  visibleHand: [],
  vibeChoices: [],
  borrowedCardIds: [],
};

// ---------- utility ----------

function $(id) { return document.getElementById(id); }

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $(id).classList.add("active");
}

function fillTemplate(text, answerCards) {
  const parts = text.split("____");
  let out = "";
  for (let i = 0; i < parts.length; i++) {
    out += escapeHtml(parts[i]);
    if (i < parts.length - 1) {
      const card = answerCards[i];
      const ans = (card && card.text) ?? "___";
      if (card && card.gifQuery) {
        out += `<span class="submission-fill meme-fill" data-gif-query="${escapeHtml(card.gifQuery)}" data-gif-label="${escapeHtml(ans)}">🎭 ${escapeHtml(ans)}</span>`;
      } else {
        out += `<span class="submission-fill">${escapeHtml(ans)}</span>`;
      }
    }
  }
  return out;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ---------- setup screen ----------

function renderPlayerList() {
  const list = $("player-list");
  list.innerHTML = "";
  state.players.forEach((p, i) => {
    const row = document.createElement("div");
    row.className = "player-row";
    row.innerHTML = `
      <input type="text" value="${escapeHtml(p.name)}" disabled />
      <button class="btn-secondary btn-small" data-remove="${i}">Remove</button>
    `;
    list.appendChild(row);
  });
  list.querySelectorAll("[data-remove]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.players.splice(Number(btn.dataset.remove), 1);
      renderPlayerList();
    });
  });
  $("player-hint").textContent =
    state.players.length < 3
      ? `Add at least 3 players (${state.players.length}/3).`
      : `${state.players.length} players ready.`;
}

function addPlayerFromInput() {
  const input = $("player-name-input");
  const name = input.value.trim();
  if (!name) return;
  if (state.players.length >= 12) return;
  state.players.push({ name, hand: [], aura: 0 });
  input.value = "";
  renderPlayerList();
  input.focus();
}

function renderPackList() {
  const list = $("pack-list");
  list.innerHTML = "";
  Object.keys(PACKS).forEach((key) => {
    const pack = PACKS[key];
    if (pack.ageGated) return; // rendered separately as After Dark toggle
    const on = state.selectedPacks.has(key);
    const row = document.createElement("div");
    row.className = "pack-toggle";
    row.innerHTML = `
      <span><span class="swatch" style="background:${pack.color}"></span>${pack.label}</span>
      <span class="switch ${on ? "on" : ""}"></span>
    `;
    row.addEventListener("click", () => {
      if (state.selectedPacks.has(key)) state.selectedPacks.delete(key);
      else state.selectedPacks.add(key);
      renderPackList();
    });
    list.appendChild(row);
  });
}

function updateAfterDarkSwitch() {
  $("afterdark-switch").classList.toggle("on", state.afterDarkOn);
}

function setupEventListeners() {
  $("add-player-btn").addEventListener("click", addPlayerFromInput);
  $("player-name-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") addPlayerFromInput();
  });

  $("afterdark-toggle").addEventListener("click", () => {
    if (!state.afterDarkOn) {
      const ok = confirm(
        "After Dark contains spicy/NSFW-toned prompts. Confirm everyone playing is 18+ and okay with it?"
      );
      if (!ok) return;
    }
    state.afterDarkOn = !state.afterDarkOn;
    updateAfterDarkSwitch();
  });

  document.querySelectorAll(".win-opt").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".win-opt").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      state.winCondition = btn.dataset.win === "aura7"
        ? { type: "aura7" }
        : { type: "rounds", target: state.players.length * 3 || 9 };
    });
  });

  $("start-game-btn").addEventListener("click", startGame);
  $("reveal-judge-btn").addEventListener("click", startVibeChoice);
  $("start-submissions-btn").addEventListener("click", startSubmissions);
  $("reveal-hand-btn").addEventListener("click", renderSubmitScreen);
  $("confirm-submit-btn").addEventListener("click", confirmSubmit);
  $("next-round-btn").addEventListener("click", advanceRound);
  $("play-again-btn").addEventListener("click", playAgain);
}

// ---------- game start ----------

function startGame() {
  $("setup-error").textContent = "";

  if (state.players.length < 3) {
    $("setup-error").textContent = "Need at least 3 players to start.";
    return;
  }

  const packKeys = Array.from(state.selectedPacks);
  if (state.afterDarkOn) packKeys.push("afterdark");
  if (packKeys.length === 0) {
    $("setup-error").textContent = "Select at least one pack.";
    return;
  }

  const decks = buildDecks(packKeys);
  const cardsNeeded = state.players.length * HAND_SIZE;
  if (decks.replyDeck.length < cardsNeeded) {
    $("setup-error").textContent =
      `Not enough Reply Cards in the selected packs (${decks.replyDeck.length}) for ${state.players.length} players × ${HAND_SIZE} cards. Add another pack or remove a player.`;
    return;
  }

  state.vibeDeck = decks.vibeDeck;
  state.replyDeck = decks.replyDeck;
  state.vibeDiscard = [];
  state.replyDiscard = [];
  state.roundNumber = 1;
  state.judgeIndex = Math.floor(Math.random() * state.players.length);

  state.players.forEach((p) => {
    p.aura = 0;
    p.hand = [];
    p.lastShownMemeIds = undefined;
    refillHand(state, p, HAND_SIZE);
  });

  goToPassJudge();
}

// ---------- judge reveal ----------

function goToPassJudge() {
  const judge = state.players[state.judgeIndex];
  $("pass-judge-name").textContent = judge.name;
  showScreen("screen-pass-judge");
}

function startVibeChoice() {
  const judge = state.players[state.judgeIndex];
  $("judge-round-num").textContent = state.roundNumber;
  $("judge-name-label").textContent = judge.name;

  const choices = [];
  for (let i = 0; i < 3; i++) {
    const card = drawVibeCard(state);
    if (card) choices.push(card);
  }
  state.vibeChoices = choices;

  $("vibe-choice-stage").classList.remove("hidden-stage");
  $("vibe-revealed-stage").classList.add("hidden-stage");
  renderVibeChoices();
  showScreen("screen-judge-reveal");
}

function renderVibeChoices() {
  const wrap = $("vibe-choice-grid");
  wrap.innerHTML = "";
  wrap.classList.remove("locked");

  state.vibeChoices.forEach((card, i) => {
    const el = document.createElement("div");
    el.className = "flip-card";
    el.innerHTML = `
      <div class="flip-card-inner">
        <div class="flip-front">🎴</div>
        <div class="flip-back">${escapeHtml(card.text)}</div>
      </div>`;
    el.addEventListener("click", () => chooseVibeCard(i));
    wrap.appendChild(el);
  });
}

function chooseVibeCard(index) {
  const wrap = $("vibe-choice-grid");
  if (wrap.classList.contains("locked")) return;
  wrap.classList.add("locked");
  wrap.querySelectorAll(".flip-card")[index].classList.add("flipped");

  const chosen = state.vibeChoices[index];
  const rest = state.vibeChoices.filter((_, i) => i !== index);
  state.vibeDeck = shuffle(state.vibeDeck.concat(rest));

  setTimeout(() => {
    state.currentVibe = chosen;
    $("judge-vibe-badge").textContent =
      chosen.pick_count === 2 ? "Double Trouble — 2 cards" : "1 card";
    $("judge-vibe-text").textContent = chosen.text;
    $("vibe-choice-stage").classList.add("hidden-stage");
    $("vibe-revealed-stage").classList.remove("hidden-stage");
  }, 700);
}

// ---------- submission queue ----------

function startSubmissions() {
  state.submissionQueue = state.players
    .map((_, i) => i)
    .filter((i) => i !== state.judgeIndex);
  state.submissions = [];
  goToPassPlayer();
}

function goToPassPlayer() {
  if (state.submissionQueue.length === 0) {
    renderJudgePick();
    return;
  }
  state.currentSubmitIndex = state.submissionQueue[0];
  const player = state.players[state.currentSubmitIndex];
  $("pass-player-name").textContent = player.name;
  showScreen("screen-pass-player");
}

function renderSubmitScreen() {
  const player = state.players[state.currentSubmitIndex];
  const vibe = state.currentVibe;
  state.selectedOrder = [];
  state.blankInputs = {};
  state.borrowedCardIds = [];

  $("submit-player-name").textContent = player.name;
  $("submit-progress").textContent =
    `${state.players.length - state.submissionQueue.length}/${state.players.length - 1}`;
  $("submit-vibe-badge").textContent =
    vibe.pick_count === 2 ? "Pick 2, in order" : "Pick 1";
  $("submit-vibe-text").textContent = vibe.text;

  const visible = getVisibleHand(state, player, vibe);
  state.visibleHand = visible.cards;
  state.borrowedCardIds = visible.borrowedIds;

  let hint = vibe.pick_count === 2
    ? "Double Trouble! Pick two cards — the order you tap them is the order they'll be read."
    : "Pick the card that best fills the blank.";
  if (visible.note === "restricted") {
    hint += ` 🎭 This is a Meme Machine prompt — only Meme cards count this round${visible.cards.length < MEME_HAND_CAP ? "" : ` (showing ${MEME_HAND_CAP})`}.`;
  } else if (visible.note === "insufficient") {
    hint += " 🎭 Meme prompt, but you're short on Meme cards — any card can be played this round.";
  }
  $("submit-hint").textContent = hint;

  renderHand();
  updateConfirmState();
  showScreen("screen-submit");
}

function renderHand() {
  const wrap = $("submit-hand");
  wrap.innerHTML = "";

  state.visibleHand.forEach((card) => {
    const div = document.createElement("div");
    const orderIdx = state.selectedOrder.indexOf(card.id);
    const isSelected = orderIdx !== -1;
    const isBlank = card.text === BLANK_CARD;
    const isMeme = Boolean(card.gifQuery);

    div.className = "card" + (isSelected ? " selected picked-order" : "") + (isBlank ? " blank-input" : "") + (isMeme ? " meme-card" : "");
    if (isSelected) div.dataset.order = orderIdx + 1;

    if (isBlank) {
      div.innerHTML = `<em>Say Less card — write your own:</em><br/>
        <textarea rows="2" placeholder="Type your answer..." data-card-id="${card.id}">${escapeHtml(state.blankInputs[card.id] || "")}</textarea>`;
    } else if (isMeme) {
      div.innerHTML = `<span class="meme-badge">🎭 MEME</span><div class="meme-fill" data-gif-query="${escapeHtml(card.gifQuery)}" data-gif-label="${escapeHtml(card.text)}">${escapeHtml(card.text)}</div>`;
    } else {
      div.textContent = card.text;
    }

    div.addEventListener("click", (e) => {
      if (e.target.tagName === "TEXTAREA") return;
      toggleCardSelection(card);
    });

    wrap.appendChild(div);

    if (isBlank) {
      const ta = div.querySelector("textarea");
      ta.addEventListener("click", (e) => e.stopPropagation());
      ta.addEventListener("input", (e) => {
        state.blankInputs[card.id] = e.target.value;
        updateConfirmState();
      });
    }
  });
  hydrateGifElements(wrap);
}

function toggleCardSelection(card) {
  const vibe = state.currentVibe;
  const idx = state.selectedOrder.indexOf(card.id);
  if (idx !== -1) {
    state.selectedOrder.splice(idx, 1);
  } else {
    if (state.selectedOrder.length >= vibe.pick_count) return;
    state.selectedOrder.push(card.id);
  }
  renderHand();
  updateConfirmState();
}

function updateConfirmState() {
  const vibe = state.currentVibe;
  const player = state.players[state.currentSubmitIndex];
  let ok = state.selectedOrder.length === vibe.pick_count;
  if (ok) {
    ok = state.selectedOrder.every((id) => {
      const card = player.hand.find((c) => c.id === id);
      if (card.text === BLANK_CARD) {
        return (state.blankInputs[id] || "").trim().length > 0;
      }
      return true;
    });
  }
  $("confirm-submit-btn").disabled = !ok;
}

function confirmSubmit() {
  const player = state.players[state.currentSubmitIndex];
  const chosenCards = state.selectedOrder.map((id) => {
    const card = player.hand.find((c) => c.id === id);
    const resolvedText = card.text === BLANK_CARD ? state.blankInputs[id].trim() : card.text;
    return { id: card.id, text: resolvedText, isBlank: card.text === BLANK_CARD, gifQuery: card.gifQuery, pack: card.pack };
  });

  // remove played cards from hand, send non-blank ones to discard
  player.hand = player.hand.filter((c) => !state.selectedOrder.includes(c.id));
  chosenCards.forEach((c) => {
    if (!c.isBlank) state.replyDiscard.push({ id: c.id, text: c.text, gifQuery: c.gifQuery, pack: c.pack });
  });

  // any borrowed Meme cards that weren't played go back to the shared deck, not the hand
  const unusedBorrowed = state.borrowedCardIds.filter((id) => !state.selectedOrder.includes(id));
  if (unusedBorrowed.length > 0) {
    const returned = player.hand.filter((c) => unusedBorrowed.includes(c.id));
    player.hand = player.hand.filter((c) => !unusedBorrowed.includes(c.id));
    state.replyDeck = shuffle(state.replyDeck.concat(returned));
  }
  state.borrowedCardIds = [];

  state.submissions.push({ playerIndex: state.currentSubmitIndex, cards: chosenCards });
  state.submissionQueue.shift();
  goToPassPlayer();
}

// ---------- judge pick ----------

function renderJudgePick() {
  const judge = state.players[state.judgeIndex];
  $("pick-round-num").textContent = state.roundNumber;
  $("pick-judge-name").textContent = judge.name;
  $("pick-vibe-text").textContent = state.currentVibe.text;

  const shuffled = shuffle(state.submissions.map((s, i) => i));
  const wrap = $("submissions-list");
  wrap.innerHTML = "";

  shuffled.forEach((subIdx) => {
    const sub = state.submissions[subIdx];
    const div = document.createElement("div");
    div.className = "card";
    div.innerHTML = fillTemplate(state.currentVibe.text, sub.cards);
    div.addEventListener("click", () => pickWinner(subIdx));
    wrap.appendChild(div);
  });
  hydrateGifElements(wrap);

  showScreen("screen-judge-pick");
}

function pickWinner(submissionIndex) {
  const sub = state.submissions[submissionIndex];
  const winner = state.players[sub.playerIndex];
  winner.aura += 1;

  state.currentVibe.pack && state.vibeDiscard.push(state.currentVibe);

  $("round-winner-name").textContent = winner.name;
  $("round-winner-text").innerHTML = fillTemplate(state.currentVibe.text, sub.cards);
  hydrateGifElements($("round-winner-text"));

  state.players.forEach((p) => refillHand(state, p, HAND_SIZE));

  renderScoreboard("round-scoreboard");
  showScreen("screen-round-result");
}

function renderScoreboard(containerId) {
  const wrap = $(containerId);
  wrap.innerHTML = "";
  const ordered = state.players
    .map((p, i) => ({ ...p, index: i }))
    .sort((a, b) => b.aura - a.aura);

  ordered.forEach((p) => {
    const row = document.createElement("div");
    row.className = "score-row";
    const isJudge = p.index === state.judgeIndex;
    row.innerHTML = `
      <span>${escapeHtml(p.name)}${isJudge ? '<span class="judge-tag">JUDGE</span>' : ""}</span>
      <span class="aura">${p.aura} Aura</span>
    `;
    wrap.appendChild(row);
  });
}

// ---------- round progression ----------

function checkLocalWinCondition() {
  return checkWinCondition(state.players, state.winCondition, state.roundNumber);
}

function advanceRound() {
  if (checkLocalWinCondition()) {
    renderEndScreen();
    return;
  }
  state.judgeIndex = (state.judgeIndex + 1) % state.players.length;
  state.roundNumber += 1;
  goToPassJudge();
}

function renderEndScreen() {
  const winner = state.players.reduce((a, b) => (b.aura > a.aura ? b : a));
  $("final-winner-name").textContent = winner.name;
  renderScoreboard("final-scoreboard");
  showScreen("screen-end");
}

function playAgain() {
  const packKeys = Array.from(state.selectedPacks);
  if (state.afterDarkOn) packKeys.push("afterdark");
  const decks = buildDecks(packKeys);

  state.vibeDeck = decks.vibeDeck;
  state.replyDeck = decks.replyDeck;
  state.vibeDiscard = [];
  state.replyDiscard = [];
  state.roundNumber = 1;
  state.judgeIndex = Math.floor(Math.random() * state.players.length);

  state.players.forEach((p) => {
    p.aura = 0;
    p.hand = [];
    p.lastShownMemeIds = undefined;
    refillHand(state, p, HAND_SIZE);
  });

  goToPassJudge();
}

// ---------- init ----------

renderPlayerList();
renderPackList();
updateAfterDarkSwitch();
setupEventListeners();
