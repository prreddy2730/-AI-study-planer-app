import React, {useEffect, useState} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
} from 'react-native';
import {useThemeColors} from '@/stores/themeStore';
import {calcStudyPeriod} from '@/utils/studyPeriod';
import {AppIcon} from './AppIcon';
import {RADIUS, SPACING} from '@/constants/theme';
import {FONTS} from '@/constants/typography';

export const STUDY_TIME_PRESETS = [
  {key: 'MORNING', label: 'Morning', start: '6:00 AM'},
  {key: 'AFTERNOON', label: 'Afternoon', start: '12:00 PM'},
  {key: 'EVENING', label: 'Evening', start: '5:00 PM'},
  {key: 'LATE_NIGHT', label: 'Night', start: '9:00 PM'},
] as const;

const HHMM_REGEX = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function isValidCustomHHmm(value: string): boolean {
  return HHMM_REGEX.test(value.trim());
}

function nudgeHHmm(hhmm: string, deltaMinutes: number): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = parseInt(hStr || '17', 10);
  const m = parseInt(mStr || '0', 10);
  const baseMins =
    (Number.isFinite(h) ? h : 17) * 60 + (Number.isFinite(m) ? m : 0);
  const total = ((baseMins + deltaMinutes) % (24 * 60) + 24 * 60) % (24 * 60);
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
}

interface StudyTimePickerProps {
  value: string;
  onChange: (nextValue: string) => void;
  hoursPerDay?: number;
}

export function StudyTimePicker({
  value,
  onChange,
  hoursPerDay = 2,
}: StudyTimePickerProps) {
  const colors = useThemeColors();
  const isPreset = STUDY_TIME_PRESETS.some(p => p.key === value);
  const period = calcStudyPeriod(value, hoursPerDay);
  const [showCustom, setShowCustom] = useState(!isPreset);
  const [customDraft, setCustomDraft] = useState(
    HHMM_REGEX.test(value) ? value : period.startHHmm,
  );

  useEffect(() => {
    if (HHMM_REGEX.test(value)) {
      setShowCustom(true);
      setCustomDraft(value);
    }
  }, [value]);

  const handleCustomTextChange = (text: string) => {
    const filtered = text.replace(/[^\d:]/g, '').slice(0, 5);
    setCustomDraft(filtered);
    if (HHMM_REGEX.test(filtered)) {
      onChange(filtered);
    }
  };

  const handleStep = (deltaMinutes: number) => {
    const currentValid = HHMM_REGEX.test(customDraft)
      ? customDraft
      : period.startHHmm;
    const next = nudgeHHmm(currentValid, deltaMinutes);
    setShowCustom(true);
    setCustomDraft(next);
    onChange(next);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.presetGrid}>
        {STUDY_TIME_PRESETS.map(win => {
          const active = value === win.key && !showCustom;
          return (
            <TouchableOpacity
              key={win.key}
              onPress={() => {
                setShowCustom(false);
                onChange(win.key);
              }}
              activeOpacity={0.8}
              style={[
                styles.presetTile,
                {
                  backgroundColor: active
                    ? colors.PRIMARY + '1E'
                    : colors.BG_ELEVATED,
                  borderColor: active ? colors.PRIMARY : 'transparent',
                },
              ]}>
              <Text
                style={[
                  styles.presetLabel,
                  {color: active ? colors.PRIMARY : colors.TEXT_PRIMARY},
                ]}>
                {win.label}
              </Text>
              <Text style={[styles.presetStart, {color: colors.TEXT_MUTED}]}>
                Starts {win.start}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity
        onPress={() => {
          const nextOpen = !showCustom;
          setShowCustom(nextOpen);
          if (nextOpen) {
            const initial = HHMM_REGEX.test(customDraft)
              ? customDraft
              : period.startHHmm;
            setCustomDraft(initial);
            onChange(initial);
          } else if (!STUDY_TIME_PRESETS.some(p => p.key === value)) {
            onChange('EVENING');
          }
        }}
        activeOpacity={0.8}
        style={[
          styles.customToggle,
          {
            backgroundColor: showCustom
              ? colors.PRIMARY + '16'
              : colors.BG_ELEVATED,
            borderColor: showCustom ? colors.PRIMARY : colors.BG_BORDER,
          },
        ]}>
        <AppIcon
          name="clock"
          size={14}
          color={showCustom ? colors.PRIMARY : colors.TEXT_SECONDARY}
        />
        <Text
          style={[
            styles.customToggleTxt,
            {color: showCustom ? colors.PRIMARY : colors.TEXT_PRIMARY},
          ]}>
          Custom start time ({period.startFormatted})
        </Text>
        <Text style={[styles.customEndHint, {color: colors.TEXT_MUTED}]}>
          {showCustom ? 'Active' : 'Configure'}
        </Text>
      </TouchableOpacity>

      {showCustom && (
        <View
          style={[
            styles.customRow,
            {
              backgroundColor: colors.BG_ELEVATED,
              borderColor: colors.BG_BORDER,
            },
          ]}>
          <TouchableOpacity
            onPress={() => handleStep(-15)}
            style={[styles.stepBtn, {backgroundColor: colors.BG_SURFACE}]}
            accessibilityLabel="Subtract 15 minutes">
            <Text style={[styles.stepBtnTxt, {color: colors.PRIMARY}]}>
              −15m
            </Text>
          </TouchableOpacity>

          <View style={styles.inputBox}>
            <TextInput
              value={customDraft}
              onChangeText={handleCustomTextChange}
              placeholder="18:30"
              placeholderTextColor={colors.TEXT_MUTED}
              keyboardType="numbers-and-punctuation"
              maxLength={5}
              style={[
                styles.hhmmInput,
                {
                  color: colors.TEXT_PRIMARY,
                  borderColor: HHMM_REGEX.test(customDraft)
                    ? colors.PRIMARY
                    : colors.DANGER,
                  backgroundColor: colors.BG_SURFACE,
                },
              ]}
            />
            <Text style={[styles.formatHint, {color: colors.TEXT_MUTED}]}>
              24h HH:mm · {period.label}
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => handleStep(15)}
            style={[styles.stepBtn, {backgroundColor: colors.BG_SURFACE}]}
            accessibilityLabel="Add 15 minutes">
            <Text style={[styles.stepBtnTxt, {color: colors.PRIMARY}]}>
              +15m
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {gap: SPACING.SM},
  presetGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.SM},
  presetTile: {
    width: '48%',
    paddingVertical: 11,
    paddingHorizontal: 13,
    borderRadius: RADIUS.MD,
    borderWidth: 1.5,
  },
  presetLabel: {fontFamily: FONTS.SEMIBOLD, fontSize: 13.5},
  presetStart: {fontFamily: FONTS.REGULAR, fontSize: 11.5, marginTop: 2},
  customToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
  },
  customToggleTxt: {fontFamily: FONTS.SEMIBOLD, fontSize: 13, flex: 1},
  customEndHint: {fontFamily: FONTS.REGULAR, fontSize: 11.5},
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.SM,
    padding: SPACING.SM,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
  },
  stepBtn: {
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: RADIUS.SM,
  },
  stepBtnTxt: {fontFamily: FONTS.BOLD, fontSize: 12.5},
  inputBox: {flex: 1, alignItems: 'center', gap: 3},
  hhmmInput: {
    width: 84,
    textAlign: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.SM,
    paddingVertical: 6,
    fontFamily: FONTS.BOLD,
    fontSize: 15,
  },
  formatHint: {fontFamily: FONTS.REGULAR, fontSize: 10.5, textAlign: 'center'},
});
