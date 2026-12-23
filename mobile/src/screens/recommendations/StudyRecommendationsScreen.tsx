import React, {useState} from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {useQuery} from '@tanstack/react-query';
import {useThemeColors} from '@/stores/themeStore';
import {RADIUS, SHADOWS, SPACING} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import {ScreenHeader} from '@/components/common/ScreenHeader';
import {Card} from '@/components/common/Card';
import {AppIcon} from '@/components/common/AppIcon';
import {getStudyRecommendations, searchStudyVideos} from '@/api/recommendations.api';
import type {
  StudyRecommendationsResponse,
  VideoRecommendation,
} from '@/types/ai.types';
import {MaterialQuizModal} from '@/components/materials/MaterialQuizModal';

export function StudyRecommendationsScreen() {
  const colors = useThemeColors();
  const isLight = colors.mode === 'light';
  const navigation = useNavigation<any>();

  const [query, setQuery] = useState('');
  const [customVideos, setCustomVideos] = useState<VideoRecommendation[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [quizTarget, setQuizTarget] = useState<{id: string; title: string} | null>(null);

  const {data, isLoading, refetch} = useQuery({
    queryKey: ['study-recommendations'],
    queryFn: getStudyRecommendations,
    staleTime: 60 * 1000,
  });
  const recs: StudyRecommendationsResponse | undefined = data;

  const runVideoSearch = async (text: string) => {
    const clean = text.trim();
    if (!clean) {
      setCustomVideos(null);
      return;
    }
    setSearching(true);
    try {
      const vids = await searchStudyVideos(clean);
      setCustomVideos(vids);
    } finally {
      setSearching(false);
    }
  };

  const videos: VideoRecommendation[] = customVideos ?? recs?.youtubeRecommendations ?? [];

  return (
    <SafeAreaView style={[styles.container, {backgroundColor: colors.BG_DEEP}]} edges={['top']}>
      <ScreenHeader
        title="Study & Video Picks"
        subtitle="Curated YouTube lectures & note quizzes"
        showBack
        rightElement={
          <TouchableOpacity
            onPress={() => {
              setCustomVideos(null);
              setQuery('');
              refetch();
            }}
            style={[styles.refreshBtn, {backgroundColor: colors.PRIMARY + '1A'}]}>
            <AppIcon name="refresh-cw" size={14} color={colors.PRIMARY} />
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Search YouTube Topics */}
        <Card style={styles.searchCard}>
          <View style={styles.searchRow}>
            <AppIcon name="search" size={16} color={colors.TEXT_MUTED} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => runVideoSearch(query)}
              placeholder="Search YouTube lectures (e.g. AVL Trees)..."
              placeholderTextColor={colors.TEXT_MUTED}
              style={[styles.searchInput, {color: colors.TEXT_PRIMARY}]}
              returnKeyType="search"
            />
            <TouchableOpacity
              onPress={() => runVideoSearch(query)}
              style={[styles.searchGoBtn, {backgroundColor: colors.PRIMARY}]}>
              <Text style={styles.searchGoTxt}>Search</Text>
            </TouchableOpacity>
          </View>

          {(recs?.focusTopics?.length ?? 0) > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              {(recs?.focusTopics ?? []).map((ft: StudyRecommendationsResponse['focusTopics'][number], idx: number) => (
                <TouchableOpacity
                  key={`${ft.topic}-${idx}`}
                  onPress={() => {
                    setQuery(ft.searchQuery);
                    runVideoSearch(ft.searchQuery);
                  }}
                  style={[
                    styles.topicChip,
                    {backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER},
                  ]}>
                  <Text style={[styles.topicChipTxt, {color: colors.TEXT_PRIMARY}]}>{ft.topic}</Text>
                  <Text style={[styles.topicChipReason, {color: colors.PRIMARY}]}>• {ft.reason}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </Card>

        {/* YouTube Video Recommendations */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleRow}>
            <AppIcon name="play-circle" size={17} color="#EF4444" />
            <Text style={[styles.sectionTitle, {color: colors.TEXT_PRIMARY}]}>
              YouTube Study Lectures
            </Text>
          </View>
          <TouchableOpacity
            onPress={() =>
              navigation.navigate('AI', {
                prompt: 'Recommend YouTube videos for my weakest subject',
                contextKey: Date.now(),
              })
            }>
            <Text style={[styles.linkTxt, {color: colors.PRIMARY}]}>Ask AI Tutor</Text>
          </TouchableOpacity>
        </View>

        {isLoading || searching ? (
          <View style={styles.loaderBox}>
            <ActivityIndicator color={colors.PRIMARY} />
          </View>
        ) : (
          <View style={styles.videoList}>
            {videos.map((v: VideoRecommendation, idx: number) => (
              <TouchableOpacity
                key={v.videoId || `${v.watchUrl}-${idx}`}
                activeOpacity={0.85}
                onPress={() => Linking.openURL(v.watchUrl)}
                style={[
                  styles.videoCard,
                  {backgroundColor: colors.BG_SURFACE, borderColor: colors.BG_BORDER},
                  isLight && SHADOWS.subtle,
                ]}>
                {v.thumbnailUrl ? (
                  <View style={styles.thumbWrap}>
                    <Image source={{uri: v.thumbnailUrl}} style={styles.thumbImg} />
                    {v.duration ? (
                      <View style={styles.durationBadge}>
                        <Text style={styles.durationTxt}>{v.duration}</Text>
                      </View>
                    ) : null}
                  </View>
                ) : (
                  <View style={[styles.thumbPlaceholder, {backgroundColor: colors.PRIMARY + '22'}]}>
                    <AppIcon name="play-circle" size={28} color={colors.PRIMARY} />
                  </View>
                )}

                <View style={styles.videoMeta}>
                  {v.subjectName ? (
                    <Text style={[styles.videoTag, {color: colors.PRIMARY}]} numberOfLines={1}>
                      {v.subjectName} {v.reason ? `• ${v.reason}` : ''}
                    </Text>
                  ) : null}
                  <Text style={[styles.videoTitle, {color: colors.TEXT_PRIMARY}]} numberOfLines={2}>
                    {v.title}
                  </Text>
                  <View style={styles.videoChannelRow}>
                    <Text style={[styles.videoChannel, {color: colors.TEXT_SECONDARY}]} numberOfLines={1}>
                      {v.channelName}
                    </Text>
                    <AppIcon name="external-link" size={12} color={colors.TEXT_MUTED} />
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Material Quizzes Section */}
        <View style={[styles.sectionHeader, {marginTop: 8}]}>
          <View style={styles.sectionTitleRow}>
            <AppIcon name="help-circle" size={17} color={colors.PRIMARY} />
            <Text style={[styles.sectionTitle, {color: colors.TEXT_PRIMARY}]}>
              Material Practice Quizzes
            </Text>
          </View>
          <TouchableOpacity onPress={() => navigation.navigate('Materials')}>
            <Text style={[styles.linkTxt, {color: colors.PRIMARY}]}>Library</Text>
          </TouchableOpacity>
        </View>

        {(recs?.materialQuizRecommendations?.length ?? 0) === 0 ? (
          <Card style={styles.emptyCard}>
            <Text style={[styles.emptyTitle, {color: colors.TEXT_PRIMARY}]}>No materials uploaded yet</Text>
            <Text style={[styles.emptySub, {color: colors.TEXT_SECONDARY}]}>
              Upload lecture PDFs or notes to auto-create interactive quizzes.
            </Text>
          </Card>
        ) : (
          <View style={{gap: 10}}>
            {(recs?.materialQuizRecommendations ?? []).map((item: StudyRecommendationsResponse['materialQuizRecommendations'][number]) => (
              <Card key={item.materialId} style={styles.quizRow}>
                <View style={{flex: 1, minWidth: 0}}>
                  <Text style={[styles.quizTitle, {color: colors.TEXT_PRIMARY}]} numberOfLines={1}>
                    {item.materialTitle}
                  </Text>
                  <Text style={[styles.quizSub, {color: colors.TEXT_SECONDARY}]} numberOfLines={1}>
                    {item.subjectName}
                    {item.lastScore != null ? ` • Score: ${item.lastScore}%` : ' • Ready to test'}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setQuizTarget({id: item.materialId, title: item.materialTitle})}
                  style={[styles.quizBtn, {backgroundColor: colors.PRIMARY}]}>
                  <Text style={styles.quizBtnTxt}>
                    {item.hasQuiz ? 'Take Quiz' : 'Create Quiz'}
                  </Text>
                </TouchableOpacity>
              </Card>
            ))}
          </View>
        )}
      </ScrollView>

      <MaterialQuizModal
        visible={Boolean(quizTarget)}
        materialId={quizTarget?.id ?? null}
        materialTitle={quizTarget?.title}
        onClose={() => setQuizTarget(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: SPACING.MD, gap: 14, paddingBottom: 112},
  refreshBtn: {width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center'},
  searchCard: {gap: 12},
  searchRow: {flexDirection: 'row', alignItems: 'center', gap: 8},
  searchInput: {flex: 1, fontFamily: FONTS.REGULAR, fontSize: 13.5, paddingVertical: 6},
  searchGoBtn: {borderRadius: RADIUS.FULL, paddingHorizontal: 14, paddingVertical: 8},
  searchGoTxt: {color: '#FFFFFF', fontFamily: FONTS.SEMIBOLD, fontSize: 12},
  chipsRow: {gap: 8, paddingTop: 2},
  topicChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: RADIUS.FULL,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  topicChipTxt: {fontFamily: FONTS.MEDIUM, fontSize: 12},
  topicChipReason: {fontFamily: FONTS.SEMIBOLD, fontSize: 11},
  sectionHeader: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  sectionTitleRow: {flexDirection: 'row', alignItems: 'center', gap: 6},
  sectionTitle: {fontFamily: FONTS.BOLD, fontSize: 16},
  linkTxt: {fontFamily: FONTS.SEMIBOLD, fontSize: 12.5},
  loaderBox: {paddingVertical: 28, alignItems: 'center'},
  videoList: {gap: 10},
  videoCard: {
    flexDirection: 'row',
    borderRadius: RADIUS.LG,
    borderWidth: 1,
    overflow: 'hidden',
  },
  thumbWrap: {width: 128, height: 84, backgroundColor: '#0F172A', position: 'relative'},
  thumbImg: {width: '100%', height: '100%'},
  durationBadge: {
    position: 'absolute',
    right: 5,
    bottom: 5,
    backgroundColor: 'rgba(0,0,0,0.78)',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  durationTxt: {color: '#FFFFFF', fontSize: 10, fontFamily: FONTS.SEMIBOLD},
  thumbPlaceholder: {width: 108, height: 84, alignItems: 'center', justifyContent: 'center'},
  videoMeta: {flex: 1, padding: 10, justifyContent: 'space-between', gap: 3},
  videoTag: {fontFamily: FONTS.SEMIBOLD, fontSize: 10.5},
  videoTitle: {fontFamily: FONTS.SEMIBOLD, fontSize: 13, lineHeight: 17},
  videoChannelRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  videoChannel: {fontFamily: FONTS.REGULAR, fontSize: 11.5, flex: 1, marginRight: 6},
  emptyCard: {alignItems: 'center', padding: 20, gap: 4},
  emptyTitle: {fontFamily: FONTS.SEMIBOLD, fontSize: 14},
  emptySub: {fontFamily: FONTS.REGULAR, fontSize: 12, textAlign: 'center'},
  quizRow: {flexDirection: 'row', alignItems: 'center', gap: 10},
  quizTitle: {fontFamily: FONTS.SEMIBOLD, fontSize: 14},
  quizSub: {fontFamily: FONTS.REGULAR, fontSize: 12, marginTop: 2},
  quizBtn: {borderRadius: RADIUS.MD, paddingHorizontal: 12, paddingVertical: 8},
  quizBtnTxt: {color: '#FFFFFF', fontFamily: FONTS.SEMIBOLD, fontSize: 12},
});
