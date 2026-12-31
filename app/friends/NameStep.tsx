import { Form, useNavigation } from "react-router";

import { MOST_NAME_CHARACTERS, MOST_TYPED_NAME_LENGTH } from "../../server/social/display-name";

/**
 * Starting Friends: the player chooses the name their friends see, suggested from their account's first name, and
 * nothing is stored until they press "Get my friend code".
 */
export function NameStep({ name, problem }: { name: string; problem: string | undefined }) {
  const submitting = useNavigation().state === "submitting";
  return (
    <Form method="post" className="rounded-lg border border-stone-200 bg-white p-4 shadow-sm">
      <input type="hidden" name="intent" value="start" />
      <label htmlFor="display-name" className="block font-semibold">
        Choose the name your friends see
      </label>
      <p id="display-name-hint" className="mt-1 text-sm text-stone-600">
        {`Up to ${MOST_NAME_CHARACTERS} characters. Friends see this name, never your email address.`}
      </p>
      <input
        key={name}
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
      <button
        type="submit"
        disabled={submitting}
        className="mt-4 min-h-11 rounded-full bg-stone-900 px-5 font-medium text-white hover:bg-stone-700 disabled:opacity-60"
      >
        Get my friend code
      </button>
    </Form>
  );
}
