"use client";

import dynamic from "next/dynamic";
import { ArrowUpRight, MousePointer2, Play, Sparkles } from "lucide-react";
import { useExperience } from "@/components/providers/ExperienceProvider";
import { HudTag } from "@/components/ui";
import SceneFallback from "@/components/SceneFallback";
import { playSfx } from "@/lib/sfx";

const HeroScene = dynamic(() => import("@/components/HeroScene"), {
  ssr: false,
  loading: () => <SceneFallback />,
});

export default function Hero() {
  const { openRegister, soundOn } = useExperience();

  return (
    <section id="top" className="hero">
      <div className="hero-bg" aria-hidden="true">
        <div className="hero-grid" />
        <div className="hero-glow glow-a" />
        <div className="hero-glow glow-b" />
        <div className="hero-orb-css" />
        <div className="hero-stars" />
      </div>

      <div className="hero-scene" aria-hidden="true">
        <HeroScene />
      </div>

      <div className="container-x hero-inner">
        <div className="hero-content">
          <div className="hero-eyebrow">
            <HudTag>CSD PRESENTS // SYMPOSIUM 2027</HudTag>
            <span className="hero-online">
              <span className="online-dot" />
              SYSTEM ONLINE
            </span>
          </div>

          <h1 className="hero-title" aria-label="NEXOVATE '27">
            <span className="hero-line">
              <span className="text-chrome">NEXO</span>
            </span>
            <span className="hero-line">
              <span className="text-outline">VATE</span>
              <span className="hero-year">&apos;27</span>
            </span>
          </h1>

          <div className="hero-tagline-row">
            <span className="hero-tag-badge">
              <Sparkles className="h-3.5 w-3.5" />
              ENTER THE
            </span>
            <span className="hero-tagline">NEXT LEVEL</span>
          </div>

          <p className="hero-copy">
            A symposium where <strong>code meets canvas</strong>, wild ideas get
            a stage, and the next version of you gets unlocked. Built by the
            Department of Computer Science and Design.
          </p>

          <div className="hero-ctas">
            <a
              href="#arcade"
              className="btn btn-primary btn-lg"
              onClick={() => {
                if (soundOn) playSfx("start");
              }}
            >
              <Play className="h-4 w-4 fill-current" />
              PRESS START
            </a>
            <button
              type="button"
              className="btn btn-ghost btn-lg"
              onClick={() => {
                if (soundOn) playSfx("click");
                openRegister();
              }}
            >
              GET INVITE
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>

          <dl className="hero-meta">
            <div>
              <dt className="hud">YEAR</dt>
              <dd>2027</dd>
            </div>
            <div>
              <dt className="hud">HOST</dt>
              <dd>Kongu Engineering College</dd>
            </div>
            <div>
              <dt className="hud">BY</dt>
              <dd>Dept. of CSD</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="hero-sticker sticker-a" aria-hidden="true">
        <span className="sticker-spark">✦</span>
        <span>100% PLAYABLE</span>
      </div>
      <div className="hero-sticker sticker-b" aria-hidden="true">
        <span>INSERT CURIOSITY</span>
        <span className="sticker-arrow">↘</span>
      </div>

      <a href="#arcade" className="hero-scroll" aria-label="Scroll to the game">
        <MousePointer2 className="h-3.5 w-3.5" />
        <span className="hud">SCROLL TO PLAY</span>
        <span className="hero-scroll-line" aria-hidden="true" />
      </a>

      <div className="hero-hud-corner top-left" aria-hidden="true" />
      <div className="hero-hud-corner top-right" aria-hidden="true" />
      <div className="hero-hud-corner bottom-left" aria-hidden="true" />
      <div className="hero-hud-corner bottom-right" aria-hidden="true" />
    </section>
  );
}
