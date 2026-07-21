// Say Less — online multiplayer room lifecycle, backed by Netlify Blobs.
// One endpoint, four operations, dispatched by HTTP method + an `op`/`action` field:
//
//   POST { op: "create", hostName, settings }               -> { roomCode, playerId, room }
//   POST { op: "join", roomCode, name }                      -> { playerId, room }
//   GET  ?code=XXXX&playerId=YYYY                            -> { room }
//   POST { op: "action", roomCode, playerId, action, payload } -> { room }
//
// `room` in every response is sanitized per-requester: other players' hands are
// stripped, vibe-choice options are judge-only, and submissions stay hidden from
// everyone but the judge until the round resolves — this is the actual privacy
// boundary local pass-and-play only had by social convention (pass-the-device).

const { getStore } = require("@netlify/blobs");
const { PACKS, BLANK_CARD, buildDecks, shuffle } = require("../../cards.js");
const {
  drawVibeCard,
  getVisibleHand,
  refillHand,
  checkWinCondition,
} = require("../../shared/gameLogic.js");

const HAND_SIZE = 10;
const MAX_PLAYERS = 4;
const ROOM_CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O/1/I — avoids ambiguity

function store() {
  return getStore("say-less-rooms");
}

// In-memory fallback for local dev when the project hasn't been `netlify link`-ed
// to a real site yet (Netlify Blobs needs a siteID/token it can only get from a
// linked site or a live deploy). Attached to globalThis so it survives Netlify
// Dev's per-invocation module reloads within the same process. Once deployed (or
// linked locally), Blobs works normally and this path is never hit.
if (!globalThis.__sayLessRoomMemoryStore) globalThis.__sayLessRoomMemoryStore = new Map();
const memoryStore = globalThis.__sayLessRoomMemoryStore;

function generateRoomCode() {
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
  }
  return code;
}

function generateId() {
  return require("node:crypto").randomUUID();
}

function json(statusCode, body) {
  return { statusCode, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

async function loadRoom(code) {
  if (!code) return null;
  const key = code.toUpperCase();
  try {
    const result = await store().get(key, { type: "json" });
    if (result !== null && result !== undefined) return result;
    return null;
  } catch (e) {
    return memoryStore.get(key) || null;
  }
}

async function saveRoom(room) {
  room.version = (room.version || 0) + 1;
  room.updatedAt = Date.now();
  try {
    await store().setJSON(room.code, room);
  } catch (e) {
    memoryStore.set(room.code, room);
  }
}

// ---------- sanitization: what THIS player is allowed to see ----------

function sanitizeRoomForPlayer(room, playerId) {
  const judge = room.players[room.judgeIndex];
  const isJudge = judge && judge.id === playerId;
  const isHost = room.hostId === playerId;
  const me = room.players.find((p) => p.id === playerId);

  const showSubmissions =
    (room.phase === "judging" && isJudge) ||
    room.phase === "round-result" ||
    room.phase === "game-over";

  return {
    code: room.code,
    hostId: room.hostId,
    phase: room.phase,
    settings: room.settings,
    judgeIndex: room.judgeIndex,
    judgeName: judge ? judge.name : null,
    roundNumber: room.roundNumber,
    version: room.version,
    isJudge,
    isHost,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      isHost: p.isHost,
      aura: p.aura,
      submitted: room.submissions.some((s) => s.playerId === p.id),
    })),
    currentVibe: room.phase === "vibe-choice" ? null : room.currentVibe,
    vibeChoices: isJudge && room.phase === "vibe-choice" ? room.vibeChoices : undefined,
    myHand: me && room.phase === "submitting" ? me.currentOptions || [] : undefined,
    myNote: me ? me.currentNote : undefined,
    myPickCount: room.currentVibe ? room.currentVibe.pick_count : undefined,
    submissions: showSubmissions ? room.submissions : undefined,
    lastRoundWinner: room.phase === "round-result" || room.phase === "game-over" ? room.lastRoundWinner : undefined,
    winnerId: room.phase === "game-over" ? room.winnerId : undefined,
  };
}

// ---------- action handlers (mutate `room` in place, return an error string or null) ----------

