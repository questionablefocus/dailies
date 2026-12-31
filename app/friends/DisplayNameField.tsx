import { MOST_NAME_CHARACTERS, MOST_TYPED_NAME_LENGTH } from "../../server/social/display-name";

/**
 * The box for the name your friends see, as both the name step and settings show it: its label and hint, and a
 * refused name's problem tied to the box. A new name or problem starts the box afresh.
 */
export function DisplayNameField({ label, name, problem }: { label: string; name: string; problem?: string }) {
  return (
    <>
      <label htmlFor="display-name" className="block font-semibold">
        {label}
      </label>
      <p id="display-name-hint" className="mt-1 text-sm text-stone-600">
        {`Up to ${MOST_NAME_CHARACTERS} characters. Friends see this name, never your email address.`}
      </p>
      <input
        key={`${name}:${problem ?? ""}`}
        id="display-name"
        name="name"
        defaultValue={name}
        maxLength={MOST_TYPED_NAME_LENGTH}
        aria-describedby={problem ? "display-name-hint display-name-problem" : "display-name-hint"}
        aria-invalid={problem ? true : undefined}
        className="mt-3 min-h-11 w-full rounded-md border border-stone-300 px-3 text-base focus-visible:outline-2 focus-visible:outline-stone-700"
      />
      {problem && (
        <p id="display-name-problem" role="alert" className="mt-2 text-sm text-red-700">
          {problem}
        </p>
      )}
    </>
  );
}
