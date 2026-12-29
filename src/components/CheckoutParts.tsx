// Pieces of the checkout screen: a choice row (delivery or payment), the delivery address card
// with its editor, and the totals card.
import { Ionicons } from '@expo/vector-icons';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Address } from '../lib/types';
import { colors, shadow } from '../lib/theme';
import { Button, type IconName } from './ui';

export const ADDRESS_FIELDS: { key: keyof Address; label: string; half?: boolean }[] = [
  { key: 'name', label: 'Full name' },
  { key: 'phone', label: 'Phone' },
  { key: 'line1', label: 'Street address' },
  { key: 'area', label: 'Area', half: true },
  { key: 'parish', label: 'Parish', half: true },
];

export const addressComplete = (a: Address) => ADDRESS_FIELDS.every((f) => a[f.key].trim().length > 1);

export function ChoiceRow({
  on,
  icon,
  title,
  sub,
  right,
  radio,
  onPress,
}: {
  on: boolean;
  icon: IconName;
  title: string;
  sub: string;
  right?: string;
  radio?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.option, on && styles.optionOn]}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={right ? `${title}, ${right}` : title}
    >
      <Ionicons name={icon} size={22} color={on ? colors.accent : colors.textDim} />
      <View style={{ flex: 1 }}>
        <Text style={styles.optTitle}>{title}</Text>
        <Text style={styles.optSub}>{sub}</Text>
      </View>
      {right ? <Text style={styles.optPrice}>{right}</Text> : null}
      {radio ? (
        <View style={[styles.radio, on && { borderColor: colors.accent }]}>
          {on ? <View style={styles.radioDot} /> : null}
        </View>
      ) : null}
    </Pressable>
  );
}

export function AddressCard({
  address,
  draft,
  editing,
  onEdit,
  onChange,
  onSave,
}: {
  address: Address;
  draft: Address;
  editing: boolean;
  onEdit: () => void;
  onChange: (a: Address) => void;
  onSave: () => void;
}) {
  return (
    <>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={styles.label}>Deliver to</Text>
        {!editing ? (
          <Pressable onPress={onEdit} hitSlop={12} accessibilityRole="button" accessibilityLabel="Change address">
            <Text style={styles.link}>Change</Text>
          </Pressable>
        ) : null}
      </View>
      {editing ? (
        <View style={styles.card}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {ADDRESS_FIELDS.map((f) => (
              <View key={f.key} style={{ width: f.half ? '48%' : '100%' }}>
                <Text style={styles.fieldLabel}>{f.label}</Text>
                <TextInput
                  accessibilityLabel={f.label}
                  value={draft[f.key]}
                  onChangeText={(v) => onChange({ ...draft, [f.key]: v })}
                  style={[styles.input, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
                  keyboardType={f.key === 'phone' ? 'phone-pad' : 'default'}
                />
              </View>
            ))}
          </View>
          <Button
            title="Save address"
            onPress={onSave}
            disabled={!addressComplete(draft)}
            style={{ marginTop: 12, paddingVertical: 12 }}
          />
        </View>
      ) : (
        <View style={[styles.card, { flexDirection: 'row', gap: 12 }]}>
          <Ionicons name="location" size={20} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <Text style={styles.optTitle}>{address.name}</Text>
            <Text style={styles.optSub}>
              {address.line1}, {address.area}, {address.parish}
            </Text>
            <Text style={styles.optSub}>{address.phone}</Text>
          </View>
        </View>
      )}
    </>
  );
}

export function TotalRow({
  label,
  value,
  bold,
  color,
}: {
  label: string;
  value: string;
  bold?: boolean;
  color?: string;
}) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: 3 }}>
      <Text
        style={{
          color: color || (bold ? colors.text : colors.textDim),
          fontSize: bold ? 17 : 14,
          fontWeight: bold ? '800' : '500',
        }}
      >
        {label}
      </Text>
      <Text style={{ color: color || colors.text, fontSize: bold ? 17 : 14, fontWeight: bold ? '800' : '600' }}>
        {value}
      </Text>
    </View>
  );
}

/** A one-line note: success (checked by the shop), warning (offline, stock) or plain info. */
export function Note({
  tone = 'info',
  icon,
  text,
}: {
  tone?: 'info' | 'success' | 'warning';
  icon: IconName;
  text: string;
}) {
  const fg = tone === 'success' ? colors.success : tone === 'warning' ? colors.warning : colors.textDim;
  const bg = tone === 'success' ? colors.successSoft : tone === 'warning' ? colors.warningSoft : colors.surface2;
  return (
    <View style={[styles.note, { backgroundColor: bg }]} accessibilityLiveRegion="polite">
      <Ionicons name={icon} size={18} color={fg} />
      <Text style={[styles.noteText, { color: tone === 'info' ? colors.textDim : fg }]}>{text}</Text>
    </View>
  );
}

export const checkoutStyles = StyleSheet.create({
  label: {
    color: colors.textDim,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 22,
    marginBottom: 10,
  },
  card: { backgroundColor: colors.surface, borderRadius: 22, padding: 14, ...shadow },
  optTitle: { color: colors.text, fontWeight: '700', fontSize: 15 },
  optSub: { color: colors.textDim, fontSize: 13, marginTop: 1 },
});

const styles = StyleSheet.create({
  ...checkoutStyles,
  link: { color: colors.accent, fontWeight: '800', marginTop: 12, paddingVertical: 4 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 19,
    padding: 14,
    minHeight: 64,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  optionOn: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  optPrice: { color: colors.text, fontWeight: '800' },
  fieldLabel: { color: colors.textDim, fontSize: 12, fontWeight: '600', marginBottom: 4 },
  input: {
    backgroundColor: colors.bg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    color: colors.text,
    fontSize: 15,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
  note: { flexDirection: 'row', gap: 8, borderRadius: 17, padding: 12, marginTop: 12 },
  noteText: { flex: 1, fontSize: 13, lineHeight: 18 },
});
