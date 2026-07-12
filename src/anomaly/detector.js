// Wires the Isolation Forest into BreatheSafe's air-quality readings.
//
// Raw PPM readings are turned into small multi-dimensional feature vectors so
// the forest can pick up on *patterns* (sudden jumps, upward drift at unusual
// hours) rather than just the absolute level. When the most recent reading
// scores as an anomaly and the trend is rising, we surface an early warning
// that hazardous air is likely within the configured forecast horizon.

import IsolationForest from "./isolationForest";

// Z-score standardisation per feature column. Isolation Forest splits each
// feature uniformly over its raw range, so without this the widest-range
// feature (PPM, ~hundreds) would dominate the narrow ones (hour, delta) and a
// point at the edge of the normal daily cycle would look as "isolated" as a
// genuine spike. Scaling every column to comparable units restores that.
function standardize(rows) {
  if (rows.length === 0) return rows;
  const dims = rows[0].length;
  const mean = new Array(dims).fill(0);
  const std = new Array(dims).fill(0);
  for (const r of rows) for (let j = 0; j < dims; j++) mean[j] += r[j] / rows.length;
  for (const r of rows)
    for (let j = 0; j < dims; j++) std[j] += (r[j] - mean[j]) ** 2 / rows.length;
  for (let j = 0; j < dims; j++) std[j] = Math.sqrt(std[j]) || 1;
  return rows.map(r => r.map((v, j) => (v - mean[j]) / std[j]));
}

// Build a feature vector per reading:
//   [ value, delta-from-previous, 3-point rolling mean, hour-of-day ]
export function buildFeatureVectors(historicalData) {
  return historicalData.map((item, i) => {
    const value = item.value;
    const prev = i > 0 ? historicalData[i - 1].value : value;
    const delta = value - prev;

    const windowStart = Math.max(0, i - 2);
    let sum = 0;
    for (let j = windowStart; j <= i; j++) sum += historicalData[j].value;
    const rollingMean = sum / (i - windowStart + 1);

    const hour =
      item.timestamp instanceof Date ? item.timestamp.getHours() : 0;

    return [value, delta, rollingMean, hour];
  });
}

// Run the full detection pipeline.
// Returns { isAnomaly, anomalyScore, earlyWarning }.
export function detectAnomalies(historicalData, config) {
  const iforestConfig = config.isolationForest || {};

  // Need a few points before the forest is meaningful.
  if (!historicalData || historicalData.length < 4) {
    return { isAnomaly: false, anomalyScore: 0, earlyWarning: false };
  }

  const features = standardize(buildFeatureVectors(historicalData));

  const forest = new IsolationForest({
    numTrees: iforestConfig.numTrees,
    sampleSize: iforestConfig.sampleSize
  }).fit(features);

  const latestScore = forest.score(features[features.length - 1]);
  const threshold = iforestConfig.anomalyThreshold || 0.6;
  const isAnomaly = latestScore >= threshold;

  // Only warn when the anomaly is an *upward* excursion — falling PPM is good
  // news, not a hazard.
  const latest = historicalData[historicalData.length - 1].value;
  const previous = historicalData[historicalData.length - 2].value;
  const rising = latest >= previous;

  return {
    isAnomaly,
    anomalyScore: latestScore,
    earlyWarning: isAnomaly && rising
  };
}
