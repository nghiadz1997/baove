/**
 * Tiện ích tính toán khoảng cách địa lý theo công thức Haversine
 * Độ chính xác cao dùng cho việc xác thực GPS điểm tuần tra
 */

export interface GpsCoordinates {
  latitude: number;
  longitude: number;
  accuracy?: number;
}

export interface VerificationCheckParams {
  userCoords: GpsCoordinates;
  targetCoords: {
    latitude: number;
    longitude: number;
  };
  allowedRadiusMeters: number;
  maxGpsAccuracyMeters: number;
}

export interface GpsVerificationResult {
  isValid: boolean;
  distanceMeters: number;
  accuracy: number;
  rejectionReason?: 'out_of_range' | 'low_accuracy' | 'no_coords';
  rejectionMessage?: string;
}

/**
 * Tính khoảng cách giữa hai tọa độ (WGS84) theo mét sử dụng Haversine
 */
export function calculateHaversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // Bán kính Trái Đất trung bình theo mét
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c * 10) / 10; // Làm tròn 1 chữ số thập phân
}

/**
 * Kiểm tra xác thực vị trí GPS người dùng so với điểm tuần tra
 */
export function verifyGpsCheckpoint(params: VerificationCheckParams): GpsVerificationResult {
  const { userCoords, targetCoords, allowedRadiusMeters, maxGpsAccuracyMeters } = params;

  if (
    typeof userCoords.latitude !== 'number' ||
    typeof userCoords.longitude !== 'number' ||
    isNaN(userCoords.latitude) ||
    isNaN(userCoords.longitude)
  ) {
    return {
      isValid: false,
      distanceMeters: -1,
      accuracy: userCoords.accuracy || 9999,
      rejectionReason: 'no_coords',
      rejectionMessage: 'Không thu thập được tọa độ GPS hợp lệ từ thiết bị.',
    };
  }

  const accuracy = userCoords.accuracy ?? 25; // Default assumption if accuracy omitted

  // Kiểm tra độ chính xác GPS
  if (accuracy > maxGpsAccuracyMeters) {
    return {
      isValid: false,
      distanceMeters: calculateHaversineDistanceMeters(
        userCoords.latitude,
        userCoords.longitude,
        targetCoords.latitude,
        targetCoords.longitude
      ),
      accuracy,
      rejectionReason: 'low_accuracy',
      rejectionMessage: `Độ chính xác GPS của thiết bị (${Math.round(accuracy)}m) vượt ngưỡng cho phép (tối đa ${maxGpsAccuracyMeters}m). Vui lòng ra ngoài trời hoặc bật định vị chính xác cao.`,
    };
  }

  // Tính khoảng cách
  const distance = calculateHaversineDistanceMeters(
    userCoords.latitude,
    userCoords.longitude,
    targetCoords.latitude,
    targetCoords.longitude
  );

  // Kiểm tra bán kính cho phép
  if (distance > allowedRadiusMeters) {
    return {
      isValid: false,
      distanceMeters: distance,
      accuracy,
      rejectionReason: 'out_of_range',
      rejectionMessage: `Bạn đang ở cách điểm tuần tra ${Math.round(distance)}m, vượt quá bán kính quy định (${allowedRadiusMeters}m).`,
    };
  }

  return {
    isValid: true,
    distanceMeters: distance,
    accuracy,
  };
}

/**
 * Định dạng khoảng cách thân thiện với người dùng
 */
export function formatDistance(meters: number): string {
  if (meters < 0) return 'Không xác định';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}
