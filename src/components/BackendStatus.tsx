import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useHealthCheck } from '@/hooks/useHealthCheck';
import { checkDatabase } from '@/services/databaseCheck';
import { checkHealth } from '@/services/healthCheck';
import { colors } from '@/theme';
import type { HealthCheckState } from '@/types/healthCheck';

type StatusRowProps = {
  status: HealthCheckState['status'];
  label: string;
};

function StatusRow({ status, label }: StatusRowProps) {
  const messages = {
    loading: `Đang kiểm tra ${label}...`,
    connected: `Đã kết nối ${label}.`,
    error: `Không thể kết nối ${label}.`,
    unconfigured: 'Chưa cấu hình môi trường.',
  };
  const failed = status === 'error' || status === 'unconfigured';

  return (
    <View style={styles.row} accessibilityLiveRegion="polite">
      <View style={[styles.dot, failed && styles.failedDot, status === 'loading' && styles.pendingDot]} />
      <Text style={[styles.message, failed && styles.failedMessage]}>{messages[status]}</Text>
    </View>
  );
}

export function BackendStatus() {
  const backend = useHealthCheck(checkHealth);
  const database = useHealthCheck(checkDatabase);
  const canRetry = backend.state.status === 'error' || database.state.status === 'error';

  function retry() {
    backend.retry();
    database.retry();
  }

  return (
    <View style={styles.container}>
      <StatusRow status={backend.state.status} label="máy chủ" />
      {database.state.status !== 'unconfigured' && (
        <StatusRow status={database.state.status} label="cơ sở dữ liệu" />
      )}
      {backend.state.status === 'connected' && (
        <Text style={styles.version}>Backend v{backend.state.version}</Text>
      )}
      {canRetry && (
        <Pressable
          accessibilityRole="button"
          onPress={retry}
          style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
        >
          <Text style={styles.retryLabel}>Thử lại</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 28,
    minHeight: 100,
    alignItems: 'center',
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  pendingDot: {
    backgroundColor: colors.text,
  },
  failedDot: {
    backgroundColor: colors.error,
  },
  failedMessage: {
    color: colors.error,
  },
  message: {
    flexShrink: 1,
    textAlign: 'center',
    color: colors.text,
    fontSize: 15,
  },
  version: {
    marginTop: 4,
    color: colors.text,
    fontSize: 13,
  },
  retry: {
    marginTop: 8,
    paddingHorizontal: 22,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: colors.mint,
  },
  pressed: {
    opacity: 0.7,
  },
  retryLabel: {
    color: colors.heading,
    fontSize: 16,
    fontWeight: '600',
  },
});
