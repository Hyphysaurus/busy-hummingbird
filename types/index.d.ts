/** An hour of the day, 0 to 24, or -1 to follow the clock. */
export type FixedHour = number

declare module 'claude-code' {
  interface PluginState {
    'busy-hummingbird': {
      /** Flowers planted this session: one for each edit that worked. */
      blooms: number
      /** The hour the person fixed the light at, or -1 to follow the clock. */
      hour: FixedHour
    }
  }
}

