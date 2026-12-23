import React, {useState, useEffect} from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Dimensions,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import DocumentPicker from 'react-native-document-picker';
import {useQueryClient} from '@tanstack/react-query';
import type {SlotResponse, StudyEvidenceResponse} from '@/types/timetable.types';
import {formatDate, formatTimeRange, evaluateMobileSessionState} from '@/utils/dateUtils';
import {SPACING, RADIUS} from '@/constants/theme';
import {QK} from '@/constants/queryKeys';
import {useThemeColors} from '@/stores/themeStore';
import {useNavigation} from '@react-navigation/native';
import {AppIcon} from '@/components/common/AppIcon';
import {SmokedGlassSurface} from '@/components/common/SmokedGlassSurface';
import {MobileRevisionModal} from './MobileRevisionModal';
import {MobileFocusStudioModal} from './MobileFocusStudioModal';
import {
  uploadSlotEvidence,
  getLatestSlotEvidence,
  approveSlotCompletion,
} from '@/api/evidence.api';
import {updateSlot, deleteSlot} from '@/api/timetable.api';
import {getErrorMessage} from '@/utils/errorHandler';

const {height: SCREEN_HEIGHT} = Dimensions.get('window');

interface MobileSlotDetailModalProps {
  visible?: boolean;
  isOpen?: boolean;
  slot: SlotResponse | null;
  onClose: () => void;
  onToggleStatus?: (slotId: string) => void;
  onSlotApproved?: (slotId: string, updatedSlot?: SlotResponse) => void;
  onAskTutor?: (slot: SlotResponse) => void;
  isToggling?: boolean;
}

const STEPPER_STAGES = [
  {id: 1, label: 'Upcoming'},
  {id: 2, label: 'Active'},
  {id: 3, label: 'Proof'},
  {id: 4, label: 'AI Verified'},
  {id: 5, label: 'Done'},
];

