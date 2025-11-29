import React, { createContext, useContext, useReducer, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { authService } from '../services/authService';
import { apiClient } from '../services/apiClient';

// Estados iniciales
const initialState = {
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: true,
  error: null,
};

// Tipos de acciones
const AuthActionTypes = {
  LOADING: 'LOADING',
  LOGIN_SUCCESS: 'LOGIN_SUCCESS',
  LOGOUT: 'LOGOUT',
  UPDATE_USER: 'UPDATE_USER',
  AUTH_ERROR: 'AUTH_ERROR',
  CLEAR_ERROR: 'CLEAR_ERROR',
  RESTORE_SESSION: 'RESTORE_SESSION',
};

// Reducer para manejo de estado de autenticación
const authReducer = (state, action) => {
  switch (action.type) {
    case AuthActionTypes.LOADING:
      return {
        ...state,
        isLoading: action.payload,
        error: null,
      };

    case AuthActionTypes.LOGIN_SUCCESS:
      return {
        ...state,
        user: action.payload.user,
        token: action.payload.token,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      };

    case AuthActionTypes.LOGOUT:
      return {
        ...initialState,
        isLoading: false,
      };

    case AuthActionTypes.UPDATE_USER:
      return {
        ...state,
        user: { ...state.user, ...action.payload },
      };

    case AuthActionTypes.AUTH_ERROR:
      return {
        ...state,
        error: action.payload,
        isLoading: false,
      };

    case AuthActionTypes.CLEAR_ERROR:
      return {
        ...state,
        error: null,
      };

    case AuthActionTypes.RESTORE_SESSION:
      return {
        ...state,
        user: action.payload.user,
        token: action.payload.token,
        isAuthenticated: true,
        isLoading: false,
      };

    default:
      return state;
  }
};

// Contexto de autenticación
const AuthContext = createContext();

// Keys para almacenamiento
const STORAGE_KEYS = {
  TOKEN: 'auth_token',
  USER: 'user_data',
  REMEMBER_ME: 'remember_me',
};

// Provider del contexto de autenticación
export const AuthProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);

  // Función para almacenar datos de autenticación
  const storeAuthData = async (token, user, rememberMe = false) => {
    try {
      // Almacenar token de forma segura
      await SecureStore.setItemAsync(STORAGE_KEYS.TOKEN, token);
      
      // Almacenar datos de usuario
      await AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
      
      // Almacenar preferencia de recordar sesión
      await AsyncStorage.setItem(STORAGE_KEYS.REMEMBER_ME, JSON.stringify(rememberMe));
      
      // Configurar token en cliente API
      apiClient.setAuthToken(token);
      
    } catch (error) {
      console.error('Error almacenando datos de autenticación:', error);
      throw new Error('Error al guardar la sesión');
    }
  };

  // Función para limpiar datos de autenticación
  const clearAuthData = async () => {
    try {
      await SecureStore.deleteItemAsync(STORAGE_KEYS.TOKEN);
      await AsyncStorage.removeItem(STORAGE_KEYS.USER);
      await AsyncStorage.removeItem(STORAGE_KEYS.REMEMBER_ME);
      
      // Limpiar token del cliente API
      apiClient.clearAuthToken();
      
    } catch (error) {
      console.error('Error limpiando datos de autenticación:', error);
    }
  };

  // Función para restaurar sesión
  const restoreSession = async () => {
    try {
      dispatch({ type: AuthActionTypes.LOADING, payload: true });

      const [token, userData, rememberMeData] = await Promise.all([
        SecureStore.getItemAsync(STORAGE_KEYS.TOKEN),
        AsyncStorage.getItem(STORAGE_KEYS.USER),
        AsyncStorage.getItem(STORAGE_KEYS.REMEMBER_ME),
      ]);

      if (token && userData) {
        const user = JSON.parse(userData);
        const rememberMe = rememberMeData ? JSON.parse(rememberMeData) : false;

        // Configurar token en cliente API
        apiClient.setAuthToken(token);

        // Verificar validez del token con el servidor
        try {
          const response = await authService.verifyToken();
          
          // Si el token es válido, restaurar sesión
          dispatch({
            type: AuthActionTypes.RESTORE_SESSION,
            payload: { user: response.data.usuario, token }
          });
          
        } catch (verifyError) {
          // Si el token no es válido, limpiar datos
          console.log('Token inválido, limpiando sesión');
          await clearAuthData();
          dispatch({ type: AuthActionTypes.LOADING, payload: false });
        }
      } else {
        dispatch({ type: AuthActionTypes.LOADING, payload: false });
      }
    } catch (error) {
      console.error('Error restaurando sesión:', error);
      await clearAuthData();
      dispatch({ type: AuthActionTypes.LOADING, payload: false });
    }
  };

  // Función de login
  const login = async (credentials) => {
    try {
      dispatch({ type: AuthActionTypes.LOADING, payload: true });

      const response = await authService.login(credentials);
      const { token, usuario, sesion } = response.data;

      // Almacenar datos de autenticación
      await storeAuthData(token, usuario, credentials.rememberMe);

      dispatch({
        type: AuthActionTypes.LOGIN_SUCCESS,
        payload: { user: usuario, token }
      });

      return { success: true, data: response.data };
      
    } catch (error) {
      const errorMessage = error.response?.data?.error || 'Error al iniciar sesión';
      
      dispatch({
        type: AuthActionTypes.AUTH_ERROR,
        payload: errorMessage
      });

      return { success: false, error: errorMessage };
    }
  };

  // Función de logout
  const logout = async () => {
    try {
      // Notificar al servidor sobre el logout
      if (state.token) {
        await authService.logout();
      }
    } catch (error) {
      console.log('Error notificando logout al servidor:', error);
    } finally {
      // Limpiar datos locales independientemente del resultado
      await clearAuthData();
      dispatch({ type: AuthActionTypes.LOGOUT });
    }
  };

  // Función para actualizar perfil de usuario
  const updateUser = async (userData) => {
    try {
      const response = await authService.updateProfile(userData);
      const updatedUser = response.data.usuario;

      // Actualizar datos locales
      await AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(updatedUser));
      
      dispatch({
        type: AuthActionTypes.UPDATE_USER,
        payload: updatedUser
      });

      return { success: true, data: updatedUser };
      
    } catch (error) {
      const errorMessage = error.response?.data?.error || 'Error al actualizar perfil';
      
      dispatch({
        type: AuthActionTypes.AUTH_ERROR,
        payload: errorMessage
      });

      return { success: false, error: errorMessage };
    }
  };

  // Función para cambiar contraseña
  const changePassword = async (passwordData) => {
    try {
      const response = await authService.changePassword(passwordData);

      return { success: true, message: response.data.mensaje };
      
    } catch (error) {
      const errorMessage = error.response?.data?.error || 'Error al cambiar contraseña';
      
      dispatch({
        type: AuthActionTypes.AUTH_ERROR,
        payload: errorMessage
      });

      return { success: false, error: errorMessage };
    }
  };

  // Función para limpiar errores
  const clearError = () => {
    dispatch({ type: AuthActionTypes.CLEAR_ERROR });
  };

  // Función para refrescar token
  const refreshToken = async () => {
    try {
      const response = await authService.refreshToken();
      const { token } = response.data;

      // Actualizar token almacenado
      await SecureStore.setItemAsync(STORAGE_KEYS.TOKEN, token);
      apiClient.setAuthToken(token);

      return { success: true, token };
      
    } catch (error) {
      console.error('Error refrescando token:', error);
      
      // Si falla el refresh, cerrar sesión
      await logout();
      
      return { success: false, error: 'Sesión expirada' };
    }
  };

  // Verificar permisos del usuario
  const hasPermission = (permission) => {
    if (!state.user) return false;
    
    const userPermissions = getUserPermissions(state.user.rol);
    return userPermissions.includes(permission);
  };

  // Verificar si el usuario tiene un rol específico
  const hasRole = (roles) => {
    if (!state.user) return false;
    
    const roleArray = Array.isArray(roles) ? roles : [roles];
    return roleArray.includes(state.user.rol);
  };

  // Obtener permisos según el rol
  const getUserPermissions = (rol) => {
    const permisos = {
      docente: [
        'crear_tramite',
        'ver_mis_tramites',
        'editar_tramite_borrador',
        'eliminar_tramite_borrador'
      ],
      jefe_departamento: [
        'crear_tramite',
        'ver_mis_tramites',
        'editar_tramite_borrador',
        'eliminar_tramite_borrador',
        'aprobar_tramites_departamento',
        'ver_tramites_departamento',
        'generar_reportes_departamento'
      ],
      directivo: [
        'crear_tramite',
        'ver_mis_tramites',
        'editar_tramite_borrador',
        'eliminar_tramite_borrador',
        'aprobar_tramites_institucionales',
        'ver_todos_tramites',
        'generar_reportes_institucionales'
      ],
      administrador: [
        'gestionar_usuarios',
        'gestionar_sistemas',
        'ver_todos_tramites',
        'generar_todos_reportes',
        'configurar_flujos',
        'backup_sistema',
        'auditoria_completa'
      ]
    };

    return permisos[rol] || [];
  };

  // Efecto para restaurar sesión al iniciar
  useEffect(() => {
    restoreSession();
  }, []);

  const value = {
    // Estado
    user: state.user,
    token: state.token,
    isAuthenticated: state.isAuthenticated,
    isLoading: state.isLoading,
    error: state.error,

    // Funciones de autenticación
    login,
    logout,
    updateUser,
    changePassword,
    refreshToken,
    clearError,

    // Funciones de autorización
    hasPermission,
    hasRole,
    getUserPermissions,

    // Información útil
    userRole: state.user?.rol,
    userDepartment: state.user?.departamento,
    fullName: state.user ? `${state.user.nombre} ${state.user.apellidos}` : '',
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

// Hook para usar el contexto de autenticación
export const useAuth = () => {
  const context = useContext(AuthContext);
  
  if (!context) {
    throw new Error('useAuth debe ser usado dentro de un AuthProvider');
  }
  
  return context;
};

export default AuthContext;