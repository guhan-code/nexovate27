import type { Metadata, Viewport } from "next";
import {
  Press_Start_2P,
  Space_Grotesk,
  Unbounded,
} from "next/font/google";
import "./globals.css";

const unbounded = Unbounded({
  subsets: ["latin"],
  variable: "--font-unbounded",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-grotesk",
  display: "swap",
});

const pressStart = Press_Start_2P({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-press-start",
  display: "swap",
});

export const metadata: Metadata = {
  title: "NEXOVATE'27 — Enter the Next Level",
  description:
    "NEXOVATE'27 is the next-level symposium by the Department of Computer Science and Design, Kongu Engineering College. Play NEX CATCH, climb the scoreboard and claim your invite.",
  keywords: [
    "NEXOVATE",
    "NEXOVATE'27",
    "Kongu Engineering College",
    "Computer Science and Design",
    "symposium 2027",
    "student symposium",
  ],
  openGraph: {
    title: "NEXOVATE'27 — Enter the Next Level",
    description:
      "A playable symposium. One arcade mini-game, a live scoreboard and a personal invite. Built by the Department of Computer Science and Design, Kongu Engineering College.",
    type: "website",
    siteName: "NEXOVATE'27",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: "NEXOVATE'27 — Enter the Next Level",
    description:
      "A playable symposium by the Department of Computer Science and Design, Kongu Engineering College.",
  },
};

export const viewport: Viewport = {
  themeColor: "#07070c",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${unbounded.variable} ${spaceGrotesk.variable} ${pressStart.variable}`}
    >
      <body>
        <noscript>
          <style>{`.reveal{opacity:1 !important;transform:none !important}`}</style>
        </noscript>
        {children}
      </body>
    </html>
  );
}
