// Say Less — online multiplayer client. Polls a server-authoritative room (Netlify
// Functions + Blobs) and renders whichever screen matches the room's phase and this
// player's role (host / judge / submitter / spectator). No "pass the device" here —
// every player has their own screen, gated by what the server actually sends them.

const SESSION_KEY = "say-less-online-session";
const POLL_MS = 1500;

let session = null; // { roomCode, playerId, name }
let room = null; // last-known sanitized room view from the server
let pollTimer = null;
let mySelectedOrder = [];
let myBlankTexts = {};
let lastSeenVibeId = null;

const selectedPacks = new Set(["base", "brainrot", "corporate", "malaysia", "memes"]);
let afterDarkOn = false;
let winCondition = { type: "aura7" };

function $(id) { return document.getElementById(id); }

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $(id).classList.add("active");
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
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

// ---------- gif hydration (same contract as local mode's game.js) ----------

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

// ---------- session persistence ----------

function saveSession() { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); }
function loadSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch (e) { return null; }
}
function clearSession() { localStorage.removeItem(SESSION_KEY); session = null; }

// ---------- API ----------

async function apiPost(body) {
  const res = await fetch("/.netlify/functions/room", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function apiAction(action, payload) {
  return apiPost({ op: "action", roomCode: session.roomCode, playerId: session.playerId, action, payload });
}

async function fetchRoomState(roomCode, playerId) {
  const res = await fetch(`/.netlify/functions/room?code=${roomCode}&playerId=${playerId}`);
  if (!res.ok) return null;
  return res.json();
}

// ---------- polling ----------

function startPolling() {
  stopPolling();
  pollTimer = setInterval(pollNow, POLL_MS);
}
function stopPolling() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = null;
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopPolling();
  else if (session) startPolling();
});

async function pollNow() {
  if (!session) return;
  const data = await fetchRoomState(session.roomCode, session.playerId);
  if (data && data.room) {
    room = data.room;
    render();
  }
}

// ---------- landing: create / join ----------

function renderPackList() {
  const list = $("pack-list");
  list.innerHTML = "";
  Object.keys(PACKS).forEach((key) => {
    const pack = PACKS[key];
    if (pack.ageGated) return;
    const on = selectedPacks.has(key);
    const row = document.createElement("div");
    row.className = "pack-toggle";
    row.innerHTML = `
      <span><span class="swatch" style="background:${pack.color}"></span>${pack.label}</span>
      <span class="switch ${on ? "on" : ""}"></span>
    `;
    row.addEventListener("click", () => {
      if (selectedPacks.has(key)) selectedPacks.delete(key);
      else selectedPacks.add(key);
      renderPackList();
    });
    list.appendChild(row);
  });
}

function updateAfterDarkSwitch() {
  $("afterdark-switch").classList.toggle("on", afterDarkOn);
}

function switchTab(which) {
  $("tab-create").classList.toggle("selected", which === "create");
  $("tab-join").classList.toggle("selected", which === "join");
  $("create-panel").style.display = which === "create" ? "block" : "none";
  $("join-panel").style.display = which === "join" ? "block" : "none";
}

async function createRoom() {
  $("landing-error").textContent = "";
  const name = $("player-name-input").value.trim();
  if (!name) { $("landing-error").textContent = "Enter your name."; return; }

  const packKeys = Array.from(selectedPacks);
  if (afterDarkOn) packKeys.push("afterdark");
  if (packKeys.length === 0) { $("landing-error").textContent = "Select at least one pack."; return; }

  const data = await apiPost({ op: "create", hostName: name, settings: { packKeys, afterDarkOn, winCondition } });
  if (data.error) { $("landing-error").textContent = data.error; return; }

  session = { roomCode: data.roomCode, playerId: data.playerId, name };
  saveSession();
  room = data.room;
  startPolling();
  render();
}

async function joinRoom() {
  $("landing-error").textContent = "";
  const name = $("player-name-input").value.trim();
  const code = $("join-code-input").value.trim().toUpperCase();
  if (!name) { $("landing-error").textContent = "Enter your name."; return; }
  if (!code) { $("landing-error").textContent = "Enter a room code."; return; }

  const data = await apiPost({ op: "join", roomCode: code, name });
  if (data.error) { $("landing-error").textContent = data.error; return; }

  session = { roomCode: code, playerId: data.playerId, name };
  saveSession();
  room = data.room;
  startPolling();
  render();
}

