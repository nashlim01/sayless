// Say Less — card data, transcribed from say-less-game-design.md
// tone: mild | spicy | nsfw

const PACKS = {
  base: {
    label: "Base Pack",
    color: "#3b82f6",
    ageGated: false,
    vibes: [
      { text: "Nobody puts ____ in the corner.", pick_count: 1, tone: "mild" },
      { text: "My therapist says I need to work on ____.", pick_count: 1, tone: "mild" },
      { text: "Breaking news: local man arrested for ____.", pick_count: 1, tone: "mild" },
      { text: "The secret ingredient is ____.", pick_count: 1, tone: "mild" },
      { text: "What's the one thing that ruins a first date? ____.", pick_count: 1, tone: "mild" },
      { text: "I got fired because of ____.", pick_count: 1, tone: "mild" },
      { text: "Studies show that ____ causes cancer.", pick_count: 1, tone: "mild" },
      { text: "My last text message was about ____, and the reply I got was ____.", pick_count: 2, tone: "mild" },
      { text: "The new Netflix show is just ____ for 8 episodes.", pick_count: 1, tone: "mild" },
      { text: "What did I bring to the potluck? ____.", pick_count: 1, tone: "mild" },
      { text: "Grandma's secret to a long life: ____.", pick_count: 1, tone: "mild" },
      { text: "The real reason dinosaurs went extinct: ____.", pick_count: 1, tone: "mild" },
      { text: "My browser history would confuse a detective because of ____.", pick_count: 1, tone: "mild" },
      { text: "The group project was ruined by ____.", pick_count: 1, tone: "mild" },
      { text: "In 2050, school will be replaced entirely by ____.", pick_count: 1, tone: "mild" },
    ],
    replies: [
      "A raccoon with a briefcase", "Emotional damage", "My landlord", "A TED Talk nobody asked for",
      "Three unpaid interns", "Existential dread with a side of fries", "My mother-in-law's opinion",
      "A suspicious amount of confidence", "Government cheese", "That one uncle at every wedding",
      "A group chat that's just memes now", "My browser's 47 open tabs", "A parking ticket I definitely deserved",
      "Karma, but delayed", "An unhinged Yelp review", "My gym membership I never use",
      "A crying baby on a 14-hour flight", "The audacity", "A guy named Gary", "Vibes, purely vibes",
    ],
  },

  brainrot: {
    label: "Internet Brainrot",
    color: "#22c55e",
    ageGated: false,
    vibes: [
      { text: "POV: you just walked in on ____.", pick_count: 1, tone: "mild" },
      { text: "The algorithm has decided my whole personality is ____.", pick_count: 1, tone: "mild" },
      { text: "Not me ____ at 3am again.", pick_count: 1, tone: "mild" },
      { text: "Bro really said \"____\" and thought it was normal.", pick_count: 1, tone: "mild" },
      { text: "The group chat went silent after someone sent ____.", pick_count: 1, tone: "mild" },
      { text: "New sigma rule: never trust ____.", pick_count: 1, tone: "mild" },
      { text: "This is your sign to stop ____.", pick_count: 1, tone: "mild" },
      { text: "Rating my ex a 2/10 because of ____, but a 10/10 for ____.", pick_count: 2, tone: "spicy" },
      { text: "Skibidi ____ has entered the chat.", pick_count: 1, tone: "mild" },
      { text: "Tell me you're chronically online without telling me you're chronically online: ____.", pick_count: 1, tone: "mild" },
    ],
    replies: [
      "Rizzing up a Roomba", "A guy explaining crypto unprompted", "My FYP knowing too much",
      "Unsolicited npc dialogue", "A red flag wearing a trench coat", "That one cousin who does MLM",
      "Gaslighting, but make it aesthetic", "A suspiciously specific ad", "Beige flag behavior",
      "Doing it for the plot", "My phone screen time report", "A guy who peaked in Year 11",
      "Delulu is not the solulu (it actually was)", "Main character syndrome, terminal stage",
      "A TikTok \"storytime\" with no story",
    ],
  },

  corporate: {
    label: "Corporate Cringe",
    color: "#eab308",
    ageGated: false,
    vibes: [
      { text: "Per my last email, ____.", pick_count: 1, tone: "mild" },
      { text: "The real reason the meeting could've been an email: ____.", pick_count: 1, tone: "mild" },
      { text: "HR wants to have a quick word about ____.", pick_count: 1, tone: "mild" },
      { text: "My LinkedIn post about ____ got 400 likes and I don't know why.", pick_count: 1, tone: "mild" },
      { text: "The Q3 roadmap was derailed entirely by ____.", pick_count: 1, tone: "mild" },
      { text: "My manager's \"open door policy\" ends the moment I mention ____.", pick_count: 1, tone: "mild" },
      { text: "Team building day: forced into ____.", pick_count: 1, tone: "mild" },
      { text: "The real KPI nobody talks about: ____.", pick_count: 1, tone: "mild" },
    ],
    replies: [
      "A \"quick sync\" that lasted two hours", "Someone \"circling back\" for the fourth time",
      "Reply-all apocalypse", "A LinkedIn influencer's 3am epiphany", "Unlimited PTO nobody takes",
      "A trust fall gone wrong", "My out-of-office auto-reply, permanently on", "\"Let's take this offline\"",
      "A performance review written by ChatGPT", "Someone's \"personal brand\"",
      "Synergy (nobody knows what it means)", "An intern who's clearly the smartest person in the room",
    ],
  },

  malaysia: {
    label: "Malaysia Local",
    color: "#ef4444",
    ageGated: false,
    vibes: [
      { text: "Confirm and final lah, ____.", pick_count: 1, tone: "mild" },
      { text: "Why the durian smell like ____.", pick_count: 1, tone: "mild" },
      { text: "Auntie at the pasar asked me ____ before even greeting me.", pick_count: 1, tone: "mild" },
      { text: "The real reason for the traffic jam: ____.", pick_count: 1, tone: "mild" },
      { text: "Mixed rice (nasi campur) hits different because of ____.", pick_count: 1, tone: "mild" },
      { text: "My relative's WhatsApp forward today was about ____.", pick_count: 1, tone: "mild" },
      { text: "CNY ang pow got cut short because of ____.", pick_count: 1, tone: "mild" },
    ],
    replies: [
      "A ghost story from three states away", "\"Wah, so fat already\" from your favorite auntie",
      "Roti canai philosophy at 2am", "A durian that's clearly personally offended",
      "Traffic jam caused entirely by a double-parked Kancil", "Uncle who \"knows a guy\"",
      "A WhatsApp forward with 12 exclamation marks", "\"Can or not\" energy",
      "Teh tarik-fueled life advice", "A queue that somehow has no logic",
    ],
  },

  memes: {
    label: "Meme Machine",
    color: "#06b6d4",
    ageGated: false,
    vibes: [
      { text: "My face when ____.", pick_count: 1, tone: "mild" },
      { text: "POV: the whole group chat just saw ____.", pick_count: 1, tone: "mild" },
      { text: "Before coffee I'm ____, after coffee I'm ____.", pick_count: 2, tone: "mild" },
      { text: "The energy I bring to a 9am meeting: ____.", pick_count: 1, tone: "mild" },
      { text: "When the waiter asks if everything's okay: ____.", pick_count: 1, tone: "mild" },
      { text: "My reaction to my own bank balance: ____.", pick_count: 1, tone: "mild" },
      { text: "That's a ____ from me, dawg.", pick_count: 1, tone: "mild" },
      { text: "The plan was simple, until ____ happened.", pick_count: 1, tone: "mild" },
      { text: "When someone says \"we need to talk\": ____.", pick_count: 1, tone: "mild" },
      { text: "My brain during the exam: ____.", pick_count: 1, tone: "mild" },
    ],
    replies: [
      { text: "Distracted Boyfriend", gifQuery: "distracted boyfriend meme" },
      { text: "Woman Yelling at a Cat", gifQuery: "woman yelling at cat meme" },
      { text: "This Is Fine (dog in a burning room)", gifQuery: "this is fine dog fire meme" },
      { text: "Surprised Pikachu", gifQuery: "surprised pikachu meme" },
      { text: "Drake Disapproving, then Approving", gifQuery: "drake hotline bling meme" },
      { text: "Success Kid's fist pump", gifQuery: "success kid meme" },
      { text: "Expanding Brain, galaxy tier", gifQuery: "expanding brain meme" },
      { text: "Roll Safe tapping his temple", gifQuery: "roll safe meme" },
      { text: "Screaming Crying Throwing Up", gifQuery: "screaming crying throwing up meme" },
      { text: "Mind. Blown.", gifQuery: "mind blown meme" },
      { text: "The Rock raising an eyebrow", gifQuery: "the rock eyebrow raise meme" },
      { text: "Michael Jackson eating popcorn", gifQuery: "michael jackson popcorn meme" },
      { text: "Side-eyeing Chloe", gifQuery: "side eye chloe meme" },
      { text: "Sweating guy at the keyboard", gifQuery: "sweating guy meme" },
      { text: "Mocking Spongebob voice", gifQuery: "mocking spongebob meme" },
      { text: "Confused Math Lady", gifQuery: "confused math lady meme" },
      { text: "Ancient Aliens guy's hair", gifQuery: "ancient aliens guy meme" },
      { text: "Gru's plan, 4th panel twist", gifQuery: "gru plan meme" },
      { text: "Two Buttons, sweating over the choice", gifQuery: "two buttons meme" },
      { text: "Change My Mind guy at the table", gifQuery: "change my mind meme" },
    ],
  },

  afterdark: {
    label: "After Dark",
    color: "#a21caf",
    ageGated: true,
    vibes: [
      { text: "The real reason we broke up: ____.", pick_count: 1, tone: "spicy" },
      { text: "Nobody tells you that adulthood is just ____ and pretending you're fine.", pick_count: 1, tone: "spicy" },
      { text: "My situationship ended because of ____, and started again because of ____.", pick_count: 2, tone: "spicy" },
      { text: "Things not to bring up on a first date: ____.", pick_count: 1, tone: "spicy" },
      { text: "The walk of shame is worse when there's ____.", pick_count: 1, tone: "spicy" },
      { text: "My ex's new partner is basically ____.", pick_count: 1, tone: "spicy" },
      { text: "The group chat got weird after someone admitted to ____.", pick_count: 1, tone: "spicy" },
      { text: "Rate my hookup story: ruined entirely by ____.", pick_count: 1, tone: "nsfw" },
      { text: "What's in my nightstand drawer: ____.", pick_count: 1, tone: "nsfw" },
      { text: "The real reason the hotel room smelled like ____.", pick_count: 1, tone: "nsfw" },
      { text: "My therapist's face when I mentioned ____.", pick_count: 1, tone: "spicy" },
      { text: "Red flag I ignored for way too long: ____.", pick_count: 1, tone: "spicy" },
      { text: "Things that should stay in Vegas: ____.", pick_count: 1, tone: "nsfw" },
      { text: "The one thing that'll end a situationship instantly: ____.", pick_count: 1, tone: "spicy" },
    ],
    replies: [
      "Commitment issues wearing cologne", "A situationship with no title and too many feelings",
      "An ex who still likes every Instagram story", "Daddy issues, undiagnosed",
      "A \"we need to talk\" text at 1am", "Emotional unavailability, bottled and sold as confidence",
      "A one-night stand who left socks behind", "Too much eye contact during an argument",
      "A love language that's just chaos", "An ex's mom who still texts me",
      "A situationship that ghosted then reappeared during Mercury retrograde", "Whatever that noise was",
      "A hickey in a very inconvenient location", "My search history I will take to the grave",
      "A situationship built entirely on late-night texts", "Something borrowed, something regretted",
      "A \"u up?\" text with real emotional stakes", "That thing we don't talk about",
      "A dating app bio that was clearly a lie", "Aftercare, or the complete lack of it",
    ],
  },
};

