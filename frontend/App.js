import React, { useState, useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { Provider as PaperProvider } from 'react-native-paper';
import { Provider as ReduxProvider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import * as SplashScreen from 'expo-splash-screen';
import * as Font from 'expo-font';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Store y configuración
import { store, persistor } from './src/store';
import { theme } from './src/constants/theme';

// Navegación
import AppNavigator from './src/navigation/AppNavigator';
import AuthNavigator from './src/navigation/AuthNavigator';

// Componentes
import LoadingScreen from './src/components/LoadingScreen';
import { AuthProvider, useAuth } from './src/contexts/AuthContext';
import { NotificationProvider } from './src/contexts/NotificationContext';

// Configuraciones
import { configureNotifications } from './src/services/notificationService';

// Mantener la splash screen visible mientras cargamos recursos
SplashScreen.preventAutoHideAsync();

// Cargar fuentes personalizadas
const loadFonts = async () => {
  await Font.loadAsync({
    // Aquí puedes agregar fuentes personalizadas si las tienes
    'Roboto-Regular': require('./assets/fonts/Roboto-Regular.ttf'),
    'Roboto-Bold': require('./assets/fonts/Roboto-Bold.ttf'),
    'Roboto-Light': require('./assets/fonts/Roboto-Light.ttf'),
  });
};

// Componente principal de navegación
function AppContent() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingScreen />;
  }

  return (
    <NavigationContainer theme={theme.navigation}>
      {isAuthenticated ? <AppNavigator /> : <AuthNavigator />}
    </NavigationContainer>
  );
}

export default function App() {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    async function prepare() {
      try {
        // Pre-cargar fuentes y otros recursos
        await loadFonts();
        
        // Configurar notificaciones
        await configureNotifications();
        
        // Limpiar datos temporales si es necesario
        // await AsyncStorage.removeItem('temp_data');
        
      } catch (error) {
        console.warn('Error durante la inicialización:', error);
      } finally {
        // Indicar que la app está lista
        setIsReady(true);
      }
    }

    prepare();
  }, []);

  // Callback cuando la app está lista
  const onLayoutRootView = React.useCallback(async () => {
    if (isReady) {
      // Ocultar la splash screen
      await SplashScreen.hideAsync();
    }
  }, [isReady]);

  if (!isReady) {
    return null;
  }

  return (
    <ReduxProvider store={store}>
      <PersistGate loading={<LoadingScreen />} persistor={persistor}>
        <PaperProvider theme={theme.paper}>
          <AuthProvider>
            <NotificationProvider>
              <StatusBar style="light" backgroundColor={theme.colors.primary} />
              <div onLayout={onLayoutRootView} style={{ flex: 1 }}>
                <AppContent />
              </div>
            </NotificationProvider>
          </AuthProvider>
        </PaperProvider>
      </PersistGate>
    </ReduxProvider>
  );
}

// Configuración global de la app
export const appConfig = {
  name: 'SiGeDiT-ITP',
  version: '1.0.0',
  institution: 'Instituto Tecnológico de Puebla',
  developer: 'TecNM Campus Puebla',
  supportEmail: 'soporte@tecnm.mx',
  privacyPolicy: 'https://tecnm.mx/privacy',
  termsOfService: 'https://tecnm.mx/terms'
};