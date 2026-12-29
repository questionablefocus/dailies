import { GameButton } from "~/components/GameButton";

import { OPERATOR_NAMES, OPERATOR_SYMBOLS, OPERATORS, type Operator } from "../../../games/target/steps";

/** The + − × ÷ keys, usable once a first number is picked. */
export function OperatorKeys({
  picked,
  disabled,
  onPick,
}: {
  picked: Operator | undefined;
  disabled: boolean;
  onPick: (operator: Operator) => void;
}) {
  return (
    <fieldset aria-label="Operators" className="flex gap-3">
      {OPERATORS.map((operator) => (
        <GameButton
          key={operator}
          aria-label={OPERATOR_NAMES[operator]}
          aria-pressed={picked === operator}
          disabled={disabled}
          onClick={() => onPick(operator)}
          className={`h-14 w-14 rounded-full text-2xl font-bold disabled:opacity-40 ${
            picked === operator ? "bg-indigo-700 text-white" : "border-2 border-stone-300 bg-white text-stone-800"
          }`}
        >
          {OPERATOR_SYMBOLS[operator]}
        </GameButton>
      ))}
    </fieldset>
  );
}
