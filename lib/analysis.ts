export type PriceRow = {
  date: string;
  close: number;
};

export type CoefficientResult = {
  term: string;
  estimate: number;
  stdError: number;
  tStat: number;
  pValue: number;
  significant: boolean;
};

export type AnalysisResult = {
  observations: number;
  regression: {
    alpha: number;
    beta: number;
    rSquared: number;
    adjustedRSquared: number;
    fStatistic: number;
    residualStdError: number;
    durbinWatson: number;
    coefficients: CoefficientResult[];
  };
  series: Array<{
    date: string;
    stock?: number;
    benchmark?: number;
    forecast?: number;
    interval80?: [number, number];
    interval95?: [number, number];
    lower80?: number;
    upper80?: number;
    lower?: number;
    upper?: number;
  }>;
  forecast: Array<{
    date: string;
    forecast: number;
    lower80: number;
    upper80: number;
    lower: number;
    upper: number;
  }>;
  arima: {
    order: string;
    phi: number;
    drift: number;
    sigma: number;
    aic: number;
    bic: number;
  };
  vectorAutoregression: {
    order: string;
    observations: number;
    nextReturn: number;
    stockLag: number;
    marketLag: number;
    technologyLag: number;
  };
  garch: {
    order: string;
    omega: number;
    alpha: number;
    beta: number;
    persistence: number;
    dailyVolatility: number;
    annualizedVolatility: number;
    valueAtRisk95: number;
  };
};

function mean(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
}

function variance(values: number[], centre = mean(values)) {
  return values.reduce((sum, value) => sum + (value - centre) ** 2, 0) / Math.max(1, values.length - 1);
}

function erf(value: number) {
  const sign = value < 0 ? -1 : 1;
  const x = Math.abs(value);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const t = 1 / (1 + p * x);
  const y = 1 - (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t) * Math.exp(-x * x);
  return sign * y;
}

function twoSidedPValue(tStatistic: number) {
  const normalCdf = 0.5 * (1 + erf(Math.abs(tStatistic) / Math.sqrt(2)));
  return Math.max(0, Math.min(1, 2 * (1 - normalCdf)));
}

function toIsoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function nextBusinessDate(date: Date) {
  const next = new Date(date);
  do {
    next.setUTCDate(next.getUTCDate() + 1);
  } while (next.getUTCDay() === 0 || next.getUTCDay() === 6);
  return next;
}

function invertMatrix(matrix: number[][]) {
  const size = matrix.length;
  const augmented = matrix.map((row, rowIndex) => [
    ...row,
    ...Array.from({ length: size }, (_, columnIndex) => rowIndex === columnIndex ? 1 : 0),
  ]);

  for (let column = 0; column < size; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < size; row += 1) {
      if (Math.abs(augmented[row][column]) > Math.abs(augmented[pivot][column])) pivot = row;
    }
    [augmented[column], augmented[pivot]] = [augmented[pivot], augmented[column]];
    const divisor = Math.abs(augmented[column][column]) < 1e-12 ? 1e-12 : augmented[column][column];
    augmented[column] = augmented[column].map((value) => value / divisor);
    for (let row = 0; row < size; row += 1) {
      if (row === column) continue;
      const factor = augmented[row][column];
      augmented[row] = augmented[row].map((value, index) => value - factor * augmented[column][index]);
    }
  }

  return augmented.map((row) => row.slice(size));
}

function fitLinearModel(features: number[][], targets: number[]) {
  const width = features[0]?.length ?? 0;
  const xtx = Array.from({ length: width }, () => Array.from({ length: width }, () => 0));
  const xty = Array.from({ length: width }, () => 0);

  features.forEach((row, rowIndex) => {
    row.forEach((value, column) => {
      xty[column] += value * targets[rowIndex];
      row.forEach((other, otherColumn) => {
        xtx[column][otherColumn] += value * other;
      });
    });
  });
  for (let index = 0; index < width; index += 1) xtx[index][index] += 1e-10;

  const inverse = invertMatrix(xtx);
  return inverse.map((row) => row.reduce((sum, value, index) => sum + value * xty[index], 0));
}

function returnsByDate(rows: PriceRow[]) {
  return new Map(rows.slice(1).map((row, index) => [
    row.date,
    Math.log(row.close / rows[index].close),
  ]));
}

export function buildSampleRows(): PriceRow[] {
  const rows: PriceRow[] = [];
  let day = new Date('2026-04-20T00:00:00Z');
  let price = 184.2;
  for (let index = 0; index < 88; index += 1) {
    if (day.getUTCDay() !== 0 && day.getUTCDay() !== 6) {
      const dailyReturn = 0.0012 + Math.sin(index * 0.48) * 0.008 + Math.cos(index * 0.19) * 0.0045;
      price *= 1 + dailyReturn;
      rows.push({ date: toIsoDate(day), close: Number(price.toFixed(2)) });
    }
    day = new Date(day.getTime() + 86_400_000);
  }
  return rows;
}

