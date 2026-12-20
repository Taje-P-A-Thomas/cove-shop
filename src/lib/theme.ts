export const colors = {
  bg: '#F6F7F4',
  surface: '#FFFFFF',
  surface2: '#EEF1EC',
  border: '#E2E6DF',
  text: '#13201C',
  textDim: '#5D6B66',
  textMuted: '#9AA6A1',
  accent: '#0F766E',
  accentSoft: '#DDF1EE',
  coral: '#F26B4E',
  coralSoft: '#FDE7E1',
  gold: '#E0A526',
  success: '#16A34A',
  danger: '#DC2626',
};

export const shadow = {
  shadowColor: '#0B3B35',
  shadowOpacity: 0.08,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
};

export const money = (n: number) => 'J$' + Math.round(n).toLocaleString('en-US');
