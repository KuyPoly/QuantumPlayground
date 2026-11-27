// Home screen: pick a game.

import { useEffect, useState } from "react";
import { checkHealth } from "../../shared/api/client";
import Link from "../../shared/ui/Link";
import type { Route } from "../../app/router";

const GAMES: { to: Route; title: string; algorithm: string; blurb: string }[] = [
  { to: "/game1", title: "Treasure Hunt", algorithm: "Grover's search", blurb: "Find one chest among many, fast." },
  { to: "/game2", title: "Secret Code", algorithm: "Bernstein-Vazirani", blurb: "Crack a hidden code in one question." },
  { to: "/game3", title: "Melody Detective", algorithm: "Quantum Fourier Transform", blurb: "Hear the notes inside a sound." },
];

export default function Home() {
  const [backend, setBackend] = useState<"checking" | "online" | "offline">("checking");

  useEffect(() => {
    checkHealth()
      .then(() => setBackend("online"))
      .catch(() => setBackend("offline"));
  }, []);

  return (
    <>
      <section className="hero">
        <h1>Learn quantum algorithms by playing them</h1>
        <p>Race the quantum algorithm against a classical computer, and see how noise changes the result.</p>
      </section>
      <div className="grid">
        {GAMES.map((g) => (
          <Link key={g.to} to={g.to} className="card card--link">
            <span className="tag">{g.algorithm}</span>
            <h2>{g.title}</h2>
            <p>{g.blurb}</p>
          </Link>
        ))}
      </div>
      <p className="muted status">
        Backend: <span className={`dot dot--${backend}`} /> {backend}
      </p>
    </>
  );
}
