import React, {useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Modal,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation, useRoute, type RouteProp} from '@react-navigation/native';
import {ScreenHeader} from '@/components/common/ScreenHeader';
import {Card} from '@/components/common/Card';
import {AppIcon} from '@/components/common/AppIcon';
import {MobileMaterialDetailModal} from '@/components/materials/MobileMaterialDetailModal';
import {useThemeColors} from '@/stores/themeStore';
import {useSubjects} from '@/hooks/useStudent';
import {useAllExams} from '@/hooks/useExams';
import {useMaterialsBySubject} from '@/hooks/useMaterials';
import {
  useMarksBySubject,
  useAddMarks,
  useUpdateMarks,
  useDeleteMarks,
} from '@/hooks/useMarks';
import {formatDate} from '@/utils/dateUtils';
import {getLocalDateString} from '@/utils/dashboardStats';
import {getErrorMessage} from '@/utils/errorHandler';
import {SPACING, RADIUS} from '@/constants/theme';
import type {MaterialResponse} from '@/types/material.types';
import type {ExamResponse} from '@/types/exam.types';
import type {SubjectResponse} from '@/types/student.types';
import type {MarksResponse} from '@/types/performance.types';

const EXAM_TYPES = ['MIDTERM', 'QUIZ', 'SEMESTER', 'ASSIGNMENT', 'LAB'];

