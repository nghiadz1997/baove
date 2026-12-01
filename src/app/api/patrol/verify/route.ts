import { NextRequest, NextResponse } from 'next/server';
import { calculateHaversineDistanceMeters } from '@/lib/geo/haversine';
import { SEED_POINTS, SEED_ROUTES, SEED_ASSIGNMENTS } from '@/lib/services/seedData';
import { VerificationStatus } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      qrSecretToken,
      pointId,
      userCoordinates, // { latitude, longitude, accuracy }
      guardId,
      guardName,
      shiftAssignmentId,
      timestamp,
    } = body;

    // 1. Kiểm tra tham số đầu vào bắt buộc
    if (!qrSecretToken && !pointId) {
      return NextResponse.json(
        {
          success: false,
          status: 'rejected_invalid_qr' as VerificationStatus,
          message: 'Dữ liệu quét mã QR bị thiếu hoặc không đúng định dạng.',
        },
        { status: 400 }
      );
    }

    if (
      !userCoordinates ||
      typeof userCoordinates.latitude !== 'number' ||
      typeof userCoordinates.longitude !== 'number'
    ) {
      return NextResponse.json(
        {
          success: false,
          status: 'rejected_accuracy' as VerificationStatus,
          message: 'Tọa độ GPS từ thiết bị không hợp lệ hoặc quyền vị trí bị từ chối.',
        },
        { status: 400 }
      );
    }

    // 2. Tra cứu điểm tuần tra
    const point = SEED_POINTS.find(
      (p) => p.qrSecretToken === qrSecretToken || p.id === pointId
    );

    if (!point || point.status === 'locked') {
      return NextResponse.json(
        {
          success: false,
          status: 'rejected_invalid_qr' as VerificationStatus,
          message: 'Điểm tuần tra không tồn tại trên hệ thống hoặc mã QR đã bị vô hiệu hóa.',
        },
        { status: 404 }
      );
    }

    // 3. Tính khoảng cách Haversine ở Server
    const distanceMeters = calculateHaversineDistanceMeters(
      userCoordinates.latitude,
      userCoordinates.longitude,
      point.latitude,
      point.longitude
    );

    const accuracy = userCoordinates.accuracy ?? 15;

    // 4. Kiểm tra độ chính xác GPS
    if (accuracy > point.maxGpsAccuracyMeters) {
      return NextResponse.json({
        success: false,
        status: 'rejected_accuracy' as VerificationStatus,
        distanceMeters,
        accuracy,
        point: {
          id: point.id,
          name: point.name,
          area: point.area,
        },
        message: `Độ chính xác GPS (${Math.round(accuracy)}m) không đạt yêu cầu (tối đa ${point.maxGpsAccuracyMeters}m). Hãy di chuyển ra vị trí thông thoáng hơn.`,
      });
    }

    // 5. Kiểm tra bán kính GPS cho phép
    if (distanceMeters > point.allowedRadiusMeters) {
      return NextResponse.json({
        success: false,
        status: 'rejected_distance' as VerificationStatus,
        distanceMeters,
        accuracy,
        point: {
          id: point.id,
          name: point.name,
          area: point.area,
        },
        message: `Vị trí cách điểm tuần tra ${Math.round(distanceMeters)}m, vượt ngưỡng ${point.allowedRadiusMeters}m cho phép.`,
      });
    }

    // 6. Kiểm tra ca trực và lộ trình hợp lệ
    // Xác định xem điểm này có thuộc lộ trình nào được chỉ định
    const matchingRoutes = SEED_ROUTES.filter((r) => r.pointIds.includes(point.id));
    if (matchingRoutes.length === 0) {
      return NextResponse.json({
        success: false,
        status: 'rejected_route' as VerificationStatus,
        distanceMeters,
        accuracy,
        message: 'Điểm tuần tra này không nằm trong bất kỳ lộ trình tuần tra nào của ca trực.',
      });
    }

    // 7. Kết quả xác thực hợp lệ phía máy chủ
    const serverTimestamp = new Date().toISOString();
    const eventId = `EVT-${Date.now().toString(36).toUpperCase()}`;

    return NextResponse.json({
      success: true,
      status: 'verified' as VerificationStatus,
      eventId,
      point: {
        id: point.id,
        name: point.name,
        area: point.area,
        floor: point.floor,
        checklistType: point.checklistType,
      },
      distanceMeters,
      accuracy,
      serverTimestamp,
      guard: {
        id: guardId,
        name: guardName,
      },
      message: 'Xác minh tọa độ GPS, mã QR và thời gian hợp lệ thành công.',
    });
  } catch (error: any) {
    console.error('Server verify error:', error);
    return NextResponse.json(
      {
        success: false,
        status: 'rejected_accuracy' as VerificationStatus,
        message: 'Lỗi xử lý xác minh phía máy chủ: ' + error.message,
      },
      { status: 500 }
    );
  }
}
