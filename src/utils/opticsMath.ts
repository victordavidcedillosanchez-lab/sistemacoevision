export interface SpherocylinderRx {
  sphere: number;
  cylinder: number;
  axis: number;
}

export interface TranspositionResult {
  input: SpherocylinderRx;
  transposed: SpherocylinderRx;
  positiveForm: SpherocylinderRx;
  negativeForm: SpherocylinderRx;
  axisPower: number; // Potencia en el meridiano del eje
  counterAxis: number;
  counterAxisPower: number; // Potencia en el contra-eje (S + C)
}

export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function roundQuarter(val: number): number {
  return Math.round(val * 4) / 4;
}

export function normalizeAxis(axis: number): number {
  if (!Number.isFinite(axis)) return 180;
  const rounded = Math.round(axis);
  const mod = ((rounded - 1) % 180 + 180) % 180 + 1;
  return mod;
}

export function perpendicularAxis(axis: number): number {
  return normalizeAxis(axis + 90);
}

export function formatDiopter(val: number, alwaysSign = true): string {
  const clean = Math.abs(val) < 0.005 ? 0 : round2(val);
  if (clean === 0) return '0.00 D';
  const sign = clean > 0 && alwaysSign ? '+' : '';
  return `${sign}${clean.toFixed(2)} D`;
}

export function formatDiopterShort(val: number, alwaysSign = true): string {
  const clean = Math.abs(val) < 0.005 ? 0 : round2(val);
  if (clean === 0) return '0.00';
  const sign = clean > 0 && alwaysSign ? '+' : '';
  return `${sign}${clean.toFixed(2)}`;
}

export function transposeSpherocylinder(
  sphere: number,
  cylinder: number,
  axis: number
): TranspositionResult {
  const normAxis = normalizeAxis(axis);
  const s = round2(sphere);
  const c = round2(cylinder);
  const counterAxis = perpendicularAxis(normAxis);

  const transposedSphere = round2(s + c);
  const transposedCyl = round2(-c);
  const transposedAxis = Math.abs(c) < 0.005 ? normAxis : counterAxis;

  const input: SpherocylinderRx = { sphere: s, cylinder: c, axis: normAxis };
  const transposed: SpherocylinderRx = {
    sphere: transposedSphere,
    cylinder: transposedCyl,
    axis: transposedAxis,
  };

  const positiveForm = c >= 0 ? input : transposed;
  const negativeForm = c <= 0 ? input : transposed;

  return {
    input,
    transposed,
    positiveForm,
    negativeForm,
    axisPower: s,
    counterAxis,
    counterAxisPower: round2(s + c),
  };
}

export function computeSphericalEquivalent(sphere: number, cylinder: number): number {
  return round2(sphere + cylinder / 2);
}

export function classifyRefractiveError(
  sphere: number,
  cylinder: number
): { label: string; detail: string } {
  const m1 = round2(sphere);
  const m2 = round2(sphere + cylinder);
  const eps = 0.005;

  const z1 = Math.abs(m1) < eps;
  const z2 = Math.abs(m2) < eps;
  const equal = Math.abs(m1 - m2) < eps;

  if (z1 && z2) {
    return {
      label: 'Emetropía',
      detail: 'Ambos meridianos principales se encuentran en 0.00 D.',
    };
  }
  if (equal) {
    return m1 < 0
      ? {
          label: 'Miopía Simple',
          detail: 'Potencia negativa esférica uniforme en los 360°.',
        }
      : {
          label: 'Hipermetropía Simple',
          detail: 'Potencia positiva esférica uniforme en los 360°.',
        };
  }
  if ((z1 && m2 < -eps) || (z2 && m1 < -eps)) {
    return {
      label: 'Astigmatismo Miópico Simple',
      detail: 'Un meridiano es emétrope (0.00 D) y el ortogonal es miópico.',
    };
  }
  if ((z1 && m2 > eps) || (z2 && m1 > eps)) {
    return {
      label: 'Astigmatismo Hipermetrópico Simple',
      detail: 'Un meridiano es emétrope (0.00 D) y el ortogonal es hipermetrópico.',
    };
  }
  if (m1 < -eps && m2 < -eps) {
    return {
      label: 'Astigmatismo Miópico Compuesto',
      detail: 'Ambos meridianos principales tienen potencia negativa.',
    };
  }
  if (m1 > eps && m2 > eps) {
    return {
      label: 'Astigmatismo Hipermetrópico Compuesto',
      detail: 'Ambos meridianos principales tienen potencia positiva.',
    };
  }
  return {
    label: 'Astigmatismo Mixto',
    detail: 'Un meridiano es positivo (hipermetrópico) y su ortogonal negativo (miópico).',
  };
}

export function computeCrossedCylinders(
  sphere: number,
  cylinder: number,
  axis: number
): {
  cyl1: { power: number; axis: number; actsAtMeridian: number };
  cyl2: { power: number; axis: number; actsAtMeridian: number };
} {
  const normAxis = normalizeAxis(axis);
  const orthoAxis = perpendicularAxis(normAxis);
  const m1 = round2(sphere);
  const m2 = round2(sphere + cylinder);

  return {
    cyl1: {
      power: m1,
      axis: orthoAxis,
      actsAtMeridian: normAxis,
    },
    cyl2: {
      power: m2,
      axis: normAxis,
      actsAtMeridian: orthoAxis,
    },
  };
}

export interface VertexCompensationResult {
  exactRx: SpherocylinderRx;
  clinicalRx: SpherocylinderRx;
  meridian1Contact: number;
  meridian2Contact: number;
  needsAlert: boolean;
}