function copyInviteLink() {
  const link = `${location.origin}${location.pathname}?room=${room.code}`;
  navigator.clipboard.writeText(link).then(() => {
    const btn = $("copy-link-btn");
    const original = btn.textContent;
    btn.textContent = "Copied!";
    setTimeout(() => { btn.textContent = original; }, 1500);
  });
}

// ---------- lobby ----------

function renderLobby() {
  $("room-code-display").textContent = room.code;
  $("lobby-player-count").textContent = room.players.length;

  const wrap = $("lobby-players");
  wrap.innerHTML = "";
  room.players.forEach((p) => {
    const row = document.createElement("div");
    row.className = "score-row";
    row.innerHTML = `<span>${escapeHtml(p.name)}${p.isHost ? '<span class="judge-tag">HOST</span>' : ""}</span>`;
    wrap.appendChild(row);
  });

  $("lobby-host-controls").style.display = room.isHost ? "block" : "none";
  $("lobby-waiting").style.display = room.isHost ? "none" : "block";
  $("start-game-btn").disabled = room.players.length < 3;
  $("lobby-start-hint").textContent = room.players.length < 3
    ? `Need at least 3 players to start (${room.players.length}/3).`
    : `${room.players.length} players ready.`;

  showScreen("screen-lobby");
}

async function startGame() {
  $("lobby-error").textContent = "";
  const res = await apiAction("start-game", {});
  if (res.error) { $("lobby-error").textContent = res.error; return; }
  room = res.room;
  render();
}

// ---------- vibe choice ----------

function renderVibeChoice() {
  $("vibe-choice-judge").style.display = room.isJudge ? "block" : "none";
  $("vibe-choice-waiting").style.display = room.isJudge ? "none" : "block";
  $("vibe-choice-judge-name").textContent = room.judgeName;

  if (room.isJudge && room.vibeChoices) {
    const wrap = $("vibe-choice-grid");
    wrap.innerHTML = "";
    wrap.classList.remove("locked");
    room.vibeChoices.forEach((card, i) => {
      const el = document.createElement("div");
      el.className = "flip-card";
      el.innerHTML = `
        <div class="flip-card-inner">
          <div class="flip-front">🎴</div>
          <div class="flip-back">${escapeHtml(card.text)}</div>
        </div>`;
      el.addEventListener("click", () => chooseVibe(i));
      wrap.appendChild(el);
    });
  }
  showScreen("screen-vibe-choice");
}

function chooseVibe(index) {
  const wrap = $("vibe-choice-grid");
  if (wrap.classList.contains("locked")) return;
  wrap.classList.add("locked");
  wrap.querySelectorAll(".flip-card")[index].classList.add("flipped");

  setTimeout(async () => {
    const res = await apiAction("choose-vibe", { chosenIndex: index });
    if (res.error) { alert(res.error); return; }
    room = res.room;
    render();
  }, 700);
}

// ---------- submitting ----------

function renderSubmitting() {
  const me = room.players.find((p) => p.id === session.playerId);

  if (room.currentVibe && room.currentVibe.id !== lastSeenVibeId) {
    lastSeenVibeId = room.currentVibe.id;
    mySelectedOrder = [];
    myBlankTexts = {};
  }

  $("submit-vibe-badge").textContent = room.currentVibe.pick_count === 2 ? "Double Trouble — 2 cards" : "1 card";
  $("submit-vibe-text").textContent = room.currentVibe.text;

  $("submit-judge-waiting").style.display = room.isJudge ? "block" : "none";
  $("submit-done-waiting").style.display = !room.isJudge && me.submitted ? "block" : "none";
  $("submit-hand-area").style.display = !room.isJudge && !me.submitted ? "block" : "none";

  if (room.isJudge) {
    const submittedCount = room.players.filter((p) => p.submitted).length;
    $("submit-progress").textContent = `(${submittedCount}/${room.players.length - 1})`;
  }

  if (!room.isJudge && !me.submitted) renderHand();
  showScreen("screen-submitting");
}

