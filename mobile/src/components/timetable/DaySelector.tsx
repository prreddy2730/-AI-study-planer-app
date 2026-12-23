import React from 'react';
import {ScrollView, TouchableOpacity, Text, StyleSheet, View} from 'react-native';
import {SPACING, RADIUS} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import {useThemeColors} from '@/stores/themeStore';
import {DAY_SHORT} from '@/utils/dateUtils';

export interface DaySelectorItem {
  dayIndex: number;
  dateIso?: string;
  dayShort: string;
  dayNum?: number;
  isToday?: boolean;
  hasSlots?: boolean;
}

interface DaySelectorProps {
  selectedDay?: number; // 0=Mon … 6=Sun
  selectedDateIso?: string;
  onSelectDay: (day: number, dateIso?: string) => void;
  activeDays?: number[]; // days that have slots
  dayItems?: DaySelectorItem[];
}

export function DaySelector({
  selectedDay = 0,
  selectedDateIso,
  onSelectDay,
  activeDays = [],
  dayItems,
}: DaySelectorProps) {
  const colors = useThemeColors();

  if (dayItems && dayItems.length > 0) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.container}>
        {dayItems.map((item, index) => {
          const isSelected = selectedDateIso
            ? item.dateIso === selectedDateIso
            : selectedDay === item.dayIndex;
          const hasSlots =
            item.hasSlots ||
            (item.dayIndex !== undefined && activeDays.includes(item.dayIndex));

          return (
            <TouchableOpacity
              key={item.dateIso || index}
              onPress={() => onSelectDay(item.dayIndex, item.dateIso)}
              style={[
                styles.dayBtn,
                {
                  backgroundColor: colors.BG_SURFACE,
                },
                item.isToday &&
                  !isSelected && {
                    backgroundColor: colors.PRIMARY + '14',
                    borderWidth: 1,
                    borderColor: colors.PRIMARY + '66',
                  },
                isSelected && {
                  backgroundColor: colors.PRIMARY,
                },
              ]}>
              <Text
                style={[
                  styles.dayLabel,
                  {color: isSelected ? colors.TEXT_INVERSE : colors.TEXT_SECONDARY},
                ]}>
                {item.dayShort}
              </Text>
              {typeof item.dayNum === 'number' && (
                <Text
                  style={[
                    styles.dayNum,
                    {color: isSelected ? colors.TEXT_INVERSE : colors.TEXT_PRIMARY},
                  ]}>
                  {item.dayNum}
                </Text>
              )}
              {hasSlots && !isSelected && (
                <View style={[styles.dot, {backgroundColor: colors.SECONDARY}]} />
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    );
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}>
      {DAY_SHORT.map((label, index) => {
        const isSelected = selectedDay === index;
        const hasSlots = activeDays.includes(index);
        return (
          <TouchableOpacity
            key={index}
            onPress={() => onSelectDay(index)}
            style={[
              styles.dayBtn,
              {
                backgroundColor: colors.BG_SURFACE,
              },
              isSelected && {
                backgroundColor: colors.PRIMARY,
              },
            ]}>
            <Text
              style={[
                styles.dayLabel,
                {color: isSelected ? colors.TEXT_INVERSE : colors.TEXT_SECONDARY},
              ]}>
              {label}
            </Text>
            {hasSlots && !isSelected && (
              <View style={[styles.dot, {backgroundColor: colors.SECONDARY}]} />
            )}
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.MD,
    paddingVertical: SPACING.SM,
    gap: SPACING.SM,
    alignItems: 'center',
  },
  dayBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 62,
    borderRadius: RADIUS.LG,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 58,
  },
  dayLabel: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 11,
  },
  dayNum: {
    fontFamily: FONTS.BOLD,
    fontSize: 16,
    marginTop: 2,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginTop: 4,
  },
});
