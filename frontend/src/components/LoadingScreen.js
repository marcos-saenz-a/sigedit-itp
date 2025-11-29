import React from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { Text } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '../constants/theme';

const LoadingScreen = ({ message = 'Cargando...', subtitle = null }) => {
  return (
    <LinearGradient
      colors={[theme.colors.primary, theme.colors.primaryDark]}
      style={styles.container}
    >
      <View style={styles.content}>
        {/* Logo o icono de la institución */}
        <View style={styles.logoContainer}>
          <View style={styles.logo}>
            <Text style={styles.logoText}>TecNM</Text>
          </View>
          <Text style={styles.institutionText}>
            Instituto Tecnológico{'\n'}de Puebla
          </Text>
        </View>

        {/* Indicador de carga */}
        <View style={styles.loadingContainer}>
          <ActivityIndicator 
            size="large" 
            color={theme.colors.white} 
            style={styles.spinner}
          />
          <Text style={styles.loadingText}>{message}</Text>
          {subtitle && (
            <Text style={styles.subtitleText}>{subtitle}</Text>
          )}
        </View>

        {/* Información del sistema */}
        <View style={styles.systemInfo}>
          <Text style={styles.appName}>SiGeDiT-ITP</Text>
          <Text style={styles.appVersion}>
            Sistema de Gestión Digital de Trámites v1.0.0
          </Text>
        </View>
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  content: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: theme.spacing['3xl'],
    paddingHorizontal: theme.spacing.lg,
    width: '100%',
  },
  
  logoContainer: {
    alignItems: 'center',
    marginTop: theme.spacing['2xl'],
  },
  
  logo: {
    width: 120,
    height: 120,
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius['2xl'],
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
    ...theme.shadows.lg,
  },
  
  logoText: {
    fontSize: theme.typography.fontSize['3xl'],
    fontFamily: theme.typography.fontFamily.bold,
    color: theme.colors.primary,
    textAlign: 'center',
  },
  
  institutionText: {
    fontSize: theme.typography.fontSize.lg,
    fontFamily: theme.typography.fontFamily.medium,
    color: theme.colors.white,
    textAlign: 'center',
    opacity: 0.95,
    lineHeight: theme.typography.fontSize.lg * 1.3,
  },
  
  loadingContainer: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  
  spinner: {
    marginBottom: theme.spacing.lg,
    transform: [{ scale: 1.5 }],
  },
  
  loadingText: {
    fontSize: theme.typography.fontSize.lg,
    fontFamily: theme.typography.fontFamily.medium,
    color: theme.colors.white,
    textAlign: 'center',
    marginTop: theme.spacing.md,
  },
  
  subtitleText: {
    fontSize: theme.typography.fontSize.base,
    fontFamily: theme.typography.fontFamily.regular,
    color: theme.colors.white,
    textAlign: 'center',
    marginTop: theme.spacing.sm,
    opacity: 0.8,
  },
  
  systemInfo: {
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  
  appName: {
    fontSize: theme.typography.fontSize.xl,
    fontFamily: theme.typography.fontFamily.bold,
    color: theme.colors.white,
    textAlign: 'center',
    marginBottom: theme.spacing.xs,
  },
  
  appVersion: {
    fontSize: theme.typography.fontSize.sm,
    fontFamily: theme.typography.fontFamily.regular,
    color: theme.colors.white,
    textAlign: 'center',
    opacity: 0.7,
  },
});

export default LoadingScreen;