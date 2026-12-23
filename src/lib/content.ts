export const siteConfig = {
  name: "NEXOVATE",
  fullName: "NEXOVATE'27",
  year: "2027",
  edition: "'27",
  college: "Kongu Engineering College",
  department: "Department of Computer Science and Design",
  departmentShort: "Dept. of CSD",
  location: "Erode, Tamil Nadu",
  tagline: "Enter the Next Level",
  description:
    "NEXOVATE'27 is the next-level symposium by the Department of Computer Science and Design, Kongu Engineering College — where code, design and wild ideas collide. Play NEX CATCH, climb the board and claim your invite.",
  /**
   * Paste the official registration / Google Form URL here (or set
   * NEXT_PUBLIC_REGISTER_URL). While empty, the site uses its built-in
   * preview invitation and saves entries on the visitor's device.
   */
  registerUrl: process.env.NEXT_PUBLIC_REGISTER_URL ?? "",
  socials: [] as { label: string; href: string }[],
};

export type PlayerClassId = "coder" | "designer" | "explorer";

export interface PlayerClass {
  id: PlayerClassId;
  label: string;
  role: string;
  tagline: string;
  blurb: string;
  accent: string;
  accentRgb: string;
  accentSoft: string;
  icon: "code" | "design" | "explore";
  stats: { logic: number; vision: number; curiosity: number };
  buff: string;
}

export const playerClasses: PlayerClass[] = [
  {
    id: "coder",
    label: "CODER",
    role: "The Logic Class",
    tagline: "I speak in semicolons.",
    blurb:
      "You see systems where others see chaos. You like your ideas compiled, your bugs squashed and your coffee strong.",
    accent: "#d9ff3f",
    accentRgb: "217, 255, 63",
    accentSoft: "#efffb0",
    icon: "code",
    stats: { logic: 92, vision: 68, curiosity: 80 },
    buff: "LOGIC +10",
  },
  {
    id: "designer",
    label: "DESIGNER",
    role: "The Vision Class",
    tagline: "I see grids everywhere.",
    blurb:
      "You feel the kerning before you read the words. You turn messy problems into things people love to touch.",
    accent: "#ff5c9a",
    accentRgb: "255, 92, 154",
    accentSoft: "#ffc2d9",
    icon: "design",
    stats: { logic: 70, vision: 94, curiosity: 84 },
    buff: "VISION +10",
  },
  {
    id: "explorer",
    label: "EXPLORER",
    role: "The Curiosity Class",
    tagline: "I connect the weird dots.",
    blurb:
      "You wander into unfamiliar stacks and come out with something nobody expected. Every room is a side quest.",
    accent: "#5ce1ff",
    accentRgb: "92, 225, 255",
    accentSoft: "#c2f4ff",
    icon: "explore",
    stats: { logic: 78, vision: 82, curiosity: 97 },
    buff: "CURIOSITY +10",
  },
];

export const tickerWords = [
  "CODE",
  "DESIGN",
  "PLAY",
  "NEX CATCH",
  "SCORE",
  "INVITE",
  "NEXT LEVEL",
];

export const navLinks = [
  { label: "Home", href: "#top" },
  { label: "Play", href: "#arcade" },
  { label: "Scores", href: "#scoreboard" },
];
