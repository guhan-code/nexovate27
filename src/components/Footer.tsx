"use client";

import { ArrowUp, ArrowUpRight, MapPin, Sparkles, Ticket } from "lucide-react";
import { navLinks, siteConfig } from "@/lib/content";
import { playSfx } from "@/lib/sfx";
import { useExperience } from "@/components/providers/ExperienceProvider";

function FooterMarquee() {
  const phrase = "SEE YOU AT THE NEXT LEVEL";
  return (
    <div className="footer-marquee" aria-hidden="true">
      <div className="footer-marquee-track">
        {[0, 1].map((copy) => (
          <div className="footer-marquee-group" key={copy}>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={i % 2 === 1 ? "is-outline" : ""}>
                {phrase}
                <Sparkles className="footer-marquee-star" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Footer() {
  const { openRegister, soundOn } = useExperience();

  const handleInvite = () => {
    if (soundOn) playSfx("click");
    openRegister();
  };

  return (
    <footer className="site-footer">
      <div className="footer-glow" aria-hidden="true" />
      <h2 className="sr-only">See you at the next level — NEXOVATE&apos;27</h2>
      <FooterMarquee />

      <div className="container-x footer-inner">
        <div className="footer-grid">
          <div className="footer-brand">
            <a
              href="#top"
              className="footer-brand-name"
              aria-label="NEXOVATE'27 — back to top"
            >
              NEXOVATE<span>&apos;27</span>
            </a>
            <p>
              A playable symposium where code meets canvas — built by the
              Department of Computer Science and Design, Kongu Engineering
              College.
            </p>
            <span className="footer-year-badge hud">
              <span className="hud-dot" />
              NEXOVATE&apos;27 // 2027
            </span>
          </div>

          <div className="footer-col">
            <span className="hud footer-col-title">EXPLORE</span>
            <nav aria-label="Footer">
              {navLinks.map((link) => (
                <a key={link.href} href={link.href} className="footer-link">
                  {link.label}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              ))}
            </nav>
          </div>

          <div className="footer-col">
            <span className="hud footer-col-title">THE VENUE</span>
            <p className="footer-text">
              <MapPin className="h-4 w-4" />
              {siteConfig.college}
              <br />
              {siteConfig.location}
            </p>
            <p className="footer-text is-muted">
              Hosted by the {siteConfig.department}.
            </p>
          </div>

          <div className="footer-col">
            <span className="hud footer-col-title">CONNECT</span>
            {siteConfig.socials.length > 0 ? (
              siteConfig.socials.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  className="footer-link"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {social.label}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              ))
            ) : (
              <div className="footer-socials-soon">
                <span className="hud">SOCIALS</span>
                <p>Official handles dropping soon.</p>
                <div className="footer-soon-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <i />
                </div>
              </div>
            )}
            <button
              type="button"
              className="footer-invite-btn"
              onClick={handleInvite}
            >
              <Ticket className="h-4 w-4" />
              CLAIM YOUR INVITE
              <ArrowUpRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="footer-bottom">
          <span className="hud">
            © 2027 NEXOVATE&apos;27 · {siteConfig.departmentShort}, KONGU
            ENGINEERING COLLEGE
          </span>
          <span className="footer-build hud">
            BUILT WITH NEXT.JS · THREE.JS · CANVAS · TOO MUCH CURIOSITY
          </span>
          <a href="#top" className="footer-top" aria-label="Back to top">
            <ArrowUp className="h-4 w-4" />
            <span className="hud">TOP</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
