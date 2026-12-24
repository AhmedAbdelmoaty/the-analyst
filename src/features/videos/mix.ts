/** The hub's "All" order: one video after every `every` games, any videos left over at the end. */
export function mixVideos<G, V>(games: readonly G[], videos: readonly V[], every = 3): (G | V)[] {
  const queue = [...videos];
  const mixed = games.flatMap<G | V>((game, i) => (i + 1) % every === 0 && queue.length ? [game, queue.shift()!] : [game]);
  return [...mixed, ...queue];
}
