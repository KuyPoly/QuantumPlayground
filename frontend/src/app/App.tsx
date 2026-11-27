import BvGame from "../games/bv/BvGame";
import CompareBoard from "../pages/compare/CompareBoard";
import GroverGame from "../games/grover/GroverGame";
import QftGame from "../games/qft/QftGame";
import Shell from "../shared/ui/Shell";
import Link from "../shared/ui/Link";
import Home from "../pages/home/Home";
import { useRoute } from "./router";

function NotFound() {
  return (
    <section className="card">
      <h1>Page not found</h1>
      <Link to="/">Back home</Link>
    </section>
  );
}

export default function App() {
  const route = useRoute();

  return (
    <Shell>
      {route === "/" && <Home />}
      {route === "/game1" && <GroverGame />}
      {route === "/game2" && <BvGame />}
      {route === "/game3" && <QftGame />}
      {route === "/compare" && <CompareBoard />}
      {route === null && <NotFound />}
    </Shell>
  );
}