function renderHand() {
  const vibe = room.currentVibe;
  let hint = vibe.pick_count === 2
    ? "Double Trouble! Pick two cards — the order you tap them is the order they'll be read."
    : "Pick the card that best fills the blank.";
  if (room.myNote === "restricted") {
    hint += " 🎭 This is a Meme Machine prompt — only Meme cards count this round.";
  } else if (room.myNote === "insufficient") {
    hint += " 🎭 Meme prompt, but you're short on Meme cards — any card can be played this round.";
  }
  $("submit-hint").textContent = hint;

  const wrap = $("submit-hand");
  wrap.innerHTML = "";

  (room.myHand || []).forEach((card) => {
    const div = document.createElement("div");
    const orderIdx = mySelectedOrder.indexOf(card.id);
    const isSelected = orderIdx !== -1;
    const isBlank = card.text === BLANK_CARD;
    const isMeme = Boolean(card.gifQuery);

    div.className = "card" + (isSelected ? " selected picked-order" : "") + (isBlank ? " blank-input" : "") + (isMeme ? " meme-card" : "");
    if (isSelected) div.dataset.order = orderIdx + 1;

    if (isBlank) {
      div.innerHTML = `<em>Say Less card — write your own:</em><br/>
        <textarea rows="2" placeholder="Type your answer..." data-card-id="${card.id}">${escapeHtml(myBlankTexts[card.id] || "")}</textarea>`;
    } else if (isMeme) {
      div.innerHTML = `<span class="meme-badge">🎭 MEME</span><div class="meme-fill" data-gif-query="${escapeHtml(card.gifQuery)}" data-gif-label="${escapeHtml(card.text)}">${escapeHtml(card.text)}</div>`;
    } else {
      div.textContent = card.text;
    }

    div.addEventListener("click", (e) => {
      if (e.target.tagName === "TEXTAREA") return;
      toggleCardSelection(card, vibe);
    });

    wrap.appendChild(div);

    if (isBlank) {
      const ta = div.querySelector("textarea");
      ta.addEventListener("click", (e) => e.stopPropagation());
      ta.addEventListener("input", (e) => {
        myBlankTexts[card.id] = e.target.value;
        updateConfirmState();
      });
    }
  });
  hydrateGifElements(wrap);
}

function toggleCardSelection(card, vibe) {
  const idx = mySelectedOrder.indexOf(card.id);
  if (idx !== -1) {
    mySelectedOrder.splice(idx, 1);
  } else {
    if (mySelectedOrder.length >= vibe.pick_count) return;
    mySelectedOrder.push(card.id);
  }
  renderHand();
  updateConfirmState();
}

function updateConfirmState() {
  const vibe = room.currentVibe;
  let ok = mySelectedOrder.length === vibe.pick_count;
  if (ok) {
    ok = mySelectedOrder.every((id) => {
      const card = (room.myHand || []).find((c) => c.id === id);
      if (card.text === BLANK_CARD) return (myBlankTexts[id] || "").trim().length > 0;
      return true;
    });
  }
  $("confirm-submit-btn").disabled = !ok;
}

async function confirmSubmit() {
  const res = await apiAction("submit-cards", { selectedIds: mySelectedOrder, blankTexts: myBlankTexts });
  if (res.error) { alert(res.error); return; }
  mySelectedOrder = [];
  myBlankTexts = {};
  room = res.room;
  render();
}

// ---------- judging ----------

function renderJudging() {
  $("judging-vibe-text").textContent = room.currentVibe.text;
  $("judging-judge-view").style.display = room.isJudge ? "block" : "none";
  $("judging-waiting").style.display = room.isJudge ? "none" : "block";
  $("judging-judge-name").textContent = room.judgeName;

  if (room.isJudge) {
    const wrap = $("submissions-list");
    wrap.innerHTML = "";
    (room.submissions || []).forEach((sub) => {
      const div = document.createElement("div");
      div.className = "card";
      div.innerHTML = fillTemplate(room.currentVibe.text, sub.cards);
      div.addEventListener("click", () => pickWinner(sub.playerId));
      wrap.appendChild(div);
    });
    hydrateGifElements(wrap);
  }
  showScreen("screen-judging");
}

async function pickWinner(winningPlayerId) {
  const res = await apiAction("pick-winner", { winningPlayerId });
  if (res.error) { alert(res.error); return; }
  room = res.room;
  render();
}

// ---------- round result / game over ----------

