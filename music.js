// Say Less — background music, shared by local and online modes. Adds a small
// floating toggle button; respects the browser's autoplay-with-sound restriction
// by retrying playback on the first user interaction, and remembers the player's
// mute preference across page loads/mode switches via localStorage.

(function () {
  const STORAGE_KEY = "say-less-music-muted";

  const audio = new Audio("assets/audio/lobby-at-dusk.mp3");
  audio.loop = true;
  audio.volume = 0.35;
  window.__sayLessMusic = audio; // exposed for debugging

  let muted = localStorage.getItem(STORAGE_KEY) === "1";

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "music-toggle";
  btn.setAttribute("aria-label", "Toggle background music");

  function updateButton() {
    btn.textContent = muted ? "🔇" : "🔊";
  }

  function tryPlay() {
    if (muted) return;
    audio.play().catch(() => {
      // Blocked by the browser's autoplay policy — will retry on first interaction.
    });
  }

  updateButton();
  btn.addEventListener("click", () => {
    muted = !muted;
    localStorage.setItem(STORAGE_KEY, muted ? "1" : "0");
    updateButton();
    if (muted) audio.pause();
    else tryPlay();
  });

  document.addEventListener("DOMContentLoaded", () => {
    document.body.appendChild(btn);
  });

  tryPlay();
  const resumeOnInteraction = () => tryPlay();
  document.addEventListener("click", resumeOnInteraction, { once: true });
  document.addEventListener("keydown", resumeOnInteraction, { once: true });
  document.addEventListener("touchstart", resumeOnInteraction, { once: true });
})();
