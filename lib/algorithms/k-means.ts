export interface StudentFeatureVector {
  studentId: number;
  averageMastery: number;       // 0.0 - 1.0 (BKT average)
  averageAssessmentScore: number; // 0.0 - 1.0
  totalAttempts: number;        // integer count
  completionRate: number;       // 0.0 - 1.0
  timeSpentHours?: number;      // estimated or logged hours
}

export interface ClusterDefinition {
  id: number;
  labelArabic: string;
  labelEnglish: string;
  descriptionArabic: string;
  pedagogicalRecommendation: string;
  centroid: number[];
}

export interface KMeansResult {
  clusters: Array<{
    cluster: ClusterDefinition;
    memberStudentIds: number[];
  }>;
  studentClusterMap: Map<number, ClusterDefinition>;
  iterations: number;
}

const DEFAULT_PERSONAS: Array<Omit<ClusterDefinition, "centroid">> = [
  {
    id: 0,
    labelArabic: "متعلمون بحاجة لدعم مكثف",
    labelEnglish: "Struggling Learners",
    descriptionArabic: "طلاب بمستويات إتقان ودرجات اختبار منخفضة وعدد محاولات مرتفع، يحتاجون تبسيط وتوجيه.",
    pedagogicalRecommendation: "التركيز على الشروحات التأسيسية وأمثلة خطوة بخطوة وتخفيف صعوبة الأسئلة التمهيدية.",
  },
  {
    id: 1,
    labelArabic: "متعلمون بوتيرة منتظمة",
    labelEnglish: "Steady / Practice-Oriented",
    descriptionArabic: "طلاب بتقدم وإتقان متوسط يستفيدون من التمارين العملية وحل المشكلات المتدرجة.",
    pedagogicalRecommendation: "تقديم تمارين برمجية تطبيقية وتوضيح حالات الاستخدام الشائعة لتحسين الثقة والسرعة.",
  },
  {
    id: 2,
    labelArabic: "متعلمون سريعو الإتقان",
    labelEnglish: "Fast / Advanced Learners",
    descriptionArabic: "طلاب بمعدل إتقان عالٍ ودرجات مرتفعة ومحاولات قليلة.",
    pedagogicalRecommendation: "تقديم تحديات خوارزمية ومسائل معقدة ومشاريع مصغرة لاختبار العمق المعرفي.",
  },
];

function euclideanDistance(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

function vectorFromStudent(s: StudentFeatureVector): number[] {
  return [
    s.averageMastery,
    s.averageAssessmentScore,
    Math.min(s.totalAttempts / 20, 1), // normalized attempts
    s.completionRate,
    Math.min((s.timeSpentHours ?? 1) / 50, 1), // normalized hours
  ];
}

/**
 * Runs K-Means clustering on student learning profiles.
 * Safe fallback for small datasets (< k students).
 */
export function runKMeans(
  students: StudentFeatureVector[],
  k = 3,
  maxIterations = 50,
): KMeansResult {
  const result: KMeansResult = {
    clusters: [],
    studentClusterMap: new Map(),
    iterations: 0,
  };

  if (students.length === 0) {
    return result;
  }

  // Handle small student pool by rule mapping
  if (students.length < k) {
    const defaultCluster: ClusterDefinition = {
      ...DEFAULT_PERSONAS[1],
      centroid: [0.5, 0.5, 0.5, 0.5, 0.5],
    };

    students.forEach((s) => {
      let chosen = DEFAULT_PERSONAS[1];
      if (s.averageMastery < 0.40) chosen = DEFAULT_PERSONAS[0];
      else if (s.averageMastery >= 0.80) chosen = DEFAULT_PERSONAS[2];

      const cDef: ClusterDefinition = { ...chosen, centroid: vectorFromStudent(s) };
      result.studentClusterMap.set(s.studentId, cDef);
    });

    result.clusters = DEFAULT_PERSONAS.map((p) => ({
      cluster: { ...p, centroid: [0.5, 0.5, 0.5, 0.5, 0.5] },
      memberStudentIds: students
        .filter((s) => result.studentClusterMap.get(s.studentId)?.id === p.id)
        .map((s) => s.studentId),
    }));

    return result;
  }

  const vectors = students.map((s) => ({
    studentId: s.studentId,
    vec: vectorFromStudent(s),
  }));

  const dimensions = vectors[0].vec.length;

  // Initialize centroids spread across mastery dimension
  const sortedByMastery = [...vectors].sort((a, b) => a.vec[0] - b.vec[0]);
  const centroids: number[][] = [];
  const step = Math.floor(sortedByMastery.length / k);

  for (let i = 0; i < k; i++) {
    const idx = Math.min(i * step, sortedByMastery.length - 1);
    centroids.push([...sortedByMastery[idx].vec]);
  }

  let assignments = new Array(vectors.length).fill(0);
  let changed = true;
  let iter = 0;

  while (changed && iter < maxIterations) {
    changed = false;
    iter++;

    // Assignment step
    for (let i = 0; i < vectors.length; i++) {
      let bestDist = Infinity;
      let bestCluster = 0;

      for (let c = 0; c < k; c++) {
        const d = euclideanDistance(vectors[i].vec, centroids[c]);
        if (d < bestDist) {
          bestDist = d;
          bestCluster = c;
        }
      }

      if (assignments[i] !== bestCluster) {
        assignments[i] = bestCluster;
        changed = true;
      }
    }

    // Update step
    const counts = new Array(k).fill(0);
    const newCentroids = Array.from({ length: k }, () => new Array(dimensions).fill(0));

    for (let i = 0; i < vectors.length; i++) {
      const c = assignments[i];
      counts[c]++;
      for (let d = 0; d < dimensions; d++) {
        newCentroids[c][d] += vectors[i].vec[d];
      }
    }

    for (let c = 0; c < k; c++) {
      if (counts[c] > 0) {
        for (let d = 0; d < dimensions; d++) {
          centroids[c][d] = newCentroids[c][d] / counts[c];
        }
      }
    }
  }

  // Sort centroids by average mastery so cluster 0 is struggling, 1 is steady, 2 is fast
  const indexedCentroids = centroids.map((c, i) => ({ originalIdx: i, mastery: c[0] }));
  indexedCentroids.sort((a, b) => a.mastery - b.mastery);

  const clusterMapping = new Map<number, number>();
  indexedCentroids.forEach((item, sortedIdx) => {
    clusterMapping.set(item.originalIdx, sortedIdx);
  });

  const finalClusters: KMeansResult["clusters"] = DEFAULT_PERSONAS.map((persona, idx) => {
    const origIdx = indexedCentroids[idx]?.originalIdx ?? idx;
    return {
      cluster: {
        ...persona,
        centroid: centroids[origIdx] ?? [0.5, 0.5, 0.5, 0.5, 0.5],
      },
      memberStudentIds: [],
    };
  });

  for (let i = 0; i < vectors.length; i++) {
    const origCluster = assignments[i];
    const targetClusterIdx = clusterMapping.get(origCluster) ?? 0;
    const studentId = vectors[i].studentId;
    const clusterDef = finalClusters[targetClusterIdx].cluster;

    finalClusters[targetClusterIdx].memberStudentIds.push(studentId);
    result.studentClusterMap.set(studentId, clusterDef);
  }

  result.clusters = finalClusters;
  result.iterations = iter;

  return result;
}
