import React, {useState, useMemo} from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Linking,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {AppIcon} from '@/components/common/AppIcon';
import {SmokedGlassSurface} from '@/components/common/SmokedGlassSurface';
import {MarkdownText} from '@/components/ai/MarkdownText';
import {useThemeColors} from '@/stores/themeStore';
import {useReprocessMaterial} from '@/hooks/useMaterials';
import {CONFIG} from '@/constants/config';
import {formatDate} from '@/utils/dateUtils';
import {getErrorMessage} from '@/utils/errorHandler';
import {SPACING, RADIUS} from '@/constants/theme';
import type {MaterialResponse} from '@/types/material.types';

interface MobileMaterialDetailModalProps {
  visible: boolean;
  material: MaterialResponse | null;
  onClose: () => void;
  onAskTutor?: (material: MaterialResponse) => void;
}

type TabKey = 'summary' | 'topics' | 'keywords' | 'difficulty';

function parseTopicList(raw?: string): string[] {
  if (!raw) return [];
  const trimmed = raw.trim();
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      const out: string[] = [];
      for (const item of arr) {
        if (typeof item === 'string') {
          if (item.trim()) out.push(item.trim());
        } else if (item && typeof item === 'object') {
          const label = item.name || item.topic || item.title || item.chapter;
          if (label && String(label).trim()) out.push(String(label).trim());
          if (Array.isArray(item.subtopics)) {
            for (const sub of item.subtopics) {
              if (sub && String(sub).trim()) out.push(String(sub).trim());
            }
          }
        }
      }
      if (out.length > 0) return out;
    } catch {
      // Fallback to text splitting below
    }
  }
  return trimmed
    .split(/\n|;|•|\|/)
    .map(s => s.replace(/^[•\-\*\–\—\d+\.\)]+\s*/, '').trim())
    .filter(s => s.length > 1);
}

