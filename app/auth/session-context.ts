import type { Session } from "@questionablefocus/auth-client";
import { createContext } from "react-router";

/** Who's signed in for this request, from the root middleware, or null when nobody is (or sign-in isn't set up). */
export const sessionContext = createContext<Session | null>(null);
