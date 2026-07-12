# Breathe Safe - Air Quality Monitoring App

Breathe Safe is a Progressive Web Application (PWA) that pairs distributed **Arduino** air-quality sensors with real-time monitoring and **Isolation-Forest anomaly detection**. It displays live Particulate Matter (PPM) levels and warns users of hazardous pollution up to **4 hours** before it reaches toxic levels.

![Breathe Safe Mockup](public/breathe_safe_mockup.png)

## Key Features

*   **Real-Time Monitoring**: Fetches live PPM data from Arduino sensors via ThingSpeak channels.
*   **Geolocation**: Automatically autodetects your location to find the nearest sensor.
*   **Smart Alerts**: Color-coded status updates (Safe, Warning, Critical) based on current air quality.
*   **Isolation-Forest Anomaly Detection**: **[NEW]** An unsupervised Isolation Forest scores recent readings for anomalous upward trends and warns of hazardous air up to 4 hours before it turns toxic.
*   **Interactive Maps & Charts**: View sensor locations and historical trends.

## Anomaly Detection

The early-warning system uses an **Isolation Forest** (Liu, Ting & Zhou, 2008) — an unsupervised ensemble anomaly detector. Rather than looking only at the current PPM, it turns each reading into a small feature vector (value, rate-of-change, rolling mean, hour-of-day), standardises the features, and builds a forest of random isolation trees. Points that are isolated with short average path lengths score as anomalies; an anomalous **upward** excursion raises an early warning that hazardous air is likely within the forecast horizon.

**Layout**

| File | Responsibility |
| --- | --- |
| [`src/anomaly/isolationForest.js`](src/anomaly/isolationForest.js) | Self-contained Isolation Forest (tree construction, path length, anomaly score `s = 2^(-E[h(x)]/c(ψ))`). |
| [`src/anomaly/detector.js`](src/anomaly/detector.js) | Feature engineering, standardisation, and the early-warning decision. |
| [`src/config.js`](src/config.js) | Tunable hyper-parameters and feature flags. |

**Configuration** — everything is data-driven via [`src/config.js`](src/config.js), so the model can be tuned or disabled without touching application code:

```js
export const anomalyConfig = {
  enabled: true,                 // master switch for the pipeline
  algorithm: "isolation-forest", // pluggable detector
  isolationForest: {
    numTrees: 100,               // ensemble size
    sampleSize: 24,              // sub-sample per tree
    anomalyThreshold: 0.6        // score in [0,1]; higher == more anomalous
  },
  forecastHorizonHours: 4,       // early-warning lookahead
  toxicThresholdPPM: 3000        // level considered hazardous
};
```

## Getting Started

```bash
yarn install
yarn start
```

The app runs at `http://localhost:3000`.
