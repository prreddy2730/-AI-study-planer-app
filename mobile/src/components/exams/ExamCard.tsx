import React from 'react';
import {View, Text, TouchableOpacity, StyleSheet} from 'react-native';
import {Card} from '@/components/common/Card';
import {AppIcon} from '@/components/common/AppIcon';
import {useThemeColors} from '@/stores/themeStore';
import {SPACING, RADIUS} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import {formatDate, getExamDateStatus} from '@/utils/dateUtils';
import type {ExamResponse} from '@/types/exam.types';

interface ExamCardProps {
  exam: ExamResponse;
  onEdit?: () => void;
  onDelete?: () => void;
  onMarkComplete?: () => void;
  onAskTutor?: () => void;
  onMockExam?: () => void;
  onFocusSprint?: () => void;
}

export function ExamCard({
  exam,
  onEdit,
  onDelete,
  onMarkComplete,
  onAskTutor,
  onMockExam,
  onFocusSprint,
}: ExamCardProps) {
  const colors = useThemeColors();
  const dateStatus = getExamDateStatus(exam.examDate);
  const isCompleted = exam.isCompleted;
  const isToday = dateStatus?.status === 'TODAY';
  const isPast = dateStatus?.status === 'PAST' && !isCompleted;
  const isUrgent =
    (isToday ||
      (dateStatus?.daysDiff !== undefined && dateStatus.daysDiff <= 3)) &&
    !isCompleted;

  return (
    <Card
      style={[
        styles.card,
        isCompleted && {opacity: 0.65},
      ]}>
      <View style={styles.row}>
        <View style={styles.content}>
          <Text
            style={[styles.examName, {color: colors.TEXT_PRIMARY}]}
            numberOfLines={1}>
            {exam.examName ?? exam.subject?.subjectName ?? 'Exam'}
          </Text>
          <Text style={[styles.subjectName, {color: colors.PRIMARY}]}>
            {exam.subject?.subjectName ?? 'Subject'}
          </Text>
          <View style={styles.pillRow}>
            {exam.examType ? (
              <View
                style={[
                  styles.typeBadge,
                  {
                    backgroundColor: colors.BG_ELEVATED,
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
                <Text style={[styles.typeTxt, {color: colors.TEXT_MUTED}]}>
                  {exam.examType}
                </Text>
              </View>
            ) : null}
            {exam.difficulty ? (
              <View
                style={[
                  styles.typeBadge,
                  {
                    backgroundColor: colors.BG_ELEVATED,
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
                <Text style={[styles.typeTxt, {color: colors.TEXT_SECONDARY}]}>
                  {exam.difficulty.toUpperCase()}
                </Text>
              </View>
            ) : null}
          </View>
          {exam.syllabusCovered ? (
            <Text
              style={[styles.syllabusTxt, {color: colors.TEXT_SECONDARY}]}
              numberOfLines={2}>
              Syllabus: {exam.syllabusCovered}
            </Text>
          ) : null}
        </View>

        <View style={styles.dateBlock}>
          <Text style={[styles.date, {color: colors.TEXT_SECONDARY}]}>
            {formatDate(exam.examDate)}
          </Text>
          {isCompleted ? (
            <View
              style={[
                styles.statusBadge,
                {backgroundColor: colors.SUCCESS + '22'},
              ]}>
              <Text style={[styles.statusTxt, {color: colors.SUCCESS}]}>
                Done
              </Text>
            </View>
          ) : isPast ? (
            <View
              style={[
                styles.statusBadge,
                {backgroundColor: colors.DANGER + '1E'},
              ]}>
              <Text style={[styles.statusTxt, {color: colors.DANGER}]}>
                {dateStatus?.label || 'Expired'}
              </Text>
            </View>
          ) : (
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: isUrgent
                    ? colors.DANGER + '22'
                    : colors.PRIMARY + '20',
                },
              ]}>
              <Text
                style={[
                  styles.statusTxt,
                  {color: isUrgent ? colors.DANGER : colors.PRIMARY},
                ]}>
                {dateStatus?.label ||
                  (exam.daysRemaining === 0
                    ? 'Today'
                    : `In ${exam.daysRemaining}d`)}
              </Text>
            </View>
          )}
        </View>
      </View>

      {(onAskTutor || onMockExam || onFocusSprint || onMarkComplete || onEdit || onDelete) && (
        <View style={[styles.actions, {borderTopColor: colors.BG_BORDER}]}>
          {onMockExam && (
            <TouchableOpacity onPress={onMockExam} style={styles.actionBtn}>
              <View style={styles.inlineIcon}>
                <AppIcon name="zap" size={12} color={colors.WARNING} />
                <Text style={[styles.actionTxt, {color: colors.WARNING}]}>
                  Mock
                </Text>
              </View>
            </TouchableOpacity>
          )}
          {onFocusSprint && (
            <TouchableOpacity onPress={onFocusSprint} style={styles.actionBtn}>
              <View style={styles.inlineIcon}>
                <AppIcon name="clock" size={12} color={colors.SECONDARY} />
                <Text style={[styles.actionTxt, {color: colors.SECONDARY}]}>
                  Focus
                </Text>
              </View>
            </TouchableOpacity>
          )}
          {onAskTutor && (
            <TouchableOpacity onPress={onAskTutor} style={styles.actionBtn}>
              <View style={styles.inlineIcon}>
                <AppIcon name="cpu" size={12} color={colors.PRIMARY} />
                <Text style={[styles.actionTxt, {color: colors.PRIMARY}]}>
                  Ask AI
                </Text>
              </View>
            </TouchableOpacity>
          )}
          {!isCompleted && onMarkComplete && (
            <TouchableOpacity onPress={onMarkComplete} style={styles.actionBtn}>
              <Text style={[styles.actionTxt, {color: colors.SUCCESS}]}>
                Mark Done
              </Text>
            </TouchableOpacity>
          )}
          {onEdit && (
            <TouchableOpacity onPress={onEdit} style={styles.actionBtn}>
              <Text style={[styles.actionTxt, {color: colors.TEXT_SECONDARY}]}>
                Edit
              </Text>
            </TouchableOpacity>
          )}
          {onDelete && (
            <TouchableOpacity onPress={onDelete} style={styles.actionBtn}>
              <Text style={[styles.actionTxt, {color: colors.DANGER}]}>
                Delete
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {marginBottom: SPACING.SM},
  row: {flexDirection: 'row', justifyContent: 'space-between'},
  content: {flex: 1, marginRight: SPACING.MD, gap: 3},
  examName: {fontFamily: FONTS.BOLD, fontSize: 16},
  subjectName: {fontFamily: FONTS.SEMIBOLD, fontSize: 13},
  pillRow: {flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 3},
  typeBadge: {
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  typeTxt: {fontFamily: FONTS.SEMIBOLD, fontSize: 10.5},
  syllabusTxt: {fontFamily: FONTS.REGULAR, fontSize: 11.5, marginTop: 3},
  dateBlock: {alignItems: 'flex-end', gap: 6},
  date: {fontFamily: FONTS.SEMIBOLD, fontSize: 12},
  statusBadge: {
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  statusTxt: {fontFamily: FONTS.BOLD, fontSize: 11},
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: SPACING.MD,
    marginTop: SPACING.SM,
    paddingTop: SPACING.SM,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actionBtn: {paddingVertical: 3},
  inlineIcon: {flexDirection: 'row', alignItems: 'center', gap: 4},
  actionTxt: {fontFamily: FONTS.SEMIBOLD, fontSize: 12},
});
