import { Link } from "react-router";

import { type Game, games } from "../../games/catalog";
import type { Route } from "./+types/home";

export function meta(): Route.MetaDescriptors {
  return [
    { title: "Dailies: free daily word puzzles" },
    { name: "description", content: "A new puzzle for every game, every day. Free, no ads." },
  ];
}

export default function Home() {
  return (
    <>
      <h1 className="sr-only">Dailies</h1>
      <ul className="grid gap-4 sm:grid-cols-2">
        {games.map((game) => (
          <li key={game.slug}>
            <GameCard game={game} />
          </li>
        ))}
      </ul>
    </>
  );
}

function GameCard({ game }: { game: Game }) {
  return (
    <Link
      to={`/${game.slug}`}
      className="block h-full rounded-lg border border-stone-200 bg-white p-4 shadow-sm hover:border-stone-400"
    >
      <h2 className="text-lg font-semibold">{game.name}</h2>
      <p className="mt-1 text-stone-600">{game.tagline}</p>
    </Link>
  );
}
