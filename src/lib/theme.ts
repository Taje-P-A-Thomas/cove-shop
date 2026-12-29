export const colors = {
  bg: '#F6F7F4',
  surface: '#FFFFFF',
  surface2: '#EEF1EC',
  border: '#E2E6DF',
  text: '#13201C',
  textDim: '#5D6B66',
  textMuted: '#616E69',
  accent: '#0F766E',
  accentSoft: '#DDF1EE',
  coral: '#B0482C',
  coralSoft: '#FDE7E1',
  gold: '#E0A526',
  success: '#14813C',
  successSoft: '#DCFCE7',
  /** Pending or needs attention (waiting for payment, low stock). 4.7:1 on the page background. */
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  /** Errors and destructive actions only. */
  danger: '#DC2626',
  /** The same red one shade deeper, for error text, so it passes 4.5:1 on every background. */
  dangerText: '#B91C1C',
};

export const shadow = {
  shadowColor: '#0B3B35',
  shadowOpacity: 0.08,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
};

// Jamaican dollars, with digits grouped the way the device's own region writes them.
export const money = (n: number) => 'J$' + Math.round(n).toLocaleString();
