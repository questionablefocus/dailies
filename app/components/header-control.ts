const HEADER_CONTROL_LOOK =
  "inline-flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-full font-medium text-stone-700 hover:bg-stone-100 hover:text-stone-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-700";

const SHAPES = { icon: "w-11", text: "px-3" } as const;

/**
 * The look every control in the site header shares (Stats, Sign in, the account menu): the same text, colour, hover and
 * focus ring, and a touch target at least 44px high. An icon gets a round target, words a pill.
 */
export function headerControlClasses(content: keyof typeof SHAPES): string {
  return `${HEADER_CONTROL_LOOK} ${SHAPES[content]}`;
}
