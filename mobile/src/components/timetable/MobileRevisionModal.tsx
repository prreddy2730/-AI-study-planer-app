import React, {useState, useEffect, useCallback} from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import {useThemeColors} from '@/stores/themeStore';
import {AppIcon} from '@/components/common/AppIcon';
import {SPACING, RADIUS} from '@/constants/theme';
import {getSlotRevision, completeSlotRevision} from '@/api/revision.api';
import type {SlotRevisionResponse} from '@/types/revision.types';

interface MobileRevisionModalProps {
  slotId: string | null;
  topic: string | null;
  subjectName: string;
  isOpen: boolean;
  onClose: () => void;
  onRevisionCompleted?: (revision: SlotRevisionResponse) => void;
}

type TabType = 'summary' | 'traps' | 'quiz' | 'scorecard';

export function MobileRevisionModal({
  slotId,
  topic,
  subjectName,
  isOpen,
  onClose,
  onRevisionCompleted,
}: MobileRevisionModalProps) {
  const colors = useThemeColors();
  const [activeTab, setActiveTab] = useState<TabType>('summary');
  const [revision, setRevision] = useState<SlotRevisionResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const [userAnswers, setUserAnswers] = useState<Record<number, number>>({});
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [savedScore, setSavedScore] = useState<number | null>(null);

  const fetchRevision = useCallback(async () => {
    if (!slotId) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await getSlotRevision(slotId);
      setRevision(data);
      if (data.isCompleted && data.score !== undefined && data.score !== null) {
        setIsCompleted(true);
        setSavedScore(data.score);
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          'Failed to load AI revision experience',
      );
    } finally {
      setIsLoading(false);
    }
  }, [slotId]);

  useEffect(() => {
    if (isOpen && slotId) {
      setActiveTab('summary');
      setCurrentQuestionIndex(0);
      setUserAnswers({});
      setIsCompleted(false);
      setSavedScore(null);
      fetchRevision();
    }
  }, [isOpen, slotId, fetchRevision]);

  if (!isOpen || !slotId) return null;

  const quizQuestions = revision?.quizQuestions || [];
  const currentQuestion = quizQuestions[currentQuestionIndex];

  const correctCount = quizQuestions.reduce((acc, q, idx) => {
    return userAnswers[idx] === q.correctOptionIndex ? acc + 1 : acc;
  }, 0);
  const scorePercentage =
    quizQuestions.length > 0
      ? Math.round((correctCount / quizQuestions.length) * 100)
      : savedScore ?? 0;

  const handleSelectOption = (optionIndex: number) => {
    if (userAnswers[currentQuestionIndex] !== undefined) return;
    setUserAnswers(prev => ({
      ...prev,
      [currentQuestionIndex]: optionIndex,
    }));
  };

  const handleCompleteRevision = async () => {
    if (!slotId) return;
    setIsSubmitting(true);
    try {
      const selectedAnswers: Record<string, number> = {};
      quizQuestions.forEach((q, idx) => {
        if (userAnswers[idx] !== undefined) {
          selectedAnswers[String(q.id ?? idx)] = userAnswers[idx];
        }
      });
      const res = await completeSlotRevision(slotId, {
        score: scorePercentage,
        selectedAnswers,
      });
      setIsCompleted(true);
      setSavedScore(res.score ?? scorePercentage);
      if (onRevisionCompleted) {
        onRevisionCompleted(res);
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.message || 'Failed to record revision completion.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRestartQuiz = () => {
    setUserAnswers({});
    setCurrentQuestionIndex(0);
    setActiveTab('quiz');
  };

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View
          style={[
            styles.modalCard,
            {
              backgroundColor: colors.BG_SURFACE,
              borderColor: colors.BG_BORDER,
            },
          ]}>
          {/* Header */}
          <View
            style={[
              styles.header,
              {borderBottomColor: colors.BG_BORDER},
            ]}>
            <View style={styles.headerTitleBlock}>
              <View style={styles.badgeRow}>
                <View
                  style={[
                    styles.aiBadge,
                    {
                      backgroundColor: colors.PRIMARY + '22',
                      borderColor: colors.PRIMARY + '55',
                    },
                  ]}>
                  <AppIcon name="cpu" size={11} color={colors.PRIMARY} />
                  <Text style={[styles.aiBadgeText, {color: colors.PRIMARY}]}>
                    AI REVISION MODE
                  </Text>
                </View>
                <View
                  style={[
                    styles.subjectBadge,
                    {
                      backgroundColor: colors.SECONDARY + '1A',
                      borderColor: colors.SECONDARY + '44',
                    },
                  ]}>
                  <Text
                    style={[
                      styles.subjectBadgeText,
                      {color: colors.SECONDARY},
                    ]}>
                    {subjectName}
                  </Text>
                </View>
              </View>
              <Text
                style={[styles.topicText, {color: colors.TEXT_PRIMARY}]}
                numberOfLines={1}>
                {topic || 'Session Topic Review'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={{top: 12, bottom: 12, left: 12, right: 12}}
              accessibilityLabel="Close revision modal">
              <AppIcon name="x" size={18} color={colors.TEXT_MUTED} />
            </TouchableOpacity>
          </View>

          {/* Navigation Tab Bar */}
          <View
            style={[
              styles.tabsRow,
              {
                backgroundColor: colors.BG_ELEVATED,
                borderBottomColor: colors.BG_BORDER,
              },
            ]}>
            {(
              [
                {key: 'summary', label: 'Summary'},
                {key: 'traps', label: 'Key Points'},
                {key: 'quiz', label: `Quiz (${quizQuestions.length})`},
                {key: 'scorecard', label: 'Scorecard'},
              ] as const
            ).map(tab => {
              const isActive = activeTab === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[
                    styles.tabBtn,
                    isActive && {borderBottomColor: colors.PRIMARY},
                  ]}
                  onPress={() => setActiveTab(tab.key)}>
                  <Text
                    style={[
                      styles.tabBtnText,
                      {
                        color: isActive ? colors.PRIMARY : colors.TEXT_MUTED,
                        fontWeight: isActive ? '800' : '600',
                      },
                    ]}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Body Content */}
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.PRIMARY} />
              <Text style={[styles.loadingText, {color: colors.TEXT_PRIMARY}]}>
                Generating AI Revision Experience…
              </Text>
              <Text style={[styles.loadingSubtext, {color: colors.TEXT_MUTED}]}>
                Synthesizing key formulas, traps, and 5 quiz questions
              </Text>
            </View>
          ) : error && !revision ? (
            <View style={styles.errorContainer}>
              <AppIcon name="alert-circle" size={24} color={colors.DANGER} />
              <Text style={[styles.errorText, {color: colors.DANGER}]}>
                {error}
              </Text>
              <TouchableOpacity
                onPress={fetchRevision}
                style={[styles.retryBtn, {backgroundColor: colors.PRIMARY}]}>
                <Text
                  style={[styles.retryBtnText, {color: colors.TEXT_INVERSE}]}>
                  Try Again
                </Text>
              </TouchableOpacity>
            </View>
          ) : revision ? (
            <ScrollView
              style={styles.scrollBody}
              contentContainerStyle={styles.scrollContent}>
              {activeTab === 'summary' && (
                <View style={styles.sectionGap}>
                  <View
                    style={[
                      styles.card,
                      {
                        backgroundColor: colors.BG_ELEVATED,
                        borderColor: colors.BG_BORDER,
                      },
                    ]}>
                    <View style={styles.cardHeaderRow}>
                      <AppIcon
                        name="book-open"
                        size={13}
                        color={colors.PRIMARY}
                      />
                      <Text
                        style={[
                          styles.cardHeaderTitle,
                          {color: colors.TEXT_MUTED},
                        ]}>
                        CONCISE SUMMARY
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.summaryProse,
                        {color: colors.TEXT_PRIMARY},
                      ]}>
                      {revision.summary}
                    </Text>
                  </View>

                  {revision.keyConcepts && revision.keyConcepts.length > 0 && (
                    <View
                      style={[
                        styles.card,
                        {
                          backgroundColor: colors.BG_ELEVATED,
                          borderColor: colors.BG_BORDER,
                        },
                      ]}>
                      <View style={styles.cardHeaderRow}>
                        <AppIcon name="tag" size={13} color={colors.PRIMARY} />
                        <Text
                          style={[
                            styles.cardHeaderTitle,
                            {color: colors.TEXT_MUTED},
                          ]}>
                          CORE CONCEPTS
                        </Text>
                      </View>
                      <View style={styles.chipsWrap}>
                        {revision.keyConcepts.map((concept, idx) => (
                          <View
                            key={idx}
                            style={[
                              styles.conceptChip,
                              {
                                backgroundColor: colors.PRIMARY + '1C',
                                borderColor: colors.PRIMARY + '44',
                              },
                            ]}>
                            <Text
                              style={[
                                styles.conceptChipText,
                                {color: colors.PRIMARY},
                              ]}>
                              {concept}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}

                  {revision.importantFormulas &&
                    revision.importantFormulas.length > 0 && (
                      <View
                        style={[
                          styles.card,
                          {
                            backgroundColor: colors.BG_ELEVATED,
                            borderColor: colors.BG_BORDER,
                          },
                        ]}>
                        <View style={styles.cardHeaderRow}>
                          <AppIcon
                            name="layers"
                            size={13}
                            color={colors.SECONDARY}
                          />
                          <Text
                            style={[
                              styles.cardHeaderTitle,
                              {color: colors.TEXT_MUTED},
                            ]}>
                            IMPORTANT FORMULAS
                          </Text>
                        </View>
                        <View style={styles.formulasList}>
                          {revision.importantFormulas.map((f, idx) => (
                            <View
                              key={idx}
                              style={[
                                styles.formulaItem,
                                {
                                  backgroundColor: colors.BG_SURFACE,
                                  borderColor: colors.BG_BORDER,
                                },
                              ]}>
                              <Text
                                style={[
                                  styles.formulaTitle,
                                  {color: colors.TEXT_PRIMARY},
                                ]}>
                                {f.title}
                              </Text>
                              <View
                                style={[
                                  styles.formulaBox,
                                  {
                                    backgroundColor: colors.BG_DEEP,
                                    borderLeftColor: colors.SECONDARY,
                                  },
                                ]}>
                                <Text
                                  style={[
                                    styles.formulaCode,
                                    {color: colors.SECONDARY},
                                  ]}>
                                  {f.formula}
                                </Text>
                              </View>
                              {f.description ? (
                                <Text
                                  style={[
                                    styles.formulaDesc,
                                    {color: colors.TEXT_MUTED},
                                  ]}>
                                  {f.description}
                                </Text>
                              ) : null}
                            </View>
                          ))}
                        </View>
                      </View>
                    )}

                  <TouchableOpacity
                    style={[
                      styles.primaryNextBtn,
                      {backgroundColor: colors.PRIMARY},
                    ]}
                    onPress={() => setActiveTab('traps')}>
                    <Text
                      style={[
                        styles.primaryNextBtnText,
                        {color: colors.TEXT_INVERSE},
                      ]}>
                      Next: Key Points & Traps
                    </Text>
                    <AppIcon
                      name="arrow-right"
                      size={14}
                      color={colors.TEXT_INVERSE}
                    />
                  </TouchableOpacity>
                </View>
              )}

              {activeTab === 'traps' && (
                <View style={styles.sectionGap}>
                  {revision.quickRevisionPoints &&
                    revision.quickRevisionPoints.length > 0 && (
                      <View
                        style={[
                          styles.card,
                          {
                            backgroundColor: colors.BG_ELEVATED,
                            borderColor: colors.BG_BORDER,
                          },
                        ]}>
                        <View style={styles.cardHeaderRow}>
                          <AppIcon
                            name="zap"
                            size={13}
                            color={colors.SUCCESS}
                          />
                          <Text
                            style={[
                              styles.cardHeaderTitle,
                              {color: colors.TEXT_MUTED},
                            ]}>
                            QUICK REVISION POINTS
                          </Text>
                        </View>
                        {revision.quickRevisionPoints.map((point, idx) => (
                          <View key={idx} style={styles.pointRow}>
                            <AppIcon
                              name="check"
                              size={14}
                              color={colors.SUCCESS}
                            />
                            <Text
                              style={[
                                styles.pointText,
                                {color: colors.TEXT_PRIMARY},
                              ]}>
                              {point}
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}

                  {revision.weakAreas && revision.weakAreas.length > 0 && (
                    <View
                      style={[
                        styles.card,
                        {
                          backgroundColor: colors.DANGER + '10',
                          borderColor: colors.DANGER + '38',
                        },
                      ]}>
                      <View style={styles.cardHeaderRow}>
                        <AppIcon
                          name="alert-triangle"
                          size={13}
                          color={colors.DANGER}
                        />
                        <Text
                          style={[
                            styles.cardHeaderTitle,
                            {color: colors.DANGER},
                          ]}>
                          COMMON EXAM TRAPS & WEAK AREAS
                        </Text>
                      </View>
                      {revision.weakAreas.map((area, idx) => (
                        <View key={idx} style={styles.trapRow}>
                          <AppIcon
                            name="alert-circle"
                            size={14}
                            color={colors.DANGER}
                          />
                          <Text
                            style={[
                              styles.trapText,
                              {color: colors.TEXT_PRIMARY},
                            ]}>
                            {area}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}

                  <TouchableOpacity
                    style={[
                      styles.primaryNextBtn,
                      {backgroundColor: colors.PRIMARY},
                    ]}
                    onPress={() => setActiveTab('quiz')}>
                    <Text
                      style={[
                        styles.primaryNextBtnText,
                        {color: colors.TEXT_INVERSE},
                      ]}>
                      Start 5-Question Quiz
                    </Text>
                    <AppIcon
                      name="arrow-right"
                      size={14}
                      color={colors.TEXT_INVERSE}
                    />
                  </TouchableOpacity>
                </View>
              )}

              {activeTab === 'quiz' && currentQuestion && (
                <View style={styles.sectionGap}>
                  <View style={styles.quizHeader}>
                    <Text
                      style={[
                        styles.quizProgressText,
                        {color: colors.TEXT_MUTED},
                      ]}>
                      Question {currentQuestionIndex + 1} of{' '}
                      {quizQuestions.length}
                    </Text>
                    <View style={styles.progressDotsRow}>
                      {quizQuestions.map((_, idx) => {
                        const isAnswered = userAnswers[idx] !== undefined;
                        const isCurrent = idx === currentQuestionIndex;
                        const isCorrect =
                          isAnswered &&
                          userAnswers[idx] ===
                            quizQuestions[idx].correctOptionIndex;
                        return (
                          <View
                            key={idx}
                            style={[
                              styles.progressDot,
                              {backgroundColor: colors.BG_BORDER},
                              isCurrent && {
                                backgroundColor: colors.PRIMARY,
                                transform: [{scale: 1.2}],
                              },
                              isAnswered && {
                                backgroundColor: isCorrect
                                  ? colors.SUCCESS
                                  : colors.DANGER,
                              },
                            ]}
                          />
                        );
                      })}
                    </View>
                  </View>

                  <View
                    style={[
                      styles.questionCard,
                      {
                        backgroundColor: colors.BG_ELEVATED,
                        borderColor: colors.BG_BORDER,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.questionText,
                        {color: colors.TEXT_PRIMARY},
                      ]}>
                      {currentQuestion.id}. {currentQuestion.question}
                    </Text>
                  </View>

                  <View style={styles.optionsList}>
                    {currentQuestion.options.map((option, optIdx) => {
                      const selectedOpt = userAnswers[currentQuestionIndex];
                      const isSelected = selectedOpt === optIdx;
                      const isCorrect =
                        optIdx === currentQuestion.correctOptionIndex;
                      const hasAnswered = selectedOpt !== undefined;

                      const isOptionCorrect = hasAnswered && isCorrect;
                      const isOptionIncorrect =
                        hasAnswered && isSelected && !isCorrect;

                      return (
                        <TouchableOpacity
                          key={optIdx}
                          style={[
                            styles.optionBtn,
                            {
                              backgroundColor: colors.BG_ELEVATED,
                              borderColor: colors.BG_BORDER,
                            },
                            isOptionCorrect && {
                              backgroundColor: colors.SUCCESS + '22',
                              borderColor: colors.SUCCESS,
                            },
                            isOptionIncorrect && {
                              backgroundColor: colors.DANGER + '22',
                              borderColor: colors.DANGER,
                            },
                          ]}
                          disabled={hasAnswered}
                          onPress={() => handleSelectOption(optIdx)}>
                          <View
                            style={[
                              styles.optionIndexBadge,
                              {backgroundColor: colors.BG_SURFACE},
                            ]}>
                            <Text
                              style={[
                                styles.optionIndexText,
                                {color: colors.TEXT_SECONDARY},
                              ]}>
                              {String.fromCharCode(65 + optIdx)}
                            </Text>
                          </View>
                          <Text
                            style={[
                              styles.optionBtnText,
                              {color: colors.TEXT_PRIMARY},
                              isOptionCorrect && {
                                color: colors.SUCCESS,
                                fontWeight: '700',
                              },
                              isOptionIncorrect && {
                                color: colors.DANGER,
                                fontWeight: '700',
                              },
                            ]}>
                            {option}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {userAnswers[currentQuestionIndex] !== undefined && (
                    <View
                      style={[
                        styles.explanationBox,
                        {
                          backgroundColor: colors.PRIMARY + '12',
                          borderColor: colors.PRIMARY + '44',
                        },
                      ]}>
                      <View style={styles.cardHeaderRow}>
                        <AppIcon
                          name={
                            userAnswers[currentQuestionIndex] ===
                            currentQuestion.correctOptionIndex
                              ? 'check-circle'
                              : 'info'
                          }
                          size={13}
                          color={colors.PRIMARY}
                        />
                        <Text
                          style={[
                            styles.explanationTitle,
                            {color: colors.PRIMARY},
                          ]}>
                          {userAnswers[currentQuestionIndex] ===
                          currentQuestion.correctOptionIndex
                            ? 'Correct'
                            : 'Explanation'}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.explanationText,
                          {color: colors.TEXT_SECONDARY},
                        ]}>
                        {currentQuestion.explanation}
                      </Text>
                    </View>
                  )}

                  <View style={styles.quizNavRow}>
                    <TouchableOpacity
                      style={[
                        styles.quizNavBtn,
                        {borderColor: colors.BG_BORDER},
                        currentQuestionIndex === 0 && styles.quizNavBtnDisabled,
                      ]}
                      disabled={currentQuestionIndex === 0}
                      onPress={() => setCurrentQuestionIndex(prev => prev - 1)}>
                      <Text
                        style={[
                          styles.quizNavBtnText,
                          {color: colors.TEXT_SECONDARY},
                        ]}>
                        Previous
                      </Text>
                    </TouchableOpacity>

                    {currentQuestionIndex < quizQuestions.length - 1 ? (
                      <TouchableOpacity
                        style={[
                          styles.quizNavBtnPrimary,
                          {backgroundColor: colors.PRIMARY},
                        ]}
                        onPress={() =>
                          setCurrentQuestionIndex(prev => prev + 1)
                        }>
                        <Text
                          style={[
                            styles.quizNavBtnPrimaryText,
                            {color: colors.TEXT_INVERSE},
                          ]}>
                          Next Question
                        </Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={[
                          styles.quizNavBtnPrimary,
                          {backgroundColor: colors.PRIMARY},
                        ]}
                        onPress={() => setActiveTab('scorecard')}>
                        <Text
                          style={[
                            styles.quizNavBtnPrimaryText,
                            {color: colors.TEXT_INVERSE},
                          ]}>
                          View Scorecard
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              )}

              {activeTab === 'scorecard' && (
                <View style={styles.sectionGap}>
                  <View
                    style={[
                      styles.scorecardHero,
                      {
                        backgroundColor: colors.BG_ELEVATED,
                        borderColor: colors.BG_BORDER,
                      },
                    ]}>
                    <AppIcon
                      name={scorePercentage >= 60 ? 'award' : 'book-open'}
                      size={34}
                      color={
                        scorePercentage >= 80
                          ? colors.SUCCESS
                          : scorePercentage >= 60
                          ? colors.PRIMARY
                          : colors.WARNING
                      }
                    />
                    <Text
                      style={[
                        styles.scorecardTitle,
                        {color: colors.TEXT_PRIMARY},
                      ]}>
                      Revision Scorecard
                    </Text>
                    <Text
                      style={[
                        styles.scorecardSubtitle,
                        {color: colors.TEXT_MUTED},
                      ]}>
                      {scorePercentage >= 80
                        ? 'Mastery achieved — strong conceptual retention.'
                        : scorePercentage >= 60
                        ? 'Solid performance — ready for exam practice.'
                        : 'Review core formulas and try again to strengthen recall.'}
                    </Text>

                    <View
                      style={[
                        styles.scoreCircle,
                        {
                          backgroundColor: colors.PRIMARY + '18',
                          borderColor: colors.PRIMARY,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.scoreCircleText,
                          {color: colors.PRIMARY},
                        ]}>
                        {scorePercentage}%
                      </Text>
                      <Text
                        style={[
                          styles.scoreCircleSubtext,
                          {color: colors.TEXT_MUTED},
                        ]}>
                        {correctCount} of {quizQuestions.length}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.card,
                      {
                        backgroundColor: colors.BG_ELEVATED,
                        borderColor: colors.BG_BORDER,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.cardHeaderTitle,
                        {color: colors.TEXT_MUTED},
                      ]}>
                      QUESTION BREAKDOWN
                    </Text>
                    {quizQuestions.map((q, idx) => {
                      const userAns = userAnswers[idx];
                      const isCorrect = userAns === q.correctOptionIndex;
                      return (
                        <View key={idx} style={styles.breakdownRow}>
                          <AppIcon
                            name={isCorrect ? 'check' : 'x'}
                            size={14}
                            color={isCorrect ? colors.SUCCESS : colors.DANGER}
                          />
                          <Text
                            style={[
                              styles.breakdownQuestionText,
                              {color: colors.TEXT_PRIMARY},
                            ]}
                            numberOfLines={1}>
                            Q{idx + 1}: {q.question}
                          </Text>
                        </View>
                      );
                    })}
                  </View>

                  <View style={styles.scorecardActions}>
                    <TouchableOpacity
                      style={[
                        styles.restartBtn,
                        {
                          backgroundColor: colors.BG_ELEVATED,
                          borderColor: colors.BG_BORDER,
                        },
                      ]}
                      onPress={handleRestartQuiz}>
                      <Text
                        style={[
                          styles.restartBtnText,
                          {color: colors.TEXT_SECONDARY},
                        ]}>
                        Retake Quiz
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.completeBtn,
                        {
                          backgroundColor: isCompleted
                            ? colors.SUCCESS
                            : colors.PRIMARY,
                        },
                      ]}
                      disabled={isSubmitting}
                      onPress={handleCompleteRevision}>
                      <Text
                        style={[
                          styles.completeBtnText,
                          {color: colors.TEXT_INVERSE},
                        ]}>
                        {isSubmitting
                          ? 'Saving…'
                          : isCompleted
                          ? 'Revision Saved'
                          : 'Save Revision Score'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </ScrollView>
          ) : null}

          <View style={[styles.footer, {borderTopColor: colors.BG_BORDER}]}>
            <TouchableOpacity
              onPress={onClose}
              style={[
                styles.closeFooterBtn,
                {borderColor: colors.BG_BORDER},
              ]}>
              <Text
                style={[
                  styles.closeFooterBtnText,
                  {color: colors.TEXT_SECONDARY},
                ]}>
                Close
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: RADIUS.LG,
    borderTopRightRadius: RADIUS.LG,
    maxHeight: '92%',
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    padding: SPACING.MD,
    borderBottomWidth: 1,
  },
  headerTitleBlock: {flex: 1, gap: 4},
  badgeRow: {flexDirection: 'row', alignItems: 'center', gap: 6},
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: SPACING.SM,
    paddingVertical: 2,
  },
  aiBadgeText: {fontSize: 10, fontWeight: '800', letterSpacing: 0.5},
  subjectBadge: {
    borderWidth: 1,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: SPACING.SM,
    paddingVertical: 2,
  },
  subjectBadgeText: {fontSize: 10, fontWeight: '800', textTransform: 'uppercase'},
  topicText: {fontSize: 16, fontWeight: '700'},
  closeBtn: {padding: SPACING.XS},
  tabsRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    paddingHorizontal: SPACING.SM,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: SPACING.SM + 2,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabBtnText: {fontSize: 12},
  loadingContainer: {
    padding: SPACING.XL * 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.MD,
  },
  loadingText: {fontSize: 14, fontWeight: '700'},
  loadingSubtext: {fontSize: 12, textAlign: 'center'},
  errorContainer: {padding: SPACING.XL, alignItems: 'center', gap: SPACING.MD},
  errorText: {fontSize: 13, textAlign: 'center'},
  retryBtn: {paddingHorizontal: SPACING.LG, paddingVertical: SPACING.SM, borderRadius: RADIUS.SM},
  retryBtnText: {fontWeight: '700', fontSize: 12},
  scrollBody: {maxHeight: 500},
  scrollContent: {padding: SPACING.MD},
  sectionGap: {gap: SPACING.MD},
  card: {
    borderRadius: RADIUS.MD,
    borderWidth: 1,
    padding: SPACING.MD,
    gap: SPACING.SM,
  },
  cardHeaderRow: {flexDirection: 'row', alignItems: 'center', gap: 6},
  cardHeaderTitle: {fontSize: 11, fontWeight: '800', letterSpacing: 0.8},
  summaryProse: {fontSize: 13, lineHeight: 20},
  chipsWrap: {flexDirection: 'row', flexWrap: 'wrap', gap: 6},
  conceptChip: {
    borderWidth: 1,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: SPACING.SM,
    paddingVertical: 3,
  },
  conceptChipText: {fontSize: 11, fontWeight: '600'},
  formulasList: {gap: SPACING.SM},
  formulaItem: {borderRadius: RADIUS.SM, padding: SPACING.SM, borderWidth: 1, gap: 4},
  formulaTitle: {fontSize: 12, fontWeight: '700'},
  formulaBox: {padding: SPACING.SM, borderRadius: RADIUS.SM, borderLeftWidth: 3},
  formulaCode: {fontFamily: 'monospace', fontSize: 12, fontWeight: '700'},
  formulaDesc: {fontSize: 11},
  primaryNextBtn: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: SPACING.MD,
    borderRadius: RADIUS.MD,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.SM,
  },
  primaryNextBtnText: {fontSize: 13, fontWeight: '700'},
  pointRow: {flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 2},
  pointText: {flex: 1, fontSize: 12, lineHeight: 18},
  trapRow: {flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 2},
  trapText: {flex: 1, fontSize: 12, lineHeight: 18},
  quizHeader: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  quizProgressText: {fontSize: 12, fontWeight: '700'},
  progressDotsRow: {flexDirection: 'row', gap: 6},
  progressDot: {width: 8, height: 8, borderRadius: 4},
  questionCard: {borderRadius: RADIUS.MD, padding: SPACING.MD, borderWidth: 1},
  questionText: {fontSize: 14, fontWeight: '700', lineHeight: 20},
  optionsList: {gap: SPACING.SM},
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.SM,
    padding: SPACING.SM + 2,
    gap: SPACING.SM,
  },
  optionBtnText: {flex: 1, fontSize: 13},
  optionIndexBadge: {width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center'},
  optionIndexText: {fontSize: 11, fontWeight: '800'},
  explanationBox: {borderWidth: 1, borderRadius: RADIUS.SM, padding: SPACING.SM + 2, gap: 4},
  explanationTitle: {fontSize: 12, fontWeight: '700'},
  explanationText: {fontSize: 12, lineHeight: 18},
  quizNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.SM,
    marginTop: SPACING.XS,
  },
  quizNavBtn: {
    paddingHorizontal: SPACING.MD,
    paddingVertical: SPACING.SM,
    borderRadius: RADIUS.SM,
    borderWidth: 1,
  },
  quizNavBtnDisabled: {opacity: 0.4},
  quizNavBtnText: {fontSize: 12, fontWeight: '600'},
  quizNavBtnPrimary: {paddingHorizontal: SPACING.LG, paddingVertical: SPACING.SM, borderRadius: RADIUS.SM},
  quizNavBtnPrimaryText: {fontSize: 12, fontWeight: '700'},
  scorecardHero: {
    alignItems: 'center',
    borderRadius: RADIUS.MD,
    borderWidth: 1,
    padding: SPACING.LG,
    gap: 8,
  },
  scorecardTitle: {fontSize: 18, fontWeight: '800'},
  scorecardSubtitle: {fontSize: 12, textAlign: 'center'},
  scoreCircle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderRadius: RADIUS.FULL,
    width: 100,
    height: 100,
    marginTop: SPACING.SM,
  },
  scoreCircleText: {fontSize: 22, fontWeight: '900'},
  scoreCircleSubtext: {fontSize: 10, marginTop: 2},
  breakdownRow: {flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4},
  breakdownQuestionText: {flex: 1, fontSize: 12},
  scorecardActions: {flexDirection: 'row', gap: SPACING.SM},
  restartBtn: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: SPACING.MD,
    borderRadius: RADIUS.MD,
    alignItems: 'center',
  },
  restartBtnText: {fontSize: 13, fontWeight: '700'},
  completeBtn: {
    flex: 1,
    paddingVertical: SPACING.MD,
    borderRadius: RADIUS.MD,
    alignItems: 'center',
  },
  completeBtnText: {fontSize: 13, fontWeight: '700'},
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    padding: SPACING.MD,
    borderTopWidth: 1,
  },
  closeFooterBtn: {
    paddingHorizontal: SPACING.MD,
    paddingVertical: SPACING.SM,
    borderRadius: RADIUS.SM,
    borderWidth: 1,
  },
  closeFooterBtnText: {fontSize: 13, fontWeight: '600'},
});
