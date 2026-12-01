import { NextRequest, NextResponse } from 'next/server';
import { initializeApp, getApps, cert, App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

function getAdminApp(): App | null {
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'kenny-4e44f';

  if (!clientEmail || !privateKey || clientEmail.includes('xxxxx') || privateKey.includes('...')) {
    return null;
  }

  if (getApps().length > 0) {
    return getApps()[0];
  }

  return initializeApp({
    credential: cert({
      projectId,
      clientEmail,
      privateKey,
    }),
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, uid, newPassword, displayName } = body;

    if (!uid || !action) {
      return NextResponse.json(
        { success: false, message: 'Thiếu thông tin uid hoặc action.' },
        { status: 400 }
      );
    }

    const adminApp = getAdminApp();
    if (!adminApp) {
      return NextResponse.json({
        success: false,
        adminConfigured: false,
        message:
          'Server chưa cấu hình FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY để đổi mật khẩu hoặc xóa Auth trực tiếp. Hãy dùng nút "Gửi Email Đặt Lại Mật Khẩu" hoặc thêm Service Account Key vào biến môi trường.',
      });
    }

    const adminAuth = getAuth(adminApp);

    if (action === 'reset_password') {
      if (!newPassword || String(newPassword).length < 6) {
        return NextResponse.json(
          { success: false, adminConfigured: true, message: 'Mật khẩu mới phải từ 6 ký tự trở lên.' },
          { status: 400 }
        );
      }
      await adminAuth.updateUser(uid, { password: String(newPassword) });
      return NextResponse.json({
        success: true,
        adminConfigured: true,
        message: 'Đã đặt lại mật khẩu mới trên Firebase Authentication thành công!',
      });
    }

    if (action === 'update_user') {
      await adminAuth.updateUser(uid, {
        displayName: displayName || undefined,
      });
      return NextResponse.json({
        success: true,
        adminConfigured: true,
        message: 'Đã đồng bộ thông tin lên Firebase Authentication.',
      });
    }

    if (action === 'delete_user') {
      await adminAuth.deleteUser(uid);
      return NextResponse.json({
        success: true,
        adminConfigured: true,
        message: 'Đã xóa tài khoản khỏi Firebase Authentication.',
      });
    }

    return NextResponse.json(
      { success: false, message: 'Hành động không hợp lệ.' },
      { status: 400 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Lỗi máy chủ xử lý tài khoản.' },
      { status: 500 }
    );
  }
}
