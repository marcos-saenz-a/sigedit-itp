/**
 * Configuración de temas y colores para la aplicación
 * Basado en los colores institucionales del TecNM
 */

// Paleta de colores institucionales del TecNM
const colors = {
  // Colores primarios institucionales
  primary: '#003366',      // Azul TecNM
  primaryLight: '#1A5490', // Azul claro
  primaryDark: '#001122',  // Azul oscuro
  
  // Colores secundarios
  secondary: '#FF6B35',    // Naranja
  secondaryLight: '#FF8F65',
  secondaryDark: '#E5451F',
  
  // Colores de estado
  success: '#4CAF50',      // Verde
  warning: '#FF9800',      // Amarillo/Naranja
  error: '#F44336',        // Rojo
  info: '#2196F3',         // Azul información
  
  // Colores neutros
  white: '#FFFFFF',
  black: '#000000',
  gray100: '#F5F5F5',
  gray200: '#EEEEEE',
  gray300: '#E0E0E0',
  gray400: '#BDBDBD',
  gray500: '#9E9E9E',
  gray600: '#757575',
  gray700: '#424242',
  gray800: '#212121',
  gray900: '#121212',
  
  // Colores de fondo
  background: '#FAFAFA',
  surface: '#FFFFFF',
  surfaceVariant: '#F5F5F5',
  
  // Colores de texto
  onPrimary: '#FFFFFF',
  onSecondary: '#FFFFFF',
  onBackground: '#212121',
  onSurface: '#212121',
  onError: '#FFFFFF',
  
  // Colores para trámites (estados)
  tramite: {
    borrador: '#9E9E9E',
    enviado: '#2196F3',
    enRevision: '#FF9800',
    aprobado: '#4CAF50',
    rechazado: '#F44336',
    cancelado: '#757575'
  },
  
  // Transparencias
  overlay: 'rgba(0, 0, 0, 0.5)',
  backdrop: 'rgba(0, 51, 102, 0.8)',
  disabled: 'rgba(0, 0, 0, 0.12)'
};

// Configuración de tipografía
const typography = {
  fontFamily: {
    regular: 'Roboto-Regular',
    medium: 'Roboto-Medium',
    bold: 'Roboto-Bold',
    light: 'Roboto-Light'
  },
  
  fontSize: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
    '4xl': 36
  },
  
  lineHeight: {
    tight: 1.25,
    normal: 1.5,
    relaxed: 1.75
  },
  
  letterSpacing: {
    tight: -0.5,
    normal: 0,
    wide: 0.5
  }
};

// Configuración de espaciado
const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  '2xl': 48,
  '3xl': 64
};

// Configuración de bordes y radios
const borderRadius = {
  none: 0,
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  '2xl': 24,
  full: 9999
};

// Configuración de sombras
const shadows = {
  sm: {
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.18,
    shadowRadius: 1.0,
    elevation: 1,
  },
  md: {
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.23,
    shadowRadius: 2.62,
    elevation: 4,
  },
  lg: {
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.30,
    shadowRadius: 4.65,
    elevation: 8,
  },
  xl: {
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.37,
    shadowRadius: 7.49,
    elevation: 12,
  }
};

// Tema para React Native Paper
const paperTheme = {
  colors: {
    primary: colors.primary,
    primaryContainer: colors.primaryLight,
    secondary: colors.secondary,
    secondaryContainer: colors.secondaryLight,
    surface: colors.surface,
    surfaceVariant: colors.surfaceVariant,
    background: colors.background,
    error: colors.error,
    errorContainer: '#FFEBEE',
    onPrimary: colors.onPrimary,
    onSecondary: colors.onSecondary,
    onSurface: colors.onSurface,
    onSurfaceVariant: colors.gray600,
    onError: colors.onError,
    onErrorContainer: colors.error,
    outline: colors.gray300,
    outlineVariant: colors.gray200,
    inverseSurface: colors.gray800,
    inverseOnSurface: colors.white,
    inversePrimary: colors.primaryLight,
    scrim: colors.overlay,
    shadow: colors.black,
    surfaceDisabled: colors.disabled,
    onSurfaceDisabled: colors.gray400,
    backdrop: colors.backdrop
  },
  fonts: {
    default: typography.fontFamily.regular,
    medium: typography.fontFamily.medium,
    bold: typography.fontFamily.bold,
    light: typography.fontFamily.light
  }
};

// Tema para React Navigation
const navigationTheme = {
  dark: false,
  colors: {
    primary: colors.primary,
    background: colors.background,
    card: colors.surface,
    text: colors.onSurface,
    border: colors.gray200,
    notification: colors.error,
  },
};

// Estilos comunes reutilizables
const commonStyles = {
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginVertical: spacing.sm,
    marginHorizontal: spacing.md,
    ...shadows.md,
  },
  
  button: {
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  primaryButton: {
    backgroundColor: colors.primary,
  },
  
  secondaryButton: {
    backgroundColor: colors.secondary,
  },
  
  outlinedButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.primary,
  },
  
  textButton: {
    backgroundColor: 'transparent',
  },
  
  buttonText: {
    fontSize: typography.fontSize.base,
    fontFamily: typography.fontFamily.medium,
    color: colors.onPrimary,
  },
  
  outlinedButtonText: {
    color: colors.primary,
  },
  
  textButtonText: {
    color: colors.primary,
  },
  
  input: {
    borderWidth: 1,
    borderColor: colors.gray300,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    fontSize: typography.fontSize.base,
    fontFamily: typography.fontFamily.regular,
    backgroundColor: colors.surface,
  },
  
  inputFocused: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
  
  inputError: {
    borderColor: colors.error,
  },
  
  label: {
    fontSize: typography.fontSize.sm,
    fontFamily: typography.fontFamily.medium,
    color: colors.gray700,
    marginBottom: spacing.xs,
  },
  
  errorText: {
    fontSize: typography.fontSize.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.error,
    marginTop: spacing.xs,
  },
  
  title: {
    fontSize: typography.fontSize['2xl'],
    fontFamily: typography.fontFamily.bold,
    color: colors.onSurface,
    marginBottom: spacing.md,
  },
  
  subtitle: {
    fontSize: typography.fontSize.lg,
    fontFamily: typography.fontFamily.medium,
    color: colors.gray600,
    marginBottom: spacing.sm,
  },
  
  body: {
    fontSize: typography.fontSize.base,
    fontFamily: typography.fontFamily.regular,
    color: colors.onSurface,
    lineHeight: typography.lineHeight.normal * typography.fontSize.base,
  },
  
  caption: {
    fontSize: typography.fontSize.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.gray600,
  },
  
  divider: {
    height: 1,
    backgroundColor: colors.gray200,
    marginVertical: spacing.md,
  },
  
  header: {
    backgroundColor: colors.primary,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.md,
  },
  
  headerTitle: {
    fontSize: typography.fontSize.xl,
    fontFamily: typography.fontFamily.bold,
    color: colors.onPrimary,
    textAlign: 'center',
  },
  
  statusBar: {
    backgroundColor: colors.primaryDark,
  }
};

export const theme = {
  colors,
  typography,
  spacing,
  borderRadius,
  shadows,
  paper: paperTheme,
  navigation: navigationTheme,
  styles: commonStyles
};

export default theme;