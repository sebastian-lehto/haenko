CREATE TABLE IF NOT EXISTS ai_neuron_quota (
  day TEXT PRIMARY KEY,
  neurons INTEGER NOT NULL CHECK (neurons >= 0)
);
