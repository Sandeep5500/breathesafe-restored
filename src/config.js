// Central configuration for BreatheSafe.
//
// The anomaly-detection block controls the Isolation Forest early-warning
// system. Everything is data-driven so the model can be tuned (or disabled)
// without touching application code.
export const anomalyConfig = {
  // Master switch for the anomaly-detection pipeline.
  enabled: true,

  // Detection algorithm. Currently only "isolation-forest" is implemented;
  // the field exists so alternative detectors can be dropped in later.
  algorithm: "isolation-forest",

  // Isolation Forest hyper-parameters.
  isolationForest: {
    numTrees: 100, // ensemble size (t)
    sampleSize: 24, // sub-sampling size per tree (psi)
    anomalyThreshold: 0.6 // score in [0,1]; higher == more anomalous
  },

  // Early-warning horizon. Anomalous upward trends flag hazardous air this
  // many hours ahead of it actually crossing the toxic threshold.
  forecastHorizonHours: 4,

  // PPM level considered hazardous / toxic.
  toxicThresholdPPM: 3000
};
