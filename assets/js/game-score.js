const GameScore = {
  tally(days, todayKey) {
    const wins = { khali: 0, lewis: 0 };
    for (const [key, record] of Object.entries(days)) {
      if (key >= todayKey) continue;
      if (record.k > record.l) wins.khali++;
      else if (record.l > record.k) wins.lewis++;
    }
    return wins;
  }
};
