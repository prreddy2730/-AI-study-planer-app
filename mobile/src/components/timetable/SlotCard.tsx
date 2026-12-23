import React from 'react';
import {View, Text, TouchableOpacity, StyleSheet} from 'react-native';
import {Card} from '@/components/common/Card';
import {AppIcon} from '@/components/common/AppIcon';
import {useThemeColors} from '@/stores/themeStore';
import {SPACING, RADIUS} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import {
  formatTimeRange,
  formatDate,
  formatTime,
  slotDurationMinutes,
  evaluateMobileSessionState,
} from '@/utils/dateUtils';
import type {SlotResponse} from '@/types/timetable.types';

interface SlotCardProps {
  slot: SlotResponse;
  onToggle?: () => void;
  isToggling?: boolean;
  onPress?: () => void;
}

export function SlotCard({slot, onToggle, isToggling, onPress}: SlotCardProps) {
  const colors = useThemeColors();
  const duration = slot.durationMinutes || slotDurationMinutes(slot.startTime, slot.endTime);
  const evaluation = evaluateMobileSessionState(slot, new Date());
  const rawSubject = slot.subject?.subjectName || (slot.subject as any)?.name || 'Study Session';
  const subjectName = rawSubject.charAt(0).toUpperCase() + rawSubject.slice(1);
  const cleanedTopic = slot.topic ? slot.topic.replace(/^[•\-\*\–\—\d+\.\)]+\s*/, '').trim() : '';

  const priorityLevel =
    (slot as any).priorityLevel ||
    (slot.subject as any)?.priorityLevel ||
    (slot.daysUntilExam !== undefined && slot.daysUntilExam !== null && slot.daysUntilExam <= 7
      ? 'HIGH'
      : (slot.difficultyScore && slot.difficultyScore >= 70) ||
        (slot.difficulty && slot.difficulty.toLowerCase() === 'hard')
      ? 'HIGH'
      : slot.difficulty && slot.difficulty.toLowerCase() === 'easy'
      ? 'LOW'
      : 'MEDIUM');

  const phaseLabel =
    slot.phase ||
    (slot.topic?.startsWith('Final revision:')
      ? 'FINAL PREP'
      : slot.topic?.startsWith('Revision:')
      ? 'REVISE'
      : slot.topic?.startsWith('Practice:')
      ? 'PRACTICE'
      : slot.topic?.startsWith('Weak-area drill:')
      ? 'DRILL'
      : 'LEARN');

  const phaseColors =
    phaseLabel === 'FINAL_PREP' || phaseLabel === 'FINAL PREP'
      ? {bg: 'rgba(147,51,234,0.14)', border: 'rgba(147,51,234,0.35)', text: '#a855f7'}
      : phaseLabel === 'REVISE'
      ? {bg: 'rgba(245,158,11,0.14)', border: 'rgba(245,158,11,0.35)', text: colors.WARNING}
      : phaseLabel === 'PRACTICE'
      ? {bg: 'rgba(2,132,199,0.14)', border: 'rgba(2,132,199,0.35)', text: colors.SECONDARY}
      : phaseLabel === 'DRILL'
      ? {bg: 'rgba(225,29,72,0.14)', border: 'rgba(225,29,72,0.35)', text: colors.DANGER}
      : {bg: colors.PRIMARY + '22', border: colors.PRIMARY + '44', text: colors.PRIMARY};

  const hasApprovedEvidence = slot.evidenceStatus === 'APPROVED';

  const statusMeta = evaluation.isCompleted
    ? {icon: 'check-circle' as const, label: 'COMPLETED', color: colors.SUCCESS, bg: colors.SUCCESS + '1F', border: colors.SUCCESS + '55'}
    : evaluation.isLocked
    ? {icon: 'lock' as const, label: `LOCKED · ${slot.date ? formatDate(slot.date) : 'Future'}`, color: colors.TEXT_MUTED, bg: colors.BG_ELEVATED, border: colors.BG_BORDER}
    : evaluation.isCatchUp && !evaluation.isMissed
    ? {icon: 'bookmark' as const, label: evaluation.isActive ? 'ACTIVE CATCH-UP' : 'CATCH-UP', color: colors.WARNING, bg: colors.WARNING + '20', border: colors.WARNING + '55'}
    : evaluation.isMissed
    ? {icon: 'alert-circle' as const, label: 'MISSED', color: colors.DANGER, bg: colors.DANGER + '1F', border: colors.DANGER + '55'}
    : evaluation.isActive
    ? {icon: 'zap' as const, label: 'ACTIVE NOW', color: colors.SUCCESS, bg: colors.SUCCESS + '1F', border: colors.SUCCESS + '55'}
    : {icon: 'clock' as const, label: `UPCOMING · ${formatTime(slot.startTime)}`, color: colors.PRIMARY, bg: colors.PRIMARY + '1A', border: colors.PRIMARY + '44'};

  return (
    <Card
      style={[
        styles.card,
        evaluation.isCompleted
          ? {opacity: 0.78, borderColor: colors.SUCCESS + '55'}
          : evaluation.isLocked
          ? {opacity: 0.85, borderColor: colors.BG_BORDER}
          : evaluation.isCatchUp
          ? {borderLeftWidth: 3, borderLeftColor: colors.WARNING}
          : evaluation.isMissed
          ? {borderLeftWidth: 3, borderLeftColor: colors.DANGER}
          : evaluation.isActive
          ? {borderLeftWidth: 3, borderLeftColor: colors.SUCCESS}
          : undefined,
      ]}>
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={onPress}
        style={styles.cardTouchArea}
      >
        <View style={styles.tagRow}>
          <View
            style={[
              styles.statusTag,
              {backgroundColor: statusMeta.bg, borderColor: statusMeta.border},
            ]}>
            <AppIcon name={statusMeta.icon} size={11} color={statusMeta.color} />
            <Text style={[styles.statusTagText, {color: statusMeta.color}]}>
              {statusMeta.label}
            </Text>
          </View>

          <View style={styles.rightPills}>
            {hasApprovedEvidence && (
              <View
                style={[
                  styles.proofPill,
                  {backgroundColor: colors.SUCCESS + '18', borderColor: colors.SUCCESS + '44'},
                ]}>
                <AppIcon name="shield" size={10} color={colors.SUCCESS} />
                <Text style={[styles.proofPillText, {color: colors.SUCCESS}]}>VERIFIED</Text>
              </View>
            )}
            <View
              style={[
                styles.priorityPill,
                priorityLevel === 'HIGH'
                  ? {backgroundColor: colors.DANGER + '1E', borderColor: colors.DANGER + '44'}
                  : priorityLevel === 'LOW'
                  ? {backgroundColor: colors.SUCCESS + '1E', borderColor: colors.SUCCESS + '44'}
                  : {backgroundColor: colors.WARNING + '1E', borderColor: colors.WARNING + '44'},
              ]}>
              <Text
                style={[
                  styles.priorityText,
                  {
                    color:
                      priorityLevel === 'HIGH'
                        ? colors.DANGER
                        : priorityLevel === 'LOW'
                        ? colors.SUCCESS
                        : colors.WARNING,
                  },
                ]}>
                {priorityLevel}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.row}>
          <TouchableOpacity
            onPress={() => {
              if (evaluation.isLocked) return;
              if (onToggle) onToggle();
            }}
            disabled={isToggling || evaluation.isLocked}
            style={[
              styles.checkbox,
              {borderColor: colors.PRIMARY},
              evaluation.isCompleted && {
                backgroundColor: colors.SUCCESS,
                borderColor: colors.SUCCESS,
              },
              evaluation.isLocked && {
                borderColor: colors.TEXT_MUTED,
                backgroundColor: colors.BG_ELEVATED,
              },
            ]}
            hitSlop={{top: 12, bottom: 12, left: 12, right: 12}}
            accessibilityLabel={evaluation.isCompleted ? 'Completed session' : 'Verify and complete session'}
          >
            {evaluation.isCompleted ? (
              <AppIcon name="check" size={14} color={colors.TEXT_INVERSE} />
            ) : evaluation.isLocked ? (
              <AppIcon name="lock" size={12} color={colors.TEXT_MUTED} />
            ) : null}
          </TouchableOpacity>

          <View style={styles.content}>
            <Text
              style={[
                styles.subjectName,
                {color: evaluation.isCompleted ? colors.TEXT_MUTED : colors.TEXT_PRIMARY},
                evaluation.isCompleted && styles.completedText,
              ]}
              numberOfLines={1}>
              {subjectName}
            </Text>

            <Text style={[styles.timeRange, {color: colors.TEXT_SECONDARY}]}>
              {formatTimeRange(slot.startTime, slot.endTime)} · {duration}m
            </Text>

            <View style={styles.phaseRow}>
              <View
                style={[
                  styles.phaseBadge,
                  {backgroundColor: phaseColors.bg, borderColor: phaseColors.border},
                ]}>
                <Text style={[styles.phaseBadgeText, {color: phaseColors.text}]}>
                  {phaseLabel}
                </Text>
              </View>
              {!evaluation.isCompleted && !evaluation.isLocked && !hasApprovedEvidence && (
                <Text style={[styles.proofHintText, {color: colors.TEXT_MUTED}]}>
                  Tap to open & submit study proof
                </Text>
              )}
            </View>

            {cleanedTopic ? (
              <View style={styles.topicRow}>
                <AppIcon name="book-open" size={12} color={colors.TEXT_MUTED} />
                <Text style={[styles.topic, {color: colors.TEXT_SECONDARY}]} numberOfLines={2}>
                  {cleanedTopic}
                </Text>
              </View>
            ) : null}

            {(slot.materialTitle || slot.sourcePage || slot.chapter) && (
              <View
                style={[
                  styles.sourceBox,
                  {backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER},
                ]}>
                {slot.materialTitle ? (
                  <View style={styles.sourceTitleRow}>
                    <AppIcon name="file-text" size={11} color={colors.PRIMARY} />
                    <Text style={[styles.sourceMaterialText, {color: colors.TEXT_PRIMARY}]} numberOfLines={1}>
                      {slot.materialTitle}
                    </Text>
                  </View>
                ) : null}
                {slot.sourcePage || slot.chapter ? (
                  <Text style={[styles.sourcePageText, {color: colors.TEXT_MUTED}]} numberOfLines={1}>
                    {slot.sourcePage ? slot.sourcePage : ''}
                    {slot.sourcePage && slot.chapter && slot.sourcePage !== slot.chapter ? ' · ' : ''}
                    {slot.chapter && slot.sourcePage !== slot.chapter ? slot.chapter : ''}
                  </Text>
                ) : null}
              </View>
            )}
          </View>

          <View style={[styles.badge, {backgroundColor: colors.PRIMARY + '22'}]}>
            <Text style={[styles.badgeText, {color: colors.PRIMARY}]}>{duration}m</Text>
          </View>
        </View>
      </TouchableOpacity>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: SPACING.SM,
    paddingVertical: SPACING.SM + 4,
  },
  cardTouchArea: {
    width: '100%',
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.XS + 3,
    gap: 8,
  },
  statusTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusTagText: {
    fontFamily: FONTS.BOLD,
    fontSize: 10,
  },
  rightPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  proofPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  proofPillText: {
    fontFamily: FONTS.BOLD,
    fontSize: 9.5,
  },
  priorityPill: {
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  priorityText: {
    fontFamily: FONTS.BOLD,
    fontSize: 9.5,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: RADIUS.SM,
    borderWidth: 2,
    marginRight: SPACING.MD,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {flex: 1},
  subjectName: {
    fontFamily: FONTS.BOLD,
    fontSize: 15.5,
    textTransform: 'capitalize',
  },
  completedText: {
    textDecorationLine: 'line-through',
  },
  timeRange: {
    fontFamily: FONTS.MEDIUM,
    fontSize: 12,
    marginTop: 2,
  },
  phaseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 5,
    marginBottom: 2,
    flexWrap: 'wrap',
  },
  phaseBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.SM,
  },
  phaseBadgeText: {
    fontFamily: FONTS.BOLD,
    fontSize: 9.5,
    letterSpacing: 0.4,
  },
  proofHintText: {
    fontFamily: FONTS.MEDIUM,
    fontSize: 10.5,
  },
  topicRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    marginTop: 4,
  },
  topic: {
    fontFamily: FONTS.REGULAR,
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
  },
  sourceBox: {
    borderRadius: RADIUS.SM,
    paddingHorizontal: 9,
    paddingVertical: 6,
    marginTop: 7,
    gap: 2,
  },
  sourceTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  sourceMaterialText: {
    fontFamily: FONTS.SEMIBOLD,
    flex: 1,
    fontSize: 10.5,
  },
  sourcePageText: {
    fontFamily: FONTS.REGULAR,
    fontSize: 9.5,
  },
  badge: {
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginLeft: SPACING.SM,
  },
  badgeText: {
    fontFamily: FONTS.BOLD,
    fontSize: 11,
  },
});
