import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useDataVersion } from '@/data/changes';
import { countData, targets, type DataCounts } from '@/data/repositories';
import { addSampleData, removeSampleData } from '@/data/sampleData';
import { logicalDay } from '@/domain/day';
import { currentTargets } from '@/domain/targets';
import { exportData, pickRestoreFile } from '@/features/transfer/transfer';
import type { TargetSet } from '@/types/nutrition';

const ROWS: { key: keyof TargetSet; label: string; unit: string }[] = [
  { key: 'kcal', label: 'Calories', unit: 'kcal' },
  { key: 'protein_g', label: 'Protein', unit: 'g' },
  { key: 'carbs_g', label: 'Carbs', unit: 'g' },
  { key: 'fat_g', label: 'Fat', unit: 'g' },
  { key: 'fiber_g', label: 'Fiber', unit: 'g' },
];

function describe(c: DataCounts): string {
  const range = c.firstDay ? `, ${c.firstDay} to ${c.lastDay}` : '';
  return `${c.entries} entries${range}, ${c.foods} saved foods, ${c.weights} weights, ${c.targetSets} target sets`;
}

export default function TargetsScreen() {
  const db = useSQLiteContext();
  const version = useDataVersion();
  const [current, setCurrent] = useState<TargetSet | null>(null);
  const [counts, setCounts] = useState<DataCounts | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [sets, c] = await Promise.all([targets.list(db), countData(db)]);
      if (!alive) return;
      setCurrent(currentTargets(logicalDay(new Date()), sets));
      setCounts(c);
    })();
    return () => {
      alive = false;
    };
  }, [db, version]);

  const run = useCallback(async (label: string, task: () => Promise<void>) => {
    setBusy(label);
    try {
      await task();
    } catch (e) {
      Alert.alert('Something went wrong', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }, []);

  const onExport = () => run('Preparing file…', () => exportData(db));

  const onRestore = () =>
    run('Checking file…', async () => {
      const pick = await pickRestoreFile(db);
      if (pick.kind === 'cancelled') return;
      if (pick.kind === 'invalid') {
        Alert.alert("Can't restore", pick.reason);
        return;
      }
      const { restore } = pick;
      Alert.alert(
        'Replace all data?',
        `The file "${restore.fileName}" has ${describe(restore.counts)}.\n\nEverything on this phone will be replaced by it. This cannot be undone.`,
        [
          { text: 'Cancel', style: 'cancel', onPress: () => void restore.cancel() },
          {
            text: 'Replace',
            style: 'destructive',
            onPress: () =>
              void run('Restoring…', async () => {
                await restore.apply();
                Alert.alert('Restored', 'Your data was restored from the file.');
              }),
          },
        ],
      );
    });

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.h2}>Daily targets</Text>
      <View style={styles.card}>
        {ROWS.map((r) => (
          <View key={r.key} style={styles.row}>
            <Text style={styles.label}>{r.label}</Text>
            <Text style={styles.value}>{current ? `${current[r.key]} ${r.unit}` : '–'}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.note}>Editing targets comes in a later step.</Text>

      <Text style={styles.h2}>Move my data</Text>
      <Text style={styles.note}>
        Your data lives only on this phone. Export saves it as one file you can keep in Files, AirDrop or send to
        yourself. Restore replaces everything here with a file you exported.
      </Text>
      {counts && <Text style={styles.note}>On this phone: {describe(counts)}.</Text>}
      <Button title="Export data file" onPress={onExport} disabled={!!busy} />
      <Button title="Restore from file" onPress={onRestore} disabled={!!busy} />

      <Text style={styles.h2}>Testing</Text>
      <Text style={styles.note}>Sample rows are marked and can be removed without touching real data.</Text>
      <Button title="Add sample data" onPress={() => run('Adding…', () => addSampleData(db))} disabled={!!busy} />
      <Button title="Remove sample data" onPress={() => run('Removing…', () => removeSampleData(db))} disabled={!!busy} />

      {busy && (
        <View style={styles.busy}>
          <ActivityIndicator />
          <Text style={styles.note}>{busy}</Text>
        </View>
      )}
    </ScrollView>
  );
}

function Button({ title, onPress, disabled }: { title: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.button, (pressed || disabled) && styles.buttonDim]}
    >
      <Text style={styles.buttonText}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 10, paddingBottom: 48 },
  h2: { fontSize: 20, fontWeight: '600', marginTop: 16 },
  card: { borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: '#9aa59f', paddingHorizontal: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10 },
  label: { fontSize: 16 },
  value: { fontSize: 16, fontVariant: ['tabular-nums'], fontWeight: '500' },
  note: { fontSize: 14, opacity: 0.65 },
  button: { backgroundColor: '#1f6b4f', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  buttonDim: { opacity: 0.6 },
  buttonText: { color: 'white', fontSize: 16, fontWeight: '600' },
  busy: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 8 },
});