export function parseCsv(text: string): PriceRow[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 3) throw new Error('The file needs a header and at least two data rows.');

  const delimiter = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ',';
  const split = (line: string) => {
    const values: string[] = [];
    let current = '';
    let quoted = false;
    for (let index = 0; index < line.length; index += 1) {
      const character = line[index];
      if (character === '"') {
        if (quoted && line[index + 1] === '"') {
          current += '"';
          index += 1;
        } else {
          quoted = !quoted;
        }
      } else if (character === delimiter && !quoted) {
        values.push(current.trim());
        current = '';
      } else {
        current += character;
      }
    }
    values.push(current.trim());
    return values;
  };

  const headers = split(lines[0]).map((header) => header.toLowerCase().replace(/[^a-z]/g, ''));
  const dateIndex = headers.findIndex((header) => ['date', 'datetime', 'tradingdate', 'timestamp'].includes(header));
  const closeIndex = headers.findIndex((header) => ['close', 'closingprice', 'adjclose', 'adjustedclose', 'price'].includes(header));
  if (dateIndex === -1 || closeIndex === -1) throw new Error('Use columns named “Date” and “Close”.');

  const rows = lines.slice(1).map(split).map((cells) => {
    const rawClose = cells[closeIndex]?.replace(/[$£€,%\s]/g, '');
    const date = new Date(cells[dateIndex]);
    return {
      date: Number.isNaN(date.getTime()) ? cells[dateIndex] : toIsoDate(date),
      close: Number(rawClose),
    };
  }).filter((row) => row.date && Number.isFinite(row.close) && row.close > 0);

  if (rows.length < 20) throw new Error('At least 20 valid dated closing prices are required.');
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

