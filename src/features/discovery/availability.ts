/** Release availability is separate from subscriptions; admins can preview every game. */
export function isGameComingSoon(game: { locked: boolean }, isAdmin: boolean): boolean {
  return game.locked && !isAdmin;
}