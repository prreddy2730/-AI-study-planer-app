import React from 'react';
import {View, Text, TouchableOpacity, StyleSheet} from 'react-native';
import {Card} from '@/components/common/Card';
import {AppIcon} from '@/components/common/AppIcon';
import {useThemeColors} from '@/stores/themeStore';
import {COLORS} from '@/constants/colors';
import {SPACING, RADIUS} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import {formatDate} from '@/utils/dateUtils';
import type {SubjectResponse} from '@/types/student.types';

const DIFFICULTY_COLORS: Record<number, string> = {
  1: COLORS.DIFFICULTY_1,
  2: COLORS.DIFFICULTY_2,
  3: COLORS.DIFFICULTY_3,
  4: COLORS.DIFFICULTY_4,
  5: COLORS.DIFFICULTY_5,
};

const DIFFICULTY_LABELS: Record<number, string> = {
  1: 'Easy',
  2: 'Simple',
  3: 'Medium',
  4: 'Hard',
  5: 'Expert',
};

interface SubjectCardProps {
  subject: SubjectResponse;
  materialsCount?: number;
  onPress?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function SubjectCard({
  subject,
  materialsCount,
  onPress,
  onEdit,
  onDelete,
}: SubjectCardProps) {
  const colors = useThemeColors();
  const difficultyColor =
    DIFFICULTY_COLORS[subject.difficultyLevel] ?? colors.TEXT_MUTED;
  const difficultyLabel =
    DIFFICULTY_LABELS[subject.difficultyLevel] ?? 'Medium';
  const accentColor = subject.color || colors.PRIMARY;

  return (
    <Card style={styles.card}>
      <TouchableOpacity
        activeOpacity={onPress ? 0.75 : 1}
        onPress={onPress}
        disabled={!onPress}>
        <View style={styles.header}>
          <View style={styles.nameRow}>
            <View style={{backgroundColor:accentColor+'29',borderLeftWidth:5,borderColor:accentColor,width:36,height:44,borderRadius:7,justifyContent:'center',alignItems:'center',transform:[{rotate:'-5deg'}]}}>
              <Text style={{color:colors.TEXT_PRIMARY,fontWeight:'900',fontSize:17}}>{/math|statistic|calculus/i.test(subject.subjectName)?'∑':
                /physics|science/i.test(subject.subjectName)?'⚛':
                /code|comput|program/i.test(subject.subjectName)?'</>':
                subject.subjectName?.charAt(0).toUpperCase()}</Text>
              <View style={{position:'absolute',backgroundColor:accentColor,height:8,width:5,right:5,bottom:-2}}/>
            </View>
            <View style={styles.nameBlock}>
              <Text
                style={[styles.name, {color: colors.TEXT_PRIMARY}]}
                numberOfLines={1}>
                {subject.subjectName}
              </Text>
              {subject.subjectCode ? (
                <Text style={[styles.code, {color: colors.TEXT_MUTED}]}>
                  {subject.subjectCode}
                </Text>
              ) : null}
            </View>
          </View>
          <View
            style={[
              styles.difficultyBadge,
              {backgroundColor: difficultyColor + '22'},
            ]}>
            <View
              style={[
                styles.difficultyDot,
                {backgroundColor: difficultyColor},
              ]}
            />
            <Text style={[styles.difficultyText, {color: difficultyColor}]}>
              {difficultyLabel}
            </Text>
          </View>
        </View>

        <View style={styles.meta}>
          {subject.averagePercentage != null && (
            <View
              style={[
                styles.metaChip,
                {
                  backgroundColor: colors.PRIMARY + '16',
                  borderColor: colors.PRIMARY + '44',
                },
              ]}>
              <AppIcon name="trending-up" size={11} color={colors.PRIMARY} />
              <Text style={[styles.metaText, {color: colors.PRIMARY}]}>
                {Math.round(subject.averagePercentage)}% avg
              </Text>
            </View>
          )}
          {typeof materialsCount === 'number' && (
            <View
              style={[
                styles.metaChip,
                {
                  backgroundColor: colors.BG_ELEVATED,
                  borderColor: colors.BG_BORDER,
                },
              ]}>
              <AppIcon name="folder" size={11} color={colors.TEXT_SECONDARY} />
              <Text style={[styles.metaText, {color: colors.TEXT_SECONDARY}]}>
                {materialsCount} Material{materialsCount === 1 ? '' : 's'}
              </Text>
            </View>
          )}
          {subject.credits != null && (
            <View
              style={[
                styles.metaChip,
                {
                  backgroundColor: colors.BG_ELEVATED,
                  borderColor: colors.BG_BORDER,
                },
              ]}>
              <AppIcon name="book-open" size={11} color={colors.TEXT_SECONDARY} />
              <Text style={[styles.metaText, {color: colors.TEXT_SECONDARY}]}>
                {subject.credits} cr
              </Text>
            </View>
          )}
          {subject.targetHours != null && (
            <View
              style={[
                styles.metaChip,
                {
                  backgroundColor: colors.BG_ELEVATED,
                  borderColor: colors.BG_BORDER,
                },
              ]}>
              <AppIcon name="clock" size={11} color={colors.TEXT_SECONDARY} />
              <Text style={[styles.metaText, {color: colors.TEXT_SECONDARY}]}>
                {subject.targetHours}h goal
              </Text>
            </View>
          )}
          {subject.isCompleted ? (
            <View
              style={[
                styles.metaChip,
                {
                  backgroundColor: colors.SUCCESS + '1A',
                  borderColor: colors.SUCCESS + '44',
                },
              ]}>
              <AppIcon name="check-circle" size={11} color={colors.SUCCESS} />
              <Text style={[styles.metaText, {color: colors.SUCCESS}]}>
                {subject.lastExamDate
                  ? `Done (${formatDate(subject.lastExamDate)})`
                  : 'Completed'}
              </Text>
            </View>
          ) : subject.daysUntilExam != null && subject.daysUntilExam >= 0 ? (
            <View
              style={[
                styles.metaChip,
                {
                  backgroundColor:
                    subject.daysUntilExam <= 3
                      ? colors.DANGER + '1E'
                      : colors.WARNING + '18',
                  borderColor:
                    subject.daysUntilExam <= 3
                      ? colors.DANGER + '55'
                      : colors.WARNING + '44',
                },
              ]}>
              <AppIcon
                name="calendar"
                size={11}
                color={
                  subject.daysUntilExam <= 3 ? colors.DANGER : colors.WARNING
                }
              />
              <Text
                style={[
                  styles.metaText,
                  {
                    color:
                      subject.daysUntilExam <= 3
                        ? colors.DANGER
                        : colors.WARNING,
                  },
                ]}>
                {subject.daysUntilExam === 0
                  ? 'Exam Today'
                  : `Exam in ${subject.daysUntilExam}d`}
              </Text>
            </View>
          ) : (
            <View
              style={[
                styles.metaChip,
                {
                  backgroundColor: colors.BG_ELEVATED,
                  borderColor: colors.BG_BORDER,
                },
              ]}>
              <AppIcon name="calendar" size={11} color={colors.TEXT_MUTED} />
              <Text style={[styles.metaText, {color: colors.TEXT_MUTED}]}>
                No upcoming exam
              </Text>
            </View>
          )}
        </View>
      </TouchableOpacity>

      {(onPress || onEdit || onDelete) && (
        <View style={[styles.actions, {borderTopColor: colors.BG_BORDER}]}>
          {onPress && (
            <TouchableOpacity onPress={onPress} style={styles.actionBtn}>
              <Text style={[styles.viewText, {color: colors.PRIMARY}]}>
                Details & Marks
              </Text>
            </TouchableOpacity>
          )}
          {onEdit && (
            <TouchableOpacity onPress={onEdit} style={styles.actionBtn}>
              <Text style={[styles.editText, {color: colors.TEXT_SECONDARY}]}>
                Edit
              </Text>
            </TouchableOpacity>
          )}
          {onDelete && (
            <TouchableOpacity onPress={onDelete} style={styles.actionBtn}>
              <Text style={[styles.deleteText, {color: colors.DANGER}]}>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.SM,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  colorBar: {width: 4, height: 30, borderRadius: 2},
  nameBlock: {flex: 1},
  name: {fontFamily: FONTS.BOLD, fontSize: 16},
  code: {fontFamily: FONTS.REGULAR, fontSize: 12, marginTop: 2},
  difficultyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 5,
  },
  difficultyDot: {width: 7, height: 7, borderRadius: 4},
  difficultyText: {fontFamily: FONTS.BOLD, fontSize: 11},
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: SPACING.SM + 2,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  metaText: {fontFamily: FONTS.SEMIBOLD, fontSize: 11},
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: SPACING.MD,
    marginTop: SPACING.SM + 2,
    paddingTop: SPACING.SM,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actionBtn: {paddingVertical: 3, paddingHorizontal: 4},
  viewText: {fontFamily: FONTS.BOLD, fontSize: 12},
  editText: {fontFamily: FONTS.SEMIBOLD, fontSize: 12},
  deleteText: {fontFamily: FONTS.SEMIBOLD, fontSize: 12},
});
