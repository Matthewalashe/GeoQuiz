// How a game round is ordered (shared by GeoQuiz, PostCards and Trivia; no question data here).

const LEVEL = { easy: 0, beginner: 0, medium: 1, intermediate: 1, hard: 2, expert: 2 }
export const difficultyRank = (q) => LEVEL[q?.difficulty] ?? 1

/**
 * A round runs easy → medium → hard, and within each step the categories take turns, so a
 * round never serves three questions on the same topic in a row.
 */
export function orderRound(list) {
  const out = []
  for (const rank of [0, 1, 2]) {
    const byCat = new Map()
    for (const q of list.filter((x) => difficultyRank(x) === rank)) {
      const k = q.category || 'other'
      if (!byCat.has(k)) byCat.set(k, [])
      byCat.get(k).push(q)
    }
    const queues = [...byCat.values()]
    while (queues.some((qu) => qu.length)) for (const qu of queues) if (qu.length) out.push(qu.shift())
  }
  return out
}
