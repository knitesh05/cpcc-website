/*
 * Zeta Prep YouTube configuration
 * Update this file when Zeta Prep adds, removes, or reorders videos. Keep the
 * videoIds in the same order as the YouTube playlist. Titles are requested
 * from YouTube at runtime, so this file never contains made-up video titles.
 */
const zetaPrepCourses = {
    "9th": [
        { subject: "Mathematics", playlistId: "PLdRAQvUXqcLA", playlistTitle: "9th Mathematics 2027", videoIds: ["NXCcxogQW6Q", "WzibgJNSST4", "tBljakF3U04", "CxHY7yP5zwo", "_ynDQ51pQMs", "1gjM4X2smLI", "6y0Jhc-8pO0", "eLx_BIZMSO0"] },
        { subject: "Science", playlistId: "PLVwk27zhrXac", playlistTitle: "9th Science CG Board 27", videoIds: ["zCW1m1FqG-U"] }
    ],
    "10th": [
        { subject: "Mathematics", playlistId: "PLWC5mM5eL4fM", playlistTitle: "CG Board 10th Maths 2027", videoIds: ["vKOgXwBREr8", "HdTwbkH8cQs"] },
        { subject: "Science", playlistId: "PLHy5Tz62rXUg", playlistTitle: "CG Board 10th Science", videoIds: ["txjjUwlTkLU", "Bzr4bbIljiU", "4TBcvOqLykU", "yknJA9-5Ky0"] }
    ],
    "12th-science": [
        { subject: "Mathematics", playlistId: "PLauuPJkkxtgM", playlistTitle: "CG Board 12th Maths 27", videoIds: ["iyCSQF9X0Yw", "2UDtCklRxHI", "rxQ3snyvyF0", "AJI0rApAXR4"] },
        { subject: "Biology", playlistId: "PLFzMYaoObYWA", playlistTitle: "12th Biology CG Board", videoIds: ["4ydtCGFfNuc", "TVwxoN3Lxco", "gbAttq1dsCc", "OXpeQcO7uq8"] },
        { subject: "Physics", playlistId: null, playlistTitle: "Physics playlist coming soon", videoIds: [] },
        { subject: "Chemistry", playlistId: "PLCOMsWYc8VRQ", playlistTitle: "CG Board 12th Chemistry 2027", videoIds: ["UtxyFXTF7wM", "dMbMgpXAyHc", "7Kiekwd4WI8", "kdLqbGSKFJY", "u2-ay5Hc6gY"] }
    ],
    "12th-commerce": [
        { subject: "Account", playlistId: "PLFleda6UH0rY", playlistTitle: "Account 12th CG Board", videoIds: ["8jMklX0Aovo", "6fycBq5E1Ig"] }
    ]
};

/* Titles captured from the public Zeta Prep playlists on 6 September 2026. */
const zetaPrepVideoTitles = {
    "NXCcxogQW6Q": "Class 9th Maths CG Board | Chapter 1 Part 2 | History of Mathematics | Complete Explanation",
    "WzibgJNSST4": "CG Board Class 9th | Chapter 1 | Exercise 1.1, 1.2, 1.3, 1.4, 1.5 | History of Mathematics",
    "tBljakF3U04": "Class 9 Mathematics CG Board | Real Number | Exercise 2.1 | Number System | One Shot",
    "CxHY7yP5zwo": "Class 9 Mathematics CG Board | Chapter 2 – Real Numbers | Part 2 | Exercise 2.2 & Examples",
    "_ynDQ51pQMs": "Class 9 Maths CG Board | Chapter 3 | Exponents | Exercise 3.1 & 3.2 Complete Solution",
    "1gjM4X2smLI": "Class 9 Maths CG Board Chapter 6 | Playing with Numbers | Exercise 6.1",
    "6y0Jhc-8pO0": "Class 9th CG Board Maths | Chapter 6 | Exercise 6.2 | Complete Solution",
    "eLx_BIZMSO0": "Class 9th CG Board Maths | Chapter 5 Linear Equation in One Variable | One Shot",
    "zCW1m1FqG-U": "CG Board Class 9th Science | Chapter 2 | Matter, Nature and Behavior | Part 1",
    "vKOgXwBREr8": "CG Board Polynomials Class 10 | Complete Solution",
    "HdTwbkH8cQs": "CG Board Class 10 Maths | Chapter 1 | Polynomial Exercise 3 and 4",
    "txjjUwlTkLU": "CG Board Class 10 Science | Acid Base Salt | Part 1 | Easy Explanation",
    "Bzr4bbIljiU": "Class 10 CG Board Science | Chapter 3 Heat & Temperature | Exam Ready One Shot",
    "4TBcvOqLykU": "Class 10 Science CG Board | Chapter 7 | Life Processes | Nutrition, Photosynthesis & Digestion",
    "yknJA9-5Ky0": "Class 10th CG Board Science | Chapter 7 Life Process | Blood & Heart | One Shot",
    "iyCSQF9X0Yw": "CG Board Class 12 Maths | Chapter 1 Relation Complete Solution | One Shot Revision | Board Exam 2027",
    "2UDtCklRxHI": "Function Part 1 | Class 12 Maths CG Board 2027 | Chapter 1 | Complete Explanation",
    "rxQ3snyvyF0": "Function Part 2 | Composition of Function & Inverse Function | Class 12 Maths CG Board 2027",
    "AJI0rApAXR4": "Class 12 CG Board Maths | Continuity Complete Concept | Important Questions | Live Class 2026-27",
    "UtxyFXTF7wM": "Solution Chemistry Class 12th CG Board | Chapter 1 | Complete Theory | Part 1",
    "dMbMgpXAyHc": "CG Board 12th Chemistry | Solution | Chapter 1 | Part 2 | Easy Explanation",
    "7Kiekwd4WI8": "Class 12 CG Board | Chapter 1 | Solution Chemistry | Colligative Properties Part 3 | One Shot",
    "kdLqbGSKFJY": "Class 12th CG Board | Electrochemistry One Shot | Chapter 2 Chemistry | Complete Theory + All Formula",
    "u2-ay5Hc6gY": "Class 12 Chemistry CG Board | IUPAC of Coordination Compounds | One Shot",
    "4ydtCGFfNuc": "CG Board Class 12 Biology | Chapter 1 Part 1 | Reproduction & Types of Asexual Reproduction",
    "TVwxoN3Lxco": "Class 12 Biology CG Board | Chapter 1 | Male Reproductive System",
    "gbAttq1dsCc": "Class 12th CG Board Biology | Female Reproductive System | Complete Theory Revision",
    "OXpeQcO7uq8": "Class 12 Biology CG Board | Gametogenesis | Chapter 1 Part 4 | Spermatogenesis & Oogenesis",
    "8jMklX0Aovo": "Class 12 Accountancy | Chapter 1 Part 2 | Accounting for Partnership Firm | CG Board",
    "6fycBq5E1Ig": "CG Board Class 12 Accountancy | Chapter 1 Part 1 | Accounting for Partnership Firm"
};

if (typeof window !== "undefined") {
    window.zetaPrepCourses = zetaPrepCourses;
    window.zetaPrepVideoTitles = zetaPrepVideoTitles;
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { zetaPrepCourses, zetaPrepVideoTitles };
}
