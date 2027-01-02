/* ============================================================
   EDIT THIS FILE to change what the website says.
   Nothing here needs design or layout changes.
   ============================================================ */
const SITE = {
  applyUrl: "https://www.hookemhacks.com/apply",
  email: "team@hookemhacks.com",
  dates: "Feb 27–28, 2027",
  place: "UT Austin",

  // Pops up when someone hovers the tower
  about: {
    title: "About us",
    text: "Hook 'Em Hacks is UT Austin's AI hackathon, for anyone curious about intelligence. Every major and every school is welcome.",
    points: [
      ["Hack", "Spend a weekend building with agents, vision, language and applied ML."],
      ["Learn", "Workshops and mentors from research labs and industry."],
      ["Connect", "Meet a community of Longhorns who like to build."]
    ]
  },

  // Exactly 5 lanterns, left to right
  tracks: [
    { name: "Agents",   text: "Autonomous tools that plan, call APIs and get work done for someone." },
    { name: "Vision",   text: "Models that see, from accessibility tools to computer vision across campus." },
    { name: "Language", text: "Chat, search and writing tools built on LLMs." },
    { name: "Impact",   text: "Applied ML for health, climate and education, in Austin and beyond." },
    { name: "Mix it up", text: "Can't choose? Build one project that spans several tracks." }
  ],

  // Exactly 8 signs, from the top of the stairs to the bottom
  scheduleNote: "Draft times",      // set to "" once the times are final
  schedule: [
    { time: "Sat 9:00 AM",  what: "Check-in" },
    { time: "Sat 10:30 AM", what: "Opening" },
    { time: "Sat 12:00 PM", what: "Hacking starts" },
    { time: "Sat 2:00 PM",  what: "Workshops" },
    { time: "Sat 6:00 PM",  what: "Dinner" },
    { time: "Sun 12:00 PM", what: "Hacking ends" },
    { time: "Sun 1:00 PM",  what: "Demos + judging" },
    { time: "Sun 4:00 PM",  what: "Awards" }
  ],

  // Up to 5 questions fit on the board
  faq: [
    { q: "When and where is it?",  a: "February 27–28, 2027, at UT Austin." },
    { q: "Who can participate?",   a: "Any student, from any major or school. You don't need AI experience." },
    { q: "How much does it cost?", a: "Nothing. Food, swag, workshops and mentorship are all free." },
    { q: "Do I need a team?",      a: "No. Teams can have up to four people, and if you come solo you can find teammates at kickoff." },
    { q: "What should I bring?",   a: "A laptop and a charger. An idea is optional." }
  ],

  // The first 3 go in the drone circles, the next 6 on the market signs.
  // Any after that appear in a row at the bottom of the page.
  // logo: a transparent PNG or SVG in white, e.g. "/2027/img/logos/citadel.svg"
  sponsors: [
    { name: "Citadel", logo: "", url: "" },
    { name: "AT&T",    logo: "", url: "" }
  ],

  // Exactly 10 people, left to right. photo: a cut-out face, transparent PNG,
  // cropped just below the chin, e.g. "team/priscilla.png"
  team: [
    { name: "Priscilla", role: "President", photo: "" },
    { name: "", role: "", photo: "" },
    { name: "", role: "", photo: "" },
    { name: "", role: "", photo: "" },
    { name: "", role: "", photo: "" },
    { name: "", role: "", photo: "" },
    { name: "", role: "", photo: "" },
    { name: "", role: "", photo: "" },
    { name: "", role: "", photo: "" },
    { name: "", role: "", photo: "" }
  ]
};
