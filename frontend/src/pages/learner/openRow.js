/**
 * D16: the whole row of a calls table opens the call with the mouse; the link inside it does the same for the
 * keyboard. A click on that link is left to the link.
 */
export const openRow = (navigate, to) => (e) => {
  if (!e.target.closest('a')) navigate(to);
};
