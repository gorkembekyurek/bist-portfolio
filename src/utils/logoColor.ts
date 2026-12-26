const LOGO_COLORS = ['#3b5bdb', '#e03131', '#f08c00', '#d6336c', '#5f3dc4', '#0c8599', '#2b8a3e', '#c2255c', '#1971c2', '#e8590c'];

/** Background of the round symbol badge: the same symbol gets the same colour on every screen. */
export const logoColor = (symbol: string) => LOGO_COLORS[[...symbol].reduce((a, c) => a + c.charCodeAt(0), 0) % LOGO_COLORS.length];
