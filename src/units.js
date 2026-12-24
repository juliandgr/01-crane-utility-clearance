// Conceptual reference minimum approach distances (MAD) by voltage class (ft).
// Educational reference values only — always verify project-specific distances
// with the utility owner and applicable safety regulations.
export const VOLTAGE_PROFILES = {
  '12.5': { label: '12.5 kV', madFt: 10, desc: 'Distribution' },
  '69': { label: '69 kV', madFt: 15, desc: 'Sub-Transmission' },
  '138': { label: '138 kV', madFt: 20, desc: 'Transmission' },
  '345': { label: '345 kV', madFt: 25, desc: 'High Voltage' },
};

export const FT_TO_M = 0.3048;
export const MPH_TO_KMH = 1.60934;

export function formatLength(feet, unitSystem, decimals = 1) {
  if (unitSystem === 'si') {
    return `${(feet * FT_TO_M).toFixed(decimals)} m`;
  }
  return `${feet.toFixed(decimals)} ft`;
}

export function formatSpeed(mph, unitSystem) {
  if (unitSystem === 'si') {
    return `${Math.round(mph * MPH_TO_KMH)} km/h`;
  }
  return `${Math.round(mph)} mph`;
}

export function formatSignedLength(feet, unitSystem, decimals = 1) {
  const val = unitSystem === 'si' ? feet * FT_TO_M : feet;
  const suffix = unitSystem === 'si' ? 'm' : 'ft';
  const sign = val > 0.01 ? '+' : '';
  return `${sign}${val.toFixed(decimals)} ${suffix}`;
}
