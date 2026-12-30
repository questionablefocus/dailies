import { useLocation } from "react-router";

/**
 * The link that signs in and comes back to this page (or home from a sign-in page, such as a failed callback, which
 * can't be gone back to). A document link: signing in leaves the app for the auth service.
 */
export function useSignInHref(): string {
  const { pathname, search } = useLocation();
  const returnTo = pathname.startsWith("/auth/") ? "/" : pathname + search;
  return `/auth/sign-in?return_to=${encodeURIComponent(returnTo)}`;
}
