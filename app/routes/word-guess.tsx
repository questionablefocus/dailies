import { ComingSoon } from "~/components/ComingSoon";

import type { Route } from "./+types/word-guess";

export function meta(): Route.MetaDescriptors {
  return [{ title: "Guesswork: coming soon | Dailies" }];
}

export default function GuessworkPage() {
  return <ComingSoon slug="word-guess" />;
}
