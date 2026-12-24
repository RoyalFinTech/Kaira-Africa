export type ControlObservation = { label: string; value: number };
export type ControlChartPoint = { index: number; label: string; value: number; zScore: number; status: "in-control" | "warning" | "out-of-control" };
/**
 * Individuals / moving-range control chart.
 * Sigma is estimated from the average consecutive moving range (d2 = 1.128).
 * Warning limits are ±2 sigma; control limits are ±3 sigma.
 * Applies supplementary Western Electric-style run rules as review signals.
 */
export function individualsMovingRangeChart(observations: ControlObservation[]) {
  if (observations.length < 8) throw new Error("Enter at least 8 observations to calculate a control chart.");
  if (observations.length > 500) throw new Error("A control chart is limited to 500 observations.");
  if (observations.some((row) => !row.label.trim() || !Number.isFinite(row.value))) {
    throw new Error("Every row needs a label and a finite numeric observation.");
  }
  const values = observations.map((row) => row.value);
  const centerLine = values.reduce((sum, value) => sum + value, 0) / values.length;
  const movingRanges = values.slice(1).map((value, index) => Math.abs(value - values[index]));
  const averageMovingRange = movingRanges.reduce((sum, value) => sum + value, 0) / movingRanges.length;
  const sigma = averageMovingRange / 1.128;
  if (!Number.isFinite(sigma) || sigma <= 0) throw new Error("Control limits cannot be estimated because the observations have no process variation.");
  const controlLimits = { lower: centerLine - 3 * sigma, upper: centerLine + 3 * sigma };
  const warningLimits = { lower: centerLine - 2 * sigma, upper: centerLine + 2 * sigma };
  const points: ControlChartPoint[] = observations.map((row, index) => {
    const zScore = (row.value - centerLine) / sigma;
    return { index: index + 1, label: row.label, value: row.value, zScore, status: Math.abs(zScore) > 3 ? "out-of-control" : Math.abs(zScore) > 2 ? "warning" : "in-control" };
  });
  const signals: Array<{ rule: string; indices: number[]; severity: "warning" | "out-of-control"; message: string }> = [];
  points.forEach((point) => {
    if (Math.abs(point.zScore) > 3) signals.push({ rule: "Beyond 3σ", indices: [point.index], severity: "out-of-control", message: `Observation ${point.index} is outside a control limit.` });
  });
  for (let end = 2; end < points.length; end++) {
    const window = points.slice(end - 2, end + 1);
    const high = window.filter((point) => point.zScore > 2).length;
    const low = window.filter((point) => point.zScore < -2).length;
    if (high >= 2 || low >= 2) signals.push({ rule: "2 of 3 beyond 2σ", indices: window.filter((point) => Math.abs(point.zScore) > 2).map((point) => point.index), severity: "warning", message: "Two of three consecutive observations are beyond the same 2σ warning boundary." });
  }
  for (let end = 4; end < points.length; end++) {
    const window = points.slice(end - 4, end + 1);
    const high = window.filter((point) => point.zScore > 1).length;
    const low = window.filter((point) => point.zScore < -1).length;
    if (high >= 4 || low >= 4) signals.push({ rule: "4 of 5 beyond 1σ", indices: window.filter((point) => Math.abs(point.zScore) > 1).map((point) => point.index), severity: "warning", message: "Four of five consecutive observations are beyond the same 1σ boundary." });
  }
  for (let end = 7; end < points.length; end++) {
    const window = points.slice(end - 7, end + 1);
    if (window.every((point) => point.zScore > 0) || window.every((point) => point.zScore < 0)) {
      signals.push({ rule: "8 consecutive on one side", indices: window.map((point) => point.index), severity: "warning", message: "Eight consecutive observations fall on the same side of the centre line." });
    }
  }
  return {
    chartType: "Individuals (I) chart",
    observations: points.length,
    centerLine: Number(centerLine.toFixed(6)),
    sigmaEstimate: Number(sigma.toFixed(6)),
    averageMovingRange: Number(averageMovingRange.toFixed(6)),
    controlLimits: { lower: Number(controlLimits.lower.toFixed(6)), upper: Number(controlLimits.upper.toFixed(6)) },
    warningLimits: { lower: Number(warningLimits.lower.toFixed(6)), upper: Number(warningLimits.upper.toFixed(6)) },
    points,
    signals: signals.filter((signal, index, all) => all.findIndex((candidate) => candidate.rule === signal.rule && candidate.indices.join(",") === signal.indices.join(",")) === index),
    method: "Individuals chart: centre line = arithmetic mean; sigma estimated as average moving range / 1.128; control limits = centre ±3σ; warning limits = centre ±2σ. Supplementary run rules are review signals.",
    caveat: "Control limits describe process behaviour; they are not specification limits or guarantees. Investigate signals with process context before taking action. For subgrouped data, use an X-bar/R or X-bar/S chart instead."
  };
}
