import type { Interval, Intervals } from './producer.js';
import type { ProducerRepository } from './producer.repository.js';

export class ProducerService {
  constructor(private readonly producers: ProducerRepository) {}

  getIntervals(): Intervals {
    const result: Intervals = { min: [], max: [] };
    const wins = this.producers.findWins();

    wins.forEach((win, index) => {
      const previous = wins[index - 1];
      if (previous?.producer !== win.producer) return;

      const interval: Interval = {
        producer: win.producer,
        interval: win.year - previous.year,
        previousWin: previous.year,
        followingWin: win.year,
      };
      result.min = keep(result.min, interval, (a, b) => a < b);
      result.max = keep(result.max, interval, (a, b) => a > b);
    });

    return result;
  }
}

function keep(list: Interval[], item: Interval, beats: (a: number, b: number) => boolean) {
  const best = list[0]?.interval;
  if (best === undefined || beats(item.interval, best)) return [item];
  if (item.interval === best) return [...list, item];
  return list;
}