export function MobileSlotDetailModal({
  visible,
  isOpen,
  slot,
  onClose,
  onToggleStatus,
  onSlotApproved,
  onAskTutor,
  isToggling = false,
}: MobileSlotDetailModalProps) {
  const modalVisible = Boolean(visible ?? isOpen);
  const navigation = useNavigation<any>();
  const colors = useThemeColors();
  const qc = useQueryClient();

  const [isRevisionOpen, setIsRevisionOpen] = useState(false);
  const [isFocusOpen, setIsFocusOpen] = useState(false);

  // Study proof & AI verification state
  const [evidence, setEvidence] = useState<StudyEvidenceResponse | null>(null);
  const [loadingEvidence, setLoadingEvidence] = useState(false);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [approving, setApproving] = useState(false);
  const [evidenceError, setEvidenceError] = useState<string | null>(null);

  // Inline written study notes proof option (works cleanly on device or when no PDF is nearby)
  const [showNoteComposer, setShowNoteComposer] = useState(false);
  const [studyNoteDraft, setStudyNoteDraft] = useState('');
  const [isEditingSlot, setIsEditingSlot] = useState(false);
  const [editTopicDraft, setEditTopicDraft] = useState('');
  const [editStartDraft, setEditStartDraft] = useState('');
  const [editEndDraft, setEditEndDraft] = useState('');
  const [savingSlotEdit, setSavingSlotEdit] = useState(false);
  const [deletingSlot, setDeletingSlot] = useState(false);

  const handleSaveSlotEdit = async () => {
    if (!slot || savingSlotEdit) return;
    setSavingSlotEdit(true);
    try {
      const updated = await updateSlot(slot.id, {
        subjectId: slot.subject?.id,
        topic: editTopicDraft.trim() || slot.topic || undefined,
        date: slot.date,
        startTime: editStartDraft ? `${editStartDraft}:00`.slice(0, 8) : undefined,
        endTime: editEndDraft ? `${editEndDraft}:00`.slice(0, 8) : undefined,
      });
      await Promise.all([
        qc.invalidateQueries({queryKey: QK.TIMETABLE_ACTIVE}),
        qc.invalidateQueries({queryKey: QK.TIMETABLE_ALL}),
        qc.invalidateQueries({queryKey: QK.TIMETABLE_INSIGHTS}),
      ]);
      setIsEditingSlot(false);
      onSlotApproved?.(slot.id, updated);
    } catch (err) {
      Alert.alert('Update Failed', getErrorMessage(err));
    } finally {
      setSavingSlotEdit(false);
    }
  };

  const handleDeleteSlotConfirm = () => {
    if (!slot || deletingSlot) return;
    Alert.alert('Delete Study Session?', 'Remove this session from your active timetable?', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setDeletingSlot(true);
          try {
            await deleteSlot(slot.id);
            await Promise.all([
              qc.invalidateQueries({queryKey: QK.TIMETABLE_ACTIVE}),
              qc.invalidateQueries({queryKey: QK.TIMETABLE_ALL}),
              qc.invalidateQueries({queryKey: QK.TIMETABLE_INSIGHTS}),
            ]);
            onClose();
          } catch (err) {
            Alert.alert('Delete Failed', getErrorMessage(err));
          } finally {
            setDeletingSlot(false);
          }
        },
      },
    ]);
  };

  useEffect(() => {
    let active = true;
    if (modalVisible && slot?.id) {
      setEvidenceError(null);
      setShowNoteComposer(false);
      setStudyNoteDraft('');
      setLoadingEvidence(true);
      getLatestSlotEvidence(slot.id)
        .then(res => {
          if (active) setEvidence(res);
        })
        .catch(() => {
          if (active) setEvidence(null);
        })
        .finally(() => {
          if (active) setLoadingEvidence(false);
        });
    } else {
      setEvidence(null);
    }
    return () => {
      active = false;
    };
  }, [modalVisible, slot?.id]);

  if (!slot) return null;

  const subjectName = slot.subject?.subjectName || 'Study Session';
  const duration = slot.durationMinutes || 60;
  const evaluation = evaluateMobileSessionState(slot);

  const priorityLevel =
    slot.daysUntilExam !== undefined && slot.daysUntilExam !== null && slot.daysUntilExam <= 7
      ? 'HIGH'
      : slot.difficultyScore && slot.difficultyScore >= 70
      ? 'HIGH'
      : slot.difficulty?.toLowerCase() === 'easy'
      ? 'LOW'
      : 'MEDIUM';

  const whatToStudy =
    slot.whatToStudy && slot.whatToStudy.length > 0
      ? slot.whatToStudy
      : [
          `Review core concepts and formulas for ${subjectName}`,
          `Work through solved problems related to ${slot.topic || subjectName}`,
          `Summarize takeaways for revision verification`,
        ];

  const isVerified =
    evidence?.verificationStatus === 'APPROVED' ||
    slot.evidenceStatus === 'APPROVED' ||
    Boolean(evidence?.isUsedForCompletion);
  const hasSubmittedProof = Boolean(evidence || slot.hasEvidence);

  const currentStage = evaluation.isCompleted
    ? 5
    : isVerified
    ? 4
    : hasSubmittedProof
    ? 3
    : evaluation.isActive || evaluation.isCatchUp || evaluation.isMissed
    ? 2
    : 1;

  const invalidateSessionCaches = () => {
    qc.invalidateQueries({queryKey: QK.TIMETABLE_ACTIVE});
    qc.invalidateQueries({queryKey: QK.TIMETABLE_INSIGHTS});
    qc.invalidateQueries({queryKey: QK.PROFILE});
    qc.invalidateQueries({queryKey: QK.SUBJECTS});
    qc.invalidateQueries({queryKey: QK.ACADEMIC_READINESS});
    qc.invalidateQueries({queryKey: QK.PERFORMANCE_PRIORITY});
    qc.invalidateQueries({queryKey: QK.NOTIFICATIONS});
  };

  const handlePickFileProof = async () => {
    setEvidenceError(null);
    try {
      const picked = await DocumentPicker.pickSingle({
        type: [DocumentPicker.types.pdf, DocumentPicker.types.images, DocumentPicker.types.plainText],
      });
      if (picked.size != null && picked.size > 15 * 1024 * 1024) {
        Alert.alert('File Too Large', 'Study evidence files must be 15 MB or smaller.');
        return;
      }
      const lowerMime = (picked.type || '').toLowerCase();
      const lowerName = (picked.name || '').toLowerCase();
      const allowedImageMimes = [
        'image/png',
        'image/jpeg',
        'image/jpg',
        'image/webp',
        'image/gif',
        'image/heic',
      ];
      const hasImageExt = /\.(jpg|jpeg|png|webp|gif|heic)$/i.test(lowerName);
      if (lowerMime.startsWith('image/') && !allowedImageMimes.includes(lowerMime) && !hasImageExt) {
        Alert.alert('Unsupported photo', 'Choose a JPG, PNG, WEBP, GIF, or HEIC photo of your notes.');
        return;
      }
      setUploadingEvidence(true);
      const res = await uploadSlotEvidence(slot.id, {
        uri: picked.uri,
        name: picked.name || 'study-proof',
        type: picked.type || 'application/octet-stream',
      });
      setEvidence(res);
      invalidateSessionCaches();
    } catch (err: any) {
      if (!DocumentPicker.isCancel(err) && err?.code !== 'DOCUMENT_PICKER_CANCELED') {
        setEvidenceError(getErrorMessage(err));
      }
    } finally {
      setUploadingEvidence(false);
    }
  };

  const handleSubmitNoteProof = async () => {
    const clean = studyNoteDraft.trim();
    if (clean.length < 25) {
      setEvidenceError('Please write at least 25 characters summarizing what you studied so AI can verify topic coverage.');
      return;
    }
    setEvidenceError(null);
    setUploadingEvidence(true);
    try {
      const safeName = `${subjectName.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase()}-notes.txt`;
      const res = await uploadSlotEvidence(slot.id, {
        name: safeName,
        type: 'text/plain',
        textContent: `Subject: ${subjectName}\nTopic: ${slot.topic || subjectName}\n\nStudy Summary Notes:\n${clean}`,
      });
      setEvidence(res);
      setShowNoteComposer(false);
      invalidateSessionCaches();
    } catch (err) {
      setEvidenceError(getErrorMessage(err));
    } finally {
      setUploadingEvidence(false);
    }
  };

  const handleApproveAndComplete = async () => {
    if (!evidence?.id || approving) return;
    setEvidenceError(null);
    setApproving(true);
    try {
      const updatedSlot = await approveSlotCompletion(slot.id, evidence.id);
      setEvidence(prev => (prev ? {...prev, isUsedForCompletion: true} : null));
      invalidateSessionCaches();
      if (onSlotApproved) {
        onSlotApproved(slot.id, updatedSlot);
      } else {
        onClose();
      }
    } catch (err) {
      setEvidenceError(getErrorMessage(err));
    } finally {
      setApproving(false);
    }
  };

  return (
    <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <SmokedGlassSurface
          topBevelOnly
          borderRadius={RADIUS.XL + 4}
          intensity="sheet"
          padding={0}
          style={styles.sheet}>
          {/* Top Handle */}
          <View style={[styles.handle, {backgroundColor: colors.BG_BORDER}]} />

          {/* Header */}
          <View style={[styles.header, {borderBottomColor: colors.BG_BORDER}]}>
            <View style={{flex: 1}}>
              <View
                style={[
                  styles.subjectBadge,
                  {
                    backgroundColor: colors.PRIMARY + '1A',
                    borderColor: colors.PRIMARY + '44',
                  },
                ]}>
                <Text style={[styles.subjectBadgeText, {color: colors.PRIMARY_LIGHT}]}>
                  {subjectName.toUpperCase()}
                </Text>
              </View>
              <Text style={[styles.dateText, {color: colors.TEXT_PRIMARY}]}>
                {slot.date ? formatDate(slot.date) : 'Study Session'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeIconBtn, {backgroundColor: colors.BG_SURFACE}]}>
              <AppIcon name="x" size={18} color={colors.TEXT_SECONDARY} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {/* 5-Step Progression Stepper */}
            {!evaluation.isLocked && (
              <View
                style={[
                  styles.stepperCard,
                  {backgroundColor: colors.BG_SURFACE, borderColor: colors.BG_BORDER},
                ]}>
                <View style={styles.stepperHeader}>
                  <Text style={[styles.sectionLabel, {color: colors.TEXT_MUTED, marginBottom: 0}]}>
                    VERIFICATION PROGRESSION
                  </Text>
                  <Text style={[styles.stepperCount, {color: colors.PRIMARY_LIGHT}]}>
                    {evaluation.isCompleted ? 'Completed' : `Step ${currentStage} of 5`}
                  </Text>
                </View>
                <View style={styles.stepperRow}>
                  {STEPPER_STAGES.map(st => {
                    const done = currentStage > st.id || evaluation.isCompleted;
                    const active = currentStage === st.id && !evaluation.isCompleted;
                    return (
                      <View key={st.id} style={styles.stepperNode}>
                        <View
                          style={[
                            styles.stepCircle,
                            {
                              backgroundColor: done
                                ? colors.SUCCESS
                                : active
                                ? colors.PRIMARY
                                : colors.BG_ELEVATED,
                              borderColor: done
                                ? colors.SUCCESS
                                : active
                                ? colors.PRIMARY
                                : colors.BG_BORDER,
                            },
                          ]}>
                          {done ? (
                            <AppIcon name="check" size={11} color="#FFFFFF" />
                          ) : (
                            <Text
                              style={[
                                styles.stepNumText,
                                {color: active ? '#FFFFFF' : colors.TEXT_MUTED},
                              ]}>
                              {st.id}
                            </Text>
                          )}
                        </View>
                        <Text
                          style={[
                            styles.stepNodeLabel,
                            {color: done || active ? colors.TEXT_PRIMARY : colors.TEXT_MUTED},
                          ]}
                          numberOfLines={1}>
                          {st.label}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Status & Carry-Forward Banners */}
            {evaluation.isCompleted ? (
              <View
                style={[
                  styles.statusBanner,
                  {backgroundColor: colors.SUCCESS + '16', borderColor: colors.SUCCESS + '55'},
                ]}>
                <AppIcon name="check-circle" size={16} color={colors.SUCCESS} />
                <Text style={[styles.statusBannerText, {color: colors.SUCCESS}]}>
                  COMPLETED · Verified with AI
                </Text>
              </View>
            ) : evaluation.isLocked ? (
              <View
                style={[
                  styles.statusBanner,
                  {backgroundColor: colors.BG_SURFACE, borderColor: colors.BG_BORDER},
                ]}>
                <AppIcon name="lock" size={16} color={colors.TEXT_SECONDARY} />
                <Text style={[styles.statusBannerText, {color: colors.TEXT_SECONDARY}]}>
                  FUTURE SESSION · Unlocks on {slot.date ? formatDate(slot.date) : 'scheduled date'}
                </Text>
              </View>
            ) : evaluation.isCatchUp ? (
              <View
                style={[
                  styles.catchUpCard,
                  {backgroundColor: colors.WARNING + '14', borderColor: colors.WARNING + '55'},
                ]}>
                <View style={styles.catchUpTitleRow}>
                  <AppIcon name="zap" size={15} color={colors.WARNING} />
                  <Text style={[styles.catchUpTitle, {color: colors.WARNING}]}>
                    CARRY-FORWARD CATCH-UP
                  </Text>
                </View>
                <Text style={[styles.catchUpBody, {color: colors.TEXT_SECONDARY}]}>
                  {slot.missedDate
                    ? `Missed on ${formatDate(slot.missedDate)} -> Rescheduled into today's study window.`
                    : 'Prioritized carry-forward session so you stay on track for exams.'}
                </Text>
              </View>
            ) : evaluation.isMissed ? (
              <View
                style={[
                  styles.statusBanner,
                  {backgroundColor: colors.DANGER + '16', borderColor: colors.DANGER + '55'},
                ]}>
                <AppIcon name="alert-circle" size={16} color={colors.DANGER} />
                <Text style={[styles.statusBannerText, {color: colors.DANGER}]}>
                  MISSED SESSION · Use Re-plan with AI or submit catch-up proof
                </Text>
              </View>
            ) : (
              <View
                style={[
                  styles.statusBanner,
                  {backgroundColor: colors.PRIMARY + '14', borderColor: colors.PRIMARY + '44'},
                ]}>
                <AppIcon name="clock" size={15} color={colors.PRIMARY_LIGHT} />
                <Text style={[styles.statusBannerText, {color: colors.PRIMARY_LIGHT}]}>
                  {evaluation.isActive ? 'ACTIVE NOW · Ready for Focus Studio' : 'ACTIONABLE TODAY'}
                </Text>
              </View>
            )}

            {/* Quick Action Strip: Focus Studio & AI Tutor */}
            <View style={styles.quickActionRow}>
              {!evaluation.isLocked && !evaluation.isCompleted && (
                <TouchableOpacity
                  onPress={() => setIsFocusOpen(true)}
                  style={[styles.focusBtn, {backgroundColor: colors.PRIMARY}]}>
                  <AppIcon name="play" size={14} color="#FFFFFF" />
                  <Text style={styles.focusBtnText}>Start Focus Studio</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={() => {
                  if (onAskTutor) {
                    onAskTutor(slot);
                    return;
                  }
                  onClose();
                  navigation.navigate('AI', {
                    materialId: slot.materialId,
                    subjectId: slot.subject?.id,
                    slotId: slot.id,
                    prompt: `Let's study ${subjectName}: explain "${slot.topic || 'this topic'}" thoroughly and quiz me on key points.`,
                    contextKey: Date.now(),
                  });
                }}
                style={[
                  styles.tutorPillBtn,
                  {backgroundColor: colors.BG_SURFACE, borderColor: colors.PRIMARY + '44'},
                ]}>
                <AppIcon name="message-square" size={14} color={colors.PRIMARY_LIGHT} />
                <Text style={[styles.tutorPillText, {color: colors.PRIMARY_LIGHT}]}>
                  Ask AI Tutor
                </Text>
              </TouchableOpacity>
            </View>

            {/* Time Banner */}
            <View
              style={[
                styles.timeBanner,
                {backgroundColor: colors.BG_SURFACE, borderColor: colors.BG_BORDER},
              ]}>
              <View style={styles.timeBannerLeft}>
                <AppIcon name="clock" size={15} color={colors.PRIMARY} />
                <Text style={[styles.timeText, {color: colors.TEXT_PRIMARY}]}>
                  {formatTimeRange(slot.startTime, slot.endTime)}
                </Text>
              </View>
              <View style={[styles.durationChip, {backgroundColor: colors.BG_ELEVATED}]}>
                <Text style={[styles.durationText, {color: colors.TEXT_SECONDARY}]}>
                  {duration}m
                </Text>
              </View>
            </View>

            {/* Core Topic Box */}
            <View style={styles.section}>
              <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6}}>
                <Text style={[styles.sectionLabel, {color: colors.TEXT_MUTED, marginBottom: 0}]}>SESSION TOPIC</Text>
                <View style={{flexDirection: 'row', alignItems: 'center', gap: 12}}>
                  <TouchableOpacity
                    onPress={() => {
                      if (isEditingSlot) {
                        setIsEditingSlot(false);
                      } else {
                        setEditTopicDraft(slot.topic || '');
                        setEditStartDraft((slot.startTime || '09:00').slice(0, 5));
                        setEditEndDraft((slot.endTime || '10:00').slice(0, 5));
                        setIsEditingSlot(true);
                      }
                    }}>
                    <Text style={{fontSize: 12, fontWeight: '700', color: colors.PRIMARY}}>
                      {isEditingSlot ? 'Cancel' : 'Edit'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={handleDeleteSlotConfirm} disabled={deletingSlot}>
                    <Text style={{fontSize: 12, fontWeight: '700', color: colors.DANGER}}>
                      {deletingSlot ? 'Deleting...' : 'Delete'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
              {isEditingSlot ? (
                <View style={[styles.topicBox, {backgroundColor: colors.BG_SURFACE, borderColor: colors.PRIMARY + '44', gap: 8}]}>
                  <TextInput
                    value={editTopicDraft}
                    onChangeText={setEditTopicDraft}
                    placeholder="Session topic"
                    placeholderTextColor={colors.TEXT_MUTED}
                    style={{borderWidth: 1, borderColor: colors.BG_BORDER, backgroundColor: colors.BG_ELEVATED, color: colors.TEXT_PRIMARY, borderRadius: RADIUS.MD, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13}}
                  />
                  <View style={{flexDirection: 'row', gap: 8, alignItems: 'center'}}>
                    <TextInput
                      value={editStartDraft}
                      onChangeText={setEditStartDraft}
                      placeholder="09:00"
                      placeholderTextColor={colors.TEXT_MUTED}
                      style={{flex: 1, borderWidth: 1, borderColor: colors.BG_BORDER, backgroundColor: colors.BG_ELEVATED, color: colors.TEXT_PRIMARY, borderRadius: RADIUS.MD, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12}}
                    />
                    <Text style={{color: colors.TEXT_MUTED}}>to</Text>
                    <TextInput
                      value={editEndDraft}
                      onChangeText={setEditEndDraft}
                      placeholder="10:00"
                      placeholderTextColor={colors.TEXT_MUTED}
                      style={{flex: 1, borderWidth: 1, borderColor: colors.BG_BORDER, backgroundColor: colors.BG_ELEVATED, color: colors.TEXT_PRIMARY, borderRadius: RADIUS.MD, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12}}
                    />
                    <TouchableOpacity
                      disabled={savingSlotEdit}
                      onPress={handleSaveSlotEdit}
                      style={{backgroundColor: colors.PRIMARY, paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS.FULL}}>
                      <Text style={{color: '#FFF', fontSize: 12, fontWeight: '700'}}>
                        {savingSlotEdit ? 'Saving...' : 'Save'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <View
                  style={[
                    styles.topicBox,
                    {backgroundColor: colors.BG_SURFACE, borderColor: colors.PRIMARY + '44'},
                  ]}>
                  <Text style={[styles.topicTitle, {color: colors.TEXT_PRIMARY}]}>
                    {slot.topic || 'Core Conceptual Review'}
                  </Text>
                  {slot.chapter && (
                    <Text style={[styles.chapterText, {color: colors.TEXT_SECONDARY}]}>
                      Chapter: {slot.chapter}
                    </Text>
                  )}
                </View>
              )}
            </View>

            {/* Metadata Grid */}
            <View style={styles.metaGrid}>
              <View
                style={[
                  styles.metaCell,
                  {backgroundColor: colors.BG_SURFACE, borderColor: colors.BG_BORDER},
                ]}>
                <Text style={[styles.metaLabel, {color: colors.TEXT_MUTED}]}>SOURCE MATERIAL</Text>
                <Text style={[styles.metaValue, {color: colors.TEXT_PRIMARY}]} numberOfLines={2}>
                  {slot.materialTitle || `${subjectName} Syllabus`}
                </Text>
              </View>
              <View
                style={[
                  styles.metaCell,
                  {backgroundColor: colors.BG_SURFACE, borderColor: colors.BG_BORDER},
                ]}>
                <Text style={[styles.metaLabel, {color: colors.TEXT_MUTED}]}>EXAM URGENCY</Text>
                <Text
                  style={[
                    styles.metaValue,
                    {
                      color:
                        priorityLevel === 'HIGH'
                          ? colors.DANGER
                          : priorityLevel === 'LOW'
                          ? colors.SUCCESS
                          : colors.WARNING,
                    },
                  ]}>
                  {slot.daysUntilExam != null ? `${slot.daysUntilExam}d left · ` : ''}
                  {priorityLevel}
                </Text>
              </View>
            </View>

            {/* What To Study Checklist */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, {color: colors.TEXT_MUTED}]}>WHAT TO STUDY</Text>
              <View
                style={[
                  styles.checklistBox,
                  {backgroundColor: colors.BG_SURFACE, borderColor: colors.BG_BORDER},
                ]}>
                {whatToStudy.map((item, idx) => (
                  <View key={idx} style={styles.checkItem}>
                    <AppIcon name="check" size={13} color={colors.PRIMARY} />
                    <Text style={[styles.checkItemText, {color: colors.TEXT_SECONDARY}]}>
                      {item.replace(/^[•\-*\d.)]+\s*/, '')}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* STUDY PROOF EVIDENCE & AI VERIFICATION SECTION */}
            {!evaluation.isLocked && (
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, {color: colors.TEXT_MUTED}]}>
                  STUDY PROOF & AI VERIFICATION
                </Text>
                <View
                  style={[
                    styles.evidenceCard,
                    {backgroundColor: colors.BG_SURFACE, borderColor: colors.BG_BORDER},
                  ]}>
                  {loadingEvidence ? (
                    <View style={styles.loadingRow}>
                      <ActivityIndicator size="small" color={colors.PRIMARY} />
                      <Text style={[styles.metaSub, {color: colors.TEXT_SECONDARY}]}>
                        Checking submitted study proof...
                      </Text>
                    </View>
                  ) : evidence ? (
                    <View style={styles.verdictContainer}>
                      <View style={styles.verdictHeader}>
                        <View
                          style={[
                            styles.verdictBadge,
                            {
                              backgroundColor:
                                evidence.verificationStatus === 'APPROVED'
                                  ? colors.SUCCESS + '20'
                                  : evidence.verificationStatus === 'NEEDS_MORE_WORK'
                                  ? colors.WARNING + '20'
                                  : colors.INFO + '20',
                            },
                          ]}>
                          <AppIcon
                            name={
                              evidence.verificationStatus === 'APPROVED'
                                ? 'check-circle'
                                : 'alert-circle'
                            }
                            size={13}
                            color={
                              evidence.verificationStatus === 'APPROVED'
                                ? colors.SUCCESS
                                : evidence.verificationStatus === 'NEEDS_MORE_WORK'
                                ? colors.WARNING
                                : colors.INFO
                            }
                          />
                          <Text
                            style={[
                              styles.verdictBadgeText,
                              {
                                color:
                                  evidence.verificationStatus === 'APPROVED'
                                    ? colors.SUCCESS
                                    : evidence.verificationStatus === 'NEEDS_MORE_WORK'
                                    ? colors.WARNING
                                    : colors.INFO,
                              },
                            ]}>
                            {evidence.verificationStatus.replace(/_/g, ' ')}
                          </Text>
                        </View>
                        {evidence.score != null && (
                          <Text style={[styles.scoreText, {color: colors.TEXT_PRIMARY}]}>
                            {evidence.score}/100
                          </Text>
                        )}
                      </View>

                      <Text style={[styles.fileNameText, {color: colors.TEXT_SECONDARY}]}>
                        Proof: {evidence.fileName}
                      </Text>

                      {evidence.feedback && (
                        <Text style={[styles.feedbackText, {color: colors.TEXT_PRIMARY}]}>
                          {evidence.feedback}
                        </Text>
                      )}

                      {evidence.matchedTopics && evidence.matchedTopics.length > 0 && (
                        <View style={styles.topicChipGroup}>
                          {evidence.matchedTopics.map((t, i) => (
                            <View
                              key={i}
                              style={[styles.topicChip, {backgroundColor: colors.SUCCESS + '18'}]}>
                              <Text style={[styles.topicChipText, {color: colors.SUCCESS}]}>
                                + {t}
                              </Text>
                            </View>
                          ))}
                        </View>
                      )}

                      {evidence.missingTopics && evidence.missingTopics.length > 0 && (
                        <View style={styles.topicChipGroup}>
                          {evidence.missingTopics.map((t, i) => (
                            <View
                              key={i}
                              style={[styles.topicChip, {backgroundColor: colors.WARNING + '18'}]}>
                              <Text style={[styles.topicChipText, {color: colors.WARNING}]}>
                                Missing: {t}
                              </Text>
                            </View>
                          ))}
                        </View>
                      )}

                      {evidence.verificationStatus === 'APPROVED' && !evaluation.isCompleted && (
                        <TouchableOpacity
                          onPress={handleApproveAndComplete}
                          disabled={approving}
                          style={[styles.approveBtn, {backgroundColor: colors.SUCCESS}]}>
                          {approving ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <>
                              <AppIcon name="check-circle" size={16} color="#FFFFFF" />
                              <Text style={styles.approveBtnText}>
                                Approve & Complete Session
                              </Text>
                            </>
                          )}
                        </TouchableOpacity>
                      )}
                    </View>
                  ) : (
                    <Text style={[styles.metaSub, {color: colors.TEXT_SECONDARY}]}>
                      Use a JPG, PNG, text PDF or written summary up to 15 MB. Your work is sent to the AI provider for review. Remove personal details first.
                    </Text>
                  )}

                  {!evaluation.isCompleted && (
                    <View style={styles.uploadActions}>
                      <TouchableOpacity
                        onPress={handlePickFileProof}
                        disabled={uploadingEvidence}
                        style={[
                          styles.uploadActionBtn,
                          {backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER},
                        ]}>
                        <AppIcon name="upload-cloud" size={15} color={colors.PRIMARY_LIGHT} />
                        <Text style={[styles.uploadActionText, {color: colors.TEXT_PRIMARY}]}>
                          {uploadingEvidence ? 'Verifying...' : 'Upload PDF / Image'}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => setShowNoteComposer(v => !v)}
                        disabled={uploadingEvidence}
                        style={[
                          styles.uploadActionBtn,
                          {backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER},
                        ]}>
                        <AppIcon name="edit-2" size={15} color={colors.PRIMARY_LIGHT} />
                        <Text style={[styles.uploadActionText, {color: colors.TEXT_PRIMARY}]}>
                          Write Study Notes
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {showNoteComposer && !evaluation.isCompleted && (
                    <View style={styles.noteComposer}>
                      <TextInput
                        value={studyNoteDraft}
                        onChangeText={setStudyNoteDraft}
                        multiline
                        numberOfLines={4}
                        placeholder={`Summarize what you solved and learned for ${slot.topic || subjectName}...`}
                        placeholderTextColor={colors.TEXT_MUTED}
                        style={[
                          styles.noteInput,
                          {
                            color: colors.TEXT_PRIMARY,
                            backgroundColor: colors.BG_DEEP,
                            borderColor: colors.BG_BORDER,
                          },
                        ]}
                      />
                      <TouchableOpacity
                        onPress={handleSubmitNoteProof}
                        disabled={uploadingEvidence}
                        style={[styles.submitNotesBtn, {backgroundColor: colors.PRIMARY}]}>
                        <Text style={styles.submitNotesText}>
                          {uploadingEvidence ? 'Analyzing Notes...' : 'Submit Notes for AI Verification'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {evidenceError && (
                    <Text style={[styles.errorText, {color: colors.DANGER}]}>
                      {evidenceError}
                    </Text>
                  )}
                </View>
              </View>
            )}

            {/* AI REVISION MODE (After Verified & Completed) */}
            {evaluation.isCompleted && (
              <View
                style={[
                  styles.revisionCard,
                  {backgroundColor: colors.PRIMARY + '12', borderColor: colors.PRIMARY + '44'},
                ]}>
                <View style={styles.revisionHeaderRow}>
                  <View style={styles.revisionHeaderLeft}>
                    <AppIcon name="zap" size={15} color={colors.PRIMARY_LIGHT} />
                    <Text style={[styles.revisionBadgeText, {color: colors.PRIMARY_LIGHT}]}>
                      AI REVISION MODE
                    </Text>
                  </View>
                  <Text style={[styles.metaSub, {color: colors.TEXT_MUTED}]}>5–15 min</Text>
                </View>
                <Text style={[styles.revisionHeading, {color: colors.TEXT_PRIMARY}]}>
                  Reinforce & Quiz Yourself
                </Text>
                <Text style={[styles.metaSub, {color: colors.TEXT_SECONDARY, marginBottom: SPACING.SM}]}>
                  Practice 5 targeted exam questions and review key formulas.
                </Text>
                <TouchableOpacity
                  onPress={() => setIsRevisionOpen(true)}
                  style={[styles.revisionBtn, {backgroundColor: colors.PRIMARY}]}>
                  <Text style={styles.revisionBtnText}>Start Revision Quiz</Text>
                  <AppIcon name="arrow-right" size={15} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>

          {/* Footer */}
          <View
            style={[
              styles.footer,
              {
                borderTopColor: colors.BG_BORDER,
                backgroundColor: 'transparent',
              },
            ]}>
            <TouchableOpacity
              onPress={onClose}
              style={[
                styles.footerSecondaryBtn,
                {backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER},
              ]}>
              <Text style={[styles.footerSecondaryText, {color: colors.TEXT_PRIMARY}]}>Close</Text>
            </TouchableOpacity>

            {evaluation.isCompleted && onToggleStatus && (
              <TouchableOpacity
                onPress={() => onToggleStatus(slot.id)}
                disabled={isToggling}
                style={[styles.footerSecondaryBtn, {borderColor: colors.WARNING + '66'}]}>
                <Text style={[styles.footerSecondaryText, {color: colors.WARNING}]}>
                  {isToggling ? 'Updating...' : 'Mark Incomplete'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </SmokedGlassSurface>
      </View>

      <MobileFocusStudioModal
        visible={isFocusOpen}
        slot={slot}
        onClose={() => setIsFocusOpen(false)}
        onFinishAndSubmitProof={() => {
          setIsFocusOpen(false);
          setShowNoteComposer(true);
        }}
        onAskAiTutor={(matId, prompt) => {
          onClose();
          navigation.navigate('AI', {
            materialId: matId,
            subjectId: slot.subject?.id,
            slotId: slot.id,
            prompt,
            contextKey: Date.now(),
          });
        }}
      />

      <MobileRevisionModal
        isOpen={isRevisionOpen}
        slotId={slot.id}
        topic={slot.topic}
        subjectName={subjectName}
        onClose={() => setIsRevisionOpen(false)}
        onRevisionCompleted={() => {}}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.34)', justifyContent: 'flex-end'},
  sheet: {
    maxHeight: SCREEN_HEIGHT * 0.92,
  },
  handle: {width: 42, height: 4, borderRadius: 2, alignSelf: 'center', marginTop: 10},
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    padding: SPACING.MD,
    borderBottomWidth: 1,
  },
  subjectBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.SM,
    borderWidth: 1,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  subjectBadgeText: {fontSize: 10.5, fontWeight: '800', letterSpacing: 0.7},
  dateText: {fontSize: 18, fontWeight: '800'},
  closeIconBtn: {padding: 8, borderRadius: RADIUS.FULL},
  body: {padding: SPACING.MD, paddingBottom: 28, gap: SPACING.MD},
  stepperCard: {borderRadius: RADIUS.LG, borderWidth: 1, padding: SPACING.MD},
  stepperHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.SM + 2,
  },
  stepperCount: {fontSize: 12, fontWeight: '700'},
  stepperRow: {flexDirection: 'row', justifyContent: 'space-between'},
  stepperNode: {alignItems: 'center', flex: 1, gap: 4},
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: {fontSize: 11, fontWeight: '800'},
  stepNodeLabel: {fontSize: 10, fontWeight: '600'},
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: SPACING.SM + 3,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
  },
  statusBannerText: {fontSize: 12.5, fontWeight: '700', flex: 1},
  catchUpCard: {borderRadius: RADIUS.MD, borderWidth: 1, padding: SPACING.MD, gap: 4},
  catchUpTitleRow: {flexDirection: 'row', alignItems: 'center', gap: 6},
  catchUpTitle: {fontSize: 12, fontWeight: '800'},
  catchUpBody: {fontSize: 12.5, lineHeight: 18},
  quickActionRow: {flexDirection: 'row', gap: SPACING.SM, flexWrap: 'wrap'},
  focusBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: RADIUS.MD,
  },
  focusBtnText: {color: '#FFFFFF', fontWeight: '800', fontSize: 13},
  tutorPillBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
  },
  tutorPillText: {fontWeight: '700', fontSize: 13},
  timeBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SPACING.SM + 4,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
  },
  timeBannerLeft: {flexDirection: 'row', alignItems: 'center', gap: 8},
  timeText: {fontSize: 14, fontWeight: '700'},
  durationChip: {paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.FULL},
  durationText: {fontSize: 12, fontWeight: '700'},
  section: {gap: 6},
  sectionLabel: {fontSize: 11, fontWeight: '800', letterSpacing: 0.8},
  topicBox: {borderRadius: RADIUS.MD, borderWidth: 1, padding: SPACING.MD},
  topicTitle: {fontSize: 16, fontWeight: '700', lineHeight: 22},
  chapterText: {fontSize: 13, marginTop: 4},
  metaGrid: {flexDirection: 'row', gap: SPACING.SM},
  metaCell: {flex: 1, borderRadius: RADIUS.MD, borderWidth: 1, padding: SPACING.SM + 2, gap: 3},
  metaLabel: {fontSize: 10, fontWeight: '800', letterSpacing: 0.6},
  metaValue: {fontSize: 13, fontWeight: '700'},
  checklistBox: {borderRadius: RADIUS.MD, borderWidth: 1, padding: SPACING.MD, gap: 8},
  checkItem: {flexDirection: 'row', alignItems: 'flex-start', gap: 8},
  checkItemText: {flex: 1, fontSize: 13, lineHeight: 19},
  evidenceCard: {borderRadius: RADIUS.LG, borderWidth: 1, padding: SPACING.MD, gap: SPACING.SM},
  loadingRow: {flexDirection: 'row', alignItems: 'center', gap: 8},
  metaSub: {fontSize: 12.5, lineHeight: 18},
  verdictContainer: {gap: 8},
  verdictHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  verdictBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.FULL,
  },
  verdictBadgeText: {fontSize: 11.5, fontWeight: '800'},
  scoreText: {fontSize: 15, fontWeight: '800'},
  fileNameText: {fontSize: 12, fontWeight: '600'},
  feedbackText: {fontSize: 13, lineHeight: 19},
  topicChipGroup: {flexDirection: 'row', flexWrap: 'wrap', gap: 6},
  topicChip: {paddingHorizontal: 8, paddingVertical: 4, borderRadius: RADIUS.SM},
  topicChipText: {fontSize: 11.5, fontWeight: '700'},
  approveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: RADIUS.MD,
    marginTop: 4,
  },
  approveBtnText: {color: '#FFFFFF', fontSize: 14, fontWeight: '800'},
  uploadActions: {flexDirection: 'row', gap: SPACING.SM, marginTop: 4},
  uploadActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
  },
  uploadActionText: {fontSize: 12.5, fontWeight: '700'},
  noteComposer: {gap: 8, marginTop: 6},
  noteInput: {
    borderWidth: 1,
    borderRadius: RADIUS.MD,
    padding: SPACING.SM + 2,
    fontSize: 13.5,
    minHeight: 88,
    textAlignVertical: 'top',
  },
  submitNotesBtn: {
    alignItems: 'center',
    paddingVertical: 11,
    borderRadius: RADIUS.MD,
  },
  submitNotesText: {color: '#FFFFFF', fontSize: 13, fontWeight: '700'},
  errorText: {fontSize: 12.5, fontWeight: '600', marginTop: 4},
  revisionCard: {borderRadius: RADIUS.LG, borderWidth: 1, padding: SPACING.MD},
  revisionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  revisionHeaderLeft: {flexDirection: 'row', alignItems: 'center', gap: 6},
  revisionBadgeText: {fontSize: 11, fontWeight: '800', letterSpacing: 0.7},
  revisionHeading: {fontSize: 15, fontWeight: '800', marginBottom: 4},
  revisionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: RADIUS.MD,
  },
  revisionBtnText: {color: '#FFFFFF', fontSize: 13.5, fontWeight: '800'},
  footer: {
    flexDirection: 'row',
    gap: SPACING.SM,
    padding: SPACING.MD,
    borderTopWidth: 1,
  },
  footerSecondaryBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
  },
  footerSecondaryText: {fontSize: 13.5, fontWeight: '700'},
});