export function computeVertexCompensation(
  sphere: number,
  cylinder: number,
  axis: number,
  vertexMm: number
): VertexCompensationResult {
  const dMeters = Math.max(0, vertexMm) / 1000;
  const m1 = round2(sphere);
  const m2 = round2(sphere + cylinder);

  const comp = (fg: number) => {
    const denom = 1 - dMeters * fg;
    if (Math.abs(denom) < 0.01) return fg;
    return round2(fg / denom);
  };

  const fc1 = comp(m1);
  const fc2 = comp(m2);
  const normAxis = normalizeAxis(axis);

  const exactSphere = fc1;
  const exactCyl = round2(fc2 - fc1);

  const clinM1 = roundQuarter(fc1);
  const clinM2 = roundQuarter(fc2);

  return {
    exactRx: {
      sphere: exactSphere,
      cylinder: exactCyl,
      axis: normAxis,
    },
    clinicalRx: {
      sphere: clinM1,
      cylinder: round2(clinM2 - clinM1),
      axis: normAxis,
    },
    meridian1Contact: fc1,
    meridian2Contact: fc2,
    needsAlert: Math.abs(m1) >= 4 || Math.abs(m2) >= 4,
  };
}

export interface ToricBaseResult {
  design: 'posterior' | 'anterior';
  baseCurve: number;
  anteriorSpec: string;
  posteriorSpec: string;
  meridianBaseBack: number;
  meridianCrossBack: number;
}

export function computeToricBaseCurve(
  sphere: number,
  cylinder: number,
  axis: number,
  baseCurve: number,
  design: 'posterior' | 'anterior'
): ToricBaseResult {
  const { positiveForm, negativeForm } = transposeSpherocylinder(sphere, cylinder, axis);
  const cb = round2(baseCurve);

  if (design === 'posterior') {
    // Diseño moderno de cara posterior tórica (cilindro negativo)
    const backBase = round2(negativeForm.sphere - cb);
    const backCross = round2(negativeForm.sphere + negativeForm.cylinder - cb);
    return {
      design,
      baseCurve: cb,
      anteriorSpec: `Esférica ${formatDiopterShort(cb)} D`,
      posteriorSpec:
        Math.abs(negativeForm.cylinder) < 0.005
          ? `Esférica ${formatDiopterShort(backBase)} D`
          : `Tórica ${formatDiopterShort(backBase)} / ${formatDiopterShort(backCross)} D (cil ${formatDiopterShort(negativeForm.cylinder)} × ${negativeForm.axis}°)`,
      meridianBaseBack: backBase,
      meridianCrossBack: backCross,
    };
  }

  // Diseño de cara anterior tórica (cilindro positivo)
  const frontCross = round2(cb + positiveForm.cylinder);
  const backSph = round2(positiveForm.sphere - cb);
  return {
    design,
    baseCurve: cb,
    anteriorSpec:
      Math.abs(positiveForm.cylinder) < 0.005
        ? `Esférica ${formatDiopterShort(cb)} D`
        : `Tórica ${formatDiopterShort(cb)} / ${formatDiopterShort(frontCross)} D (cil ${formatDiopterShort(positiveForm.cylinder)} × ${positiveForm.axis}°)`,
    posteriorSpec: `Esférica ${formatDiopterShort(backSph)} D`,
    meridianBaseBack: backSph,
    meridianCrossBack: backSph,
  };
}

export function powerAtMeridian(
  sphere: number,
  cylinder: number,
  axisDeg: number,
  targetDeg: number
): number {
  const rad = ((targetDeg - axisDeg) * Math.PI) / 180;
  return round2(sphere + cylinder * Math.sin(rad) * Math.sin(rad));
}

export interface PrenticePrismResult {
  powerHorizontal: number;
  powerVertical: number;
  prismH: number;
  baseH: string;
  prismV: number;
  baseV: string;
  prismResultant: number;
}

export function computePrenticePrism(
  sphere: number,
  cylinder: number,
  axisDeg: number,
  decH_mm: number,
  dirH: 'Nasal' | 'Temporal',
  decV_mm: number,
  dirV: 'Superior' | 'Inferior'
): PrenticePrismResult {
  const fH = powerAtMeridian(sphere, cylinder, axisDeg, 180);
  const fV = powerAtMeridian(sphere, cylinder, axisDeg, 90);

  const cH = Math.max(0, decH_mm) / 10;
  const cV = Math.max(0, decV_mm) / 10;

  const prismH = round2(cH * Math.abs(fH));
  const prismV = round2(cV * Math.abs(fV));
  const prismResultant = round2(Math.sqrt(prismH * prismH + prismV * prismV));

  let baseH = 'Sin prisma horizontal';
  if (prismH > 0.005) {
    if (fH > 0) {
      baseH = dirH === 'Nasal' ? 'Base Interna (Nasal)' : 'Base Externa (Temporal)';
    } else {
      baseH = dirH === 'Nasal' ? 'Base Externa (Temporal)' : 'Base Interna (Nasal)';
    }
  }

  let baseV = 'Sin prisma vertical';
  if (prismV > 0.005) {
    if (fV > 0) {
      baseV = dirV === 'Superior' ? 'Base Superior' : 'Base Inferior';
    } else {
      baseV = dirV === 'Superior' ? 'Base Inferior' : 'Base Superior';
    }
  }

  return {
    powerHorizontal: fH,
    powerVertical: fV,
    prismH,
    baseH,
    prismV,
    baseV,
    prismResultant,
  };
}
