import { ExperienceProvider } from "@/components/providers/ExperienceProvider";
import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import Marquee from "@/components/Marquee";
import NexCatchGame from "@/components/NexCatchGame";
import Scoreboard from "@/components/Scoreboard";
import Footer from "@/components/Footer";
import RegisterModal from "@/components/RegisterModal";
import CursorFX from "@/components/CursorFX";

export default function Home() {
  return (
    <ExperienceProvider>
      <a href="#arcade" className="skip-link">
        Skip to the game
      </a>
      <CursorFX />
      <Navbar />
      <main>
        <Hero />
        <Marquee />
        <NexCatchGame />
        <Scoreboard />
      </main>
      <Footer />
      <RegisterModal />
    </ExperienceProvider>
  );
}