function actionStartGame(room, playerId) {
  if (playerId !== room.hostId) return "Only the host can start the game.";
  if (room.phase !== "lobby") return "Game already started.";
  if (room.players.length < 3) return "Need at least 3 players to start.";

  if (room.settings.winCondition.type === "rounds" && !room.settings.winCondition.target) {
    room.settings.winCondition.target = room.players.length * 3;
  }

  const decks = buildDecks(room.settings.packKeys);
  const cardsNeeded = room.players.length * HAND_SIZE;
  if (decks.replyDeck.length < cardsNeeded) {
    return `Not enough Reply Cards in the selected packs for ${room.players.length} players. Add another pack.`;
  }

  room.vibeDeck = decks.vibeDeck;
  room.replyDeck = decks.replyDeck;
  room.vibeDiscard = [];
  room.replyDiscard = [];
  room.roundNumber = 1;
  room.judgeIndex = Math.floor(Math.random() * room.players.length);

  room.players.forEach((p) => {
    p.aura = 0;
    p.hand = [];
    p.lastShownMemeIds = undefined;
    refillHand(room, p, HAND_SIZE);
  });

  startVibeChoiceForJudge(room);
  return null;
}

function startVibeChoiceForJudge(room) {
  const choices = [];
  for (let i = 0; i < 3; i++) {
    const card = drawVibeCard(room);
    if (card) choices.push(card);
  }
  room.vibeChoices = choices;
  room.currentVibe = null;
  room.submissions = [];
  room.phase = "vibe-choice";
}

function actionChooseVibe(room, playerId, payload) {
  const judge = room.players[room.judgeIndex];
  if (!judge || judge.id !== playerId) return "Only the judge can pick the Vibe Card.";
  if (room.phase !== "vibe-choice") return "Not choosing a Vibe Card right now.";
  const idx = payload && payload.chosenIndex;
  const chosen = room.vibeChoices[idx];
  if (!chosen) return "Invalid choice.";

  const rest = room.vibeChoices.filter((_, i) => i !== idx);
  room.vibeDeck = shuffle(room.vibeDeck.concat(rest));
  room.currentVibe = chosen;
  room.vibeChoices = [];
  room.submissions = [];

  room.players.forEach((p) => {
    if (p.id === judge.id) return;
    const visible = getVisibleHand(room, p, chosen);
    p.currentOptions = visible.cards;
    p.currentBorrowedIds = visible.borrowedIds;
    p.currentNote = visible.note;
  });

  room.phase = "submitting";
  return null;
}

function actionSubmitCards(room, playerId, payload) {
  if (room.phase !== "submitting") return "Not accepting submissions right now.";
  const judge = room.players[room.judgeIndex];
  if (judge && judge.id === playerId) return "The judge doesn't submit a card.";
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return "Player not found in this room.";
  if (room.submissions.some((s) => s.playerId === playerId)) return "Already submitted this round.";

  const selectedIds = (payload && payload.selectedIds) || [];
  const blankTexts = (payload && payload.blankTexts) || {};
  const vibe = room.currentVibe;
  if (selectedIds.length !== vibe.pick_count) return "Wrong number of cards selected.";

  const options = player.currentOptions || player.hand;
  const chosenCards = [];
  for (const id of selectedIds) {
    const card = options.find((c) => c.id === id) || player.hand.find((c) => c.id === id);
    if (!card) return "Selected a card that isn't in your hand.";
    const isBlank = card.text === BLANK_CARD;
    const text = isBlank ? (blankTexts[id] || "").trim() : card.text;
    if (isBlank && !text) return "Blank card needs an answer.";
    chosenCards.push({ id: card.id, text, isBlank, gifQuery: card.gifQuery, pack: card.pack });
  }

  player.hand = player.hand.filter((c) => !selectedIds.includes(c.id));
  chosenCards.forEach((c) => {
    if (!c.isBlank) room.replyDiscard.push({ id: c.id, text: c.text, gifQuery: c.gifQuery, pack: c.pack });
  });

  const unusedBorrowed = (player.currentBorrowedIds || []).filter((id) => !selectedIds.includes(id));
  if (unusedBorrowed.length > 0) {
    const returned = player.hand.filter((c) => unusedBorrowed.includes(c.id));
    player.hand = player.hand.filter((c) => !unusedBorrowed.includes(c.id));
    room.replyDeck = shuffle(room.replyDeck.concat(returned));
  }
  player.currentOptions = undefined;
  player.currentBorrowedIds = undefined;
  player.currentNote = undefined;

  room.submissions.push({ playerId, cards: chosenCards });

  const expected = room.players.length - 1;
  if (room.submissions.length >= expected) {
    room.submissions = shuffle(room.submissions);
    room.phase = "judging";
  }
  return null;
}

function actionPickWinner(room, playerId, payload) {
  const judge = room.players[room.judgeIndex];
  if (!judge || judge.id !== playerId) return "Only the judge can pick the winner.";
  if (room.phase !== "judging") return "Not judging right now.";

  const winningPlayerId = payload && payload.winningPlayerId;
  const sub = room.submissions.find((s) => s.playerId === winningPlayerId);
  if (!sub) return "Invalid submission.";

  const winner = room.players.find((p) => p.id === winningPlayerId);
  winner.aura += 1;
  if (room.currentVibe) room.vibeDiscard.push(room.currentVibe);
  room.lastRoundWinner = { playerId: winningPlayerId, name: winner.name, cards: sub.cards };

  room.players.forEach((p) => refillHand(room, p, HAND_SIZE));
  room.phase = "round-result";
  return null;
}

