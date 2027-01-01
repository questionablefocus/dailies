import { env } from "cloudflare:workers";
import { vi } from "vitest";

interface WatchedQuery {
  sql: string;
  bound: unknown[];
}

/**
 * Watches the database the Worker's own requests use (`env.DB`), from now until `vi.restoreAllMocks()`: each query's
 * SQL and the values bound to it. For rules about what a request reads that its answer can't show; to make the
 * database behave differently for services a test builds, see `d1With`.
 */
export function watchD1() {
  const queries: WatchedQuery[] = [];
  const prepare = env.DB.prepare.bind(env.DB);
  vi.spyOn(env.DB, "prepare").mockImplementation((sql: string) => {
    const query: WatchedQuery = { sql, bound: [] };
    queries.push(query);
    const statement = prepare(sql);
    const bind = statement.bind.bind(statement);
    statement.bind = (...values: unknown[]) => {
      query.bound.push(...values);
      return bind(...values);
    };
    return statement;
  });
  return {
    /** How many queries have been made so far. */
    count: () => queries.length,
    /** The SQL of every query so far matching `pattern`. */
    queriesMatching: (pattern: RegExp) => queries.filter(({ sql }) => pattern.test(sql)).map(({ sql }) => sql),
    /** Whether `value` has been bound to any query so far, on its own or inside a value such as a JSON array. */
    hasBound: (value: string) => queries.some(({ bound }) => bound.some((each) => String(each).includes(value))),
  };
}
