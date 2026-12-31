import { isRouteErrorResponse, Link } from "react-router";

/** A Friends request refused by its guard, as thrown: the message players see. */
export interface FriendsRefusalData {
  friendsRefusal: string;
}

/** The message of a Friends refusal, if `error` is one. */
export function friendsRefusalOf(error: unknown): string | undefined {
  if (!isRouteErrorResponse(error)) return undefined;
  const data: unknown = error.data;
  if (typeof data !== "object" || data === null || !("friendsRefusal" in data)) return undefined;
  return typeof data.friendsRefusal === "string" ? data.friendsRefusal : undefined;
}

/**
 * A refused Friends request, shown as a Friends page with a way back. React Router renders an error thrown by
 * middleware before any loader at the root's boundary on a page load, and at the Friends layout's on a navigation,
 * so both show it with this.
 */
export function FriendsRefusal({ message }: { message: string }) {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Friends</h1>
      <p role="alert">{message}</p>
      <Link to="/friends" reloadDocument className="mt-4 inline-block font-medium underline">
        Back to Friends
      </Link>
    </>
  );
}
