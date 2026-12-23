"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Coins,
  Menu,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { navLinks } from "@/lib/content";
import { playSfx } from "@/lib/sfx";
import { useBoard } from "@/lib/useBoard";
import { useExperience } from "@/components/providers/ExperienceProvider";

const LED_WORDS = [
  "NEXOVATE'27",
  "INSERT COIN",
  "PLAY NEX CATCH",
  "BEAT THE BOARD",
  "ENTER THE NEXT LEVEL",
];

const STAGE_KEYS = ["01", "02", "03"];

function pad(n: number) {
  return Math.max(0, Math.floor(n)).toString().padStart(4, "0");
}

export default function Navbar() {
  const { soundOn, toggleSound, openRegister } = useExperience();
  const { high } = useBoard();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [active, setActive] = useState("#top");
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${progress.toFixed(4)})`;
      }
      setScrolled(window.scrollY > 24);

      // Scroll-spy for the control-deck nav.
      const marker = window.scrollY + Math.min(window.innerHeight * 0.38, 300);
      let current = navLinks[0].href;
      for (const link of navLinks) {
        const el = document.getElementById(link.href.slice(1));
        if (!el) continue;
        const top = el.getBoundingClientRect().top + window.scrollY;
        if (top <= marker) current = link.href;
      }
      if (max > 0 && window.scrollY >= max - 8) {
        current = navLinks[navLinks.length - 1].href;
      }
      setActive((prev) => (prev === current ? prev : current));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const handleSound = () => {
    toggleSound();
    if (!soundOn) playSfx("click");
  };

  const handleRegister = () => {
    setMenuOpen(false);
    if (soundOn) playSfx("click");
    openRegister();
  };

  return (
    <header className={`site-header ${scrolled ? "is-scrolled" : ""}`}>
      <div className="led-strip" aria-hidden="true">
        <div className="led-track">
          {[0, 1].map((copy) => (
            <div className="led-group" key={copy}>
              {[...LED_WORDS, ...LED_WORDS, ...LED_WORDS].map((word, i) => (
                <span key={`${copy}-${i}`}>
                  <i />
                  {word}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="arcade-bar">
        <div className="arcade-bar-inner">
          <a
            href="#top"
            className="arcade-brand"
            aria-label="NEXOVATE'27 — back to top"
          >
            <span className="coin-mark" aria-hidden="true">
              <span className="coin-ring" />
              <span className="coin-face">N</span>
            </span>
            <span className="brand-text">
              <span className="brand-name">
                NEXOVATE<span className="brand-year">&apos;27</span>
              </span>
              <span className="brand-sub hud">PLAYABLE SYMPOSIUM</span>
            </span>
          </a>

          <nav className="deck-nav" aria-label="Primary">
            {navLinks.map((link, i) => {
              const isActive = active === link.href;
              return (
                <a
                  key={link.href}
                  href={link.href}
                  className={`deck-link ${isActive ? "is-active" : ""}`}
                  aria-current={isActive ? "location" : undefined}
                >
                  <span className="deck-key" aria-hidden="true">
                    {STAGE_KEYS[i] ?? `0${i + 1}`}
                  </span>
                  {link.label.toUpperCase()}
                </a>
              );
            })}
          </nav>

          <div className="arcade-actions">
            <div
              className="hiscore"
              title="Best NEX CATCH score on this device"
            >
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hiscore-label hud">HI-SCORE</span>
              <strong className="hiscore-value">{pad(high)}</strong>
            </div>

            <button
              type="button"
              className="sound-btn"
              onClick={handleSound}
              aria-pressed={soundOn}
              aria-label={
                soundOn ? "Mute sound effects" : "Enable sound effects"
              }
              title={soundOn ? "Sound on" : "Sound off"}
            >
              {soundOn ? (
                <Volume2 className="h-[17px] w-[17px]" />
              ) : (
                <VolumeX className="h-[17px] w-[17px]" />
              )}
              <span className="sound-state hud" aria-hidden="true">
                {soundOn ? "ON" : "OFF"}
              </span>
            </button>

            <button
              type="button"
              className="coin-cta"
              onClick={handleRegister}
              aria-label="Register for NEXOVATE'27 — insert coin"
            >
              <span className="coin-slot" aria-hidden="true">
                <Coins className="h-[18px] w-[18px]" />
              </span>
              <span className="coin-cta-text">
                <span className="coin-cta-cap hud">REGISTER</span>
                <span className="coin-cta-main">INSERT COIN</span>
              </span>
            </button>

            <button
              type="button"
              className="menu-toggle"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
            >
              {menuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        <div className="xp-track" aria-hidden="true">
          <div ref={barRef} className="xp-fill" />
        </div>
      </div>

      <div
        id="mobile-menu"
        className={`mobile-menu ${menuOpen ? "is-open" : ""}`}
        hidden={!menuOpen}
      >
        <div className="mobile-menu-head">
          <span className="hud">SELECT STAGE</span>
          <span className="hud">NEXOVATE&apos;27</span>
        </div>
        <nav className="mobile-nav" aria-label="Mobile">
          {navLinks.map((link, i) => {
            const isActive = active === link.href;
            return (
              <a
                key={link.href}
                href={link.href}
                className={`mobile-link ${isActive ? "is-active" : ""}`}
                aria-current={isActive ? "location" : undefined}
                onClick={() => setMenuOpen(false)}
              >
                <span className="deck-key" aria-hidden="true">
                  {STAGE_KEYS[i] ?? `0${i + 1}`}
                </span>
                {link.label.toUpperCase()}
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </a>
            );
          })}
        </nav>
        <div className="mobile-menu-foot">
          <button
            type="button"
            className="coin-cta is-block"
            onClick={handleRegister}
          >
            <span className="coin-slot" aria-hidden="true">
              <Coins className="h-[18px] w-[18px]" />
            </span>
            <span className="coin-cta-text">
              <span className="coin-cta-cap hud">
                REGISTER FOR NEXOVATE&apos;27
              </span>
              <span className="coin-cta-main">INSERT COIN</span>
            </span>
            <ArrowUpRight className="ml-auto h-4 w-4" aria-hidden="true" />
          </button>
          <div className="mobile-menu-meta">
            <span className="hud">
              <Trophy className="h-3 w-3" aria-hidden="true" />
              HI-SCORE {pad(high)}
            </span>
            <span className="hud">1 PLAYER · 40s</span>
          </div>
        </div>
      </div>
    </header>
  );
}
