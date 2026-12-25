/** Mulberry32: fast, seedable 32-bit PRNG for reproducible Monte Carlo runs. */
export function mulberry32(seed: number): () => number {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

export function freshSeed(): number {
  return (Date.now() ^ (Math.random() * 0x100000000)) >>> 0
}
