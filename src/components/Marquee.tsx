import { Sparkles } from "lucide-react";
import { tickerWords } from "@/lib/content";

function Row({ reverse = false }: { reverse?: boolean }) {
  const words = [...tickerWords, ...tickerWords];
  return (
    <div className={`marquee-track ${reverse ? "is-reverse" : ""}`}>
      {[0, 1].map((copy) => (
        <div className="marquee-group" key={copy} aria-hidden={copy === 1}>
          {words.map((word, i) => (
            <span className="marquee-item" key={`${word}-${i}`}>
              <span>{word}</span>
              <Sparkles className="marquee-star" strokeWidth={2.5} />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

export default function Marquee() {
  return (
    <div className="marquee-wrap" aria-label="Code, design, innovate, play, imagine, ship it, next level">
      <div className="marquee-strip">
        <Row />
      </div>
      <div className="marquee-strip is-alt">
        <Row reverse />
      </div>
    </div>
  );
}