function renderScoreboard(containerId) {
  const wrap = $(containerId);
  wrap.innerHTML = "";
  const ordered = room.players
    .map((p, i) => ({ ...p, index: i }))
    .sort((a, b) => b.aura - a.aura);
  ordered.forEach((p) => {
    const row = document.createElement("div");
    row.className = "score-row";
    const isJudge = p.index === room.judgeIndex;
    row.innerHTML = `
      <span>${escapeHtml(p.name)}${isJudge ? '<span class="judge-tag">JUDGE</span>' : ""}${p.isHost ? ' <span class="judge-tag">HOST</span>' : ""}</span>
      <span class="aura">${p.aura} Aura</span>
    `;
    wrap.appendChild(row);
  });
}

function renderRoundResult() {
  const w = room.lastRoundWinner;
  $("round-winner-name").textContent = w ? w.name : "";
  $("round-winner-text").innerHTML = w && room.currentVibe ? fillTemplate(room.currentVibe.text, w.cards) : "";
  hydrateGifElements($("round-winner-text"));
  renderScoreboard("round-scoreboard");
  $("next-round-btn").style.display = room.isHost ? "block" : "none";
  $("round-result-waiting").style.display = room.isHost ? "none" : "block";
  showScreen("screen-round-result");
}

async function nextRound() {
  const res = await apiAction("next-round", {});
  if (res.error) { alert(res.error); return; }
  room = res.room;
  render();
}

function renderGameOver() {
  const winner = room.players.find((p) => p.id === room.winnerId);
  $("final-winner-name").textContent = winner ? winner.name : "";
  renderScoreboard("final-scoreboard");
  $("play-again-btn").style.display = room.isHost ? "block" : "none";
  $("game-over-waiting").style.display = room.isHost ? "none" : "block";
  showScreen("screen-game-over");
}

async function playAgain() {
  const res = await apiAction("play-again", {});
  if (res.error) { alert(res.error); return; }
  room = res.room;
  render();
}

// ---------- master render ----------

function render() {
  if (!room) return;
  $("room-header").style.display = "flex";
  $("header-room-code").textContent = room.code;
  $("header-round-info").textContent = room.phase === "lobby" ? "Lobby" : `Round ${room.roundNumber}`;

  switch (room.phase) {
    case "lobby": renderLobby(); break;
    case "vibe-choice": renderVibeChoice(); break;
    case "submitting": renderSubmitting(); break;
    case "judging": renderJudging(); break;
    case "round-result": renderRoundResult(); break;
    case "game-over": renderGameOver(); break;
  }
}

// ---------- init ----------

function setupLandingListeners() {
  $("tab-create").addEventListener("click", () => switchTab("create"));
  $("tab-join").addEventListener("click", () => switchTab("join"));

  $("afterdark-toggle").addEventListener("click", () => {
    if (!afterDarkOn) {
      const ok = confirm(
        "After Dark contains spicy/NSFW-toned prompts. Confirm everyone playing is 18+ and okay with it?"
      );
      if (!ok) return;
    }
    afterDarkOn = !afterDarkOn;
    updateAfterDarkSwitch();
  });

  document.querySelectorAll("#create-panel .win-opt").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#create-panel .win-opt").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      // "rounds" target is finalized server-side at start-game time, once the
      // final player count for this room is known.
      winCondition = btn.dataset.win === "aura7" ? { type: "aura7" } : { type: "rounds" };
    });
  });

  $("create-room-btn").addEventListener("click", createRoom);
  $("join-room-btn").addEventListener("click", joinRoom);
  $("copy-link-btn").addEventListener("click", copyInviteLink);
  $("start-game-btn").addEventListener("click", startGame);
  $("confirm-submit-btn").addEventListener("click", confirmSubmit);
  $("next-round-btn").addEventListener("click", nextRound);
  $("play-again-btn").addEventListener("click", playAgain);
}

async function init() {
  renderPackList();
  updateAfterDarkSwitch();
  setupLandingListeners();

  const params = new URLSearchParams(location.search);
  const roomParam = params.get("room");
  if (roomParam) {
    $("join-code-input").value = roomParam.toUpperCase();
    switchTab("join");
  }

  const stored = loadSession();
  if (stored) {
    const data = await fetchRoomState(stored.roomCode, stored.playerId);
    if (data && data.room && data.room.players.some((p) => p.id === stored.playerId)) {
      session = stored;
      room = data.room;
      startPolling();
      render();
      return;
    }
    clearSession();
  }
}

init();
