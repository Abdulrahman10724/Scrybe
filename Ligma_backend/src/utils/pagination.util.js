// limit/offset paging for list endpoints. Every list has a hard maximum so
// one request can never pull an unbounded collection.
//
// Request:  ?limit=200&offset=400
// Response: { ..., pagination: { limit, offset, hasMore, nextOffset } }

const toInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const parsePaging = (query = {}, { defaultLimit, maxLimit }) => ({
  limit: Math.min(Math.max(toInt(query.limit, defaultLimit), 1), maxLimit),
  offset: Math.max(toInt(query.offset, 0), 0),
});

// `rows` were fetched with limit + 1 so we know whether another page exists.
const toPage = (rows, { limit, offset }) => {
  const hasMore = rows.length > limit;
  return {
    items: hasMore ? rows.slice(0, limit) : rows,
    pagination: { limit, offset, hasMore, nextOffset: hasMore ? offset + limit : null },
  };
};

export { parsePaging, toPage };
