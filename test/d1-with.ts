/**
 * The database with some of its methods replaced, for tests that stage what D1 can't be made to do through HTTP: a
 * stale read, or writes failing once the day's budget is spent. Everything else goes to the real database. It's
 * handed to services a test builds; to watch what the Worker's own requests read, see `watchD1`.
 */
export function d1With(db: D1Database, replaced: Partial<Record<keyof D1Database, unknown>>): D1Database {
  return new Proxy(db, {
    get(target, property) {
      if (Object.hasOwn(replaced, property)) return replaced[property as keyof D1Database];
      const value: unknown = Reflect.get(target, property);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}
