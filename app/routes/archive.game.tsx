import { env } from "cloudflare:workers";
import { data } from "react-router";

import { findGame } from "../../games/catalog";
import { recognisePlayer } from "../../server/api/player-request";
import { archiveMonth } from "../../server/archive/archive-month";
import { createServices } from "../../server/services";
import { isCalendarMonth } from "../../server/shared/calendar-month";
import { ArchiveMonthPage } from "../archive/ArchiveMonthPage";
import { playerRequest } from "../auth/session-context";
import { formatMonth } from "../components/puzzle-date";
import type { Route } from "./+types/archive.game";

/** The page shows this player's progress, so it must never be cached or shared. */
export function headers(): HeadersInit {
  return { "Cache-Control": "private, no-store" };
}

/**
 * A game's archive: `/archive/<game>` is the month of the player's today, `/archive/<game>/<YYYY-MM>` another month.
 * A path that isn't a game, or a month the game had no puzzles in by the player's today, gets the site's 404.
 */
export async function loader({ request, context, params }: Route.LoaderArgs) {
  const game = findGame((params.game ?? "").toLowerCase());
  if (!game) throw data("Not a game", { status: 404 });
  if (params.month !== undefined && !isCalendarMonth(params.month)) throw data("Not a month", { status: 404 });

  const services = createServices(env);
  const { player, headers: identityCookie } = await recognisePlayer(
    playerRequest(request, context),
    services,
    new Date(),
  );
  const archive = await archiveMonth(services, player, game.slug, params.month);
  if (!archive) throw data("Not a month of this game's archive", { status: 404, headers: identityCookie });
  return data(archive, { headers: identityCookie });
}

export function meta({ loaderData }: Route.MetaArgs): Route.MetaDescriptors {
  if (!loaderData) return [];
  const { name } = findGame(loaderData.game)!;
  const month = loaderData.month === null ? "" : ` · ${formatMonth(loaderData.month)}`;
  return [{ title: `${name} archive${month} | Dailies` }];
}

export default function ArchiveGamePage({ loaderData }: Route.ComponentProps) {
  return <ArchiveMonthPage archive={loaderData} />;
}