export function SubjectDetailScreen() {
  const colors = useThemeColors();
  const navigation = useNavigation<any>();
  const route =
    useRoute<RouteProp<{SubjectDetail: {subjectId: string}}, 'SubjectDetail'>>();
  const subjectId = route.params.subjectId;

  const {data: subjects = []} = useSubjects();
  const subject = subjects.find((s: SubjectResponse) => s.id === subjectId);

  const {data: materials = [], isLoading: loadingMats} =
    useMaterialsBySubject(subjectId);
  const {data: exams = []} = useAllExams();
  const {data: marks = [], isLoading: loadingMarks} =
    useMarksBySubject(subjectId);
  const {mutate: addMarks, isPending: isAddingMark} = useAddMarks();
  const {mutate: updateMarks, isPending: isUpdatingMark} = useUpdateMarks();
  const {mutate: deleteMarks} = useDeleteMarks();

  const [selectedMaterial, setSelectedMaterial] =
    useState<MaterialResponse | null>(null);
  const [showAddMarkModal, setShowAddMarkModal] = useState(false);
  const [editingMarkId, setEditingMarkId] = useState<string | null>(null);

  // Add / Edit Marks form state
  const [examType, setExamType] = useState('MIDTERM');
  const [marksObtained, setMarksObtained] = useState('');
  const [totalMarks, setTotalMarks] = useState('100');
  const [examDate, setExamDate] = useState(getLocalDateString());

  const openAddMarkModal = () => {
    setEditingMarkId(null);
    setExamType('MIDTERM');
    setMarksObtained('');
    setTotalMarks('100');
    setExamDate(getLocalDateString());
    setShowAddMarkModal(true);
  };

  const openEditMarkModal = (mark: MarksResponse) => {
    setEditingMarkId(mark.id);
    setExamType(mark.examType || 'MIDTERM');
    setMarksObtained(String(mark.marksObtained ?? ''));
    setTotalMarks(String(mark.totalMarks ?? '100'));
    setExamDate((mark.examDate || getLocalDateString()).split('T')[0]);
    setShowAddMarkModal(true);
  };

  const subjectExams = exams.filter(
    (e: ExamResponse) => (e.subjectId || e.subject?.id) === subjectId,
  );

  const avgMarks =
    marks.length > 0
      ? Math.round(
          marks.reduce(
            (sum: number, m: MarksResponse) =>
              sum +
              (m.percentage ??
                (m.totalMarks > 0 ? (m.marksObtained / m.totalMarks) * 100 : 0)),
            0,
          ) / marks.length,
        )
      : subject?.averagePercentage != null
      ? Math.round(subject.averagePercentage)
      : null;

  const isSavingMark = isAddingMark || isUpdatingMark;

  const handleSaveMark = () => {
    const obtained = parseFloat(marksObtained);
    const total = parseFloat(totalMarks);
    if (!Number.isFinite(obtained) || obtained < 0) {
      Alert.alert('Invalid Marks', 'Enter valid marks obtained (>= 0).');
      return;
    }
    if (!Number.isFinite(total) || total <= 0 || obtained > total) {
      Alert.alert(
        'Invalid Total',
        'Total marks must be > 0 and >= marks obtained.',
      );
      return;
    }
    const cleanDate = examDate.trim() || getLocalDateString();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      Alert.alert('Invalid Date', 'Enter exam date in YYYY-MM-DD format.');
      return;
    }
    const payload = {
      subjectId,
      examType,
      marksObtained: obtained,
      totalMarks: total,
      examDate: cleanDate,
    };
    const handlers = {
      onSuccess: () => {
        setShowAddMarkModal(false);
        setEditingMarkId(null);
        setMarksObtained('');
      },
      onError: (err: unknown) => Alert.alert('Error', getErrorMessage(err)),
    };

    if (editingMarkId) {
      updateMarks({id: editingMarkId, data: payload}, handlers);
    } else {
      addMarks(payload, handlers);
    }
  };

  const handleDeleteMark = (markId: string) => {
    Alert.alert('Delete Mark Record', 'Remove this score entry?', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          deleteMarks(
            {id: markId, subjectId},
            {onError: err => Alert.alert('Error', getErrorMessage(err))},
          ),
      },
    ]);
  };

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: colors.BG_DEEP}]}
      edges={['top']}>
      <ScreenHeader
        title={subject?.subjectName || 'Subject Detail'}
        subtitle={
          subject?.subjectCode
            ? `${subject.subjectCode} · Level ${subject.difficultyLevel}/5`
            : 'Course overview, marks & materials'
        }
        showBack
        rightElement={
          subject ? (
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('AddSubject', {subjectId: subject.id})
              }
              style={[
                styles.editPillBtn,
                {
                  backgroundColor: colors.BG_ELEVATED,
                  borderColor: colors.BG_BORDER,
                },
              ]}>
              <AppIcon name="edit-2" size={14} color={colors.PRIMARY} />
            </TouchableOpacity>
          ) : undefined
        }
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Course Metrics Row */}
        <View style={styles.statsRow}>
          <Card style={styles.statBox}>
            <Text style={[styles.statLabel, {color: colors.TEXT_MUTED}]}>
              Avg Marks
            </Text>
            <Text style={[styles.statVal, {color: colors.PRIMARY}]}>
              {avgMarks != null ? `${avgMarks}%` : '--'}
            </Text>
          </Card>
          <Card style={styles.statBox}>
            <Text style={[styles.statLabel, {color: colors.TEXT_MUTED}]}>
              Materials
            </Text>
            <Text style={[styles.statVal, {color: colors.TEXT_PRIMARY}]}>
              {materials.length}
            </Text>
          </Card>
          <Card style={styles.statBox}>
            <Text style={[styles.statLabel, {color: colors.TEXT_MUTED}]}>
              Exams
            </Text>
            <Text style={[styles.statVal, {color: colors.WARNING}]}>
              {subjectExams.length}
            </Text>
          </Card>
        </View>

        {/* Action Bridge Row */}
        <View style={styles.bridgeRow}>
          <TouchableOpacity
            onPress={() =>
              navigation.navigate('AI', {
                subjectId,
                prompt: `Help me master ${subject?.subjectName || 'this subject'} based on my notes and exam dates.`,
                contextKey: Date.now(),
              })
            }
            style={[styles.bridgePrimary, {backgroundColor: colors.PRIMARY}]}>
            <AppIcon name="cpu" size={15} color={colors.TEXT_INVERSE} />
            <Text
              style={[styles.bridgePrimaryTxt, {color: colors.TEXT_INVERSE}]}>
              Ask AI Tutor
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('AddExam', {subjectId})}
            style={[
              styles.bridgeSecondary,
              {
                backgroundColor: colors.BG_SURFACE,
                borderColor: colors.BG_BORDER,
              },
            ]}>
            <AppIcon name="calendar" size={15} color={colors.PRIMARY} />
            <Text
              style={[
                styles.bridgeSecondaryTxt,
                {color: colors.TEXT_PRIMARY},
              ]}>
              Add Exam
            </Text>
          </TouchableOpacity>
        </View>

        {/* Exam Marks History + Add Mark CTA */}
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.titleIconRow}>
              <AppIcon name="award" size={16} color={colors.PRIMARY} />
              <Text style={[styles.sectionTitle, {color: colors.TEXT_PRIMARY}]}>
                Exam Marks & Scores ({marks.length})
              </Text>
            </View>
            <TouchableOpacity
              onPress={openAddMarkModal}
              style={[styles.inlineAddBtn, {backgroundColor: colors.PRIMARY}]}>
              <AppIcon name="plus" size={13} color={colors.TEXT_INVERSE} />
              <Text
                style={[styles.inlineAddTxt, {color: colors.TEXT_INVERSE}]}>
                Add Mark
              </Text>
            </TouchableOpacity>
          </View>

          {loadingMarks ? (
            <ActivityIndicator size="small" color={colors.PRIMARY} />
          ) : marks.length === 0 ? (
            <Text style={[styles.emptyMsg, {color: colors.TEXT_MUTED}]}>
              No marks logged for this subject yet. Add scores to calibrate weak-area recommendations.
            </Text>
          ) : (
            marks.map((m: MarksResponse) => {
              const pct = Math.round(
                m.percentage ??
                  (m.totalMarks > 0
                    ? (m.marksObtained / m.totalMarks) * 100
                    : 0),
              );
              const scoreColor =
                pct >= 75
                  ? colors.SUCCESS
                  : pct >= 50
                  ? colors.PRIMARY
                  : colors.DANGER;
              return (
                <View
                  key={m.id}
                  style={[
                    styles.markRow,
                    {
                      backgroundColor: colors.BG_ELEVATED,
                      borderColor: colors.BG_BORDER,
                    },
                  ]}>
                  <View style={{flex: 1}}>
                    <Text
                      style={[styles.markTitle, {color: colors.TEXT_PRIMARY}]}>
                      {m.examType}
                    </Text>
                    <Text
                      style={[styles.markDate, {color: colors.TEXT_MUTED}]}>
                      {formatDate(m.examDate)} · {m.marksObtained}/{m.totalMarks}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.pctBadge,
                      {backgroundColor: scoreColor + '1E'},
                    ]}>
                    <Text style={[styles.pctTxt, {color: scoreColor}]}>
                      {pct}%
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => openEditMarkModal(m)}
                    style={{padding: 4}}
                    accessibilityLabel="Edit mark record">
                    <AppIcon name="edit-2" size={14} color={colors.PRIMARY} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleDeleteMark(m.id)}
                    style={{padding: 4}}
                    accessibilityLabel="Delete mark record">
                    <AppIcon name="trash-2" size={14} color={colors.DANGER} />
                  </TouchableOpacity>
                </View>
              );
            })
          )}
        </Card>

        {/* Linked Study Materials */}
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.titleIconRow}>
              <AppIcon name="folder" size={16} color={colors.SECONDARY} />
              <Text style={[styles.sectionTitle, {color: colors.TEXT_PRIMARY}]}>
                Study Materials ({materials.length})
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => navigation.navigate('UploadMaterial')}>
              <Text style={[styles.linkAction, {color: colors.PRIMARY}]}>
                Upload
              </Text>
            </TouchableOpacity>
          </View>

          {loadingMats ? (
            <ActivityIndicator size="small" color={colors.PRIMARY} />
          ) : materials.length === 0 ? (
            <Text style={[styles.emptyMsg, {color: colors.TEXT_MUTED}]}>
              No study materials linked to this course yet.
            </Text>
          ) : (
            materials.map((mat: MaterialResponse) => (
              <TouchableOpacity
                key={mat.id}
                onPress={() => setSelectedMaterial(mat)}
                style={[
                  styles.linkedRow,
                  {
                    backgroundColor: colors.BG_ELEVATED,
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
                <AppIcon name="file-text" size={15} color={colors.PRIMARY} />
                <View style={{flex: 1}}>
                  <Text
                    style={[styles.linkedTitle, {color: colors.TEXT_PRIMARY}]}
                    numberOfLines={1}>
                    {mat.title}
                  </Text>
                  <Text style={[styles.linkedSub, {color: colors.TEXT_MUTED}]}>
                    {mat.processingStatus || 'READY'} · Tap to inspect topics
                  </Text>
                </View>
                <AppIcon
                  name="chevron-right"
                  size={15}
                  color={colors.TEXT_MUTED}
                />
              </TouchableOpacity>
            ))
          )}
        </Card>

        {/* Linked Exams */}
        <Card style={styles.sectionCard}>
          <View style={styles.titleIconRow}>
            <AppIcon name="clipboard" size={16} color={colors.WARNING} />
            <Text style={[styles.sectionTitle, {color: colors.TEXT_PRIMARY}]}>
              Subject Exams ({subjectExams.length})
            </Text>
          </View>
          {subjectExams.length === 0 ? (
            <Text style={[styles.emptyMsg, {color: colors.TEXT_MUTED}]}>
              No exams scheduled for this course.
            </Text>
          ) : (
            subjectExams.map((ex: ExamResponse) => (
              <View
                key={ex.id}
                style={[
                  styles.linkedRow,
                  {
                    backgroundColor: colors.BG_ELEVATED,
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
                <View style={{flex: 1}}>
                  <Text
                    style={[styles.linkedTitle, {color: colors.TEXT_PRIMARY}]}>
                    {ex.examName || ex.examType || 'Exam'}
                  </Text>
                  <Text style={[styles.linkedSub, {color: colors.TEXT_MUTED}]}>
                    {formatDate(ex.examDate)} ·{' '}
                    {ex.isCompleted
                      ? 'Completed'
                      : ex.daysRemaining === 0
                      ? 'Today'
                      : `In ${ex.daysRemaining} days`}
                  </Text>
                </View>
              </View>
            ))
          )}
        </Card>
      </ScrollView>

      <MobileMaterialDetailModal
        visible={Boolean(selectedMaterial)}
        material={selectedMaterial}
        onClose={() => setSelectedMaterial(null)}
        onAskTutor={mat =>
          navigation.navigate('AI', {
            materialId: mat.id,
            subjectId,
            prompt: `Explain the key concepts in "${mat.title}" for my ${subject?.subjectName || ''} exam.`,
            contextKey: Date.now(),
          })
        }
      />

      {/* Add Marks Modal */}
      <Modal
        visible={showAddMarkModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAddMarkModal(false)}>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalSheet,
              {
                backgroundColor: colors.BG_SURFACE,
                borderColor: colors.BG_BORDER,
              },
            ]}>
            <View
              style={[
                styles.modalHeader,
                {borderBottomColor: colors.BG_BORDER},
              ]}>
              <Text style={[styles.modalTitle, {color: colors.TEXT_PRIMARY}]}>
                {editingMarkId ? 'Edit Exam Marks' : 'Add Exam Marks'}
              </Text>
              <TouchableOpacity onPress={() => setShowAddMarkModal(false)}>
                <AppIcon name="x" size={18} color={colors.TEXT_MUTED} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalForm}>
              <Text style={[styles.inputLbl, {color: colors.TEXT_SECONDARY}]}>
                Assessment Type
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.typeChips}>
                {EXAM_TYPES.map(t => {
                  const active = examType === t;
                  return (
                    <TouchableOpacity
                      key={t}
                      onPress={() => setExamType(t)}
                      style={[
                        styles.typeChip,
                        {
                          backgroundColor: active
                            ? colors.PRIMARY
                            : colors.BG_ELEVATED,
                          borderColor: active
                            ? colors.PRIMARY
                            : colors.BG_BORDER,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.typeChipTxt,
                          {
                            color: active
                              ? colors.TEXT_INVERSE
                              : colors.TEXT_PRIMARY,
                          },
                        ]}>
                        {t}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={styles.twoColRow}>
                <View style={{flex: 1, gap: 4}}>
                  <Text
                    style={[styles.inputLbl, {color: colors.TEXT_SECONDARY}]}>
                    Marks Obtained
                  </Text>
                  <TextInput
                    style={[
                      styles.textInput,
                      {
                        backgroundColor: colors.BG_ELEVATED,
                        color: colors.TEXT_PRIMARY,
                        borderColor: colors.BG_BORDER,
                      },
                    ]}
                    keyboardType="numeric"
                    placeholder="e.g. 44.5"
                    placeholderTextColor={colors.TEXT_MUTED}
                    value={marksObtained}
                    onChangeText={setMarksObtained}
                  />
                </View>
                <View style={{flex: 1, gap: 4}}>
                  <Text
                    style={[styles.inputLbl, {color: colors.TEXT_SECONDARY}]}>
                    Total Marks
                  </Text>
                  <TextInput
                    style={[
                      styles.textInput,
                      {
                        backgroundColor: colors.BG_ELEVATED,
                        color: colors.TEXT_PRIMARY,
                        borderColor: colors.BG_BORDER,
                      },
                    ]}
                    keyboardType="numeric"
                    placeholder="e.g. 100"
                    placeholderTextColor={colors.TEXT_MUTED}
                    value={totalMarks}
                    onChangeText={setTotalMarks}
                  />
                </View>
              </View>

              <Text style={[styles.inputLbl, {color: colors.TEXT_SECONDARY}]}>
                Exam Date (YYYY-MM-DD)
              </Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: colors.BG_ELEVATED,
                    color: colors.TEXT_PRIMARY,
                    borderColor: colors.BG_BORDER,
                  },
                ]}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.TEXT_MUTED}
                value={examDate}
                onChangeText={setExamDate}
              />

              <TouchableOpacity
                onPress={handleSaveMark}
                disabled={isSavingMark}
                style={[
                  styles.submitBtn,
                  {backgroundColor: colors.PRIMARY},
                ]}>
                {isSavingMark ? (
                  <ActivityIndicator size="small" color={colors.TEXT_INVERSE} />
                ) : (
                  <Text
                    style={[styles.submitTxt, {color: colors.TEXT_INVERSE}]}>
                    {editingMarkId ? 'Update Marks Entry' : 'Save Marks Entry'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  scrollContent: {
    padding: SPACING.MD,
    paddingBottom: 112,
    gap: SPACING.MD,
  },
  editPillBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {flexDirection: 'row', gap: SPACING.SM},
  statBox: {flex: 1, alignItems: 'center', paddingVertical: SPACING.SM + 2},
  statLabel: {fontSize: 10, fontWeight: '700', textTransform: 'uppercase'},
  statVal: {fontSize: 20, fontWeight: '900', marginTop: 2},
  bridgeRow: {flexDirection: 'row', gap: SPACING.SM},
  bridgePrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: RADIUS.MD,
    paddingVertical: 11,
  },
  bridgePrimaryTxt: {fontSize: 13, fontWeight: '700'},
  bridgeSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADIUS.MD,
    paddingVertical: 11,
  },
  bridgeSecondaryTxt: {fontSize: 13, fontWeight: '700'},
  sectionCard: {gap: SPACING.SM},
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleIconRow: {flexDirection: 'row', alignItems: 'center', gap: 7},
  sectionTitle: {fontSize: 15, fontWeight: '800'},
  inlineAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.FULL,
  },
  inlineAddTxt: {fontSize: 11, fontWeight: '700'},
  linkAction: {fontSize: 12, fontWeight: '700'},
  emptyMsg: {fontSize: 12, lineHeight: 17},
  markRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: SPACING.SM + 2,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
  },
  markTitle: {fontSize: 13, fontWeight: '700'},
  markDate: {fontSize: 11},
  pctBadge: {borderRadius: RADIUS.FULL, paddingHorizontal: 8, paddingVertical: 3},
  pctTxt: {fontSize: 12, fontWeight: '800'},
  linkedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: SPACING.SM + 2,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
  },
  linkedTitle: {fontSize: 13, fontWeight: '700'},
  linkedSub: {fontSize: 11, marginTop: 1},
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: RADIUS.LG,
    borderTopRightRadius: RADIUS.LG,
    borderTopWidth: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.MD,
    borderBottomWidth: 1,
  },
  modalTitle: {fontSize: 16, fontWeight: '800'},
  modalForm: {padding: SPACING.MD, gap: SPACING.SM, paddingBottom: SPACING.XL},
  inputLbl: {fontSize: 12, fontWeight: '700'},
  typeChips: {gap: 6, paddingVertical: 4},
  typeChip: {
    borderWidth: 1,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  typeChipTxt: {fontSize: 11, fontWeight: '700'},
  twoColRow: {flexDirection: 'row', gap: SPACING.SM},
  textInput: {
    borderWidth: 1,
    borderRadius: RADIUS.MD,
    paddingHorizontal: SPACING.MD,
    paddingVertical: 10,
    fontSize: 14,
  },
  submitBtn: {
    marginTop: SPACING.SM,
    paddingVertical: 13,
    borderRadius: RADIUS.MD,
    alignItems: 'center',
  },
  submitTxt: {fontSize: 14, fontWeight: '800'},
});