const BLANK_CARD = "__BLANK__"; // sentinel for the write-your-own Reply Card
const BLANK_CARD_RATIO = 0.04; // ~4% of the reply deck becomes blank cards

function buildDecks(selectedPackKeys) {
  let vibeDeck = [];
  let replyDeck = [];

  selectedPackKeys.forEach((key) => {
    const pack = PACKS[key];
    if (!pack) return;
    pack.vibes.forEach((v, i) =>
      vibeDeck.push({ id: `${key}-V-${i}`, pack: key, ...v })
    );
    pack.replies.forEach((reply, i) => {
      const isObj = typeof reply === "object";
      replyDeck.push({
        id: `${key}-R-${i}`,
        pack: key,
        text: isObj ? reply.text : reply,
        gifQuery: isObj ? reply.gifQuery : undefined,
        tone: "mild",
      });
    });
  });

  const blankCount = Math.max(2, Math.round(replyDeck.length * BLANK_CARD_RATIO));
  for (let i = 0; i < blankCount; i++) {
    replyDeck.push({ id: `blank-${i}`, pack: "blank", text: BLANK_CARD, tone: "mild" });
  }

  return { vibeDeck: shuffle(vibeDeck), replyDeck: shuffle(replyDeck) };
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Dual-mode export: no-op in the browser (module is undefined there), lets the
// Netlify functions `require("../cards.js")` the exact same pack data/helpers.
if (typeof module !== "undefined" && module.exports) {
  module.exports = { PACKS, BLANK_CARD, BLANK_CARD_RATIO, buildDecks, shuffle };
}
