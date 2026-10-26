// Highlight the changed phrase, retaining common words at each end.
export function wording(a: string, b: string): readonly [string, string, string] {
  const x = a.split(/(\s+)/), y = b.split(/(\s+)/);
  let start = 0, end = 0;
  while (start < x.length && start < y.length && x[start] === y[start]) start++;
  while (end < x.length - start && end < y.length - start && x[x.length - end - 1] === y[y.length - end - 1]) end++;
  return [x.slice(0, start).join(""), x.slice(start, x.length - end).join(""), end ? x.slice(x.length - end).join("") : ""];
}
