import React, {useState} from 'react';
import {
  View,
  TextInput,
  Text,
  StyleSheet,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import {RADIUS, SPACING} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import {useThemeColors} from '@/stores/themeStore';
import {AppIcon} from './AppIcon';

interface InputProps {
  label?: string;
  placeholder?: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'email-address' | 'numeric' | 'phone-pad' | 'url';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  multiline?: boolean;
  numberOfLines?: number;
  containerStyle?: ViewStyle;
  editable?: boolean;
}

export function Input({
  label,
  placeholder,
  value,
  onChangeText,
  error,
  secureTextEntry = false,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  multiline = false,
  numberOfLines = 1,
  containerStyle,
  editable = true,
}: InputProps) {
  const [focused, setFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const colors = useThemeColors();

  return (
    <View style={[styles.container, containerStyle]}>
      {label && (
        <Text style={[styles.label, {color: colors.TEXT_SECONDARY}]}>
          {label}
        </Text>
      )}
      <View
        style={[
          styles.inputWrapper,
          {
            backgroundColor: colors.BG_SURFACE,
            borderColor: focused
              ? colors.PRIMARY
              : error
              ? colors.DANGER
              : colors.BG_BORDER,
          },
          focused && {
            backgroundColor: colors.BG_ELEVATED,
            borderWidth: 1.5,
          },
        ]}>
        <TextInput
          style={[
            styles.input,
            {color: colors.TEXT_PRIMARY},
            multiline && {height: numberOfLines * 44, textAlignVertical: 'top'},
          ]}
          placeholder={placeholder}
          placeholderTextColor={colors.TEXT_MUTED}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secureTextEntry && !showPassword}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          multiline={multiline}
          numberOfLines={numberOfLines}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          editable={editable}
        />
        {secureTextEntry && (
          <TouchableOpacity
            onPress={() => setShowPassword(v => !v)}
            style={styles.eyeButton}
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}>
            <AppIcon
              name={showPassword ? 'eye' : 'lock'}
              size={17}
              color={focused ? colors.PRIMARY : colors.TEXT_SECONDARY}
            />
          </TouchableOpacity>
        )}
      </View>
      {!!error && (
        <Text style={[styles.errorText, {color: colors.DANGER}]}>{error}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: SPACING.MD,
  },
  label: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 13,
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.LG,
    borderWidth: 1,
    paddingHorizontal: SPACING.MD,
  },
  input: {
    flex: 1,
    fontFamily: FONTS.REGULAR,
    fontSize: 15,
    paddingVertical: 12,
    minHeight: 50,
  },
  eyeButton: {
    padding: SPACING.XS,
  },
  errorText: {
    fontFamily: FONTS.MEDIUM,
    fontSize: 12,
    marginTop: 5,
  },
});
