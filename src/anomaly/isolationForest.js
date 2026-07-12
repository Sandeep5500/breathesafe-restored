// Minimal, self-contained Isolation Forest.
//
// Isolation Forest (Liu, Ting & Zhou, 2008) is an unsupervised anomaly
// detector. It builds an ensemble of random binary trees ("isolation trees").
// Because anomalies are few and different, a random split isolates them close
// to the root, so their expected path length is short. The anomaly score is
//
//     s(x) = 2 ^ ( -E[h(x)] / c(psi) )
//
// where h(x) is the path length to isolate x, psi is the sub-sample size, and
// c(psi) is the average path length of an unsuccessful BST search, used to
// normalise. s -> 1 means anomaly, s -> 0.5 means "normal".

const EULER_MASCHERONI = 0.5772156649015329;

// Average path length of an unsuccessful search in a BST of n nodes.
function averagePathLength(n) {
  if (n <= 1) return 0;
  const harmonic = Math.log(n - 1) + EULER_MASCHERONI;
  return 2 * harmonic - (2 * (n - 1)) / n;
}

function randomSample(data, size) {
  if (data.length <= size) return data.slice();
  const copy = data.slice();
  // Partial Fisher-Yates: shuffle only the first `size` slots.
  for (let i = 0; i < size; i++) {
    const j = i + Math.floor(Math.random() * (copy.length - i));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy.slice(0, size);
}

// Recursively build a single isolation tree.
function buildTree(data, currentDepth, maxDepth) {
  const size = data.length;
  if (currentDepth >= maxDepth || size <= 1) {
    return { type: "leaf", size };
  }

  const numFeatures = data[0].length;
  const feature = Math.floor(Math.random() * numFeatures);

  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < size; i++) {
    const v = data[i][feature];
    if (v < min) min = v;
    if (v > max) max = v;
  }
  // Degenerate split (all identical): turn into a leaf.
  if (min === max) {
    return { type: "leaf", size };
  }

  const splitValue = min + Math.random() * (max - min);

  const left = [];
  const right = [];
  for (let i = 0; i < size; i++) {
    if (data[i][feature] < splitValue) left.push(data[i]);
    else right.push(data[i]);
  }

  return {
    type: "internal",
    feature,
    splitValue,
    left: buildTree(left, currentDepth + 1, maxDepth),
    right: buildTree(right, currentDepth + 1, maxDepth)
  };
}

// Length of the path a point travels before being isolated.
function pathLength(point, node, currentDepth) {
  if (node.type === "leaf") {
    // Add the expected remaining depth for the un-split points in this leaf.
    return currentDepth + averagePathLength(node.size);
  }
  const branch = point[node.feature] < node.splitValue ? node.left : node.right;
  return pathLength(point, branch, currentDepth + 1);
}

export default class IsolationForest {
  constructor({ numTrees = 100, sampleSize = 256 } = {}) {
    this.numTrees = numTrees;
    this.sampleSize = sampleSize;
    this.trees = [];
    this.normalizer = 1;
  }

  fit(data) {
    if (!Array.isArray(data) || data.length === 0) {
      this.trees = [];
      return this;
    }

    const psi = Math.min(this.sampleSize, data.length);
    // Trees are grown to the depth at which a balanced tree would isolate psi
    // points; deeper splits add little and mostly cost time.
    const maxDepth = Math.ceil(Math.log2(Math.max(2, psi)));

    this.trees = [];
    for (let t = 0; t < this.numTrees; t++) {
      const sample = randomSample(data, psi);
      this.trees.push(buildTree(sample, 0, maxDepth));
    }
    this.normalizer = averagePathLength(psi) || 1;
    return this;
  }

  // Anomaly score in [0, 1]; higher is more anomalous.
  score(point) {
    if (this.trees.length === 0) return 0.5;
    let total = 0;
    for (let t = 0; t < this.trees.length; t++) {
      total += pathLength(point, this.trees[t], 0);
    }
    const expected = total / this.trees.length;
    return Math.pow(2, -expected / this.normalizer);
  }

  scoreAll(data) {
    return data.map(point => this.score(point));
  }
}