function actionNextRound(room, playerId) {
  if (playerId !== room.hostId) return "Only the host can advance the round.";
  if (room.phase !== "round-result") return "Round hasn't finished yet.";

  if (checkWinCondition(room.players, room.settings.winCondition, room.roundNumber)) {
    const winner = room.players.reduce((a, b) => (b.aura > a.aura ? b : a));
    room.winnerId = winner.id;
    room.phase = "game-over";
    return null;
  }

  room.judgeIndex = (room.judgeIndex + 1) % room.players.length;
  room.roundNumber += 1;
  room.lastRoundWinner = null;
  startVibeChoiceForJudge(room);
  return null;
}

function actionPlayAgain(room, playerId) {
  if (playerId !== room.hostId) return "Only the host can restart the game.";
  if (room.phase !== "game-over") return "Game isn't over yet.";

  const decks = buildDecks(room.settings.packKeys);
  room.vibeDeck = decks.vibeDeck;
  room.replyDeck = decks.replyDeck;
  room.vibeDiscard = [];
  room.replyDiscard = [];
  room.roundNumber = 1;
  room.judgeIndex = Math.floor(Math.random() * room.players.length);
  room.winnerId = undefined;
  room.lastRoundWinner = null;

  room.players.forEach((p) => {
    p.aura = 0;
    p.hand = [];
    p.lastShownMemeIds = undefined;
    refillHand(room, p, HAND_SIZE);
  });

  startVibeChoiceForJudge(room);
  return null;
}

const ACTIONS = {
  "start-game": actionStartGame,
  "choose-vibe": actionChooseVibe,
  "submit-cards": actionSubmitCards,
  "pick-winner": actionPickWinner,
  "next-round": actionNextRound,
  "play-again": actionPlayAgain,
};

// ---------- HTTP entry point ----------

exports.handler = async (event) => {
  try {
    if (event.httpMethod === "GET") {
      const { code, playerId } = event.queryStringParameters || {};
      const room = await loadRoom(code);
      if (!room) return json(404, { error: "Room not found." });
      return json(200, { room: sanitizeRoomForPlayer(room, playerId) });
    }

    if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed." });

    const body = JSON.parse(event.body || "{}");

    if (body.op === "create") {
      const defaultPackKeys = Object.keys(PACKS).filter((k) => !PACKS[k].ageGated);
      const settings = body.settings || { packKeys: defaultPackKeys, afterDarkOn: false, winCondition: { type: "aura7" } };
      const hostId = generateId();
      let code = generateRoomCode();
      while (await loadRoom(code)) code = generateRoomCode(); // vanishingly rare collision retry

      const room = {
        code,
        hostId,
        phase: "lobby",
        players: [{ id: hostId, name: body.hostName || "Host", isHost: true, aura: 0, hand: [] }],
        settings,
        judgeIndex: 0,
        roundNumber: 1,
        vibeDeck: [],
        replyDeck: [],
        vibeDiscard: [],
        replyDiscard: [],
        vibeChoices: [],
        currentVibe: null,
        submissions: [],
        lastRoundWinner: null,
        version: 0,
      };
      await saveRoom(room);
      return json(200, { roomCode: code, playerId: hostId, room: sanitizeRoomForPlayer(room, hostId) });
    }

    if (body.op === "join") {
      const room = await loadRoom(body.roomCode);
      if (!room) return json(404, { error: "Room not found." });
      if (room.phase !== "lobby") return json(409, { error: "This game has already started." });
      if (room.players.length >= MAX_PLAYERS) return json(409, { error: "Room is full (4 players max)." });

      const playerId = generateId();
      room.players.push({ id: playerId, name: body.name || "Player", isHost: false, aura: 0, hand: [] });
      await saveRoom(room);
      return json(200, { playerId, room: sanitizeRoomForPlayer(room, playerId) });
    }

    if (body.op === "action") {
      const room = await loadRoom(body.roomCode);
      if (!room) return json(404, { error: "Room not found." });
      const handler = ACTIONS[body.action];
      if (!handler) return json(400, { error: "Unknown action." });

      const err = handler(room, body.playerId, body.payload);
      if (err) return json(409, { error: err });

      await saveRoom(room);
      return json(200, { room: sanitizeRoomForPlayer(room, body.playerId) });
    }

    return json(400, { error: "Unknown operation." });
  } catch (e) {
    return json(500, { error: "Server error: " + e.message });
  }
};
