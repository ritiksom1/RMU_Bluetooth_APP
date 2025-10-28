import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Button,
  ScrollView,
  TextInput,
  StyleSheet,
  PermissionsAndroid,
  Platform,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform as RNPlatform,
} from 'react-native';
import RNBluetoothClassic from 'react-native-bluetooth-classic';

export default function BluetoothApp({ adminToken, goBackToLogin }) {
  const [devices, setDevices] = useState([]);
  const [connectedDevice, setConnectedDevice] = useState(null);
  const [logs, setLogs] = useState([]);
  const [message, setMessage] = useState('');
  const [employeeEmail, setEmployeeEmail] = useState('');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const scrollRef = useRef(null);
  const pollerRef = useRef(null);

  useEffect(() => {
    requestPermissions();
    listPairedDevices();
    return () => stopPolling();
  }, []);

  const requestPermissions = async () => {
    if (Platform.OS !== 'android') return;
    try {
      if (Platform.Version >= 31) {
        await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ]);
      } else {
        await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
        );
      }
    } catch (err) {
      console.error('Permission error:', err);
    }
  };

  const listPairedDevices = async () => {
    try {
      const bonded = await RNBluetoothClassic.getBondedDevices();
      setDevices(bonded);
    } catch (e) {
      pushLog(`❌ Failed to list devices: ${String(e)}`, 'error');
    }
  };

  const connectToDevice = async (device) => {
    try {
      const connected = await device.connect();
      if (connected) {
        setConnectedDevice(device);
        pushLog(`✅ Connected to ${device.name || device.address}`, 'info');
        startPolling(device);
      }
    } catch (e) {
      pushLog(`❌ Connection failed: ${e.message}`, 'error');
    }
  };

  const startPolling = (device) => {
    stopPolling();
    pollerRef.current = setInterval(async () => {
      try {
        const available = await device.available();
        if (available > 0) {
          const data = await device.read();
          if (data && data.trim().length > 0) {
            pushLog(`📥 ${data.trim()}`, 'receive');
          }
        }
      } catch (err) {
        pushLog(`⚠️ Read error: ${err.message}`, 'error');
      }
    }, 100);
  };

  const stopPolling = () => {
    if (pollerRef.current) {
      clearInterval(pollerRef.current);
      pollerRef.current = null;
    }
  };

  const sendMessage = async () => {
    if (!connectedDevice || message.trim() === '') return;
    try {
      await connectedDevice.write(message + '\n');
      pushLog(`📤 ${message}`, 'send');
      setMessage('');
    } catch (e) {
      pushLog(`❌ Send failed: ${e.message}`, 'error');
    }
  };

  const disconnectDevice = async () => {
    if (connectedDevice) {
      try {
        stopPolling();
        await connectedDevice.disconnect();
        pushLog('🔌 Disconnected', 'info');
        setConnectedDevice(null);
      } catch (e) {
        pushLog(`❌ Disconnect failed: ${e.message}`, 'error');
      }
    }
  };

  const pushLog = (text, type) => {
    setLogs((prev) => [...prev, { text, type }]);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 10);
  };

  const handleForgetPassword = async () => {
    if (!employeeEmail || !oldPassword || !newPassword) {
      Alert.alert('Error', 'Please fill all fields');
      return;
    }
    try {
      const res = await fetch('http://88.222.214.93:5010/auth/forget-password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ employeeEmail, oldPassword, newPassword }),
      });
      const data = await res.json();
      if (res.ok) {
        Alert.alert('Success', 'Password updated successfully');
        setEmployeeEmail('');
        setOldPassword('');
        setNewPassword('');
      } else {
        Alert.alert('Failed', data.message || 'Error updating password');
      }
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Unable to connect to server');
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('http://88.222.214.93:5010/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}),
        },
      });
    } catch (e) {
      console.log('Logout failed:', e);
    } finally {
      Alert.alert('Logged out');
      goBackToLogin();
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={RNPlatform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.container}>
        <TouchableOpacity
          onPress={handleLogout}
          style={{ position: 'absolute', top: 10, right: 10, zIndex: 10 }}
        >
          <Text style={{ color: 'red', fontWeight: 'bold' }}>Logout</Text>
        </TouchableOpacity>

        {connectedDevice ? (
          <View style={{ flex: 1, marginTop: 40 }}>
            <Text style={styles.title}>
              Connected to: {connectedDevice.name || connectedDevice.address}
            </Text>

            <View style={styles.logContainer}>
              <ScrollView ref={scrollRef}>
                {logs.map((l, i) => (
                  <Text
                    key={i}
                    style={[
                      styles.log,
                      l.type === 'send'
                        ? styles.logSend
                        : l.type === 'receive'
                        ? styles.logReceive
                        : l.type === 'error'
                        ? styles.logError
                        : styles.logInfo,
                    ]}
                  >
                    {l.text}
                  </Text>
                ))}
              </ScrollView>
            </View>

            <View style={styles.row}>
              <TextInput
                style={styles.input}
                value={message}
                onChangeText={setMessage}
                placeholder="Type message"
                placeholderTextColor="#999"
                selectionColor="#000"
                color="#000"
              />
              <Button title="Send" onPress={sendMessage} />
            </View>

            <Button title="Disconnect" color="red" onPress={disconnectDevice} />
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ paddingBottom: 20, marginTop: 40 }}>
            {adminToken && (
              <View style={{ marginVertical: 10 }}>
                <Text style={{ fontWeight: 'bold', marginBottom: 5 }}>
                  Forget Password (Admin)
                </Text>
                <TextInput
                  style={styles.input}
                  placeholder="Employee Email"
                  placeholderTextColor="#999"
                  value={employeeEmail}
                  onChangeText={setEmployeeEmail}
                  autoCapitalize="none"
                />
                <TextInput
                  style={styles.input}
                  placeholder="Old Password"
                  placeholderTextColor="#999"
                  secureTextEntry
                  value={oldPassword}
                  onChangeText={setOldPassword}
                />
                <TextInput
                  style={styles.input}
                  placeholder="New Password"
                  placeholderTextColor="#999"
                  secureTextEntry
                  value={newPassword}
                  onChangeText={setNewPassword}
                />
                <Button
                  title="Change Password"
                  color="red"
                  onPress={handleForgetPassword}
                />
              </View>
            )}

            <Text style={styles.title}>Paired Devices</Text>
            {devices.map((d) => (
              <TouchableOpacity
                key={d.address}
                onPress={() => connectToDevice(d)}
                style={styles.deviceBtn}
              >
                <Text style={styles.deviceText}>{d.name}</Text>
                <Text style={styles.deviceAddr}>{d.address}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 15, backgroundColor: '#fff' },
  title: { fontSize: 18, fontWeight: 'bold', marginVertical: 10 },
  logContainer: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 6,
    marginBottom: 10,
    backgroundColor: '#fff',
    padding: 8,
  },
  log: { fontFamily: 'monospace', fontSize: 14, marginVertical: 2 },
  logSend: { color: '#d32f2f' },
  logReceive: { color: '#2e7d32' },
  logInfo: { color: '#555' },
  logError: { color: '#ff5722' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginVertical: 4,
    backgroundColor: '#fff',
    color: '#000',
  },
  deviceBtn: { padding: 12, borderBottomWidth: 1, borderColor: '#eee' },
  deviceText: { fontSize: 16 },
  deviceAddr: { fontSize: 12, color: '#777' },
});
