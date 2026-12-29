import { index, type RouteConfig, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("stats", "routes/stats.tsx"),
  route("api/health", "routes/api.health.ts"),
  route("api/v1/games", "routes/api.v1.games.ts"),
  route("api/v1/games/:game/puzzles/:date", "routes/api.v1.games.$game.puzzles.$date.ts"),
  route("api/v1/games/:game/puzzles/:date/play", "routes/api.v1.games.$game.puzzles.$date.play.ts"),
  route("api/v1/games/:game/puzzles/:date/stats", "routes/api.v1.games.$game.puzzles.$date.stats.ts"),
  route("api/v1/me/stats", "routes/api.v1.me.stats.ts"),
  // Every game's pages, `/<game>` and `/<game>/:date`. Static paths above (such as `stats`) take priority.
  route(":game/:date?", "routes/game.tsx"),
] satisfies RouteConfig;
