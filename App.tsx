import React, { useState } from 'react';
import { View } from 'react-native';
import LoginScreen from './src/Login';
import AdminLoginScreen from './src/SignUp';
import BluetoothApp from './src/Bluetooth';

type ScreenType = 'user' | 'admin' | 'home';

export default function App() {
  const [screen, setScreen] = useState<ScreenType>('user');
  const [adminToken, setAdminToken] = useState<string | null>(null);

  return (
    <View style={{ flex: 1 }}>
      {screen === 'user' && (
        <LoginScreen
          title="User Login"
          onLoginSuccess={() => setScreen('home')}
          goToAdminLogin={() => setScreen('admin')}
        />
      )}

      {screen === 'admin' && (
        <AdminLoginScreen
          title="Admin Login"
          onLoginSuccess={(token) => {
            if (token) setAdminToken(token);
            setScreen('home');
          }}
          goBackToUserLogin={() => setScreen('user')}
          setAdminToken={setAdminToken}
        />
      )}

      {screen === 'home' && (
        <BluetoothApp
          adminToken={adminToken}
          goBackToLogin={() => {
            setAdminToken(null);
            setScreen('user');
          }}
        />
      )}
    </View>
  );
}
