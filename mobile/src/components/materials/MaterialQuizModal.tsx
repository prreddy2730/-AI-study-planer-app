import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useThemeColors} from '@/stores/themeStore';
import {RADIUS, SPACING} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import {AppIcon} from '@/components/common/AppIcon';
import {
  generateMaterialQuiz,
  getMaterialQuiz,
  submitMaterialQuiz,
  deleteMaterialQuiz,
} from '@/api/materials.api';
import type {MaterialQuizResponse} from '@/types/material.types';

interface Props {
  visible: boolean;
  materialId: string | null;
  materialTitle?: string;
  onClose: () => void;
}

export function MaterialQuizModal({
  visible,
  materialId,
  materialTitle,
  onClose,
}: Props) {
  const colors = useThemeColors();
  const [quiz, setQuiz] = useState<MaterialQuizResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [difficulty, setDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [gradedResult, setGradedResult] = useState<MaterialQuizResponse | null>(null);
  const [error, setError] = useState('');

  const loadQuiz = useCallback(async () => {
    if (!materialId || !visible) return;
    setLoading(true);
    setError('');
    try {
      const data = await getMaterialQuiz(materialId, true);
      setQuiz(data);
      setAnswers({});
      setGradedResult(null);
    } catch (e: any) {
      setError(e?.message || 'Unable to generate quiz from material.');
    } finally {
      setLoading(false);
    }
  }, [materialId, visible]);

  useEffect(() => {
    if (visible && materialId) {
      loadQuiz();
    }
  }, [visible, materialId, loadQuiz]);

  const handleRegenerate = async (diff: 'EASY' | 'MEDIUM' | 'HARD' = difficulty) => {
    if (!materialId) return;
    setGenerating(true);
    setError('');
    try {
      const fresh = await generateMaterialQuiz(materialId, {
        questionCount: 5,
        difficulty: diff,
        forceRegenerate: true,
      });
      setQuiz(fresh);
      setAnswers({});
      setGradedResult(null);
    } catch (e: any) {
      setError(e?.message || 'Failed to create fresh quiz.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmit = async () => {
    if (!materialId || !quiz) return;
    setSubmitting(true);
    setError('');
    try {
      const graded = await submitMaterialQuiz(materialId, quiz.id, answers);
      setGradedResult(graded);
      setQuiz(graded);
    } catch (e: any) {
      setError(e?.message || 'Failed to submit quiz answers.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteQuiz = async () => {
    const target = gradedResult || quiz;
    if (!materialId || !target) return;
    setError('');
    try {
      await deleteMaterialQuiz(materialId, target.id);
      setQuiz(null);
      setGradedResult(null);
      setAnswers({});
    } catch (e: any) {
      setError(e?.message || 'Failed to delete quiz.');
    }
  };

  const activeQuiz = gradedResult || quiz;
  const totalQuestions = activeQuiz?.questions?.length ?? 0;
  const answeredCount = activeQuiz
    ? activeQuiz.questions.filter(
        (q, idx) => answers[String(q.id)] !== undefined || answers[String(idx)] !== undefined,
      ).length
    : 0;
  const isGraded = Boolean(gradedResult);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, {backgroundColor: colors.BG_DEEP}]}>
        {/* Header */}
        <View style={[styles.header, {borderBottomColor: colors.BG_BORDER}]}>
          <View style={{flex: 1, minWidth: 0}}>
            <Text style={[styles.headerTitle, {color: colors.TEXT_PRIMARY}]} numberOfLines={1}>
              Interactive Material Quiz
            </Text>
            <Text style={[styles.headerSub, {color: colors.TEXT_SECONDARY}]} numberOfLines={1}>
              {materialTitle || activeQuiz?.materialTitle || 'Study Material'}
            </Text>
          </View>
          <TouchableOpacity
            onPress={onClose}
            style={[styles.closeBtn, {backgroundColor: colors.BG_SURFACE, borderColor: colors.BG_BORDER}]}>
            <AppIcon name="x" size={18} color={colors.TEXT_PRIMARY} />
          </TouchableOpacity>
        </View>

        {/* Controls */}
        <View style={[styles.controlsRow, {borderBottomColor: colors.BG_BORDER}]}>
          <View style={styles.diffGroup}>
            {(['EASY', 'MEDIUM', 'HARD'] as const).map(d => {
              const selected = difficulty === d;
              return (
                <TouchableOpacity
                  key={d}
                  onPress={() => setDifficulty(d)}
                  style={[
                    styles.diffChip,
                    {
                      backgroundColor: selected ? colors.PRIMARY : colors.BG_SURFACE,
                      borderColor: selected ? colors.PRIMARY : colors.BG_BORDER,
                    },
                  ]}>
                  <Text style={[styles.diffText, {color: selected ? '#FFFFFF' : colors.TEXT_SECONDARY}]}>
                    {d}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TouchableOpacity
            onPress={() => handleRegenerate(difficulty)}
            disabled={generating || loading}
            style={[styles.regenBtn, {backgroundColor: colors.PRIMARY + '1A', borderColor: colors.PRIMARY + '55'}]}>
            <AppIcon name="refresh-cw" size={13} color={colors.PRIMARY} />
            <Text style={[styles.regenTxt, {color: colors.PRIMARY}]}>
              {generating ? 'Building...' : 'New Quiz'}
            </Text>
          </TouchableOpacity>
          {activeQuiz && (
            <TouchableOpacity
              onPress={handleDeleteQuiz}
              style={[styles.regenBtn, {backgroundColor: colors.DANGER + '16', borderColor: colors.DANGER + '55'}]}>
              <AppIcon name="trash-2" size={13} color={colors.DANGER} />
            </TouchableOpacity>
          )}
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={colors.PRIMARY} />
            <Text style={[styles.loadingTxt, {color: colors.TEXT_PRIMARY}]}>
              Generating questions from your study material...
            </Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.scrollContent}>
            {error ? (
              <View style={[styles.errorBox, {backgroundColor: colors.DANGER + '18', borderColor: colors.DANGER}]}>
                <Text style={{color: colors.DANGER, fontFamily: FONTS.MEDIUM, fontSize: 13}}>{error}</Text>
              </View>
            ) : null}

            {isGraded && gradedResult && (
              <View style={[styles.scoreCard, {backgroundColor: colors.PRIMARY + '16', borderColor: colors.PRIMARY + '55'}]}>
                <View style={{flex: 1}}>
                  <Text style={[styles.scoreTitle, {color: colors.TEXT_PRIMARY}]}>
                    Score: {gradedResult.lastScore ?? 0}% ({gradedResult.correctCount ?? 0}/{totalQuestions})
                  </Text>
                  <Text style={[styles.scoreSub, {color: colors.TEXT_SECONDARY}]}>
                    Review each explanation below or tap Retry.
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => {
                    setAnswers({});
                    setGradedResult(null);
                  }}
                  style={[styles.retryBtn, {backgroundColor: colors.BG_SURFACE, borderColor: colors.BG_BORDER}]}>
                  <Text style={{color: colors.PRIMARY, fontFamily: FONTS.SEMIBOLD, fontSize: 12}}>Retry</Text>
                </TouchableOpacity>
              </View>
            )}

            {(activeQuiz?.questions ?? []).map((q, qIdx) => {
              const key = String(q.id ?? qIdx);
              const picked = answers[key];
              return (
                <View
                  key={key}
                  style={[styles.qCard, {backgroundColor: colors.BG_SURFACE, borderColor: colors.BG_BORDER}]}>
                  <Text style={[styles.qTitle, {color: colors.TEXT_PRIMARY}]}>
                    <Text style={{color: colors.PRIMARY}}>Q{qIdx + 1}. </Text>
                    {q.question}
                  </Text>

                  {q.options.map((opt, oIdx) => {
                    const isPicked = picked === oIdx;
                    const isCorrect = q.correctOptionIndex === oIdx;
                    let borderColor = colors.BG_BORDER;
                    let bg = colors.BG_ELEVATED;
                    let textColor = colors.TEXT_PRIMARY;
                    if (isGraded) {
                      if (isCorrect) {
                        borderColor = colors.SUCCESS;
                        bg = colors.SUCCESS + '1F';
                        textColor = colors.SUCCESS;
                      } else if (isPicked) {
                        borderColor = colors.DANGER;
                        bg = colors.DANGER + '1A';
                        textColor = colors.DANGER;
                      }
                    } else if (isPicked) {
                      borderColor = colors.PRIMARY;
                      bg = colors.PRIMARY + '22';
                      textColor = colors.PRIMARY;
                    }

                    return (
                      <TouchableOpacity
                        key={oIdx}
                        disabled={isGraded}
                        onPress={() => setAnswers(prev => ({...prev, [key]: oIdx}))}
                        style={[styles.optRow, {borderColor, backgroundColor: bg}]}>
                        <Text style={[styles.optTxt, {color: textColor}]}>
                          {String.fromCharCode(65 + oIdx)}. {opt}
                        </Text>
                        {isGraded && isCorrect && <AppIcon name="check-circle" size={16} color={colors.SUCCESS} />}
                        {isGraded && isPicked && !isCorrect && <AppIcon name="alert-circle" size={16} color={colors.DANGER} />}
                      </TouchableOpacity>
                    );
                  })}

                  {isGraded && q.explanation ? (
                    <View style={[styles.explainBox, {backgroundColor: colors.PRIMARY + '12'}]}>
                      <Text style={{color: colors.TEXT_SECONDARY, fontSize: 12, fontFamily: FONTS.REGULAR}}>
                        <Text style={{color: colors.PRIMARY, fontFamily: FONTS.BOLD}}>Explanation: </Text>
                        {q.explanation}
                      </Text>
                    </View>
                  ) : null}
                </View>
              );
            })}

            {!isGraded && totalQuestions > 0 && (
              <TouchableOpacity
                onPress={handleSubmit}
                disabled={submitting || answeredCount === 0}
                style={[
                  styles.submitBtn,
                  {
                    backgroundColor: colors.PRIMARY,
                    opacity: submitting || answeredCount === 0 ? 0.55 : 1,
                  },
                ]}>
                <Text style={styles.submitTxt}>
                  {submitting
                    ? 'Grading Quiz...'
                    : `Submit Quiz (${answeredCount}/${totalQuestions} answered)`}
                </Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: SPACING.MD,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {fontFamily: FONTS.BOLD, fontSize: 18},
  headerSub: {fontFamily: FONTS.REGULAR, fontSize: 12.5, marginTop: 2},
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.MD,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  diffGroup: {flexDirection: 'row', gap: 6},
  diffChip: {
    borderRadius: RADIUS.FULL,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  diffText: {fontFamily: FONTS.SEMIBOLD, fontSize: 11},
  regenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: RADIUS.FULL,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  regenTxt: {fontFamily: FONTS.SEMIBOLD, fontSize: 12},
  centerBox: {flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24},
  loadingTxt: {fontFamily: FONTS.MEDIUM, fontSize: 14, textAlign: 'center'},
  scrollContent: {padding: SPACING.MD, gap: 12, paddingBottom: 40},
  errorBox: {borderRadius: RADIUS.MD, borderWidth: 1, padding: 12},
  scoreCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: RADIUS.LG,
    borderWidth: 1,
    padding: 14,
  },
  scoreTitle: {fontFamily: FONTS.BOLD, fontSize: 16},
  scoreSub: {fontFamily: FONTS.REGULAR, fontSize: 12, marginTop: 2},
  retryBtn: {borderRadius: RADIUS.MD, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7},
  qCard: {borderRadius: RADIUS.LG, borderWidth: 1, padding: 14, gap: 8},
  qTitle: {fontFamily: FONTS.SEMIBOLD, fontSize: 14, lineHeight: 20},
  optRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  optTxt: {flex: 1, fontFamily: FONTS.MEDIUM, fontSize: 13},
  explainBox: {borderRadius: RADIUS.MD, padding: 10, marginTop: 2},
  submitBtn: {
    borderRadius: RADIUS.LG,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  submitTxt: {color: '#FFFFFF', fontFamily: FONTS.BOLD, fontSize: 14},
});
