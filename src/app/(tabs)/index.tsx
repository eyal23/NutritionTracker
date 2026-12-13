import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Placeholder } from '@/components/Placeholder';

export default function TodayScreen() {
  return (
    <View style={styles.container}>
      <Placeholder title="Today (cloud update test 1)" note="Daily totals and meals will show here." />
      <Link href="/log-meal" style={styles.button}>
        <Text style={styles.buttonText}>+ Log meal</Text>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  button: {
    margin: 24,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#2f7d5b',
    textAlign: 'center',
  },
  buttonText: { color: 'white', fontSize: 17, fontWeight: '600' },
});
