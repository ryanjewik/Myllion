// The words, colors and music. The drawing is in scenery.ts.

/** Landmarks in order, by the score that puts the bats right on top of them. scenery.ts draws them at these spots. */
export const PLACES = {
  congress: { at: 0, name: "Congress Bridge" },
  sixth: { at: 128, name: "Sixth Street" },
  tradition: { at: 175, name: "Tradition on Rio" },
  tower: { at: 217, name: "the UT Tower" },
  stadium: { at: 271, name: "the stadium" },
  allday: { at: 323, name: "Allday Pizza" },
  d10: { at: 368, name: "D/10 Tacos" },
  benLynns: { at: 417, name: "Ben & Lynn's" },
  asianFusion: { at: 466, name: "1618 Asian Fusion" },
  wall: { at: 515, name: "the mwah wall" },
  zilker: { at: 563, name: "Barton Springs" },
  bonnell: { at: 624, name: "Mount Bonnell" },
  bridge360: { at: 685, name: "the 360 Bridge" },
};

/** The last place reached. A landmark counts from slightly before its middle. */
export const placeAt = (score: number) => Object.values(PLACES).findLast(({ at }) => score >= at - 20)?.name;

/** "the stadium" -> "Stadium" */
export const signFor = (score: number) => placeAt(score)?.replace(/^the /, "").replace(/^./, (c) => c.toUpperCase());

export const austin = {
  title: "Myllion.io",
  tagline: "The rarer your answer, the farther you fly.",
  distance: (score: number) => `${(score / 70).toFixed(1)} miles out`,
  tiers: { common: "Tourist", clever: "Stuck on I-35", uncommon: "Local", rare: "Old Austin", deep: "Keep it weird", one: "Deep in the heart" },
  missed: "Hung upside down",
  colors: { panel: "#2b1650", ink: "#fff1dc", soft: "#d3b5dc", edge: "#ff8f5a", shade: "#150a2e", accent: "#ff7a4d", onAccent: "#2b1650", title: "#fff0b8", titleShade: "#6a1f5e" },
  /** Notes separated by spaces: "A4" plays, "-" holds the last note, "." is silence. */
  tune: {
    step: 0.17, // seconds
    lead: "G4 - A#4 B4 - D5 E5 - D5 B4 - . G4 - B4 D5 - E5 F5 - E5 D5 - . C5 - D5 E5 - G5 A5 - G5 E5 - . G4 - B4 D5 - B4 A4 - F4 G4 - .",
    bass: "G2 - G2 B2 - B2 D3 - D3 E3 - D3 G2 - G2 B2 - B2 D3 - D3 F3 - D3 C3 - C3 E3 - E3 G3 - G3 A3 - G3 G2 - G2 B2 - B2 D3 - C3 G2 - .",
  },
  /**
   * "Texas Fight", from Walter Hunnicutt's 1923 handwritten score. Plays once on the results screen.
   * "F4:3" holds a note for three steps. Each line of the lead is one line of the lyrics.
   */
  fightSong: {
    step: 0.105, // a sixteenth note
    lead: `
      F4:2 Bb4:2 F4 Bb4 D5:2 Bb4 D5  F5:6 E5:2  F5:2 F#5:2 G5:2 G#5:2  A5:2 .:2
      F4:3 F4 Bb4:12  F4:3 Bb4 D5:12  Bb4:2 A4:2 G4:2 Bb4:4 G4:2 Bb4:4 G4:4 F4:12
      F4:3 F4 Bb4:12  F4:3 Bb4 D5:12  Bb4:3 A4 G4:2 C5:4 B4:2 C5:4 D5:4 C5:12
      Bb4:3 D5 F5:8  D5:4 Bb4:4 F4:12  Bb4:2 A4:2 G4:2 Bb4:6 C5:4 C#5:4 D5:10  F4 G4 A4 Bb4 C5 C#5
      D5:8 D5:6  Bb4:2 C5:4 Bb4:4 F4:4  F4:2 F#4:2 G4:2 Bb4:4 G4:2 Bb4:4 C5:4 Bb4:8  Bb4:2 .:2 Bb4:2 .:2`,
    bass: `
      .:2 Bb2:4 F2:4  F2:4 C3:4  F2:4 C3:4  F2:4 .:4
      Bb2:4 F2:4 Bb2:4 F2:4  Bb2:4 F2:4 Bb2:4 F2:4  Eb3:4 Bb2:4 Eb3:4 Bb2:4  F2:4 C3:4 F2:4 C3:4
      Bb2:4 F2:4 Bb2:4 F2:4  Bb2:4 F2:4 Bb2:4 F2:4  C3:4 G2:4 C3:4 G2:4  F2:4 C3:4 F2:4 C3:4
      Bb2:4 F2:4 Bb2:4 F2:4  Bb2:4 F2:4 Bb2:4 F2:4  Eb3:4 Bb2:4 F2:4 F#2:4  G2:4 D3:4 G2:4 F2:4
      Bb2:4 F2:4 G2:4 D3:4  C3:4 G2:4 F2:4 C3:4  Eb3:4 Bb2:4 F2:4 C3:4  Bb2:4 F2:4  Bb2:2 .:2 Bb2:2 .:2`,
    drums: "s s k . s . k .",
  },
  /** One note per tier, low to high. */
  scale: ["G4", "B4", "D5", "G5", "B5", "D6"],
};