export function MobileMaterialDetailModal({
  visible,
  material,
  onClose,
  onAskTutor,
}: MobileMaterialDetailModalProps) {
  const colors = useThemeColors();
  const [activeTab, setActiveTab] = useState<TabKey>('summary');
  const [topicSearch, setTopicSearch] = useState('');
  const {mutate: reprocess, isPending: isReprocessing} =
    useReprocessMaterial();

  const topics = useMemo(() => {
    const tList = parseTopicList(material?.extractedTopics);
    const cList = parseTopicList(material?.extractedChapters);
    const combined = Array.from(new Set([...cList, ...tList]));
    const q = topicSearch.trim().toLowerCase();
    if (!q) return combined;
    return combined.filter(item => item.toLowerCase().includes(q));
  }, [material?.extractedTopics, material?.extractedChapters, topicSearch]);

  const keywords = useMemo(
    () =>
      (material?.extractedKeywords || '')
        .split(/,|;|\n/)
        .map(s => s.trim())
        .filter(Boolean),
    [material?.extractedKeywords],
  );

  if (!visible || !material) return null;

  const status = material.processingStatus || 'READY';
  const statusColor =
    status === 'COMPLETED' || status === 'READY'
      ? colors.SUCCESS
      : status === 'FAILED'
      ? colors.DANGER
      : colors.WARNING;

  const subjectLabel =
    material.subjectName ||
    material.subject?.subjectName ||
    material.aiCategorizedSubject ||
    'General';

  const handleOpenSource = () => {
    if (!material.fileUrl) return;
    const raw = material.fileUrl.trim();
    const resolvedUrl = raw.startsWith('/')
      ? `${CONFIG.BACKEND_URL}${raw}`
      : raw;

    Linking.openURL(resolvedUrl).catch(() => {
      Alert.alert(
        'Unavailable Link',
        'Cannot open this material URL directly on this device.',
      );
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        <SmokedGlassSurface
          topBevelOnly
          borderRadius={RADIUS.XL + 4}
          intensity="sheet"
          padding={0}
          style={styles.sheet}>
          {/* Header */}
          <View
            style={[
              styles.header,
              {
                backgroundColor: 'transparent',
                borderBottomColor: colors.BG_BORDER,
              },
            ]}>
            <View style={{flex: 1, gap: 4}}>
              <View style={styles.badgeRow}>
                <View
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor: statusColor + '1F',
                      borderColor: statusColor + '44',
                    },
                  ]}>
                  <Text style={[styles.statusTxt, {color: statusColor}]}>
                    {status}
                  </Text>
                </View>
                <View
                  style={[
                    styles.subjectPill,
                    {backgroundColor: colors.PRIMARY + '1C'},
                  ]}>
                  <Text style={[styles.subjectTxt, {color: colors.PRIMARY}]}>
                    {subjectLabel}
                  </Text>
                </View>
              </View>
              <Text
                style={[styles.title, {color: colors.TEXT_PRIMARY}]}
                numberOfLines={2}>
                {material.title}
              </Text>
              <Text style={[styles.subMeta, {color: colors.TEXT_MUTED}]}>
                Added {formatDate(material.uploadedAt?.split('T')[0] || '')}
                {material.fileSizeBytes
                  ? ` · ${(material.fileSizeBytes / 1024).toFixed(0)} KB`
                  : ''}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
              <AppIcon name="x" size={18} color={colors.TEXT_MUTED} />
            </TouchableOpacity>
          </View>

          {/* Tabs */}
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
                {key: 'topics', label: `Topics (${topics.length})`},
                {key: 'keywords', label: 'Keywords'},
                {key: 'difficulty', label: 'Difficulty'},
              ] as const
            ).map(tab => {
              const active = activeTab === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  style={[
                    styles.tabBtn,
                    active && {borderBottomColor: colors.PRIMARY},
                  ]}>
                  <Text
                    style={[
                      styles.tabTxt,
                      {
                        color: active ? colors.PRIMARY : colors.TEXT_MUTED,
                        fontWeight: active ? '800' : '600',
                      },
                    ]}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Tab Content */}
          <ScrollView
            style={styles.bodyScroll}
            contentContainerStyle={styles.bodyContent}>
            {activeTab === 'summary' && (
              <View style={styles.sectionGap}>
                <View
                  style={[
                    styles.cardBox,
                    {
                      backgroundColor: colors.BG_ELEVATED,
                      borderColor: colors.BG_BORDER,
                    },
                  ]}>
                  <Text style={[styles.boxTitle, {color: colors.TEXT_MUTED}]}>
                    AI EXECUTIVE SUMMARY
                  </Text>
                  {material.aiSummary ? (
                    <MarkdownText content={material.aiSummary} />
                  ) : (
                    <Text style={[styles.proseText, {color: colors.TEXT_PRIMARY}]}>
                      No AI summary has been extracted yet. Reprocess this material to analyze its content.
                    </Text>
                  )}
                </View>

                {material.errorMessage ? (
                  <View
                    style={[
                      styles.errorBanner,
                      {
                        backgroundColor: colors.DANGER + '16',
                        borderColor: colors.DANGER + '44',
                      },
                    ]}>
                    <AppIcon
                      name="alert-circle"
                      size={15}
                      color={colors.DANGER}
                    />
                    <Text style={[styles.errorTxt, {color: colors.DANGER}]}>
                      {material.errorMessage}
                    </Text>
                  </View>
                ) : null}

                {(status === 'FAILED' || status === 'PENDING') && (
                  <TouchableOpacity
                    disabled={isReprocessing}
                    onPress={() =>
                      reprocess(material.id, {
                        onSuccess: () =>
                          Alert.alert(
                            'Re-Analysis Started',
                            'AI is analyzing this document now.',
                          ),
                        onError: err =>
                          Alert.alert('Error', getErrorMessage(err)),
                      })
                    }
                    style={[
                      styles.reprocessBtn,
                      {
                        backgroundColor: colors.WARNING + '20',
                        borderColor: colors.WARNING,
                      },
                    ]}>
                    {isReprocessing ? (
                      <ActivityIndicator size="small" color={colors.WARNING} />
                    ) : (
                      <AppIcon
                        name="refresh-cw"
                        size={14}
                        color={colors.WARNING}
                      />
                    )}
                    <Text
                      style={[styles.reprocessTxt, {color: colors.WARNING}]}>
                      Re-Analyze Material with AI
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {activeTab === 'topics' && (
              <View style={styles.sectionGap}>
                <TextInput
                  style={[
                    styles.searchInput,
                    {
                      backgroundColor: colors.BG_ELEVATED,
                      color: colors.TEXT_PRIMARY,
                      borderColor: colors.BG_BORDER,
                    },
                  ]}
                  placeholder="Filter extracted topics & chapters..."
                  placeholderTextColor={colors.TEXT_MUTED}
                  value={topicSearch}
                  onChangeText={setTopicSearch}
                />

                {topics.length === 0 ? (
                  <Text style={[styles.emptyTxt, {color: colors.TEXT_MUTED}]}>
                    No extracted chapters or topics matched.
                  </Text>
                ) : (
                  topics.map((topic, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.topicRow,
                        {
                          backgroundColor: colors.BG_ELEVATED,
                          borderColor: colors.BG_BORDER,
                        },
                      ]}>
                      <AppIcon
                        name="check-circle"
                        size={14}
                        color={colors.PRIMARY}
                      />
                      <Text
                        style={[
                          styles.topicItemTxt,
                          {color: colors.TEXT_PRIMARY},
                        ]}>
                        {topic}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            )}

            {activeTab === 'keywords' && (
              <View style={styles.sectionGap}>
                {keywords.length === 0 ? (
                  <Text style={[styles.emptyTxt, {color: colors.TEXT_MUTED}]}>
                    No keywords extracted for this document yet.
                  </Text>
                ) : (
                  <View style={styles.chipsWrap}>
                    {keywords.map((kw, idx) => (
                      <View
                        key={idx}
                        style={[
                          styles.kwChip,
                          {
                            backgroundColor: colors.PRIMARY + '1A',
                            borderColor: colors.PRIMARY + '44',
                          },
                        ]}>
                        <Text style={[styles.kwTxt, {color: colors.PRIMARY}]}>
                          {kw}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}

            {activeTab === 'difficulty' && (
              <View style={styles.sectionGap}>
                <View
                  style={[
                    styles.cardBox,
                    {
                      backgroundColor: colors.BG_ELEVATED,
                      borderColor: colors.BG_BORDER,
                    },
                  ]}>
                  <Text style={[styles.boxTitle, {color: colors.TEXT_MUTED}]}>
                    COMPLEXITY ASSESSMENT
                  </Text>
                  <View style={styles.diffRow}>
                    <Text
                      style={[styles.diffBadge, {color: colors.PRIMARY}]}>
                      {material.overallDifficulty || 'MEDIUM'}
                    </Text>
                    {material.difficultyScore != null && (
                      <Text
                        style={[
                          styles.diffScore,
                          {color: colors.TEXT_PRIMARY},
                        ]}>
                        Score: {material.difficultyScore}/100
                      </Text>
                    )}
                  </View>
                  {material.difficultyReason ? (
                    <Text
                      style={[
                        styles.proseText,
                        {color: colors.TEXT_SECONDARY},
                      ]}>
                      {material.difficultyReason}
                    </Text>
                  ) : (
                    <Text
                      style={[
                        styles.proseText,
                        {color: colors.TEXT_MUTED},
                      ]}>
                      Calculated from syllabus density and conceptual depth.
                    </Text>
                  )}
                </View>
              </View>
            )}
          </ScrollView>

          {/* Footer Actions */}
          <View
            style={[
              styles.footer,
              {
                borderTopColor: colors.BG_BORDER,
                backgroundColor: colors.BG_ELEVATED,
              },
            ]}>
            {material.fileUrl ? (
              <TouchableOpacity
                onPress={handleOpenSource}
                style={[
                  styles.footerSecondaryBtn,
                  {
                    backgroundColor: colors.BG_SURFACE,
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
                <AppIcon
                  name="external-link"
                  size={14}
                  color={colors.TEXT_PRIMARY}
                />
                <Text
                  style={[
                    styles.footerSecondaryTxt,
                    {color: colors.TEXT_PRIMARY},
                  ]}>
                  Open Source
                </Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              onPress={() => {
                onClose();
                if (onAskTutor) onAskTutor(material);
              }}
              style={[
                styles.footerPrimaryBtn,
                {backgroundColor: colors.PRIMARY},
              ]}>
              <AppIcon name="cpu" size={15} color={colors.TEXT_INVERSE} />
              <Text
                style={[
                  styles.footerPrimaryTxt,
                  {color: colors.TEXT_INVERSE},
                ]}>
                Ask AI Tutor
              </Text>
            </TouchableOpacity>
          </View>
        </SmokedGlassSurface>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.34)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    padding: SPACING.MD,
    borderBottomWidth: 1,
    gap: 10,
  },
  badgeRow: {flexDirection: 'row', alignItems: 'center', gap: 6},
  statusPill: {
    borderWidth: 1,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  statusTxt: {fontSize: 10, fontWeight: '800'},
  subjectPill: {
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  subjectTxt: {fontSize: 10, fontWeight: '700'},
  title: {fontSize: 16, fontWeight: '800', marginTop: 2},
  subMeta: {fontSize: 11},
  closeBtn: {padding: 4},
  tabsRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    paddingHorizontal: SPACING.SM,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 11,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabTxt: {fontSize: 12},
  bodyScroll: {maxHeight: 420},
  bodyContent: {padding: SPACING.MD},
  sectionGap: {gap: SPACING.SM},
  cardBox: {
    borderWidth: 1,
    borderRadius: RADIUS.MD,
    padding: SPACING.MD,
    gap: 6,
  },
  boxTitle: {fontSize: 10, fontWeight: '800', letterSpacing: 0.7},
  proseText: {fontSize: 13, lineHeight: 20},
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADIUS.MD,
    padding: SPACING.SM,
  },
  errorTxt: {flex: 1, fontSize: 12, fontWeight: '600'},
  reprocessBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADIUS.MD,
    paddingVertical: 11,
  },
  reprocessTxt: {fontSize: 13, fontWeight: '700'},
  searchInput: {
    borderWidth: 1,
    borderRadius: RADIUS.MD,
    paddingHorizontal: SPACING.MD,
    paddingVertical: 9,
    fontSize: 13,
  },
  emptyTxt: {textAlign: 'center', fontSize: 13, paddingVertical: SPACING.LG},
  topicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADIUS.SM,
    padding: SPACING.SM + 2,
  },
  topicItemTxt: {flex: 1, fontSize: 13, fontWeight: '600'},
  chipsWrap: {flexDirection: 'row', flexWrap: 'wrap', gap: 6},
  kwChip: {
    borderWidth: 1,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  kwTxt: {fontSize: 12, fontWeight: '700'},
  diffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  diffBadge: {fontSize: 18, fontWeight: '900'},
  diffScore: {fontSize: 13, fontWeight: '700'},
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.SM,
    padding: SPACING.MD,
    borderTopWidth: 1,
  },
  footerSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADIUS.MD,
    paddingHorizontal: SPACING.MD,
    paddingVertical: 11,
  },
  footerSecondaryTxt: {fontSize: 13, fontWeight: '700'},
  footerPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: RADIUS.MD,
    paddingVertical: 12,
  },
  footerPrimaryTxt: {fontSize: 13, fontWeight: '800'},
});
