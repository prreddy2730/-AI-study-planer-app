import React, {useState, useMemo} from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  Alert,
  Modal,
  StyleSheet,
  ScrollView,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useQueryClient} from '@tanstack/react-query';
import {useNavigation} from '@react-navigation/native';
import {ScreenHeader} from '@/components/common/ScreenHeader';
import {Card} from '@/components/common/Card';
import {AppIcon, type AppIconName} from '@/components/common/AppIcon';
import {LoadingSpinner} from '@/components/common/LoadingSpinner';
import {EmptyState} from '@/components/common/EmptyState';
import {ErrorState} from '@/components/common/ErrorState';
import {MobileMaterialDetailModal} from '@/components/materials/MobileMaterialDetailModal';
import {MaterialQuizModal} from '@/components/materials/MaterialQuizModal';
import {useThemeColors} from '@/stores/themeStore';
import {
  useMaterials,
  useDeleteMaterial,
  useReprocessMaterial,
} from '@/hooks/useMaterials';
import {useSubjects} from '@/hooks/useStudent';
import {updateMaterial} from '@/api/materials.api';
import {QK} from '@/constants/queryKeys';
import {formatDate} from '@/utils/dateUtils';
import {getMaterialCategory} from '@/utils/fileHelpers';
import {getErrorMessage} from '@/utils/errorHandler';
import {SPACING, RADIUS} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import type {MaterialResponse} from '@/types/material.types';

const TYPE_FILTERS = [
  {key: 'ALL', label: 'All'},
  {key: 'PDF', label: 'PDF'},
  {key: 'IMAGE', label: 'Images'},
  {key: 'VIDEO', label: 'Videos'},
  {key: 'DOCS', label: 'Docs & Notes'},
] as const;

type TypeFilterKey = (typeof TYPE_FILTERS)[number]['key'];
type SortKey = 'recent' | 'title' | 'subject';

function getTypeIconName(m: MaterialResponse): AppIconName {
  const cat = getMaterialCategory(m);
  if (cat === 'image') return 'image';
  if (cat === 'video') return 'video';
  if (m.materialType === 'LINK') return 'link';
  return 'file-text';
}

function countTopics(raw?: string): number {
  if (!raw) return 0;
  const trimmed = raw.trim();
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      return arr.filter(Boolean).length;
    } catch {
      // Fall through
    }
  }
  return trimmed
    .split(/\n|;|•|\|/)
    .map(s => s.trim())
    .filter(s => s.length > 1).length;
}

