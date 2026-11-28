import BvGame from "../games/bv/BvGame";
import CompareBoard from "../pages/compare/CompareBoard";
import GroverGame from "../games/grover/GroverGame";
import QftGame from "../games/qft/QftGame";
import Shell from "../shared/ui/Shell";
import Link from "../shared/ui/Link";
import Parrot from "../shared/ui/Parrot";
import Home from "../pages/home/Home";
import { useRoute } from "./router";

function NotFound() {
  return (
    <section className="card mx-auto w-full max-w-md items-center gap-3 py-8 text-center">
      <Parrot className="w-24" />
      <span className="font-display text-6xl font-bold text-wood-d">404</span>
      <h1 className="m-0 text-2xl font-bold">Page not found</h1>
      <Link to="/" className="btn pri mt-2">
        Back home
      </Link>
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
