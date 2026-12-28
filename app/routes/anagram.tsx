import { ComingSoon } from "~/components/ComingSoon";

import type { Route } from "./+types/anagram";

export function meta(): Route.MetaDescriptors {
  return [{ title: "Wordsmith: coming soon | Dailies" }];
}

export default function WordsmithPage() {
  return <ComingSoon slug="anagram" />;
}
