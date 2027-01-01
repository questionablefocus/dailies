import { index, layout, type RouteConfig, route } from "@react-router/dev/routes";

export default [
  // Pages showing the player's progress, which have a game page's last moves sent before they read it.
  layout("routes/pages-showing-progress.tsx", [
    index("routes/home.tsx"),
    route("stats", "routes/stats.tsx"),
    // Every Friends page goes under this route, whose middleware guards each one's loader and action.
    route("friends", "routes/friends-layout.tsx", [
      index("routes/friends.tsx"),
      route("following", "routes/friends.following.tsx"),
      route("followers", "routes/friends.followers.tsx"),
      route("settings", "routes/friends.settings.tsx"),
      route("add/:code", "routes/friends.add.$code.tsx"),
    ]),
    route("archive/:game/:month?", "routes/archive.game.tsx"),
  ]),
  route("auth/sign-in", "routes/auth.sign-in.ts"),
  route("auth/callback", "routes/auth.callback.tsx"),
  route("auth/sign-out", "routes/auth.sign-out.ts"),
  route("auth/sign-out-of-all-apps", "routes/auth.sign-out-of-all-apps.ts"),
  route("api/health", "routes/api.health.ts"),
  route("api/v1/games", "routes/api.v1.games.ts"),
  route("api/v1/games/:game/puzzles/:date", "routes/api.v1.games.$game.puzzles.$date.ts"),
  route("api/v1/games/:game/puzzles/:date/play", "routes/api.v1.games.$game.puzzles.$date.play.ts"),
  route("api/v1/games/:game/puzzles/:date/stats", "routes/api.v1.games.$game.puzzles.$date.stats.ts"),
  route("api/v1/games/:game/puzzles/:date/friends", "routes/api.v1.games.$game.puzzles.$date.friends.ts"),
  route("api/v1/me/stats", "routes/api.v1.me.stats.ts"),
  route("archive", "routes/archive.tsx"),
  // Every game's pages, `/<game>` and `/<game>/:date`. Static paths above (such as `stats`) take priority.
  route(":game/:date?", "routes/game.tsx"),
] satisfies RouteConfig;
