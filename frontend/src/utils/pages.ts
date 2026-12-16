/** Which page a list is on, and where the pages beside it start. Those are undefined at the ends. */
export const pageAt = (offset: number, total: number, pageSize: number) => {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  // Such as from an old address, after rows have been removed
  const page = Math.min(Math.floor(offset / pageSize) + 1, pages);
  const pastTheEnd = offset > 0 && offset >= total;
  const before = pastTheEnd ? (pages - 1) * pageSize : offset - pageSize;
  return {
    page,
    pages,
    previous: offset > 0 ? Math.max(0, before) : undefined,
    next: offset + pageSize < total ? offset + pageSize : undefined,
  };
};
