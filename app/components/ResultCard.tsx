import type { ReactNode, Ref } from "react";

import type { GameTheme } from "../games/game-ui";

export interface ResultCardProps {
  theme: GameTheme;
  heading: ReactNode;
  /** The heading, which the game focuses when entering the finished phase so it is announced. */
  headingRef?: Ref<HTMLHeadingElement>;
  className?: string;
  headingClassName?: string;
  children?: ReactNode;
}

/** Consistent result card across games: labelled Result, styled with the game's soft theme, and focusable heading. */
export function ResultCard({
  theme,
  heading,
  headingRef,
  className = "space-y-2 p-4",
  headingClassName = "text-xl font-bold",
  children,
}: ResultCardProps) {
  return (
    <section aria-label="Result" className={`rounded-lg text-center ${theme.soft} ${className}`}>
      <h2 ref={headingRef} tabIndex={-1} className={`${headingClassName} outline-none`}>
        {heading}
      </h2>
      {children}
    </section>
  );
}
