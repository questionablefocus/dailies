import { Link } from "react-router";

import { findGame, type GameSlug } from "../../games/catalog";

/** Placeholder page for a game whose UI hasn't been built yet. */
export function ComingSoon({ slug }: { slug: GameSlug }) {
  const game = findGame(slug);
  if (!game) throw new Error(`No game "${slug}" in the catalog`);

  return (
    <>
      <h1 className="text-2xl font-semibold">{game.name}</h1>
      <p className="mt-2 text-stone-600">{game.tagline}</p>
      <p className="mt-6">Coming soon.</p>
      <Link to="/" className="mt-6 inline-block underline">
        Back to all games
      </Link>
    </>
  );
}
