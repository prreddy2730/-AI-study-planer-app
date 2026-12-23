import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Linking,
  Alert,
  RefreshControl,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useQuery} from '@tanstack/react-query';
import {ScreenHeader} from '@/components/common/ScreenHeader';
import {Card} from '@/components/common/Card';
import {Button} from '@/components/common/Button';
import {AppIcon} from '@/components/common/AppIcon';
import {LoadingSpinner} from '@/components/common/LoadingSpinner';
import {getSubscriptionStatus} from '@/api/subscription.api';
import {QK} from '@/constants/queryKeys';
import {useAuthStore} from '@/stores/authStore';
import {useThemeColors} from '@/stores/themeStore';
import {SPACING, RADIUS} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import {formatDate} from '@/utils/dateUtils';

// Replace with your deployed Vercel URL before releasing to production
const WEB_SUBSCRIPTION_URL = 'http://localhost:3000/subscription';

const DEFAULT_PRO_FEATURES = [
  'Unlimited AI study timetables and dynamic replanning',
  'Document intelligence across PDF, Word, Slides, Excel & notes',
  'AI Study Proof verification & smart revision flashcards/quizzes',
  'Academic readiness analytics and personalized exam prioritization',
  'Collaborative Study Together rooms synced across devices',
];

export function SubscriptionScreen() {
  const colors = useThemeColors();
  const student = useAuthStore(s => s.student);
  const {
    data: subscription,
    isLoading,
    isRefetching,
    refetch,
  } = useQuery({
    queryKey: QK.SUBSCRIPTION_STATUS,
    queryFn: getSubscriptionStatus,
    retry: 1,
  });

  const isPremium = Boolean(subscription?.isPremium ?? student?.isPremium);
  const planName =
    subscription?.plan || (isPremium ? 'Pro Scholar' : 'Free Plan');
  const features =
    subscription?.features && subscription.features.length > 0
      ? subscription.features
      : DEFAULT_PRO_FEATURES;

  const openWebPortal = () => {
    Linking.openURL(WEB_SUBSCRIPTION_URL).catch(() =>
      Alert.alert(
        'Cannot Open Browser',
        `Visit ${WEB_SUBSCRIPTION_URL} in your browser to manage billing.`,
      ),
    );
  };

  if (isLoading && !subscription) {
    return (
      <LoadingSpinner fullScreen message="Checking subscription status..." />
    );
  }

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: colors.BG_DEEP}]}
      edges={['top']}>
      <ScreenHeader
        title="Subscription & Plan"
        subtitle="Account tier synced across Web & Mobile"
        showBack
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={colors.PRIMARY}
          />
        }>
        <Card
          style={[
            styles.heroCard,
            {
              borderColor: isPremium
                ? colors.WARNING + '66'
                : colors.PRIMARY + '44',
            },
          ]}>
          <View style={styles.heroTop}>
            <View
              style={[
                styles.tierBadge,
                {
                  backgroundColor: isPremium
                    ? colors.WARNING + '22'
                    : colors.PRIMARY + '1A',
                },
              ]}>
              <AppIcon
                name="award"
                size={18}
                color={isPremium ? colors.WARNING : colors.PRIMARY}
              />
              <Text
                style={[
                  styles.tierBadgeTxt,
                  {color: isPremium ? colors.WARNING : colors.PRIMARY},
                ]}>
                {isPremium ? 'ACTIVE PRO' : 'FREE TIER'}
              </Text>
            </View>
          </View>

          <Text style={[styles.planTitle, {color: colors.TEXT_PRIMARY}]}>
            {planName}
          </Text>

          {subscription?.expiresAt ? (
            <Text style={[styles.expiryTxt, {color: colors.TEXT_SECONDARY}]}>
              Valid until {formatDate(subscription.expiresAt.split('T')[0])}
            </Text>
          ) : (
            <Text style={[styles.expiryTxt, {color: colors.TEXT_SECONDARY}]}>
              {isPremium
                ? 'Your Pro features are unlocked on both Web and Android.'
                : 'Upgrade on the web billing portal to unlock Pro plans (₹299/mo or ₹1,999/yr).'}
            </Text>
          )}
        </Card>

        <Card style={styles.featuresCard}>
          <Text style={[styles.sectionTitle, {color: colors.TEXT_PRIMARY}]}>
            Included Capabilities
          </Text>
          {features.map((feat: string, idx: number) => (
            <View key={idx} style={styles.featureRow}>
              <View
                style={[
                  styles.checkBadge,
                  {backgroundColor: colors.SUCCESS + '20'},
                ]}>
                <AppIcon name="check" size={13} color={colors.SUCCESS} />
              </View>
              <Text style={[styles.featureTxt, {color: colors.TEXT_SECONDARY}]}>
                {feat}
              </Text>
            </View>
          ))}
        </Card>

        <Card style={styles.billingCard}>
          <Text style={[styles.sectionTitle, {color: colors.TEXT_PRIMARY}]}>
            Billing & Plan Management
          </Text>
          <Text style={[styles.billingNote, {color: colors.TEXT_SECONDARY}]}>
            Subscriptions activated on the web dashboard automatically unlock in
            your mobile app on the same account.
          </Text>
          <Button
            label={
              isPremium ? 'Manage Plan on Web ↗' : 'Upgrade via Web Portal ↗'
            }
            icon="external-link"
            onPress={openWebPortal}
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: SPACING.MD, gap: SPACING.MD, paddingBottom: 100},
  heroCard: {gap: SPACING.SM},
  heroTop: {flexDirection: 'row', alignItems: 'center'},
  tierBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.FULL,
  },
  tierBadgeTxt: {fontFamily: FONTS.BOLD, fontSize: 11, letterSpacing: 0.6},
  planTitle: {fontFamily: FONTS.BOLD, fontSize: 22},
  expiryTxt: {fontFamily: FONTS.REGULAR, fontSize: 13.5, lineHeight: 20},
  featuresCard: {gap: SPACING.SM + 2},
  sectionTitle: {fontFamily: FONTS.BOLD, fontSize: 16},
  featureRow: {flexDirection: 'row', alignItems: 'flex-start', gap: 10},
  checkBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  featureTxt: {
    flex: 1,
    fontFamily: FONTS.REGULAR,
    fontSize: 13.5,
    lineHeight: 20,
  },
  billingCard: {gap: SPACING.SM + 2},
  billingNote: {fontFamily: FONTS.REGULAR, fontSize: 13, lineHeight: 19},
});
