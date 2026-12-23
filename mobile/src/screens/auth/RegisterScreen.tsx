import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  TouchableOpacity,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {useForm, Controller} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {Input} from '@/components/common/Input';
import {Button} from '@/components/common/Button';
import {AppIcon} from '@/components/common/AppIcon';
import {AlpineHorizonArt} from '@/components/common/AlpineHorizonArt';
import {useThemeColors} from '@/stores/themeStore';
import {SPACING, RADIUS, SHADOWS} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import {registerWithEmail, signInWithGoogle} from '@/auth/firebaseAuth';
import {loginWithFirebaseToken} from '@/api/auth.api';
import {useAuthStore} from '@/stores/authStore';
import {getErrorMessage} from '@/utils/errorHandler';

const registerSchema = z
  .object({
    email: z.string().email('Enter a valid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string(),
  })
  .refine(d => d.password === d.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  });

type RegisterFormData = z.infer<typeof registerSchema>;

export function RegisterScreen() {
  const colors = useThemeColors();
  const navigation = useNavigation<any>();
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const {setSession} = useAuthStore();

  const {
    control,
    handleSubmit,
    formState: {errors},
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  });

  const busy = loading || googleLoading;

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      const firebaseToken = await signInWithGoogle();
      if (!firebaseToken) return;
      const authResponse = await loginWithFirebaseToken(firebaseToken);
      await setSession(authResponse);
    } catch (err) {
      Alert.alert('Google Sign-In Failed', getErrorMessage(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleRegister = async (data: RegisterFormData) => {
    setLoading(true);
    try {
      const firebaseToken = await registerWithEmail(
        data.email.trim().toLowerCase(),
        data.password,
      );
      const authResponse = await loginWithFirebaseToken(firebaseToken);
      await setSession(authResponse);
    } catch (err) {
      Alert.alert('Registration Failed', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.flex, {backgroundColor: colors.BG_DEEP}]}
      edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={[styles.container, {backgroundColor: colors.BG_DEEP}]}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <AlpineHorizonArt height={200} variant="auth" style={styles.heroBackdrop} />

          <View style={styles.header}>
            <View
              style={[
                styles.logoBadge,
                {
                  backgroundColor: colors.PRIMARY + '1C',
                  borderColor: colors.PRIMARY + '55',
                },
              ]}>
              <AppIcon name="book-open" size={26} color={colors.PRIMARY} />
            </View>
            <Text style={[styles.title, {color: colors.TEXT_PRIMARY}]}>
              Create your{' '}
              <Text style={[styles.titleAccent, {color: colors.PRIMARY}]}>
                account
              </Text>
            </Text>
            <Text style={[styles.subtitle, {color: colors.TEXT_SECONDARY}]}>
              Build your synced AI Study Planner across Web and Mobile.
            </Text>
          </View>

          <View style={styles.sheet}>
            <TouchableOpacity
              onPress={handleGoogleSignIn}
              disabled={busy}
              activeOpacity={0.82}
              style={[
                styles.googleBtn,
                {
                  backgroundColor:
                    colors.mode === 'dark' ? '#FFFFFF' : colors.BG_SURFACE,
                  borderColor: colors.BG_BORDER,
                },
                busy && styles.disabledBtn,
              ]}>
              <View style={styles.googleBadge}>
                <Text style={styles.googleLetter}>G</Text>
              </View>
              <Text
                style={[
                  styles.googleBtnText,
                  {color: colors.mode === 'dark' ? '#0F172A' : colors.TEXT_PRIMARY},
                ]}>
                {googleLoading ? 'Connecting Google…' : 'Continue with Google'}
              </Text>
            </TouchableOpacity>

            <View style={styles.dividerRow}>
              <View
                style={[styles.dividerLine, {backgroundColor: colors.BG_BORDER}]}
              />
              <Text style={[styles.dividerText, {color: colors.TEXT_MUTED}]}>
                or register with email
              </Text>
              <View
                style={[styles.dividerLine, {backgroundColor: colors.BG_BORDER}]}
              />
            </View>

            <View style={styles.form}>
              <Controller
                control={control}
                name="email"
                render={({field: {onChange, value}}) => (
                  <Input
                    label="Email"
                    placeholder="student@university.edu"
                    value={value ?? ''}
                    onChangeText={onChange}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    error={errors.email?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="password"
                render={({field: {onChange, value}}) => (
                  <Input
                    label="Password"
                    placeholder="Min 6 characters"
                    value={value ?? ''}
                    onChangeText={onChange}
                    secureTextEntry
                    error={errors.password?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="confirmPassword"
                render={({field: {onChange, value}}) => (
                  <Input
                    label="Confirm Password"
                    placeholder="Repeat your password"
                    value={value ?? ''}
                    onChangeText={onChange}
                    secureTextEntry
                    error={errors.confirmPassword?.message}
                  />
                )}
              />

              <Button
                label="Create Account"
                onPress={handleSubmit(handleRegister)}
                loading={loading}
                disabled={busy}
                size="lg"
                style={styles.submitBtn}
              />
            </View>

            <View style={styles.footer}>
              <Text style={[styles.footerText, {color: colors.TEXT_SECONDARY}]}>
                Already have an account?{' '}
              </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                <Text style={[styles.loginLink, {color: colors.PRIMARY}]}>
                  Sign In
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  container: {flex: 1},
  content: {paddingBottom: SPACING.XXL},
  heroBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  header: {
    alignItems: 'flex-start',
    paddingHorizontal: SPACING.LG,
    paddingTop: SPACING.LG,
    paddingBottom: SPACING.LG,
  },
  logoBadge: {
    width: 54,
    height: 54,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.MD,
  },
  title: {
    fontFamily: FONTS.BOLD,
    fontSize: 31,
    letterSpacing: -0.7,
  },
  titleAccent: {
    fontFamily: FONTS.SERIF_ITALIC,
    fontSize: 35,
  },
  subtitle: {
    fontFamily: FONTS.REGULAR,
    fontSize: 14,
    marginTop: 6,
    lineHeight: 20,
  },
  sheet: {paddingHorizontal: SPACING.LG},
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    height: 52,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
    ...SHADOWS.subtle,
  },
  disabledBtn: {opacity: 0.6},
  googleBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleLetter: {
    fontFamily: FONTS.BOLD,
    fontSize: 14,
    color: '#4285F4',
  },
  googleBtnText: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 15,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: SPACING.MD,
  },
  dividerLine: {flex: 1, height: 1},
  dividerText: {fontFamily: FONTS.MEDIUM, fontSize: 12},
  form: {marginBottom: SPACING.MD},
  submitBtn: {marginTop: SPACING.XS},
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.MD,
  },
  footerText: {fontFamily: FONTS.REGULAR, fontSize: 14},
  loginLink: {fontFamily: FONTS.BOLD, fontSize: 14},
});
