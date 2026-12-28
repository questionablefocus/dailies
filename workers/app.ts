import { createRequestHandler } from "react-router";

import { publishPuzzlesOnSchedule } from "../server/publishing/scheduled-publishing";

const handleRequest = createRequestHandler(() => import("virtual:react-router/server-build"), import.meta.env.MODE);

export default {
  fetch(request) {
    return handleRequest(request);
  },
  scheduled: publishPuzzlesOnSchedule,
} satisfies ExportedHandler<Env>;