export function MaterialsScreen() {
  const colors = useThemeColors();
  const qc = useQueryClient();
  const navigation = useNavigation<any>();
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(
    null,
  );
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilterKey>('ALL');
  const [sortBy, setSortBy] = useState<SortKey>('recent');
  const [detailMaterial, setDetailMaterial] = useState<MaterialResponse | null>(
    null,
  );
  const [quizMaterial, setQuizMaterial] = useState<MaterialResponse | null>(
    null,
  );
  const [editingMaterial, setEditingMaterial] = useState<MaterialResponse | null>(
    null,
  );
  const [editMatTitle, setEditMatTitle] = useState('');
  const [editMatSubjectId, setEditMatSubjectId] = useState('');
  const [savingMatEdit, setSavingMatEdit] = useState(false);

  const handleSaveMaterialEdit = async () => {
    if (!editingMaterial || !editMatTitle.trim() || savingMatEdit) return;
    setSavingMatEdit(true);
    try {
      await updateMaterial(editingMaterial.id, {
        title: editMatTitle.trim(),
        subjectId: editMatSubjectId || undefined,
      });
      await Promise.all([
        qc.invalidateQueries({queryKey: QK.MATERIALS}),
        qc.invalidateQueries({queryKey: QK.TIMETABLE_INSIGHTS}),
        qc.invalidateQueries({queryKey: QK.ACADEMIC_READINESS}),
      ]);
      setEditingMaterial(null);
    } catch (err) {
      Alert.alert('Update Failed', getErrorMessage(err));
    } finally {
      setSavingMatEdit(false);
    }
  };

  const {data: materials = [], isLoading, error, refetch} = useMaterials();
  const {data: subjects = []} = useSubjects();
  const {mutate: deleteMaterial, isPending: isDeleting} = useDeleteMaterial();
  const {mutate: reprocessMaterial} = useReprocessMaterial();

  const categoryCounts = useMemo(() => {
    const counts: Record<TypeFilterKey, number> = {
      ALL: 0,
      PDF: 0,
      IMAGE: 0,
      VIDEO: 0,
      DOCS: 0,
    };
    materials.forEach((m: MaterialResponse) => {
      if (selectedSubjectId) {
        const subId = m.subjectId || m.subject?.id;
        if (subId !== selectedSubjectId) return;
      }
      counts.ALL += 1;
      const cat = getMaterialCategory(m);
      if (cat === 'pdf') counts.PDF += 1;
      else if (cat === 'image') counts.IMAGE += 1;
      else if (cat === 'video') counts.VIDEO += 1;
      else counts.DOCS += 1;
    });
    return counts;
  }, [materials, selectedSubjectId]);

  const filteredMaterials = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = materials.filter((m: MaterialResponse) => {
      if (selectedSubjectId) {
        const subId = m.subjectId || m.subject?.id;
        if (subId !== selectedSubjectId) return false;
      }

      if (typeFilter !== 'ALL') {
        const cat = getMaterialCategory(m);
        if (typeFilter === 'PDF' && cat !== 'pdf') return false;
        if (typeFilter === 'IMAGE' && cat !== 'image') return false;
        if (typeFilter === 'VIDEO' && cat !== 'video') return false;
        if (typeFilter === 'DOCS' && cat !== 'doc' && cat !== 'other') {
          return false;
        }
      }

      if (q) {
        const hay = `${m.title} ${m.subjectName || ''} ${m.subject?.subjectName || ''} ${m.extractedTopics || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'subject') {
        const sa = a.subjectName || a.subject?.subjectName || '';
        const sb = b.subjectName || b.subject?.subjectName || '';
        return sa.localeCompare(sb);
      }
      return (b.uploadedAt || '').localeCompare(a.uploadedAt || '');
    });
  }, [materials, selectedSubjectId, typeFilter, search, sortBy]);

  const handleDelete = (material: MaterialResponse) => {
    Alert.alert(
      'Delete Material',
      `Are you sure you want to remove "${material.title}"?`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteMaterial(material.id, {
              onError: err => Alert.alert('Error', getErrorMessage(err)),
            });
          },
        },
      ],
    );
  };

  if (isLoading && materials.length === 0) {
    return (
      <LoadingSpinner fullScreen message="Loading study materials..." />
    );
  }

  if (error && materials.length === 0) {
    return <ErrorState error={error} onRetry={refetch} />;
  }

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: colors.BG_DEEP}]}
      edges={['top']}>
      <ScreenHeader
        title="Study Materials"
        subtitle={`${filteredMaterials.length} item${filteredMaterials.length === 1 ? '' : 's'} · tap any file for extracted topics`}
        showBack
        rightElement={
          <TouchableOpacity
            style={[styles.addBtn, {backgroundColor: colors.PRIMARY}]}
            onPress={() => navigation.navigate('UploadMaterial')}>
            <AppIcon name="upload-cloud" size={14} color={colors.TEXT_INVERSE} />
            <Text style={[styles.addBtnText, {color: colors.TEXT_INVERSE}]}>
              Upload
            </Text>
          </TouchableOpacity>
        }
      />

      {/* Search + Sort Row */}
      <View style={styles.controlsWrap}>
        <View
          style={[
            styles.searchBar,
            {
              backgroundColor: colors.BG_SURFACE,
              borderColor: colors.BG_BORDER,
            },
          ]}>
          <AppIcon name="search" size={15} color={colors.TEXT_MUTED} />
          <TextInput
            style={[styles.searchInput, {color: colors.TEXT_PRIMARY}]}
            placeholder="Search titles, subjects, or extracted topics..."
            placeholderTextColor={colors.TEXT_MUTED}
            value={search}
            onChangeText={setSearch}
          />
          <TouchableOpacity
            onPress={() =>
              setSortBy(prev =>
                prev === 'recent'
                  ? 'title'
                  : prev === 'title'
                  ? 'subject'
                  : 'recent',
              )
            }
            style={[
              styles.sortPill,
              {
                backgroundColor: colors.BG_ELEVATED,
                borderColor: colors.BG_BORDER,
              },
            ]}>
            <AppIcon name="sliders" size={11} color={colors.PRIMARY} />
            <Text style={[styles.sortTxt, {color: colors.PRIMARY}]}>
              {sortBy === 'recent'
                ? 'Recent'
                : sortBy === 'title'
                ? 'Title'
                : 'Subject'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Canonical File-Type Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}>
          {TYPE_FILTERS.map(tf => {
            const active = typeFilter === tf.key;
            return (
              <TouchableOpacity
                key={tf.key}
                onPress={() => setTypeFilter(tf.key)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active
                      ? colors.PRIMARY
                      : colors.BG_SURFACE,
                    borderColor: active ? colors.PRIMARY : colors.BG_BORDER,
                  },
                ]}>
                <Text
                  style={[
                    styles.filterChipText,
                    {
                      color: active
                        ? colors.TEXT_INVERSE
                        : colors.TEXT_SECONDARY,
                    },
                  ]}>
                  {tf.label} ({categoryCounts[tf.key]})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Subject Filter Chips */}
        {subjects.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}>
            {[{id: null, subjectName: 'All Subjects'}, ...subjects].map(
              item => {
                const isSelected = selectedSubjectId === item.id;
                return (
                  <TouchableOpacity
                    key={item.id || 'all'}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: isSelected
                          ? colors.SECONDARY
                          : colors.BG_SURFACE,
                        borderColor: isSelected
                          ? colors.SECONDARY
                          : colors.BG_BORDER,
                      },
                    ]}
                    onPress={() => setSelectedSubjectId(item.id)}>
                    <Text
                      style={[
                        styles.filterChipText,
                        {
                          color: isSelected
                            ? colors.TEXT_INVERSE
                            : colors.TEXT_SECONDARY,
                        },
                      ]}>
                      {item.subjectName}
                    </Text>
                  </TouchableOpacity>
                );
              },
            )}
          </ScrollView>
        )}
      </View>

      <FlatList
        data={filteredMaterials}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        refreshing={isLoading || isDeleting}
        onRefresh={refetch}
        ListEmptyComponent={
          <EmptyState
            icon="folder"
            title="No study materials found"
            subtitle="Upload syllabi, lecture notes, past papers, or links so AI extracts real topics for your timetable."
            actionLabel="Upload Study Material"
            onAction={() => navigation.navigate('UploadMaterial')}
          />
        }
        renderItem={({item}) => {
          const subjectDisplayName =
            item.subjectName ||
            item.subject?.subjectName ||
            item.aiCategorizedSubject;
          const topicCount = countTopics(item.extractedTopics);
          const status = item.processingStatus || 'READY';
          const statusColor =
            status === 'COMPLETED' || status === 'READY'
              ? colors.SUCCESS
              : status === 'FAILED'
              ? colors.DANGER
              : colors.WARNING;

          return (
            <Card style={styles.materialCard}>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => setDetailMaterial(item)}>
                <View style={styles.cardHeader}>
                  <View
                    style={[
                      styles.iconWrap,
                      {backgroundColor: colors.PRIMARY + '1A'},
                    ]}>
                    <AppIcon
                      name={getTypeIconName(item)}
                      size={18}
                      color={colors.PRIMARY}
                    />
                  </View>
                  <View style={styles.cardHeaderContent}>
                    <Text
                      style={[styles.materialTitle, {color: colors.TEXT_PRIMARY}]}
                      numberOfLines={1}>
                      {item.title}
                    </Text>
                    <View style={styles.badgesRow}>
                      {subjectDisplayName ? (
                        <Text
                          style={[
                            styles.subjectTag,
                            {color: colors.PRIMARY},
                          ]}>
                          {subjectDisplayName}
                        </Text>
                      ) : null}
                      <View
                        style={[
                          styles.statusBadge,
                          {
                            backgroundColor: statusColor + '1F',
                            borderColor: statusColor + '44',
                          },
                        ]}>
                        <Text
                          style={[styles.statusTxt, {color: statusColor}]}>
                          {status}
                        </Text>
                      </View>
                      {topicCount > 0 && (
                        <Text
                          style={[
                            styles.topicCountTxt,
                            {color: colors.TEXT_MUTED},
                          ]}>
                          {topicCount} {topicCount === 1 ? 'Topic' : 'Topics'}
                        </Text>
                      )}
                    </View>
                  </View>
                  <View style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
                    <TouchableOpacity
                      onPress={() => {
                        setEditingMaterial(item);
                        setEditMatTitle(item.title || '');
                        setEditMatSubjectId(item.subjectId || item.subject?.id || '');
                      }}
                      style={styles.deleteBtn}>
                      <AppIcon name="edit-2" size={14} color={colors.PRIMARY} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleDelete(item)}
                      style={styles.deleteBtn}>
                      <AppIcon name="trash-2" size={15} color={colors.DANGER} />
                    </TouchableOpacity>
                  </View>
                </View>

                {item.aiSummary ? (
                  <View
                    style={[
                      styles.aiSummaryBox,
                      {
                        backgroundColor: colors.BG_ELEVATED,
                        borderColor: colors.BG_BORDER,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.aiSummaryText,
                        {color: colors.TEXT_SECONDARY},
                      ]}
                      numberOfLines={2}>
                      {item.aiSummary}
                    </Text>
                  </View>
                ) : null}
              </TouchableOpacity>

              <View
                style={[styles.cardFooter, {borderTopColor: colors.BG_BORDER}]}>
                <Text style={[styles.dateText, {color: colors.TEXT_MUTED}]}>
                  Added {formatDate(item.uploadedAt?.split('T')[0] || '')}
                </Text>

                <View style={styles.footerActions}>
                  {status === 'FAILED' && (
                    <TouchableOpacity
                      onPress={() =>
                        reprocessMaterial(item.id, {
                          onError: err =>
                            Alert.alert('Error', getErrorMessage(err)),
                        })
                      }
                      style={[
                        styles.retryChip,
                        {
                          backgroundColor: colors.WARNING + '20',
                          borderColor: colors.WARNING,
                        },
                      ]}>
                      <AppIcon
                        name="refresh-cw"
                        size={11}
                        color={colors.WARNING}
                      />
                      <Text
                        style={[styles.retryTxt, {color: colors.WARNING}]}>
                        Retry
                      </Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    onPress={() => setQuizMaterial(item)}
                    style={[styles.tutorLink, {marginRight: 10}]}>
                    <AppIcon name="help-circle" size={12} color={colors.SECONDARY} />
                    <Text
                      style={[styles.tutorLinkTxt, {color: colors.SECONDARY}]}>
                      Quiz
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() =>
                      navigation.navigate('AI', {
                        materialId: item.id,
                        subjectId: item.subjectId || item.subject?.id,
                        prompt: `Help me study "${item.title}"`,
                        contextKey: Date.now(),
                      })
                    }
                    style={styles.tutorLink}>
                    <AppIcon name="cpu" size={12} color={colors.PRIMARY} />
                    <Text
                      style={[styles.tutorLinkTxt, {color: colors.PRIMARY}]}>
                      Ask AI Tutor
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Card>
          );
        }}
      />

      <MobileMaterialDetailModal
        visible={Boolean(detailMaterial)}
        material={detailMaterial}
        onClose={() => setDetailMaterial(null)}
        onAskTutor={mat =>
          navigation.navigate('AI', {
            materialId: mat.id,
            subjectId: mat.subjectId || mat.subject?.id,
            prompt: `Explain the extracted topics and formulas in "${mat.title}".`,
            contextKey: Date.now(),
          })
        }
      />

      <MaterialQuizModal
        visible={Boolean(quizMaterial)}
        materialId={quizMaterial?.id ?? null}
        materialTitle={quizMaterial?.title}
        onClose={() => setQuizMaterial(null)}
      />

      <Modal
        visible={Boolean(editingMaterial)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingMaterial(null)}>
        <View style={{flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', padding: 20}}>
          <View style={{backgroundColor: colors.BG_SURFACE, borderRadius: RADIUS.LG, padding: SPACING.LG, borderWidth: 1, borderColor: colors.BG_BORDER}}>
            <Text style={{fontFamily: FONTS.BOLD, fontSize: 16, color: colors.TEXT_PRIMARY, marginBottom: 10}}>
              Edit Material Details
            </Text>
            <TextInput
              value={editMatTitle}
              onChangeText={setEditMatTitle}
              placeholder="Material title"
              placeholderTextColor={colors.TEXT_MUTED}
              style={{borderWidth: 1, borderColor: colors.BG_BORDER, backgroundColor: colors.BG_ELEVATED, color: colors.TEXT_PRIMARY, borderRadius: RADIUS.MD, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, marginBottom: 12}}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom: 14}}>
              {subjects.map((sub: any) => {
                const picked = editMatSubjectId === sub.id;
                return (
                  <TouchableOpacity
                    key={sub.id}
                    onPress={() => setEditMatSubjectId(sub.id)}
                    style={{paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.FULL, borderWidth: 1, marginRight: 8, backgroundColor: picked ? colors.PRIMARY + '22' : colors.BG_ELEVATED, borderColor: picked ? colors.PRIMARY : colors.BG_BORDER}}>
                    <Text style={{fontSize: 12, fontFamily: FONTS.MEDIUM, color: picked ? colors.PRIMARY : colors.TEXT_SECONDARY}}>
                      {sub.subjectName}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <View style={{flexDirection: 'row', justifyContent: 'flex-end', gap: 10}}>
              <TouchableOpacity
                onPress={() => setEditingMaterial(null)}
                style={{paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS.FULL, borderWidth: 1, borderColor: colors.BG_BORDER}}>
                <Text style={{color: colors.TEXT_SECONDARY, fontFamily: FONTS.MEDIUM}}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={savingMatEdit || !editMatTitle.trim()}
                onPress={handleSaveMaterialEdit}
                style={{paddingHorizontal: 16, paddingVertical: 8, borderRadius: RADIUS.FULL, backgroundColor: colors.PRIMARY}}>
                <Text style={{color: '#FFF', fontFamily: FONTS.BOLD}}>{savingMatEdit ? 'Saving...' : 'Save'}</Text>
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
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: RADIUS.FULL,
  },
  addBtnText: {fontFamily: FONTS.BOLD, fontSize: 12},
  controlsWrap: {
    paddingHorizontal: SPACING.MD,
    paddingTop: SPACING.SM,
    gap: 8,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.LG,
    paddingHorizontal: SPACING.MD,
    gap: 8,
  },
  searchInput: {
    fontFamily: FONTS.REGULAR,
    flex: 1,
    paddingVertical: 10,
    fontSize: 13.5,
  },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  sortTxt: {fontFamily: FONTS.BOLD, fontSize: 11},
  filterRow: {gap: 6, paddingBottom: 4},
  filterChip: {
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 13,
    paddingVertical: 6,
  },
  filterChipText: {fontFamily: FONTS.BOLD, fontSize: 11.5},
  listContent: {padding: SPACING.MD, paddingBottom: 112},
  materialCard: {marginBottom: SPACING.SM, gap: SPACING.SM},
  cardHeader: {flexDirection: 'row', alignItems: 'center', gap: 10},
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeaderContent: {flex: 1, gap: 3},
  materialTitle: {fontFamily: FONTS.BOLD, fontSize: 15},
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  subjectTag: {fontFamily: FONTS.BOLD, fontSize: 11},
  statusBadge: {
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  statusTxt: {fontFamily: FONTS.BOLD, fontSize: 9.5},
  topicCountTxt: {fontFamily: FONTS.SEMIBOLD, fontSize: 11},
  deleteBtn: {padding: 6},
  aiSummaryBox: {
    marginTop: 8,
    borderRadius: RADIUS.MD,
    padding: 10,
  },
  aiSummaryText: {fontFamily: FONTS.REGULAR, fontSize: 12, lineHeight: 18},
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: SPACING.SM,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  dateText: {fontFamily: FONTS.REGULAR, fontSize: 11},
  footerActions: {flexDirection: 'row', alignItems: 'center', gap: 10},
  retryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  retryTxt: {fontFamily: FONTS.BOLD, fontSize: 11},
  tutorLink: {flexDirection: 'row', alignItems: 'center', gap: 4},
  tutorLinkTxt: {fontFamily: FONTS.BOLD, fontSize: 12},
});