export function parseSheetRows(rawRows: unknown[][]): PriceRow[] {
  if (rawRows.length < 3) throw new Error('The workbook needs a header and at least two data rows.');
  const headers = rawRows[0].map((value) => String(value ?? '').toLowerCase().replace(/[^a-z]/g, ''));
  const dateIndex = headers.findIndex((header) => ['date', 'datetime', 'tradingdate', 'timestamp'].includes(header));
  const closeIndex = headers.findIndex((header) => ['close', 'closingprice', 'adjclose', 'adjustedclose', 'price'].includes(header));
  if (dateIndex === -1 || closeIndex === -1) throw new Error('Use columns named “Date” and “Close”.');

  const rows = rawRows.slice(1).map((cells) => {
    const rawDate = cells[dateIndex];
    const serialDate = typeof rawDate === 'number'
      ? new Date(Date.UTC(1899, 11, 30) + rawDate * 86_400_000)
      : new Date(String(rawDate ?? ''));
    const close = Number(String(cells[closeIndex] ?? '').replace(/[$£€,%\s]/g, ''));
    return { date: Number.isNaN(serialDate.getTime()) ? '' : toIsoDate(serialDate), close };
  }).filter((row) => row.date && Number.isFinite(row.close) && row.close > 0);

  if (rows.length < 20) throw new Error('At least 20 valid dated closing prices are required.');
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

export function runMarketAnalysis(
  stockRows: PriceRow[],
  benchmarkRows: PriceRow[],
  technologyRows: PriceRow[],
  benchmarkLabel = 'Benchmark',
): AnalysisResult {
  if (stockRows.length < 20 || benchmarkRows.length < 20 || technologyRows.length < 20) {
    throw new Error('At least 20 aligned market sessions are required.');
  }

  const stockReturnMap = returnsByDate(stockRows);
  const benchmarkReturnMap = returnsByDate(benchmarkRows);
  const technologyReturnMap = returnsByDate(technologyRows);
  const dates = Array.from(stockReturnMap.keys()).filter((date) => (
    benchmarkReturnMap.has(date) && technologyReturnMap.has(date)
  ));
  if (dates.length < 18) throw new Error('Not enough aligned sessions for the three models.');

  const stockReturns = dates.map((date) => stockReturnMap.get(date) ?? 0);
  const benchmarkReturns = dates.map((date) => benchmarkReturnMap.get(date) ?? 0);
  const technologyReturns = dates.map((date) => technologyReturnMap.get(date) ?? 0);

  const xMean = mean(benchmarkReturns);
  const yMean = mean(stockReturns);
  const sxx = benchmarkReturns.reduce((sum, value) => sum + (value - xMean) ** 2, 0);
  const sxy = benchmarkReturns.reduce((sum, value, index) => sum + (value - xMean) * (stockReturns[index] - yMean), 0);
  const beta = sxx === 0 ? 0 : sxy / sxx;
  const alpha = yMean - beta * xMean;
  const fitted = benchmarkReturns.map((value) => alpha + beta * value);
  const residuals = stockReturns.map((value, index) => value - fitted[index]);
  const sse = residuals.reduce((sum, value) => sum + value ** 2, 0);
  const sst = stockReturns.reduce((sum, value) => sum + (value - yMean) ** 2, 0);
  const n = stockReturns.length;
  const rSquared = sst === 0 ? 0 : Math.max(0, 1 - sse / sst);
  const adjustedRSquared = 1 - (1 - rSquared) * ((n - 1) / Math.max(1, n - 2));
  const residualVariance = sse / Math.max(1, n - 2);
  const residualStdError = Math.sqrt(residualVariance);
  const betaStdError = Math.sqrt(residualVariance / Math.max(sxx, 1e-12));
  const alphaStdError = Math.sqrt(residualVariance * (1 / n + (xMean ** 2) / Math.max(sxx, 1e-12)));
  const betaT = beta / Math.max(betaStdError, 1e-12);
  const alphaT = alpha / Math.max(alphaStdError, 1e-12);
  const fStatistic = (rSquared / Math.max(1e-12, 1 - rSquared)) * Math.max(1, n - 2);
  const durbinWatson = residuals.slice(1).reduce((sum, value, index) => sum + (value - residuals[index]) ** 2, 0) / Math.max(sse, 1e-12);

  const closes = stockRows.map((row) => row.close);
  const differences = closes.slice(1).map((close, index) => close - closes[index]);
  const lagged = differences.slice(0, -1);
  const current = differences.slice(1);
  const lagMean = mean(lagged);
  const currentMean = mean(current);
  const lagVariance = lagged.reduce((sum, value) => sum + (value - lagMean) ** 2, 0);
  const phiRaw = lagged.reduce((sum, value, index) => sum + (value - lagMean) * (current[index] - currentMean), 0) / Math.max(lagVariance, 1e-12);
  const phi = Math.max(-0.95, Math.min(0.95, phiRaw));
  const drift = currentMean - phi * lagMean;
  const arResiduals = current.map((value, index) => value - (drift + phi * lagged[index]));
  const sigma = Math.sqrt(arResiduals.reduce((sum, value) => sum + value ** 2, 0) / Math.max(1, arResiduals.length - 2));

  const lastDate = new Date(`${stockRows[stockRows.length - 1].date}T00:00:00Z`);
  let futureDate = lastDate;
  let futurePrice = closes[closes.length - 1];
  let previousDifference = differences[differences.length - 1];
  const forecast = Array.from({ length: 10 }, (_, index) => {
    const predictedDifference = drift + phi * previousDifference;
    futurePrice = Math.max(0.01, futurePrice + predictedDifference);
    previousDifference = predictedDifference;
    futureDate = nextBusinessDate(futureDate);
    const interval80 = 1.282 * sigma * Math.sqrt(index + 1);
    const interval95 = 1.96 * sigma * Math.sqrt(index + 1);
    return {
      date: toIsoDate(futureDate),
      forecast: Number(futurePrice.toFixed(2)),
      lower80: Number(Math.max(0.01, futurePrice - interval80).toFixed(2)),
      upper80: Number((futurePrice + interval80).toFixed(2)),
      lower: Number(Math.max(0.01, futurePrice - interval95).toFixed(2)),
      upper: Number((futurePrice + interval95).toFixed(2)),
    };
  });

  const benchmarkCloses = new Map(benchmarkRows.map((row) => [row.date, row.close]));
  const commonHistory = stockRows.filter((row) => benchmarkCloses.has(row.date));
  const firstStockClose = commonHistory[0].close;
  const firstBenchmarkClose = benchmarkCloses.get(commonHistory[0].date) ?? 1;
  const historySeries = commonHistory.map((row) => ({
    date: row.date,
    stock: Number(((row.close / firstStockClose) * 100).toFixed(2)),
    benchmark: Number((((benchmarkCloses.get(row.date) ?? firstBenchmarkClose) / firstBenchmarkClose) * 100).toFixed(2)),
  }));
  const lastNormalized = historySeries[historySeries.length - 1].stock ?? 100;
  const forecastSeries = forecast.map((row) => ({
    date: row.date,
    forecast: Number(((row.forecast / closes[closes.length - 1]) * lastNormalized).toFixed(2)),
    lower80: Number(((row.lower80 / closes[closes.length - 1]) * lastNormalized).toFixed(2)),
    upper80: Number(((row.upper80 / closes[closes.length - 1]) * lastNormalized).toFixed(2)),
    lower: Number(((row.lower / closes[closes.length - 1]) * lastNormalized).toFixed(2)),
    upper: Number(((row.upper / closes[closes.length - 1]) * lastNormalized).toFixed(2)),
    interval80: [
      Number(((row.lower80 / closes[closes.length - 1]) * lastNormalized).toFixed(2)),
      Number(((row.upper80 / closes[closes.length - 1]) * lastNormalized).toFixed(2)),
    ] as [number, number],
    interval95: [
      Number(((row.lower / closes[closes.length - 1]) * lastNormalized).toFixed(2)),
      Number(((row.upper / closes[closes.length - 1]) * lastNormalized).toFixed(2)),
    ] as [number, number],
  }));

  const varFeatures = dates.slice(1).map((_, index) => [
    1,
    stockReturns[index],
    benchmarkReturns[index],
    technologyReturns[index],
  ]);
  const varTargets = stockReturns.slice(1);
  const varCoefficients = fitLinearModel(varFeatures, varTargets);
  const finalVector = [
    1,
    stockReturns[stockReturns.length - 1],
    benchmarkReturns[benchmarkReturns.length - 1],
    technologyReturns[technologyReturns.length - 1],
  ];
  const nextVarReturn = finalVector.reduce((sum, value, index) => sum + value * (varCoefficients[index] ?? 0), 0);

  const returnMean = mean(stockReturns);
  const innovations = stockReturns.map((value) => value - returnMean);
  const unconditionalVariance = Math.max(1e-10, variance(innovations, 0));
  let best = { alpha: 0.08, beta: 0.88, omega: unconditionalVariance * 0.04, score: Number.POSITIVE_INFINITY, lastVariance: unconditionalVariance };
  for (let alphaCandidate = 0.04; alphaCandidate <= 0.24; alphaCandidate += 0.02) {
    for (let betaCandidate = 0.64; betaCandidate <= 0.94; betaCandidate += 0.02) {
      if (alphaCandidate + betaCandidate >= 0.99) continue;
      const omegaCandidate = unconditionalVariance * (1 - alphaCandidate - betaCandidate);
      let conditionalVariance = unconditionalVariance;
      let score = 0;
      for (let index = 1; index < innovations.length; index += 1) {
        conditionalVariance = omegaCandidate
          + alphaCandidate * innovations[index - 1] ** 2
          + betaCandidate * conditionalVariance;
        score += Math.log(Math.max(conditionalVariance, 1e-12))
          + innovations[index] ** 2 / Math.max(conditionalVariance, 1e-12);
      }
      if (score < best.score) {
        best = { alpha: alphaCandidate, beta: betaCandidate, omega: omegaCandidate, score, lastVariance: conditionalVariance };
      }
    }
  }
  const forecastVariance = best.omega
    + best.alpha * innovations[innovations.length - 1] ** 2
    + best.beta * best.lastVariance;
  const dailyVolatility = Math.sqrt(Math.max(forecastVariance, 1e-12));

  const k = 3;
  const logLikelihoodPart = n * Math.log(Math.max(1e-12, sse / n));
  const aic = logLikelihoodPart + 2 * k;
  const bic = logLikelihoodPart + Math.log(n) * k;
  const alphaPValue = twoSidedPValue(alphaT);
  const betaPValue = twoSidedPValue(betaT);

  return {
    observations: dates.length,
    regression: {
      alpha,
      beta,
      rSquared,
      adjustedRSquared,
      fStatistic,
      residualStdError,
      durbinWatson,
      coefficients: [
        { term: 'Intercept (α)', estimate: alpha, stdError: alphaStdError, tStat: alphaT, pValue: alphaPValue, significant: alphaPValue < 0.05 },
        { term: `${benchmarkLabel} return (β)`, estimate: beta, stdError: betaStdError, tStat: betaT, pValue: betaPValue, significant: betaPValue < 0.05 },
      ],
    },
    series: [...historySeries, ...forecastSeries],
    forecast,
    arima: {
      order: 'ARIMA(1,1,0)',
      phi,
      drift,
      sigma,
      aic,
      bic,
    },
    vectorAutoregression: {
      order: 'VAR(1)',
      observations: varTargets.length,
      nextReturn: nextVarReturn * 100,
      stockLag: varCoefficients[1] ?? 0,
      marketLag: varCoefficients[2] ?? 0,
      technologyLag: varCoefficients[3] ?? 0,
    },
    garch: {
      order: 'GARCH(1,1)',
      omega: best.omega,
      alpha: best.alpha,
      beta: best.beta,
      persistence: best.alpha + best.beta,
      dailyVolatility: dailyVolatility * 100,
      annualizedVolatility: dailyVolatility * Math.sqrt(252) * 100,
      valueAtRisk95: closes[closes.length - 1] * 1.645 * dailyVolatility,
    },
  };
}
